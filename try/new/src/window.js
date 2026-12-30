import {checked} from './entry-math.js'
import {el, link} from './dom.js'
import {ordinal, blockName} from './catalog.js'
import {db, saveWindow} from './store.js'
import {badge} from './hud.js'
import {endings} from './ending.js'

const pane = document.getElementById('page')
const footer = document.querySelector('.wf')
const name = document.getElementById('window-title')
const headings = {
  trial:['LESSON','自己试一次'], map:['COURSES','课程地图'], progress:['PROGRESS','建设进度'], tools:['TOOLS','工具箱'],
  desk:['STATUS','学习档案'], settings:['SETTINGS','涨跌配色'], compare:['LESSON','同一笔买卖，走两个市场']
}

export function showWindow(page,chapter,part,route,book) {
  const id = chapter?.id
  const old = page.querySelector('h1:not(.score)')
  if (old) old.remove()
  const chapterName = id === 'compare' ? '分岔口' : chapter ? '第 ' + badge(id) + ' 章 ' + chapter.title : ''
  let [kind,title] = headings[route] ?? headings.map
  let left = link('0','Kirito投资小课堂')
  /** @type {HTMLElement} */
  let right = link('map','课程地图','tag')
  if (chapter) {
    left = link('chapter/' + id, chapterName)
    if (route === 'learn' && chapter.sections[part-1]) {
      kind = 'LESSON'
      title = chapter.sections[part-1]
      right = el('span','tag','第 ' + ordinal(chapter,part) + ' 节，共 ' + chapter.count + ' 节')
    } else if (route === 'stage' && page.matches('.stage-check')) {
      kind = 'QUIZ'
      title = old.textContent
      right = link('exam/'+book.key,'做小考','tag')
    } else if (route === 'story' && id==='A8') {
      kind = 'STORY'
      title = chapter.task
      left = link('chapter/A8','A8 · '+checked)
      left.setAttribute('aria-label','回到'+chapterName+'，'+checked)
      right = link('exam/A8','回到小考','tag')
    } else if (route === 'story' && book && endings[book.key]) {
      kind = 'STORY'
      title = endings[book.key].title
      right = link('exam/'+book.key,'做小考','tag')
    } else if (route === 'exam' && book) {
      kind = 'QUIZ'
      title = '小考 · ' + (id === 'compare' ? '分岔口' : chapter.title) + (book.label ? ' · '+book.label : '')
    } else if (route === 'compare') {
      right = link('exam/compare','做小考','tag')
    } else {
      kind = 'CHAPTER'
      title = chapter.title
      left = link('map/'+id,blockName(id))
    }
  } else if (route === 'map') right = link('progress','建设进度','tag')
  document.querySelector('.wt .en').textContent = kind
  name.textContent = title
  document.title = title + ' · Kirito投资小课堂'
  if (db.reviewTrip) left = link(db.reviewTrip.from,'← 回到' + db.reviewTrip.label)
  footer.replaceChildren(left,right)
}

// 窗口按完整路由记忆。小情景与末节共享答题记录，但各自保留阅读位置。
let active = ''
let timer
history.scrollRestoration = 'manual'
function storePosition() {
  if (!active) return
  const expanded = Array.from(pane.querySelectorAll('details'), item => item.open)
  saveWindow(active, {top:pane.scrollTop,expanded})
}

function schedule() {
  clearTimeout(timer)
  timer = setTimeout(storePosition,160)
}
pane.addEventListener('scroll',schedule,{passive:true})
pane.addEventListener('toggle',schedule,true)
document.addEventListener('visibilitychange',() => { if (document.hidden) storePosition() })

export function remember() {
  clearTimeout(timer)
  storePosition()
  active = ''
}

export function restore(path) {
  active = path
  const saved = db.windows?.[path]
  if (saved && Array.isArray(saved.expanded)) {
    pane.querySelectorAll('details').forEach((item,i) => {
      if (typeof saved.expanded[i] === 'boolean') item.open = saved.expanded[i]
    })
  }
  pane.scrollTop = saved?.top ?? 0
  const top = pane.scrollTop
  if (saved?.top) document.fonts.ready.then(() => {
    if (active === path && Math.abs(pane.scrollTop-top) < 2) pane.scrollTop = saved.top
  })
}
