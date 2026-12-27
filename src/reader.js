import {el, link, disclosure, jump} from './dom.js'
import {db, save, snapshot} from './store.js'
import {chapterPage, contents, historyPage} from './outline.js'
import {mapPage} from './atlas.js'
import {findChapter, numberFor, studyPath} from './catalog.js'
import {progress, oldPath, restoreTools, validPlace} from './progress.js'
import {units, available, partsOf} from './units.js'
import {exam, predict, independent} from './assessment.js'
import {practice} from './practice.js'
import {radioOptions} from './widgets.js'
import {portfolio, averaging} from './portfolio.js'
import {limitOrder} from './limit.js'
import {depth, stopDemo} from './execution.js'
import {toolbox} from './workshop.js'

const main = document.querySelector('main')
const nav = document.querySelector('.site-nav')

function applyPalette(id = '') {
  document.body.dataset.palette = /^[AU]/.test(id)
    ? db.palette || (id.startsWith('A') ? 'cn' : 'us') : 'base'
}

function settings() {
  const page = el('section','narrow')
  page.append(el('h1','','涨跌配色'),
    el('p','lead','共同基础用实心和空心区分赚亏。默认 A 股红涨绿跌，美股绿涨红跌。改配色只影响这两个板块。'),
    radioOptions('palette',[
      {value:'',label:'跟随课程'},
      {value:'us',label:'绿涨红跌'},
      {value:'cn',label:'红涨绿跌'}
    ],{letters:false,value:db.palette || '',onChange:value => {
      snapshot('palette',value)
      applyPalette()
    }}),link('0','返回学习 →','text-link'))
  return page
}

/** @param {import('./story.js').Section} lesson
 * @param {import('./progress.js').SectionProgress} record */
function activity(lesson, record) {
  const spec = lesson.activity
  if (spec === 'portfolio') return portfolio(db['position-base'] ??= {}, save)
  if (spec === 'averaging') return averaging(db['position-base'] ??= {}, save)
  if (spec === 'limit') return limitOrder(db['chart-base'] ??= {}, save)
  if (spec === 'depth') return depth()
  if (spec === 'stop') return stopDemo()
  return practice(spec, record, save)
}

/** @param {import('./catalog.js').Chapter} chapter @param {number} part */
function readSection(chapter, part) {
  const {id, count} = chapter
  const unit = units[id]
  const lesson = unit.parts[part]
  const record = progress(db,id,part)
  db.lastRead = {id,part}
  save()
  const page = el('article','lesson')
  const intro = el('div','lesson-start')
  const first = partsOf(id)[0] === part
  const body = el('div')
  const qualifier = count === 1 ? '模拟数据' : '第 ' + part + ' / ' + count + ' 节 · 模拟数据'
  const meta = el('div','line-heading eyebrow')
  meta.append(el('span','',qualifier),link('exam/' + id,'直接做题 →'))
  body.append(meta,el('h1','',lesson.question),el('p','lead',lesson.scene))
  if (first) {
    const recall = el('details','recall')
    recall.append(el('summary','','先回想一下'),predict(unit.recall,'recall',record,'recall'))
    body.append(recall)
  }
  body.append(el('p','eyebrow guess-label','先猜一猜'), predict(lesson.guess,'guess',record),
    el('p','instruction',lesson.action))
  intro.append(body,contents(chapter,part))
  page.append(intro)
  const lab = el('div','lab')
  if (['depth','stop'].includes(String(lesson.activity))) lab.classList.add('measure')
  lab.append(activity(lesson, record))
  page.append(lab)
  const text = el('div','measure after')
  if (lesson.assumption) text.append(el('p','note',lesson.assumption))
  text.append(el('p','why',lesson.why))
  if (lesson.terms) {
    const words = el('details','terms')
    words.append(el('summary','','再看一眼这些词'))
    for (const [name,meaning] of Object.entries(lesson.terms)) {
      const line = el('p')
      line.append(el('strong','',name + '　'), meaning)
      words.append(line)
    }
    text.append(words)
  }
  if (lesson.review) {
    const {id,part,label} = lesson.review
    text.append(link(studyPath(id,part),label + ' →','text-link'))
  }
  text.append(independent(lesson.exercise,record))
  const next = partsOf(id).find(n => n > part)
  text.append(next ? link(studyPath(id,next),'下一节 · ' + chapter.sections[next-1] + ' →','button-primary full') :
    link('exam/' + id, '做小考 →','button-primary full'))
  const footer = el('nav','shortcuts')
  if (unit.parts[part-1]) footer.append(link(studyPath(id,part-1),'← 上一节'))
  footer.append(link('chapter/' + id,'小节目录'),link('map','课程地图'))
  text.append(footer)
  page.append(text)
  return page
}

function destination() {
  const [route,sub] = location.hash.slice(1).split('/')
  const old = oldPath(route,sub)
  if (old) {
    history.replaceState(null,'','#' + old)
    return old
  }
  if (!route || route === '0') {
    if (validPlace(db.lastRead) && units[db.lastRead.id]?.parts[db.lastRead.part]) {
      return studyPath(db.lastRead.id,db.lastRead.part)
    }
    return studyPath('F2',1)
  }
  return location.hash.slice(1)
}

function render() {
  const [route, sub, number] = destination().split('/')
  const id = route === 'compare' ? 'compare' : sub
  const chapter = available(id) ? findChapter(id) : null
  const part = route === 'compare' ? 1 : Number(number)
  const reading = route === 'learn' || route === 'compare'
  applyPalette(chapter?.id)
  let page
  if (chapter && reading && Number.isInteger(part) && units[id].parts[part]) page = readSection(chapter,part)
  else if (chapter && route === 'exam') page = exam(chapter)
  else if (chapter) page = chapterPage(chapter)
  else if (route === 'tools') page = toolbox(sub)
  else if (route === 'desk') page = historyPage()
  else if (route === 'settings') page = settings()
  else page = mapPage(route === 'progress')
  main.replaceChildren(page)
  const back = chapter && route !== 'chapter'
    ? link('chapter/' + id,(id === 'compare' ? '分岔口' : numberFor(id) + ' ' + chapter.title),'back')
    : route === 'map' || route === 'progress' ? link('0','留白投资课','brand') : link('map','课程地图','back')
  const right = el('div','nav-links')
  if (chapter && route !== 'chapter') right.append(link('map','课程地图'))
  else right.append(link('desk','学习档案'))
  right.append(link('tools','工具箱','wide-nav'),link('settings','设置','wide-nav'))
  nav.replaceChildren(back,right)
  document.title = page.querySelector('h1').textContent + ' · 留白投资课'
  main.focus({preventScroll:true})
  scrollTo(0,0)
  if (route === 'map' || route === 'progress') {
    const target = document.getElementById('block-' + sub)
    if (target) jump(target)
  }
}

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault()
  jump(main)
})
restoreTools(db)
window.addEventListener('hashchange',render)
render()
