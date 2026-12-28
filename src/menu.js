import {el, button, link, jump} from './dom.js'
import {db, snapshot} from './store.js'
import {blockName, openChapters, catalog, chaptersIn, findChapter, volumes, studyPath} from './catalog.js'
import {available} from './units.js'
import {storyPath, validPlace} from './progress.js'
import {accounts} from './accounts.js'
import {badge, profile, amount, refreshBar} from './hud.js'
import {iconRail, marketWindow} from './menu-icons.js'
import {aim, currentSky, chooseSky, sceneChanged, selection, homeTop} from './sky.js'
import {skies} from './daylight.js'
import {music, songs, levels, setMusic, chooseFile} from './music.js'

const menu = /** @type {HTMLDialogElement} */ (document.getElementById('menu'))
const frame = menu.querySelector('.menu-frame')
const panel = menu.querySelector('.menu-content')
const status = menu.querySelector('.menu-profile')
const toggle = /** @type {HTMLButtonElement} */ (document.querySelector('body > .mb'))
const close = /** @type {HTMLButtonElement} */ (menu.querySelector('.mb'))
const rail = menu.querySelector('.ics')
let section = -1
let zone = ''
let chapter = ''
let settings = 'sky'
let returnFocus
let lastHash
const groups = ['F','A','U']
const palette = {'':'跟随课程',cn:'红涨绿跌',us:'绿涨红跌'}

export function applyPalette() {
  const id = location.hash.split('/')[1] ?? ''
  document.body.dataset.palette = /^[AU]/.test(id)
    ? db.palette || (id.startsWith('A') ? 'cn' : 'us') : 'base'
  for (const view of document.querySelectorAll('[data-market]')) {
    if (view instanceof HTMLElement) view.dataset.palette = db.palette || view.dataset.market
  }
}

/** 菜单行保留原生链接、按钮的键盘和读屏行为。 */
function row(mark, title, action, active = false, note = '') {
  const item = typeof action === 'string' ? link(action,'','r') : button('',action ?? (() => {}),'r')
  if (!action && item instanceof HTMLButtonElement) item.disabled = true
  const sign = el('span','d',mark)
  sign.setAttribute('aria-hidden','true')
  const label = el('span','tx',title)
  if (note) label.append(el('small','',note))
  item.append(sign,label)
  item.setAttribute('aria-label',mark + '　' + title + (note ? '，' + note : ''))
  if (active) {
    item.classList.add('on')
    item.setAttribute('aria-current','true')
  }
  return item
}

function list(name,items,selected = 0,compact = false) {
  const col = el('div','col' + (compact ? ' parent-col' : ''))
  const pane = el('div','menu-list')
  pane.setAttribute('role','group')
  pane.setAttribute('aria-label',name)
  pane.append(...items)
  const index = Math.max(0,selected)
  const focus = items[index]
  if (focus) focus.dataset.anchor = 'true'
  col.append(pane)
  return col
}

function caption(title,description,back = null) {
  const card = el('div','menu-caption')
  const top = el('div','caption-title',title)
  const bottom = el('div','caption-detail')
  if (typeof description === 'string') bottom.append(el('span','',description))
  else bottom.append(description)
  if (back) bottom.append(button('上一层',back,'up'))
  card.append(top,bottom)
  panel.append(card)
}

function goBack() {
  if (chapter) chapter = ''
  else if (zone) zone = ''
  else if (settings === 'song') settings = 'sound'
  else if (settings !== 'sky') settings = 'sky'
  else section = -1
  paint(true)
}

