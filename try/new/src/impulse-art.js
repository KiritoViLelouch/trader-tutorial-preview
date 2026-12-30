import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {buyDecision,sellDecision} from './habit-math.js'
import {actionGap} from './habits.js'
import {planSlip} from './plan-slip.js'

/** @typedef {{feeling:string,choice:string,end:number|null}} Decision */
/** @typedef {{side:'buy'|'sell',cash:number,buy:Decision,sell:Decision}} Pause */
const sides = /** @type {('buy'|'sell')[]} */ (['buy','sell'])
const empty = ()=>({feeling:'',choice:'',end:null})

/** @type {import('./story.js').Lab} */
export function pauseOrder(state,save) {
  /** @type {Pause} */
  const start = {side:'buy',cash:12,buy:empty(),sell:empty()}
  return experiment(state,save,start,actionGap,(s,change)=>{
    const {side,cash} = s
    const {feeling,choice,end} = s[side]
    const buy = side==='buy'
    const update = patch=>change({[side]:{...s[side],...patch}})
    const options = buy?['照原价等','按现价买']:['仍等','提前卖']
    const endings = buy?[14,9]:[11,7]
    const items = [
      switches('换个位置',sides,side,v=>change({side:v}),v=>v==='buy'?'买方':'卖方'),
      planSlip({side,feeling,action:choice,end,cash})
    ]
    if (!feeling) {
      const feelings = buy?['怕错过','想等等','都没有']:['怕再跌','想等等','都没有']
      items.push(switches('此刻感受',feelings,feeling,v=>update({feeling:v})))
      return {items,result:buy?'此刻只有 12 元这个卖价。你有什么感受？':'原来花 10 元买了 1 股，现在有人出 9 元。你有什么感受？'}
    }
    items.push(switches('现在怎么做',options,choice,v=>update({choice:v,end:null})))
    if (!choice) return {items,result:buy?'要买 1 股。再等就只剩末价这次机会，你怎么选？':'手里有 1 股，原价 10 元。到 8 元或以下才试卖，想提前吗？'}
    if (end==null) {
      items.push(row(action('reveal-end','看最后一笔',()=>update({end:endings[0]}),true)))
      return {items,result:buy?'只因急涨怕错过就赶着买，俗称追涨。先和原计划比。':'只因急跌害怕就慌忙卖，俗称杀跌。先和原计划比。'}
    }
    items.push(switches('最后一笔',endings,end,v=>update({end:v}),v=>'末价 '+v+' 元'))
    const changed = choice===options[1]
    if (buy) {
      items.push(switches('原有现金',[12,0],cash,v=>change({cash:v}),v=>'现金 '+v+' 元'))
      const {fill,left,shares,total,decision} = buyDecision(cash,changed,end)
      const note = fill==null ? (cash?'没有卖价低到 10 元':'现金不足，不能算主动等待') : '按 '+fill+' 元买到 1 股'
      return {items,formula:note+'。余现 '+left+' ＋ '+shares+' 股 × '+end+' ＝ '+total+' 元。',
        result:'你写的最高买价是 10 元。这次'+decision+'，最后股票和现金共 '+total+' 元。'}
    }
    const {fill,held,net} = sellDecision(changed,end)
    const pnl = money(net,0,true)+' 元'
    return {items,formula:(held?'按末价计账面':'按卖价算')+'，（'+(fill ?? end)+' − 10）× 1 ＝ '+pnl+'。',
      result:'计划到 8 元或以下才试卖。这次'+(changed?'提前卖了':'照计划等了')+'，最后'+
        (held?'还持有':'已卖出')+'，盈亏 '+pnl+'。'}
  },s=>s[s.side].end!=null)
}
