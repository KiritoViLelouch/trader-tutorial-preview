import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {cases,inputNumber,tomorrow,lastUnsafe} from './night-math.js'
import {nightBalance,nightCompare} from './night-visuals.js'

const usd=n=>money(n)+' 美元'
const orders=['拿着','先卖 2 股','卖光']
const directions=['高','低']
const later=['低开','高开']
const answers=['够用','还差']
const news={id:'U6',part:2,label:'回看指引中点'}
const moneyHelp={id:'U6',part:5,label:'回看卖款和余股'}

/** 一种能让账面减少超过承受额的价即可。若已没有这种开价，说明为什么。 */
function riskQuestion(price,shares,limit) {
  const high=lastUnsafe(price,shares,limit)
  const note='余股即使归零，最多减少 '+usd(shares*price)+'。'
  if (high==null) return choice('最坏算到余股归零，这一晚能超过你写的减少额吗？',
    ['不能，最多损失余股现值','能，原有股数都会跌到零'],0,note+'已卖回来的现金留在原处。')
  const why='用 '+shares+' 股乘每股少掉的钱。'+usd(high)+'或更低都能超过承受额。'
  return {...amount('写一个会超过承受额的开价','美元',high,
    '实留 '+shares+' 股 ×（'+usd(price)+' − 开价）要超过 '+usd(limit)+'，相等不算。填 0 或正数，最多两位小数。',why),
    accepts:raw=>inputNumber(raw,0,high)!=null}
}