function courses(columns) {
  const last = validPlace(db.lastRead) ? db.lastRead : {id:'F1',part:1}
  const current = zone || (last.id === 'compare' ? 'F' : last.id[0])
  const rows = groups.map((prefix,i) => row(['基','A','美'][i],blockName(prefix),() => {
    zone = prefix
    chapter = ''
    paint(true)
  },prefix === current))
  columns.append(list('板块',rows,groups.indexOf(current),!!zone))
  if (!zone) {
    const links = el('div','caption-links')
    links.append(link('map','课程地图'),link('compare','分岔口'))
    caption('课程 · ' + catalog.length + ' 章，已开放 ' + openChapters.length + ' 章',links)
    return
  }
  const contents = chaptersIn(zone)
  const active = chapter || (last.id.startsWith(zone) ? last.id : contents.find(c => available(c.id))?.id)
  const chapters = contents.map(c => {
    const open = available(c.id)
    const item = row(badge(c.id),c.title,open ? () => { chapter = c.id; paint(true) } : null,
      active === c.id,open ? '' : '准备中')
    item.dataset.chapter = c.id
    return item
  })
  columns.append(list('章节',chapters,contents.findIndex(c => c.id === active),!!chapter))
  if (!chapter) {
    caption(blockName(zone),link('map/'+zone,contents.length + ' 章 · 查看地图'),goBack)
    return
  }
  const entry = findChapter(chapter)
  const items = []
  let sectionNumber = 0
  for (const book of volumes(entry)) {
    if (!book.parts.length) {
      items.push(row('…',book.label+'准备中',null))
      continue
    }
    for (const part of book.parts) {
      const here = entry.id===last.id && part===last.part && !last.story && !last.exam
      items.push(row(String(++sectionNumber),entry.sections[part-1],studyPath(chapter,part),here))
    }
    const story = storyPath(book.key)
    if (story && chapter!=='A8') items.push(row('景',book.label+'章末小情景',story,last.id===chapter && last.story && book.parts.includes(last.part)))
    items.push(row('考',book.label+'小考','exam/'+book.key,location.hash==='#exam/'+book.key))
    if (chapter==='A8') items.push(row('景','三天演练',story,location.hash==='#'+story))
  }
  const selected = items.findIndex(item => item.classList.contains('on'))
  // 不是上次读的章时，第一节仍在视野内，下面多露出一节。
  columns.append(list('小节',items,selected < 0 ? 1 : selected))
  caption('第 ' + badge(chapter) + ' 章 ' + entry.title,link('chapter/'+chapter,blockName(zone) + '，' + entry.count + ' 节'),goBack)
}

function preferences(columns) {
  if (settings === 'palette') {
    const values = Object.keys(palette)
    const options = values.map((key,i) => row(['课','红','绿'][i],palette[key],() => {
      snapshot('palette',key)
      applyPalette()
      paint(true)
    },key === (db.palette || '')))
    columns.append(list('涨跌配色',options,values.indexOf(db.palette || '')))
    caption('涨跌配色','共同基础用实心和空心区分赚亏。',goBack)
    return
  }
  if (settings === 'sound') {
    const {on,level,song,own} = music()
    const names = Object.keys(levels)
    const options = [row('关','关掉',() => setMusic({on:false}),!on),
      ...names.map((name,i) => row(['小','中','大'][i],levels[name],() => setMusic({on:true,level:name}),on && name === level)),
      row('曲','换一首',() => { settings = 'song'; paint(true) },false,song === 'own' ? own : songs[song])]
    columns.append(list('背景音乐',options,on ? names.indexOf(level)+1 : 0))
    caption('背景音乐','读课时自动放轻，切走就停',goBack)
    return
  }
  if (settings === 'song') {
    const {song,own,note} = music()
    const names = Object.keys(songs)
    const options = names.map((name,i) => row(['古','幻'][i],songs[name],() => setMusic({on:true,song:name}),song === name))
    if (own) options.push(row('我',own,() => setMusic({on:true,song:'own'}),song === 'own'))
    options.push(row('选',own ? '换成别的文件' : '用我自己的音乐',chooseFile))
    columns.append(list('换一首',options,song === 'own' ? names.length : names.indexOf(song)))
    caption('换一首',note || '自己的歌只存本机，不上传',goBack)
    return
  }
  const values = Object.keys(skies)
  const options = values.map((key,i) => row(['时','昼','昏','夜'][i],skies[key],() => {
    chooseSky(key)
    paint(true)
  },key === selection()))
  // 音乐放在最上面。选中的天色对齐圆按钮时，它和配色都不会被挤出去。
  const {on,level} = music()
  options.unshift(row('音','背景音乐',() => { settings = 'sound'; paint(true) },false,on ? levels[level] : '关着'))
  options.push(row('色','涨跌配色',() => { settings = 'palette'; paint(true) },false,palette[db.palette || '']))
  columns.append(list('天色',options,values.indexOf(selection())+1))
  const note = el('div')
  note.append(el('p','','6 点白天，17 点黄昏，20 点晚上'),el('p','','仅供教学，不构成投资建议'))
  caption('现在是' + skies[currentSky()],note)
}

