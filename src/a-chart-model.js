import {holding} from './investment-math.js'
import {format} from './story.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */

export const variants = ['第一组','第二组']
export const another = group => '换几个选择，再走一遍'+variants[1-group]+'。'

/** 先按每股分数计算，再把整笔金额换回元。 */
export const value = (price,shares) => Math.round(price*100)*shares/100

export function balance(start,cash,shares,price) {
  const account = holding(start,cash,shares,price)
  return {...account,now:account.total}
}

export function result(profit) {
  return profit===0 ? '不赚不亏' : (profit>0 ? '赚了 ' : '亏了 ')+format(Math.abs(profit))
}

/** @typedef {{
 *   title:string, opening:string, prompt:string, first:string[], price:number, sizes:number[],
 *   change:string, quote:number, sellPrompt:string, sell:string[],
 *   waitPrompt?:string, wait?:string[], later?:number, latePrice?:number, limit?:number, filled?:boolean[],
 *   when:string, news:string[], close:number[], note:(first:number,second:number,group:number)=>string,
 *   stop?:number
 * }} Chart
 */

/** 两次选择。第一次可以留着现金，第二次只能卖已有的股，或用手里的钱买。
 * 等缺口的限价单单独确认，是否成交和最后的价格都只在结局读取。
 * @param {Chart} plan @returns {StoryModel} */
export function chartStory(plan) {
  const {title,opening,prompt,first,price,sizes,change,quote,sellPrompt,sell,waitPrompt,wait,
    later,latePrice,limit,filled,when,news,close,note,stop} = plan
  const start = 10000
  return {
    title,variants,steps:2,
    frame(group,path) {
      if (!path.length) return {
        story:opening,prompt,choices:first,log:[],account:balance(start,start,0,price),
        order:i=>sizes[i] ? {side:'buy',price,quantity:sizes[i],plainLanguage:true} : null
      }
      const [a,b] = path
      const bought = sizes[a]
      const paid = value(price,bought)
      const choices = bought ? sell : wait
      const log = [first[a]]
      if (path.length===1) {
        const account = balance(start,start-paid,bought,bought ? quote : latePrice ?? quote)
        const loss = stop==null ? '' : '你算好的最多亏 '+format(paid-value(stop,bought))+
          '，现在真的亏了 '+format(-account.profit)+'。'
        return {
          story:change,prompt:loss || (bought ? sellPrompt : waitPrompt),choices,log,account,
          order:i=>{
            if (i!==0) return null
            if (bought) return {side:'sell',quantity:bought,price:quote,plainLanguage:true}
            if (limit!=null) return {side:'buy',quantity:later,limit,pending:true,plainLanguage:true}
            return {side:'buy',quantity:later,price:latePrice ?? quote,plainLanguage:true}
          }
        }
      }
      log.push(choices[b])
      const sold = bought && b===0 ? bought : 0
      const added = !bought && b===0 && (!filled || filled[group]) ? later : 0
      const entry = bought ? price : limit ?? latePrice ?? quote
      const cash = start-paid+value(quote,sold)-value(entry,added)
      const account = balance(start,cash,bought-sold+added,close[group])
      const summary = !bought && !added ? '你手里还是 1 万元。' :
        '你按 '+format(entry)+'买了 '+format(bought+added,'股')+'，'+
        (sold ? '按 '+format(quote)+'全部卖掉' : '一直拿着')+'，最后'+result(account.profit)+'。'
      return {
        story:[when+news[group],summary,note(a,b,group)].join('\n\n'),
        prompt:another(group),choices:[],log,account
      }
    }
  }
}