/** @type {import('./story-end.js').StoryModel} */
export const nightsStory={
  title:'明早开盘时，账面总值够不够？',variants:['甲 · 4 股','乙 · 6 股'],chooseAtStart:true,steps:8,
  frame(group,path,initial=[]) {
    const [order,missed,next,direction,side,asked,other]=path
    const {name,held,price,needed,estimate,low,high}=cases[group]
    const start=held*price
    const limit=inputNumber(initial[0]??'',0,start)??0
    const log=[]
    const target=name+'要保留 '+usd(needed)+'的账面总值。'
    if (order==null) {
      const budget={...amount('最多能接受今晚账面减少多少？','美元',0,'填 0 到 '+usd(start)+'，最多两位小数。',
        '只能在零和这次的账面总值之间选，最多到分。'),accepts:raw=>inputNumber(raw,0,start)!=null}
      return {log,story:'试算 · '+held+' 股，每股 '+usd(price)+'。'+target+'不计税费。',work:[budget],checkWork:true,
        figure:()=>nightBalance({cash:0,shares:held,position:start,baseline:start}),
        prompt:'先填能承担的减少额，再决定怎么过夜。',choices:orders}
    }
    log.push('能承受减少 '+usd(limit)+'。'+orders[order]+'。')
    if (missed==null && !order) return {log,story:target+'拿着 '+held+' 股，没下卖单。',
      prompt:'收盘前没有卖款。',choices:['核对未下单记录'],replayOnly:[1]}
    if (missed==null) return {log,story:target+'做法已封好，卖款看实际成交。',
      prompt:'翻开哪种收盘前的回单？',choices:['按现价全部成交','到期一股没成']}
    const before=tomorrow(group,order,missed,null)
    const receipt=!order?'没下卖单，现金还是零。':missed?'卖单到期，没成交。':'实卖 '+before.sold+' 股，现金 '+usd(before.cash)+'。'
    log.push(receipt)
    const settled=()=>nightBalance(before)
    if (next==null) return {log,figure:settled,story:receipt+'过夜 '+before.shares+' 股。',
      prompt:'持股和现金分别记好了。',choices:['翻开下季公告','用想卖的股数重算现金'],
      gate:{correct:0,message:'只有真的成交才换到现金。公告也不能倒回去改变成交。',help:moneyHelp}}
    log.push('开公告时，过夜股数已经是 '+before.shares+' 股。')
    if (direction==null) return {log,story:'下季收入，事前均值 '+estimate+' 百万美元。指引 '+low+' 到 '+high+' 百万美元。',
      figure:compared=>nightCompare({label:'下季收入',unit:'百万美元',reference:estimate,referenceLabel:'事前均值',
        actualLabel:'指引中点',actual:compared?before.middle:null,range:[low,high],difference:compared?before.surprise:null}),
      prompt:'先求两端的平均数。和事前比，中点是高还是低？',choices:directions,
      gate:{correct:before.surprise>0?0:1,message:'（'+low+' ＋ '+high+'）÷ 2 ＝ '+before.middle+'。只和 '+estimate+' 比。',help:news}}
    log.push('指引中点比事前'+directions[direction]+' '+Math.abs(before.surprise)+' 百万美元。')
    if (side==null) return {log,figure:settled,story:target+'指引不会替你决定下一笔成交。',
      prompt:'先揭哪一种开盘？',choices:later}
    log.push('先看'+later[side]+'。')
    const first=tomorrow(group,order,missed,side)
    const label=x=>x.enough?'够用':'还差'
    const report=x=>'开 '+usd(x.price)+'，余股值 '+usd(x.position)+'，总值 '+usd(x.total)+'。'
    const correction=x=>'现金 '+usd(x.cash)+'加上余股市值 '+usd(x.position)+'，再对照 '+usd(needed)+'。刚好相等也够用。'
    if (asked==null) return {log,story:target+report(first),figure:()=>nightBalance(first),prompt:'这里说的“够用”只看账面总值。股票要先卖掉，等交收。明早能不能付账，还得查可提款余额和银行到账时间。',choices:answers,
      gate:{correct:first.enough?0:1,message:correction(first),help:moneyHelp}}
    log.push(report(first)+label(first)+'。')
    if (other==null) return {log,figure:()=>nightBalance(first),story:'仍用同一张回单，保持 '+before.shares+' 股过夜。',
      prompt:'再查另一种开盘。',choices:['换到'+later[1-side],'临时多卖一股'],
      gate:{correct:0,message:'昨天的回单已封好。不能看完开盘再改昨天的成交。',help:moneyHelp}}
    log.push('另看'+later[1-side]+'。')
    const second=tomorrow(group,order,missed,1-side)
    const dip=side?second:first
    const gap=dip.total-needed
    const lowResult='低开时，'+usd(dip.cash)+'加 '+usd(dip.position)+'，合计 '+usd(dip.total)+'。'+
      (gap===0?'刚好够。':gap>0?'还多 '+usd(gap)+'。':'还差 '+usd(-gap)+'。')
    return {log,step:8,reviewKey:String(Math.round(limit*100)),figure:()=>nightBalance(second),story:target+report(second)+'承受额 '+usd(limit)+'。',
      prompt:'核对另一次开盘和自己写下的承受额。',choices:[],checks:[
        choice('这次的账面总值呢？',answers,second.enough?0:1,correction(second)),
        choice('再看一个例子。两人都卖掉了 2 股。甲收到 80 美元，手里还剩 2 股，每股值 32 美元。甲需要 145 美元。乙收到 60 美元，手里还剩 4 股，每股值 25 美元。乙需要 154 美元。为什么只有乙的账面总值够？',
          ['卖出股数相同，保住的钱就一样','把卖款和余股市值相加，跟各自需要的钱比','乙的余股更值钱，只比余股市值就够了'],1,
          '把卖款和手里剩下的股票加在一起算。甲的账面总值是 80 ＋ 2 × 32 ＝ 144 美元，还差 1 美元。乙的账面总值是 60 ＋ 4 × 25 ＝ 160 美元，比需要的金额多 6 美元。两人手里剩下的股票都还没换成现金。'),
        riskQuestion(price,before.shares,limit)
      ],help:[moneyHelp,moneyHelp,moneyHelp],findings:[lowResult],
      conclusion:'甲乙各核对两种开盘，至少试一次卖单没成。拿着没下单不算这一次。'}
  }
}
