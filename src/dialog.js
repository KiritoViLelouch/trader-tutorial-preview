import {button, el, link} from './dom.js'
import {money, svg} from './widgets.js'

// 用浏览器原生对话框管理焦点。确认之前不写入买卖数据。
function overlay(kind, title) {
  const dialog = el('dialog', 'overlay ' + kind)
  const box = el('div', 'pop-content')
  const heading = el('h2')
  heading.id = 'pop-title'
  heading.tabIndex = -1
  heading.autofocus = true
  const tag = {settlement:' RESULT',trade:' TRADE',alert:'Alert'}[kind]
  if (kind === 'alert') heading.append(el('span','en',tag),title)
  else heading.append(title,el('span','en',tag))
  dialog.setAttribute('aria-labelledby',heading.id)
  dialog.append(box)
  function dismiss() {
    window.removeEventListener('hashchange',dismiss)
    document.body.classList.remove('pop-up')
    dialog.close()
    dialog.remove()
  }
  dialog.oncancel = event => {
    event.preventDefault()
    dismiss()
  }
  function show() {
    document.body.append(dialog)
    document.body.classList.add('pop-up')
    dialog.showModal()
    window.addEventListener('hashchange',dismiss)
  }
  return {box,heading,show,dismiss}
}

/** 全站要确定的地方都用这一对。蓝圆圈是确定，红叉是取消。
 * @param {string} accept @param {()=>void} apply @param {string} refuse @param {()=>void} leave */
export function decide(accept,apply,refuse,leave) {
  const actions = el('div','order-actions')
  const yes = button('',apply,'place-order')
  const no = button('',leave,'skip-order')
  yes.append(el('i'),accept)
  no.append(el('i'),refuse)
  actions.append(yes,no)
  return actions
}

/** 做了就收不回来的事先问一句。关掉窗口等于取消。
 * @param {{title:string,text:string,accept:string,refuse?:string}} question @param {()=>void} apply */
export function ask({title,text,accept,refuse = '取消'},apply) {
  const {box,heading,show,dismiss} = overlay('alert',title)
  const card = el('section','al')
  card.append(heading,el('p','al-text',text),decide(accept,() => {
    dismiss()
    apply()
  },refuse,dismiss))
  box.append(card)
  show()
}

function stat(label,value,large = true) {
  const line = el('div','result-line')
  line.append(el('span','',label),el('strong',large ? 'u' : '',value))
  return line
}

/** @param {{total:number, missed:string[], seconds:number, chapter:string, scripted?:boolean}} result
 * @param {()=>void} again */
export function settlement({total,missed,seconds,chapter,scripted}, again) {
  const {box,heading,show,dismiss} = overlay('settlement','小考结算')
  const card = el('section','rs')
  const duration = (seconds >= 60 ? Math.floor(seconds/60) + ' 分 ' : '') + seconds%60 + ' 秒'
  const review = missed.length ? missed[0] + (missed.length > 1 ? ' 等 ' + missed.length + ' 题' : '') : '全部答对了'
  card.append(heading,stat('答对',(total-missed.length)+' / '+total),stat('本次用时',duration),
    stat(missed.length ? '要复习' : '结果',review,false))
  const actions = el('div','result-actions')
  function row(mark,label,target,style) {
    const control = typeof target === 'string' ? link(target,'',style) : button('',target,style)
    const disc = el('span','d',mark)
    disc.setAttribute('aria-hidden','true')
    control.append(disc,el('span','tx',label))
    actions.append(control)
  }
  const retryLabel = chapter==='F1' || scripted ? '错题换一题再做' : '错题换个数字再做'
  row('↻',missed.length ? retryLabel : '换一组题再试',() => {
    dismiss()
    again()
  },'r on')
  row('看',missed.length && scripted ? '看看错在哪里' : '看每题的解释',dismiss,'r show-answers')
  row('目','回到课程目录','chapter/'+chapter,'r')
  box.append(card,actions)
  show()
}

/**
 * @typedef {{side:'buy'|'sell', price?:number, quantity:number, unit?:string, piece?:string,
 *   name?:string, fee?:number, description?:string, plainLanguage?:boolean, pending?:boolean, both?:boolean, limit?:number}} Order
 */

