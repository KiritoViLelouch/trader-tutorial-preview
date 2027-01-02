import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {buyDecision,sellDecision} from './habit-math.js'
import {planSlip} from './plan-slip.js'

/** @typedef {{feeling:string,choice:string,end:number|null}} Decision */
/** @typedef {{side:'buy'|'sell',cash:number,buy:Decision,sell:Decision}} Pause */
const sides = /** @type {('buy'|'sell')[]} */ (['buy','sell'])
const actions = {
  照原价等:'等到 10 元或更低再买',
  按现价买:'现在花 12 元买一股',
  仍等:'等到 8 元或更低再卖',
  提前卖:'现在按 9 元卖掉'
}
const empty = ()=>({feeling:'',choice:'',end:null})

/** @type {import('./story.js').Lab} */
export function pauseOrder(state,save) {
  /** @type {Pause} */
  const start = {side:'buy',cash:12,buy:empty(),sell:empty()}
  return experiment(state,save,start,null,(s,change)=>{
    const {side,cash} = s
    const {feeling,choice,end} = s[side]
    const buy = side==='buy'
    const update = patch=>change({[side]:{...s[side],...patch}})
    const options = buy?['照原价等','按现价买']:['仍等','提前卖']
    const endings = buy?[14,9]:[11,7]
    const items = [
      switches('你准备买，还是手里已经有股票？',sides,side,v=>change({side:v}),v=>v==='buy'?'我准备买':'我准备卖'),
      planSlip({side,feeling,action:actions[choice],end,cash})
    ]
    if (!feeling) {
      const feelings = buy?['怕错过','想等等','都没有']:['怕再跌','想等等','都没有']
      items.push(switches('你现在有什么感觉？',feelings,feeling,v=>update({feeling:v})))
      return {items,result:buy?'现在每股要 12 元，比你打算出的 10 元贵。先选一种感受，接着才能选现在买还是等到 10 元。':'原来花 10 元买了 1 股，现在有人出 9 元。你有什么感受？'}
    }
    items.push(switches('你现在打算怎么做？',options,choice,v=>update({choice:v,end:null}),v=>actions[v]))
    if (!choice) return {items,result:buy?'你想买 1 股。如果现在不买，就只能等最后一次报价了。':'你原来打算等价格跌到 8 元或更低时再卖。现在有人出 9 元，你要提前卖吗？'}
    if (end==null) {
      items.push(row(action('reveal-end','看看最后一次报价',()=>update({end:endings[0]}),true)))
      const choiceNote = {
        照原价等:'你选了等，价格回到 10 元或更低才买。现在一股要 12 元，所以你先不买。',
        按现价买:'你选了现在花 12 元买，比原来定的上限高 2 元。看到股价上涨，怕错过就赶紧买，叫追涨。',
        仍等:'你选了等，价格跌到 8 元或更低才卖。这和原来的计划一样。',
        提前卖:'你选了现在按 9 元卖，没等到原来定的 8 元。看到股价下跌，怕再跌就赶紧卖，叫杀跌。'
      }
      return {items,result:choiceNote[choice]+'点「看看最后一次报价」，就知道结果了。'}
    }
    items.push(switches('换个最后的报价',endings,end,v=>update({end:v}),v=>'最后报价 '+v+' 元'))
    const changed = choice===options[1]
    if (buy) {
      items.push(switches('开始时有多少现金？',[12,0],cash,v=>change({cash:v}),v=>'现金 '+v+' 元'))
      const {fill,left,shares,total,decision} = buyDecision(cash,changed,end)
      const note = fill==null ? (cash?'没人愿意按 10 元或更低的价格卖':'钱不够，没买成，和主动等一等是两回事') : '按 '+fill+' 元买到 1 股'
      return {items,formula:note+'。剩下的现金 '+left+' ＋ '+shares+' 股 × '+end+' ＝ '+total+' 元。',
        result:'你写的最高买价是 10 元。这次'+decision+'，最后股票和现金共 '+total+' 元。'}
    }
    const {fill,held,net} = sellDecision(changed,end)
    const pnl = money(net,0,true)+' 元'
    const account = held ? '最后报价是 '+end+' 元。你还持有 1 股，按这个价算，比买入时多 '+money(net,0)+' 元。' :
      (changed?'你提前按 '+fill+' 元卖了。':'你按计划等到 '+fill+' 元就卖了。')+'买入花了 10 元，这笔亏了 '+money(Math.abs(net),0)+' 元。'
    return {items,formula:(held?'还没卖，先按最后一次报价算':'已经卖了，按实际卖价算')+'，（'+(fill ?? end)+' − 10）× 1 ＝ '+pnl+'。',
      result:'原计划是跌到 8 元或更低才卖。'+account}
  },s=>s[s.side].end!=null)
}
