import {el,link,button,jump} from './dom.js'
import {db,save} from './store.js'
import {trials} from './trial-catalog.js'
import {records} from './trial-records.js'
import {remember,restore} from './window.js'

/**
 * @typedef {{id:string,market:import('./trial-records.js').Market,unit:'元'|'美元',
 * part:number,step:string,state:Record<string,any>,book:import('./trial-records.js').TrialBook,
 * papers:import('./trial-records.js').Papers,save:()=>boolean,redraw:()=>void}} TrialContext
 */

export function trialMap(difficulty) {
  const root = el('section','market-path trial-map')
  root.id = 'block-trial'
  root.append(el('h2','','自己试一次'),el('p','note','建议先学完共同基础和任一市场。已开放的节随时都能进，两条路线分开保存。'))
  for (const {id,title,sections,open} of trials) {
    const row = el('details',open.length ? 'entry ready' : 'entry')
    row.id = 'entry-trial-'+id
    row.setAttribute('name','chapter')
    const summary = el('summary')
    const copy = el('span','entry-copy')
    const market = db.trialMarket
    const book = db['trial/'+id]?.[market]?.v1
    const complete = book?.passed
    const status = !open.length ? '还没开放' : complete ? '本章过关' :
      book?.last ? '在读' : '开放 '+open.filter(Number.isInteger).length+' 节'
    copy.append(el('span','entry-name',title),el('small','',sections.length+' 节，'+status))
    summary.append(el('span','entry-id',id),copy,difficulty('综合'))
    const list = el('ol','entry-parts')
    const names = [...sections.map(t=>t.replaceAll('{元}',market==='U'?'美元':'元')),'章末小情景','小考']
    names.forEach((name,i)=>{
      const key = i<sections.length ? i+1 : i===sections.length ? 'story' : 'exam'
      if (typeof key==='string' && !open.includes(key)) return
      const item = el('li')
      item.append(open.includes(key) ? link('trial/'+id+'/'+key,name+(book?.sections?.[key]?.done?' · 已完成':' →')) :
        el('span','',name+'（还没开放）'))
      list.append(item)
    })
    row.append(summary,list)
    if (open.length) row.append(link('trial/'+id,'进入这一章 →','text-link'))
    root.append(row)
  }
  return root
}

export function trialResume() {
  const path = db.trialLast
  if (typeof path!=='string') return null
  const [route,id,step] = path.split('/')
  const chapter = trials.find(c=>c.id===id)
  if (route!=='trial'||!chapter?.open.some(key=>String(key)===step)) return null
  return {path,id,title:chapter.sections[Number(step)-1]?.replaceAll('{元}',db.trialMarket==='U'?'美元':'元') ?? (step==='story'?'章末小情景':'小考')}
}

const styles = new Map()
function stylesheet(css) {
  if (!styles.has(css)) {
    const sheet = el('link')
    sheet.rel = 'stylesheet'
    sheet.href = new URL(css,import.meta.url).href
    styles.set(css,new Promise((resolve,reject)=>{
      sheet.onload = resolve
      sheet.onerror = ()=>{styles.delete(css);sheet.remove();reject(Error('样式载入失败'))}
    }))
    document.head.append(sheet)
  }
  return styles.get(css)
}

export function trialPage(id,requested) {
  const chapter = trials.find(c=>c.id===id)
  const root = el('article','trial-page')
  const map = link('map/trial','回到自己试一次','text-link')
  if (!chapter?.open.length || (requested && !chapter.open.some(k=>String(k)===requested))) {
    root.append(el('p','','这里还没开放。'),map)
    return root
  }
  const path = 'trial/'+id
  const header = el('nav','trial-nav')
  const area = el('div','trial-body lab')
  const warning = el('p','note')
  warning.setAttribute('role','alert')
  root.append(header,warning,area)
  function persist() {
    const ok = save()
    warning.textContent = ok ? '' : '本机没能保存。请先复制草稿，离开后可能丢失。'
    return ok
  }
  function choose() {
    delete root.dataset.ready
    header.replaceChildren(map)
    const options = el('div','actions')
    for (const [market,label] of [['A','A 股'],['U','美股']]) {
      const pick = button(label,()=>{
        db.trialMarket = market
        persist()
        enter()
      })
      pick.dataset.route = market
      options.append(pick)
    }
    area.replaceChildren(el('h2','','这次走哪条路线？'),el('p','','只选一条就够了。换路线时，原来的记录会留下。'),options)
  }
  async function enter() {
    const market = db.trialMarket
    if (market!=='A' && market!=='U') return choose()
    const {book,papers} = records(db,market,id)
    const step = requested || (chapter.open.some(k=>String(k)===book.last) && book.last) || String(chapter.open[0])
    const target = path+'/'+step
    if (!requested) history.replaceState(null,'','#'+target)
    if (db.reviewTrip?.target!==target) {
      book.last = step
      db.trialLast = target
    }
    persist()
    const current = market==='A' ? 'A 股' : '美股'
    root.dataset.market = market==='A'?'cn':'us'
    root.dataset.palette = db.palette || root.dataset.market
    const change = button(current+' · 换路线',()=>{
      remember()
      choose()
      jump(area)
    },'text-link')
    header.replaceChildren(link('map/trial-'+id,id+' · 目录','text-link'),change)
    const part = Number(step)||0
    const title = chapter.sections[part-1]?.replaceAll('{元}',market==='A'?'元':'美元') ?? (step==='story'?'章末小情景':'小考')
    const heading = document.getElementById('window-title')
    queueMicrotask(()=>{
      if (!root.isConnected) return
      heading.textContent = title
      document.title = title+' · Kirito投资小课堂'
    })
    root.dataset.title = title
    root.dataset.step = step
    const state = book.sections[step] ??= {}
    area.replaceChildren(el('p','note','正在打开…'))
    const token = area.firstChild
    try {
      const [module] = await Promise.all([
        chapter.load(),stylesheet(chapter.css),'practice' in chapter && stylesheet(chapter.practice.css)
      ])
      if (!root.isConnected || token!==area.firstChild) return
      /** @type {TrialContext} */
      const ctx = {id,market,unit:market==='A'?'元':'美元',part,step,state,book,papers,save:persist,
        redraw:()=>{
          if (!root.isConnected || db.trialMarket!==market) return
          area.replaceChildren(module.render(ctx))
          jump(area)
        }}
      area.replaceChildren(module.render(ctx))
      root.dataset.ready = market
      restore(target+'/'+market)
    } catch (error) {
      if (!root.isConnected || token!==area.firstChild) return
      console.error(error)
      area.replaceChildren(el('p','','这一节没能打开，请检查网络后重试。'),button('重试',enter))
    }
  }
  enter()
  return root
}
