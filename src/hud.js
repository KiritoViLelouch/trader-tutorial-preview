import {trialResume} from './trial-frame.js'
import {isTrial} from './entry-math.js'
import {el, link} from './dom.js'
import {svg, money} from './widgets.js'
import {catalog, openChapters, findChapter, studyPath, volumeFor} from './catalog.js'
import {readingPath, validPlace} from './progress.js'
import {barStyle, lessonBalance, storyBalance, summary} from './accounts.js'
import {endings} from './ending.js'
import {db} from './store.js'

export function home() {
  const trial = trialResume()
  if (trial) {
    const next = document.getElementById('continue')
    next.setAttribute('href','#'+trial.path)
    next.querySelector('.d').textContent = trial.id
    next.querySelector('.tx').textContent = '接着学：'+trial.title
    return
  }
  const resume = validPlace(db.lastRead)
  const {id,part,story} = resume ? db.lastRead : {id:'F1',part:1}
  const book = volumeFor(id,part)
  const title = story && endings[book.key] ? endings[book.key].title :
    resume && db.lastRead.exam ? book.label+'小考' : findChapter(id).sections[part-1]
  const next = document.getElementById('continue')
  next.setAttribute('href','#' + (resume ? readingPath(db,id,part) : studyPath('F1',1)))
  next.querySelector('.d').textContent = badge(id)
  next.querySelector('.tx').textContent = resume ? '接着学：' + title : '从第 1 章开始'
}

export const badge = id => id === 'compare' ? '比' : id.replace(/^F/,'')
export const amount = n => money(n,Number.isInteger(n) ? 0 : 2)

/** 题目里没有账户或还没猜时保持满格，不能用左上角提前泄露题目结果。 */
export function refreshBar() {
  const [route,id,index] = location.hash.slice(1).split('/')
  const part = Number(index)
  const chapter = findChapter(id)
  const fallback = validPlace(db.lastRead) ? db.lastRead.id : 'F1'
  const current = chapter?.id ?? (route === 'compare' ? 'compare' : fallback)
  const label = route==='trial' ? '自己试一次' : current === 'compare' ? '分岔口' : '第 ' + badge(current) + ' 章'
  let account
  if (chapter && route === 'story') account = storyBalance(db,chapter.volumes ? id+'/'+index : id)
  if (chapter && route === 'learn' && document.querySelector('#page .lab:not([hidden])')) {
    const story = document.querySelector('#page .lesson > .vignette:not([hidden])')
    const pane = document.getElementById('page')
    const inStory = story && story.getBoundingClientRect().top < pane.getBoundingClientRect().top + pane.clientHeight / 2
    account = inStory ? storyBalance(db,id) : lessonBalance(db,id,part)
  }
  if (isTrial(id) && ['learn','chapter','exam'].includes(route)) account = lessonBalance(db,id,part)
  if (!account && route === 'learn' && id === 'A4') {
    // 猜题前只显示本题起点，不能把后面几天的价格带进来。
    const start = lessonBalance(db,id,part)?.start
    if (start != null) account = {start,now:start}
  }
  if (!Number.isFinite(account?.now) || !Number.isFinite(account.start) || account.start < 0) account = {start:1000,now:1000}
  const {now,start,day,floor,unit = route==='trial' && db.trialMarket==='U' ? '美元' : '元', note} = account
  const {ratio,tone} = barStyle(account)
  const bar = document.querySelector('.hp')
  const stamp = day != null ? '第 ' + day + ' 天' : label
  const digits = amount(now) + ' / ' + amount(start)
  const info = '练习账户，现在 ' + amount(now) + ' ' + unit + '，开始 ' + amount(start) + ' ' + unit +
    '，' + stamp + (note ? '，' + note : '') + (floor != null ? '，计划警戒线 ' + amount(floor) + ' ' + unit : '')
  if (bar.getAttribute('aria-label') === info) return
  bar.setAttribute('aria-label', info)
  bar.setAttribute('data-tone',tone)
  const cut = document.getElementById('hp-limit')
  cut.setAttribute('visibility',floor == null ? 'hidden' : 'visible')
  if (floor != null) cut.setAttribute('transform','translate(' + (79 + 223*floor/start) + ' 0)')
  const fill = bar.querySelector('.hpf')
  if (fill instanceof SVGElement) {
    // 第一个读数直接就位，别让满格账户从零开始涨。
    if (fill.style.transform) fill.classList.add('changing')
    fill.style.transform = 'translateX(' + (ratio ? 79 + 223*ratio : 60) + 'px)'
  }
  const width = Math.max(87,digits.length*8)
  const plate = document.getElementById('hp-plate')
  plate.setAttribute('width',String(width))
  plate.setAttribute('x',String(274-width))
  const number = document.getElementById('hp-amount')
  number.setAttribute('x',String(274-width/2))
  number.textContent = digits
  const period = document.getElementById('hp-day')
  period.textContent = route==='trial' ? '试一次' : stamp
  period.setAttribute('font-size',stamp.length > 5 ? '13' : '15')
}

