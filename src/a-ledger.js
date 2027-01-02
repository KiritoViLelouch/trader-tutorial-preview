import {format} from './story.js'

export const variants = ['第一组','第二组']

// 这些情景的报价精确到分。现金、持股、债务只按走过的步骤重算。
export function balance(start,cash,shares,price,debt=0) {
  const now = (Math.round(cash*100) + shares*Math.round(price*100) - Math.round(debt*100))/100
  return {start,now,cash,shares,price,debt,profit:now-start}
}

export function difference(amount) {
  return amount===0 ? '一样多' : (amount>0 ? '多了 ' : '少了 ')+format(Math.abs(amount))
}

export function total({now,profit},baseline=' 1 万元') {
  return '最后一共有 '+format(now)+(profit ? '，比' : '，和')+baseline+difference(profit)+'。'
}

/** @param {'buy'|'sell'} side @param {number} quantity @param {number|undefined} price
 * @param {Partial<import('./dialog.js').Order>} [details] */
export function order(side,quantity,price,details={}) {
  return quantity ? {side,quantity,price,plainLanguage:true,...details} : null
}

function history(path,options) {
  return path.map((pick,i)=>options[i][pick])
}

/** @returns {import('./story-end.js').StoryFrame} */
export function decide(path,options,account,story,prompt,trade) {
  return {story,prompt,choices:options[path.length],log:history(path,options),account,order:trade}
}

/** @returns {import('./story-end.js').StoryFrame} */
export function finish(group,path,options,account,...lines) {
  return {
    story:lines.filter(Boolean).join('\n\n'),prompt:'换几个选择，再走一遍'+variants[1-group]+'。',
    choices:[],log:history(path,options),account,step:path.length,count:path.length
  }
}