const symbols = {
  yuan:'M4 3l6 7 6-7M10 10v8M5 11h10M5 14.5h10',
  dollar:'M10 1v18M15 5C12 2 5 3 5 7c0 4 10 2 10 6 0 4-7 5-11 1',
  stock:'M4 2h12v16H4zM7 13l3-4 2 2 2-4',
  tag:'M2 10L11 2h7v7l-9 9zM15 6a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
  time:'M18 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0M10 5v5l4 2'
}

function seal(kind) {
  const disc = el('span','d')
  disc.setAttribute('aria-hidden','true')
  const mark = svg('svg',{width:17,height:17,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor','stroke-width':2})
  mark.append(svg('path',{d:symbols[kind]}))
  disc.append(mark)
  return disc
}

// 原题锁定股数，确认页只核对数量，不引入另一套拨轮状态。
/** @param {Order} order @param {()=>void} apply @param {'lesson'|'story'} context */
export function confirmTrade(order, apply, context = 'lesson') {
  const {price,limit,quantity,unit = '元',piece = '股',name,fee = 0,description,pending} = order
  const buying = order.side === 'buy'
  const requested = pending && buying && price == null
  const verb = buying ? '买入' : '卖出'
  const {box,heading,show,dismiss} = overlay('trade',verb)
  const exercise = context === 'lesson' ? document.querySelector('#page .lab') : null
  const card = el('section','tr')
  const flow = el('div','order-flow')
  const arrow = el('i','','▶')
  arrow.setAttribute('aria-hidden','true')
  flow.append(el('span','',requested ? '买入条件' : '你给出'),arrow,
    el('span','',requested ? '你的委托' : pending ? '成交后得到' : '你得到'))
  const table = el('div','order-table')
  function cell(icon,label,value) {
    const item = el('div','order-line')
    const sign = seal(icon)
    const data = el('div')
    data.append(el('span','',label),el('strong','u',value))
    item.append(sign,data)
    return item
  }
  const cash = el('div')
  const shares = el('div')
  const value = n => order.both ? '各 ' + money(n) : money(n) + ' ' + unit
  const quote = price == null ? (limit == null ? '待成交' : value(limit)) : value(price)
  const total = price == null ? '按成交算' : value(quantity * price + (buying ? fee : -fee))
  cash.append(cell(unit === '美元' ? 'dollar' : 'yuan',fee ? '计费后现金' : pending && price != null ? '按报价估算' : '现金',total),
    cell('tag',fee ? '本次费用' : limit != null ? '每股限价' : '每' + piece + '价格',fee ? value(fee) : quote))
  shares.append(cell('stock',requested ? '想买' : name || (piece === '份' ? '小店的份额' : '股票'),
    (order.both ? '各 ' : '') + money(quantity,0) + ' ' + piece),
    cell(fee ? 'tag' : 'time',fee ? '每' + piece + '价格' : order.plainLanguage ? '这次操作' : '订单',fee ? quote : requested ? '尚未下单' : pending ? '等待成交' : '模拟买卖'))
  table.append(...(buying ? [cash,shares] : [shares,cash]))
  const label = el('div','order-units r on')
  const tag = seal('stock')
  const count = quantity
  label.append(tag,el('span','tx',requested ? '委托股数' : (order.both ? '每边' : '') + piece+'数'),el('span','u',String(count)))
  const digits = el('div','order-digits')
  digits.setAttribute('aria-hidden','true')
  String(count).padStart(4,'0').split('').forEach(d => digits.append(el('span','u',d)))
  const info = el('p','order-note','模拟数据 · ' + (description ?? '本次按题目给定的数量计算。'))
  const actions = decide(verb,() => {
    dismiss()
    apply()
    exercise?.dispatchEvent(new Event('tradeconfirmed'))
  },order.plainLanguage ? (buying ? '先不买' : '先不卖') : '先不下单',dismiss)
  card.append(heading,flow,table,label,digits,info,actions)
  box.append(card)
  show()
}