function diagram(groups) {
  const title = groups.map(g => g.title + ' ' + g.done + ' / ' + g.count + ' 节').join('，')
  const chart = svg('svg',{viewBox:'0 0 270 262',role:'img','aria-label':title})
  const person = svg('g',{transform:'translate(135 124) scale(1.12)',color:'var(--ico)',opacity:'.85'})
  person.append(svg('path',{fill:'currentColor',d:'M0-39a9.500 10.500 0 1 1-.01 0zM-5-17h10c8 1 12 4 13 10l4 29c.6 4-4.600 5-5.600 1L11.500 1 10 24l-1.500 40c-.2 4-7 4-7.300 0L0 32l-1.200 32c-.3 4-7.100 4-7.300 0L-10 24-11.500 1l-4.900 22c-1 4-6.200 3-5.600-1l4-29c1-6 5-9 13-10z'}))
  chart.append(svg('ellipse',{cx:135,cy:128,rx:68,ry:96,fill:'none',stroke:'var(--ln)','stroke-width':1.5}),
    person,svg('ellipse',{cx:135,cy:203,rx:26,ry:4,fill:'var(--ln)',opacity:.6}))
  groups.forEach(({title,done,count},i) => {
    const left = i < 3
    const j = i%3
    const y = [70,128,186][j]
    const x = 135 + (left ? -68 : 68)*Math.sqrt(1-((y-128)/96)**2)
    const text = {x:left ? 0 : 270,'text-anchor':left ? 'start' : 'end',fill:'var(--ink)'}
    const top = [33,108,187][j]
    const split = title === '不选股也能投' ? ['不选股','也能投'] :
      title === '看懂一家公司' ? ['看懂','一家公司'] : [title.split('，')[0]]
    const fill = done === count ? 'var(--positive)' : done ? 'var(--am)' : 'var(--ico)'
    chart.append(svg('path',{d:'M'+x+' '+y+'l'+(left ? -16 : 16)+' -6',stroke:'var(--edge)'}),
      svg('circle',{cx:x,cy:y,r:11,fill:'var(--pan)',stroke:'var(--edge)','stroke-width':1.5}),
      svg('circle',{cx:x,cy:y,r:6.5,fill,stroke:'var(--pan)','stroke-width':1.5}))
    split.forEach((line,n) => chart.append(svg('text',{...text,y:top+n*20,'font-size':13.5},line)))
    chart.append(svg('text',{...text,y:top+30+(split.length-1)*20,'font-size':21,class:'u'},done+' / '+count))
  })
  return chart
}

export function profile() {
  const {groups,full,correct,questions} = summary(db)
  const panel = el('section','st')
  panel.setAttribute('aria-label','我的学习进度')
  const top = el('div','tp')
  const title = el('h2','','我 ')
  title.append(el('span','en','STATUS'))
  top.append(title,diagram(groups))
  const bottom = el('div','bt')
  function tally(label,n,total) {
    const pair = el('div','kv')
    pair.append(el('span','',label),el('span','u',n + ' / ' + total))
    const track = el('div','mt')
    const bar = el('b')
    bar.style.width = (total ? 100*n/total : 0) + '%'
    track.append(bar)
    bottom.append(pair,track)
  }
  tally('学完的章 · 已开放 ' + openChapters.length + ' 章',full,catalog.length)
  tally('小考答对 · 每章最近一次',correct,questions)
  const links = el('div','profile-links')
  links.append(link('desk','学习档案'),link('progress','建设进度'))
  bottom.append(links)
  panel.append(top,bottom)
  return panel
}
