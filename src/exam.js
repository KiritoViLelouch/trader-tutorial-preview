import {button, el, jump} from './dom.js'
import {questions, grade} from './questions.js'
import {db, save} from './store.js'

const letters = 'ABCD'
export const examKey = (lesson, market) => 'exam-' + lesson + '-' + market

function display(item, raw) {
  if (item.options) return letters[raw] + ' · ' + item.options[raw]
  if (raw === String(item.answer)) {
    const value = Number(raw).toLocaleString('zh-CN', {maximumFractionDigits:2})
    return ['¥','$'].includes(item.unit) ? item.unit + value : value + item.unit
  }
  return raw
}

function errorType(item, raw) {
  if (item.options) return item.title === '看盘方向' ? '方向' : '判断依据'
  const n = Number(raw)
  if (n < 0) return '方向'
  if (Math.abs(n * 100 - item.answer) < 1e-7 || n === item.answer * 100) return '单位'
  return ['仓位计算','成交股数'].includes(item.title) ? '选取数据' : '套用公式'
}

function cell(tag, text) {
  const node = el(tag)
  node.textContent = text
  return node
}

function questionBlock(item, i, values) {
  const field = el('fieldset', 'question')
  const legend = el('legend', '', '第 ' + (i+1) + ' 题｜' + item.title)
  const title = el('p', '', item.prompt)
  title.id = 'question-' + i
  field.append(legend, title)
  if (item.rule) field.append(el('p', 'note', item.rule))
  function change(value) {
    values[i] = value
    save()
  }
  if (item.options) {
    item.options.forEach((option, j) => {
      const label = el('label', 'answer-option')
      const input = el('input')
      input.type = 'radio'
      input.name = 'item-' + i
      input.value = String(j)
      input.required = true
      input.checked = values[i] === input.value
      input.onchange = () => change(input.value)
      label.append(input, el('span', '', letters[j] + '. ' + option))
      field.append(label)
    })
  } else {
    const input = el('input', 'answer-text')
    input.type = 'text'
    input.maxLength = 32
    input.required = true
    input.pattern = '.*\\S.*'
    input.placeholder = '填写数字（' + item.unit + '）'
    input.inputMode = 'decimal'
    input.setAttribute('aria-labelledby', title.id)
    input.value = values[i] ?? ''
    input.oninput = () => change(input.value)
    field.append(input)
  }
  return field
}

/** @param {number} lesson @param {import('./simulation.js').Market} market */
export function exam(lesson, market, onChange) {
  const key = examKey(lesson, market)
  const state = db[key] ??= {rounds:{}, values:{}, results:{}, note:'', attempts:[]}
  const root = el('section', 'exam')
  root.id = 'exam'
  const prompt = lesson === 1
    ? '价格下跌后，你会先核实什么，再决定是否补仓？写出你会放弃补仓的一种情况。'
    : '你需要限制买价时，会选什么订单？如果只成交一部分，下一步检查什么？'
  const guide = lesson === 1
    ? '对照检查：有没有重新核对买入理由、能动用的现金和最坏情景？原判断失效或超出损失预算时，可以不补。'
    : '对照检查：是否写明最高买价、接受买不到，以及查询已成交量和余单状态，避免重复下单？'

  function render() {
    const items = Array.from({length:6}, (_, i) => questions(lesson, market, state.rounds[i] || 0)[i])
    const missed = items.map((_,i) => i).filter(i => !state.results[i]?.ok)
    const title = el('h2', '', '第' + (lesson === 1 ? '一' : '二') + '课实战考试')
    root.replaceChildren(title)
    if (state.graded) {
      const correct = items.length - missed.length
      const summary = el('div', 'score')
      summary.append(el('strong', '', Number((100 * correct / items.length).toFixed(1)) + ' / 100'),
        el('span', '', correct + ' / 6 正确'))
      root.append(summary, el('p', '', missed.length
        ? '先看错因，再只补考错题。答对的题和得分会保留。'
        : '六道客观题全部通过。再用自己的话检查最后一道开放题。'))
      const table = el('table', 'report')
      const head = table.createTHead().insertRow()
      for (const label of ['题目','你的答案','正确答案','结果']) head.append(cell('th', label))
      const body = table.createTBody()
      items.forEach((item,i) => {
        const entry = state.results[i]
        const row = body.insertRow()
        row.append(cell('th', (i+1) + '. ' + item.title), cell('td', display(item, entry.value)),
          cell('td', display(item, String(item.answer))), cell('td', entry.ok ? '✓ 对' : '× 错'))
      })
      root.append(table)
      for (const i of missed) {
        const item = items[i]
        root.append(el('h3', '', '第 ' + (i+1) + ' 题 · ' + errorType(item, state.results[i].value)),
          el('p', '', item.prompt), el('p', '', item.explanation))
      }
      if (missed.length) root.append(button('只补考错题', () => {
        for (const i of missed) {
          state.rounds[i] = (state.rounds[i] || 0) + 1
          delete state.values[i]
          delete state.results[i]
        }
        state.graded = false
        save()
        render()
        jump(root)
      }, 'button-primary'))
      const explanation = el('details')
      explanation.append(el('summary', '', '查看所有题的解法'))
      items.forEach((item,i) => explanation.append(el('p', '', (i+1) + '. ' + item.explanation)))
      root.append(explanation, el('h3', '', '开放题 · 自评，不计分'),
        el('p', 'written', state.note), el('p', '', guide))
      return
    }

    const form = el('form', 'exam-paper')
    root.append(el('p', '', '模拟数据，无需真实下单。六道客观题全对即通过。开放题请自行对照要点。'),
      el('p', 'note', '本次需答 ' + missed.length + ' 道客观题。答案只保存在本机。'), form)
    for (const i of missed) form.append(questionBlock(items[i], i, state.values))
    if (!state.attempts.length) {
      const written = el('label', 'question')
      const input = el('textarea', 'answer-text')
      input.required = true
      input.placeholder = '写下你的判断和理由'
      input.value = state.note
      input.oninput = () => {
        state.note = input.value
        input.setCustomValidity(input.value.trim() ? '' : '请写下判断依据')
        save()
      }
      written.append(el('strong', '', '开放题｜你的判断'), el('p', '', prompt), input)
      form.append(written)
    }
    const submit = el('button', 'button-primary', '提交并查看批改')
    form.append(submit)
    form.onsubmit = event => {
      event.preventDefault()
      if (state.graded) return
      for (const i of missed) {
        const value = state.values[i] ?? ''
        state.results[i] = {value, ok:grade(items[i], value)}
      }
      state.graded = true
      state.passed = items.every((_,i) => state.results[i].ok)
      state.attempts.push({at:Date.now(), rounds:{...state.rounds}, results:{...state.results}})
      save()
      render()
      onChange()
      jump(root)
    }
  }
  render()
  return root
}
