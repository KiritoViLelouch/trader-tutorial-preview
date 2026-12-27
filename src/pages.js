import {lessons, missions, stages} from './content.js'
import {el, link} from './dom.js'
import {db, record, save, passed} from './store.js'

export function courseMap(progress = false) {
  const root = el('section', 'stack')
  root.append(el('h1', '', progress ? '建设进度' : '课程地图'),
    el('p', 'lede', progress ? '已开放七课。其余阶段仍在编写。' : '随时选课。三道题全部答对即通过，阶段任务独立验收。'))
  const list = el('ol', 'map-list')
  for (const lesson of lessons) {
    const row = el('li', 'map-item')
    row.append(el('span', 'eyebrow', '0' + (lesson.id + 1)),
      link(lesson.id, lesson.title),
      el('small', '', stages[lesson.stage] + '　·　' +
        (progress ? '已开放' : passed(lesson.id) ? '✓ 已通过' : record(lesson.id).done.length + ' / 3 题')))
    list.append(row)
  }
  root.append(list)
  if (progress) root.append(el('p', '', '编写中 · 稳健投资后续内容'),
    el('p', '', '待编写 · 看懂公司、估值、图表与交易、风险管理、交易系统、心理与模拟实战。'))
  return root
}

export function glossary() {
  const root = el('section', 'stack')
  const input = el('input')
  input.type = 'search'
  input.placeholder = '输入词语或释义'
  input.setAttribute('aria-label', '搜索词汇')
  const entries = el('div', 'map-list')
  const feedback = el('p', 'note')
  feedback.setAttribute('role', 'status')
  const terms = lessons.map(l => ({title:l.term, text:l.definition, id:l.id}))
  terms.push(
    {title:'可投上限', text:'扣除已知账单和应急金之后，最多可考虑投入的金额。', id:0},
    {title:'盘口', text:'把等待成交的买卖报价与数量按价格排开的清单。', id:4},
    {title:'卖一与买一', text:'愿意卖出的最低价和愿意买入的最高价。', id:4},
    {title:'价差', text:'卖一价格减去买一价格。', id:4},
    {title:'市价单', text:'按当前能找到的报价依次成交，最终价格可能变化。', id:4},
    {title:'撮合', text:'把符合价格和数量条件的买卖委托配对成交。', id:4}
  )
  function search() {
    entries.replaceChildren()
    for (const entry of terms) {
      if (!(entry.title + entry.text).includes(input.value.trim())) continue
      const item = el('article', 'panel prose')
      item.append(link(entry.id, entry.title), el('p', '', entry.text))
      entries.append(item)
    }
    feedback.textContent = entries.childElementCount ? '找到 ' + entries.childElementCount + ' 个词条' : '没有匹配词条，请换个词试试。'
  }
  input.oninput = search
  search()
  root.append(el('h1', '', '词汇表'), input, feedback, entries)
  return root
}

export function desk() {
  const root = el('section', 'stack')
  root.append(el('h1', '', '学习档案'), el('p', '', '保存在本机浏览器。清除站点数据会清空记录。'))
  if (lessons[db.last]) root.append(link(db.last, '继续阅读 · ' + lessons[db.last].title))
  for (const lesson of lessons) {
    const row = record(lesson.id)
    if (row.note) root.append(el('article', 'panel', lesson.title + '　' + row.note))
  }
  root.append(el('h2', '', '答题记录'))
  if (!db.history.length) root.append(el('p', '', '尚未答题。打开课程后提交一道题，记录会出现在这里。'))
  for (const [id, part, ok, when] of [...db.history].reverse()) {
    if (!lessons[id]) continue
    const item = el('article', 'map-item')
    item.append(el('b', '', ok ? '✓ 通过' : '需复习'), link(id, lessons[id].title),
      el('small', '', '第 ' + part + ' 题　' + new Date(when).toLocaleString('zh-CN')))
    root.append(item)
  }
  return root
}

export function mission(stage) {
  const task = missions[stage]
  const data = db['gate' + stage] ??= {}
  const form = el('form', 'panel stack')
  const note = el('textarea')
  note.value = data.text || ''
  note.oninput = () => { data.text = note.value; save() }
  const check = el('input')
  check.type = 'checkbox'
  check.checked = Boolean(data.ok)
  const agree = el('label')
  agree.append(check, ' 自评 · ' + task.check)
  const answer = el('input')
  answer.type = 'number'
  answer.required = true
  const label = el('label', 'answer-line', '机器验算（元）')
  label.append(answer)
  const caption = el('label', '', '方案至少 20 字，不写身份信息')
  caption.append(note)
  const result = el('output', '', data.ok ? '✓ 已通过' : '通过本阶段每课后，完成自评和验算。')
  const submit = el('button', 'button-primary', '验收方案')
  form.append(el('h2', '', '阶段任务 · ' + task.title), el('p', '', task.scenario),
    el('p', '', task.rule), caption, agree, label, submit, result)
  form.onsubmit = event => {
    event.preventDefault()
    if (!lessons.every(l => l.stage !== stage || passed(l.id))) result.textContent = '请先完成本阶段课内题。浏览其他课程不受影响。'
    else if (!check.checked || note.value.trim().length < 20) result.textContent = '请写满 20 字并完成自评。'
    else if (answer.valueAsNumber !== task.answer) result.textContent = '验算未通过。' + task.feedback
    else {
      data.ok = true
      save()
      result.textContent = '✓ 验算通过。文字方案由你自评。'
    }
  }
  return form
}
