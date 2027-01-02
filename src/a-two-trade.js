import {format} from './story.js'
import {balance,decide,difference,finish,order,variants} from './a-ledger.js'

/** 两种买单，也可以先不买。下一次报价时只能卖掉原股或用余钱买，不能在同一路线上同时做两件事。
 * @typedef {{name?:string,price:number,shares:number,next:number,last:number[],pending?:boolean}} Offer
 * @param {{title:string,intro:string,prompt:string,first:string[],offers:Offer[],update:string,
 *   held:string[],waited:string[],holding:string,waiting:string,late:{stock:number,shares:number},
 *   news:string[],comment:(group:number,first:number,second:number)=>string}} data
 * @returns {import('./story-end.js').StoryModel} */
export function twoTrades(data) {
  const {title,intro,prompt,first,offers,update,held,waited,holding,waiting,late,news,comment} = data
  const start = 10000
  return {
    title,variants,steps:2,
    frame(group,path) {
      const [choice,second] = path
      const early = offers[choice]
      const options = [first,early ? held : waited]
      if (!path.length) return decide(path,options,balance(start,start,0,0),intro,prompt,pick=>{
        const offer = offers[pick]
        if (!offer) return null
        const {shares,price,name,pending} = offer
        return order('buy',shares,price,{name,pending})
      })

      const {name,next,last} = early ?? offers[late.stock]
      const shares = early?.shares ?? 0
      const cash = start-shares*(early?.price ?? 0)
      if (path.length===1) return decide(path,options,balance(start,cash,shares,next),
        update,early ? holding : waiting,pick=>pick ? null : early
          ? order('sell',shares,next,{name})
          : order('buy',late.shares,next,{name}))

      const change = second ? 0 : early ? -shares : late.shares
      const account = balance(start,cash-change*next,shares+change,last[group])
      const bought = early ? shares : change
      const label = name && /^\d/.test(name) ? ' '+name : name ?? ''
      const summary = bought
        ? '按 '+format(early?.price ?? next)+'买了'+label+' '+format(bought,'股')+
          (change<0 ? '，按 '+format(next)+'全部卖掉。' : '，没有卖掉。')+
          '最后'+difference(account.profit)+'。'
        : '没有买，也没有卖，最后不赚不亏。'
      return finish(group,path,options,account,news[group],summary,comment(group,choice,second))
    }
  }
}