function accountList(columns) {
  const records = accounts(db)
  const items = records.map(({id,path,name,balance,embedded}) => {
    const {now,start,note,unit = '元'} = balance
    const change = Math.round((now-start)*100)/100
    const value = change === 0 ? '持平' : '盈亏 ' + (change > 0 ? '+' : '−') + amount(Math.abs(change)) + ' ' + unit
    const item = row(badge(id),name,path,location.hash === '#'+path,
      amount(now)+' '+unit+' · '+value+(note ? ' · ' + note : ''))
    if (embedded) item.dataset.embedded = 'true'
    return item
  })
  const plan = db.study?.['F8/4']?.art?.plan
  if (plan) items.unshift(row('记','我的交易计划',studyPath('F8',4),false,
    '晴天茶铺，100 元买 5 股。跌到 ' + plan.trigger + ' 元或更低时尝试卖完。' + plan.reason))
  if (!items.length) items.push(row('7','去第 7 章试一试',studyPath('F7',1)))
  columns.append(list('模拟账户',items))
  caption('模拟账户',records.length ? '各节单独计算，点一项回去练习。' : '还没有练过的账户。')
}

function tools(columns) {
  columns.append(list('工具',[
    row('利','复利计算器','tools/growth'),
    row('费','交易成本计算器','tools/fees'),
    row('盘','盘口模拟','tools/book')
  ],1))
  caption('工具',link('tools','打开工具箱'))
}

function centerColumns(focus) {
  // 锚点两侧留出可滚动的空间，首行、末行都能与圆按钮对齐。
  const panes = panel.querySelectorAll('.menu-list')
  for (const list of panes) {
    if (!(list instanceof HTMLElement)) continue
    const selected = list.querySelector('[data-anchor]')
    if (!(selected instanceof HTMLElement)) continue
    const half = list.clientHeight/2
    list.style.setProperty('--pad',Math.max(0,half-24) + 'px')
    list.scrollTop = selected.offsetTop + Math.min(selected.offsetHeight/2,half) - half
    if (list === panes[panes.length-1]) {
      list.dataset.origin = String(list.scrollTop)
      if (focus) {
        // 没读过的章从第一节开始，避免按回车时跳过开头。
        const first = chapter && !list.querySelector('.on') ? list.querySelector('a') : null
        if (first) first.focus()
        else selected.focus({preventScroll:true})
      }
    }
  }
  aim(130)
}

function paint(focus = false) {
  const buttons = rail.querySelectorAll('button')
  frame.setAttribute('data-section',String(section))
  buttons.forEach((b,i) => {
    b.classList.toggle('on',i === section)
    if (i) b.setAttribute('aria-pressed',String(i === section))
  })
  panel.replaceChildren()
  status.replaceChildren(profile())
  if (section < 1) {
    if (focus) buttons[2].focus({preventScroll:true})
    return
  }
  if (section === 1) {
    if (focus) status.querySelector('a').focus({preventScroll:true})
    return
  }
  const columns = el('div','columns')
  panel.append(columns)
  if (section === 2) courses(columns)
  if (section === 3) accountList(columns)
  if (section === 4) tools(columns)
  if (section === 5) preferences(columns)
  centerColumns(focus)
}

function hide() {
  if (!menu.open) return
  document.body.classList.remove('menu-open')
  toggle.setAttribute('aria-expanded','false')
  menu.close()
  if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true})
  sceneChanged()
}

