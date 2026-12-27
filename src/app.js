import {lessons, stages, missions} from './content.js'
import {el, button, link, disclosure, jump} from './dom.js'
import {mountReserve} from './labs.js'
import {orderLab, toolbox, scenario} from './tools.js'
import {quiz} from './quiz.js'
import {mission, desk, glossary, courseMap} from './pages.js'
import {record, db, passed, save} from './store.js'

function sourceNote() {
  const section = el('section', 'prose')
  const source = el('a', '', '上交所交易规则 · 3.3.5、3.3.6')
  source.href = 'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'
  section.append(el('h3', '', '真实市场有额外限制'),
    el('p', '', '这里用虚构的“份”来练计算。以上交所股票为例，市价单仅在连续竞价时段使用，还要填写保护限价，限定最高买价或最低卖价。'),
    source, el('p', 'note', '核实于 2026 年 12 月 27 日'))
  return section
}

/** @param {import('./content.js').Lesson} lesson */
function lessonPage(lesson) {
  const {id, lab, stage} = lesson
  const row = record(id)
  db.last = id
  save()
  const page = el('article', 'lesson-view')
  const header = el('header', 'lesson-hero')
  const meta = el('div', 'lesson-meta')
  const status = el('span')
  const shortcut = button('直接做题 ↓', () => jump(practice), 'shortcut')
  meta.append(status, shortcut, link(id === 0 ? 4 : 0, id === 0 ? '看盘口演示 →' : '回到资金课'))
  header.append(el('p', 'eyebrow', stages[stage] + '　/　第 ' + (id + 1) + ' 课　·　约 10 分钟'),
    el('h1', '', lesson.title), el('p', 'lesson-deck', lesson.scene), meta)

  const experiment = el('div')
  if (lab.kind === 'reserve') {
    mountReserve(experiment, row.reserve ?? {months:row.x}, state => {
      row.reserve = state
      row.x = state.months
      save()
    })
  } else if (lab.kind === 'book') {
    orderLab(experiment)
  } else {
    scenario(experiment, lesson, row, save)
  }

  const grid = el('div', 'lesson-grid')
  const main = el('div', 'lesson-main')
  const aside = el('aside', 'lesson-aside stack')
  const explanation = el('section', 'lesson-section prose')
  const next = el('div', 'actions')
  const practice = quiz(lesson, update)
  function update() {
    const done = passed(id)
    const upcoming = lessons[id + 1]
    status.textContent = done ? '✓ 本课已通过' : '已答对 ' + row.done.length + ' / 3 题'
    next.replaceChildren(el('b', '', done ? '✓ 本课通过' : '未通过也可以继续浏览'))
    if (upcoming) next.append(link(id + 1, '下一课 · ' + upcoming.title))
    next.append(link('map', '课程地图'))
  }
  update()
  explanation.append(el('h2', '', lab.kind === 'book' ? '先看对面，谁愿意卖？' : '先把条件分清'),
    el('p', '', lesson.why), el('h3', '', '逐步验算'), el('p', '', lesson.example))
  if (lesson.takeaway) explanation.append(el('p', 'callout', lesson.takeaway))
  if (lesson.prompt) {
    const prompt = el('label', 'stack', '自评练习 · ' + lesson.prompt)
    const note = el('textarea', 'notes')
    note.placeholder = '只存本机，不计入测验。请勿填写身份信息。'
    note.value = row.note || ''
    note.oninput = () => { row.note = note.value; save() }
    prompt.append(note)
    explanation.append(prompt)
  }

  const objective = el('div', 'panel')
  objective.append(el('h3', '', '学完能做到'), el('p', '', lesson.goal + '。'),
    el('h3', '', lesson.term), el('p', '', lesson.definition), link('words', '查词 →'))
  aside.append(objective)
  if (id > 0) {
    const old = lessons[id - 1].judgment[1]
    aside.append(disclosure('回忆一下 · ' + old.question, old.answer + '。' + old.explanation))
  }
  if (id > 2) {
    const earlier = lessons[id - 3]
    aside.append(disclosure('隔课复习 · 什么是' + earlier.term + '？', earlier.definition))
  }
  if (lab.kind === 'book') aside.append(sourceNote())

  main.append(explanation, practice, next)
  grid.append(main, aside)
  page.append(header, experiment, grid)
  if (missions[stage] && lessons[id+1]?.stage !== stage) page.append(mission(stage))
  return page
}

const main = document.querySelector('main')
function render() {
  const [route, sub] = (location.hash.slice(1) || '0').split('/')
  let page
  if (route === 'tools') page = toolbox(sub)
  else if (route === 'desk') page = desk()
  else if (route === 'words') page = glossary()
  else if (lessons[Number(route)]) page = lessonPage(lessons[Number(route)])
  else page = courseMap(route === 'progress')
  main.replaceChildren(page)
  document.title = page.querySelector('h1').textContent + ' · 留白投资课'
  document.querySelectorAll('.site-nav a').forEach(a => {
    if (a.getAttribute('href') === '#' + route) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  scrollTo(0, 0)
}

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault()
  jump(main)
})
window.addEventListener('hashchange', render)
render()
