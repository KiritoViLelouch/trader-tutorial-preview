import {button, el, jump} from './dom.js'
import {db, record, save} from './store.js'

/** @param {number} id @param {number} value @param {number} answer */
export function diagnosis(id, value, answer) {
  if (answer * value < 0 || (answer === 0 && value < 0)) {
    return '方向 · 先判断是支出、收入还是缺口。'
  }
  if (answer && [0.01, 100, 10000, 0.0001].includes(Math.abs(value / answer))) {
    return '单位 · 看清题目要的是元、份数还是百分数。'
  }
  if (id === 0 && [9000, 12000, 15000, 16000, 18000, 19000, 21000].includes(value)) {
    return '选数 · 账单与备用金要分别扣，检查有没有把中间结果当成余额。'
  }
  if (id === 4 && [40, 60, 100, 300, 600, 800, 1300].includes(value)) {
    return '选数 · 别把委托量当成交量，也别用最后一档的价格算整笔。'
  }
  return '套公式 · 对照下面的代入步骤，从第一步核对。'
}

/** @param {import('./content.js').Lesson} lesson */
export function quiz(lesson, onChange) {
  const row = record(lesson.id)
  const section = el('section', 'lesson-section')
  section.id = 'quiz'
  section.append(el('h2', '', '自己试一次'),
    el('p', '', '模拟数据 · 三题分别批改。答对的保留，错题换一组条件再试。'))

  const banks = [lesson.guided, lesson.independent, lesson.judgment]
  const labels = ['跟着算', '独立计算', '做判断']
  function card(k) {
    const bank = banks[k - 1]
    const index = row.retry[k] || 0
    const item = bank[index % bank.length]
    const answer = item.answer
    const form = el('form', 'quiz-form')
    const field = el('fieldset', 'quiz-card')
    const legend = el('legend', '', k + '　' + labels[k - 1])
    const question = el('div', 'question', item.question)
    const result = el('output', 'quiz-feedback')
    result.setAttribute('aria-live', 'polite')
    field.append(legend, question)
    form.append(field)

    const reveal = (correct, text) => {
      result.dataset.state = correct ? 'correct' : 'wrong'
      result.textContent = text
      field.append(result)
    }
    if (row.done.includes(k)) {
      reveal(true, '✓ 已通过　' + (row.correct[k] || '已保留上次的正确记录。'))
      return form
    }

    let value = row.draft[k] ?? ''
    if ('other' in item) {
      const options = el('div', 'quiz-options')
      const alternatives = [item.answer, item.other]
      if ((lesson.id + index) % 2 === 0) alternatives.reverse()
      for (const option of alternatives) {
        const label = el('label', 'quiz-choice')
        const radio = el('input')
        radio.type = 'radio'
        radio.name = 'decision'
        radio.value = option
        radio.required = true
        radio.checked = value === option
        radio.onchange = () => {
          row.draft[k] = value = option
          save()
        }
        label.append(radio, el('span', '', option))
        options.append(label)
      }
      field.append(options)
    } else {
      const label = el('label', 'answer-line', '你的答案')
      const input = el('input')
      input.type = 'number'
      input.step = 'any'
      input.required = true
      input.value = value
      input.oninput = () => {
        row.draft[k] = value = input.value
        save()
      }
      label.append(input)
      field.append(el('p', '', lesson.rule), label)
    }

    const submit = el('button', 'button-primary', '核对答案')
    submit.type = 'submit'
    field.append(submit)
    function retry() {
      row.retry[k] = index + 1
      delete row.review[k]
      delete row.draft[k]
      save()
      const replacement = card(k)
      form.replaceWith(replacement)
      jump(replacement.querySelector('input'))
    }
    function wrong(message) {
      submit.remove()
      field.querySelectorAll('input').forEach(input => input.disabled = true)
      reveal(false, message)
      field.append(button('换题再试', retry))
    }
    if (row.review[k]) wrong(row.review[k])
    form.onsubmit = event => {
      event.preventDefault()
      if (row.review[k] || row.done.includes(k)) return
      const numeric = typeof answer === 'number'
      const ok = numeric ? Number(value) === answer : value === answer
      db.history.push([lesson.id, k, ok, Date.now(), value, index])
      if (ok) {
        row.done.push(k)
        row.correct[k] = answer + '。' + item.explanation
        const replacement = card(k)
        form.replaceWith(replacement)
        jump(replacement.querySelector('output'))
      } else {
        const cause = numeric
          ? diagnosis(lesson.id, Number(value), Number(answer))
          : '判断依据 · 再对照题目中的限制条件。'
        row.review[k] = cause + ' ' + item.explanation
        wrong(row.review[k])
        field.querySelector('button').focus()
      }
      save()
      onChange()
    }
    return form
  }

  for (const k of [1, 2, 3]) section.append(card(k))
  return section
}