function dismiss() {
  if (!menu.open) return
  hide()
  if (history.state?.menu) history.back()
}

// A4、U3 的小情景沿用末节网址，点账户时直接定位到这笔模拟买卖。
function focusCase() {
  const story = document.querySelector('#page .lesson > .vignette:not([hidden])')
  if (story) {
    jump(story)
    refreshBar()
  }
}

function visit(hash, embedded = false) {
  if (hash === location.hash || hash === '#0' && !location.hash) {
    dismiss()
    if (embedded) focusCase()
    return
  }
  if (embedded) window.addEventListener('hashchange',focusCase,{once:true})
  // 用目的地替换菜单的历史项。返回时直接回到原页。
  hide()
  history.replaceState(null,'',location.href)
  location.replace(hash)
}

// 回到首页就是回到最上面那一屏：人已经在首页，镜头飞回去；从别的页回来，直接从顶上开始。
function goHome() {
  if (location.hash && location.hash !== '#0') window.addEventListener('hashchange',() => homeTop(false),{once:true})
  else homeTop(true)
  visit('#0')
}

function select(index) {
  if (index === 0) return goHome()
  zone = chapter = ''
  settings = 'sky'
  section = index === section ? -1 : index
  paint(true)
}

export function openMenu(initial = -1, forward = false) {
  if (menu.open) return
  lastHash = location.hash
  returnFocus = document.activeElement
  if (!forward) history.pushState({menu:true},'',location.href)
  section = initial
  zone = chapter = ''
  settings = 'sky'
  document.body.classList.add('menu-open')
  toggle.setAttribute('aria-expanded','true')
  menu.showModal()
  marketWindow()
  paint(initial !== -1)
  sceneChanged()
}

export function bindMenu() {
  iconRail(rail,select)
  iconRail(document.querySelector('.shortcuts-rail'),index => openMenu(index),true)
  toggle.onclick = () => openMenu()
  document.getElementById('open-menu').onclick = () => openMenu()
  close.onclick = dismiss
  menu.addEventListener('cancel',event => {
    event.preventDefault()
    dismiss()
  })
  menu.addEventListener('click',event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.target instanceof Element ? event.target.closest('a') : null
    if (target?.hash) {
      event.preventDefault()
      visit(target.hash,target.dataset.embedded === 'true')
    }
  })
  menu.addEventListener('keydown',event => {
    if (!(event.target instanceof HTMLElement)) return
    const key = event.key
    const pane = event.target.closest('.ics,.menu-list')
    if (key === 'ArrowLeft' && pane?.matches('.menu-list')) {
      event.preventDefault()
      goBack()
      return
    }
    if (!pane || !['ArrowUp','ArrowDown','Home','End'].includes(key)) return
    const choices = Array.from(pane.querySelectorAll('a,button:not(:disabled)'))
    const index = choices.indexOf(event.target)
    const next = key === 'Home' ? 0 : key === 'End' ? choices.length-1 : index+(key === 'ArrowUp' ? -1 : 1)
    const choice = choices[next]
    if (choice instanceof HTMLElement) {
      event.preventDefault()
      choice.focus({preventScroll:true})
      if (pane.matches('.menu-list')) pane.scrollTop = choice.offsetTop + (choice.offsetHeight - pane.clientHeight)/2
    }
  })
  window.addEventListener('popstate',event => {
    if (menu.open && (!event.state?.menu || lastHash !== location.hash)) hide()
    else if (!menu.open && event.state?.menu) openMenu(-1,true)
  })
  if (history.state?.menu) history.replaceState(null,'',location.href)
  window.addEventListener('resize',() => { if (menu.open) centerColumns(false) })
  document.addEventListener('musicchange',() => {
    if (menu.open && section === 5) paint(panel.contains(document.activeElement))
  })
  document.addEventListener('skychange',() => {
    const title = panel.querySelector('.caption-title')
    if (section === 5 && settings === 'sky' && title) title.textContent = '现在是' + skies[currentSky()]
  })
}
