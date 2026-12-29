import {amount} from './tasks.js'
import {money} from './numbers.js'
import {gridCase} from './grid-math.js'
import {gridHoldings,gridValues} from './grid-visuals.js'

const firstMoves=['先卖一手','先买一手','今天不动']
const nextMoves=['反向补齐','留到收盘']
const help={id:'A31',part:3,label:'回看如何对账'}
const yuan=n=>money(n)+' 元'
const purse=account=>'现金 '+yuan(account.cash)+'，持有 '+account.shares+' 股，可卖 '+account.sellable+' 股。'
function lots({sellable,shares}) {
  return ()=>gridHoldings({old:sellable,fresh:shares-sellable})
}
const column=(cash,shares,value)=>[
  {label:'现金',value:yuan(cash)},{label:'余股',value:shares+' 股'},{label:'总值',value:yuan(value)}
]

/** @type {import('./story-end.js').StoryModel} */
export const gridStory={
  title:'第二笔要不要补？',steps:4,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path,initial,originals={}) {
    const log=[]
    const [first,second]=path
    const price=group?19:21
    if (!path.length) return {log,story:'模拟数据。4,000 元，200 股旧股。两次都有对手，每手 100 股，逐单扣第 2 节的费用。',
      figure:lots({shares:200,sellable:200}),prompt:'十点到了 '+price+' 元，怎么做？',choices:firstMoves,
      highlight:'两组都要走完。收盘价揭开后换决定，另记重试。'}
    const {ten,eleven,last,value,hold,diff}=gridCase(group,first,second)
    const trade=firstMoves[first]+'，'+price+' 元'
    log.push('十点'+trade+'。'+purse(ten))
    if (path.length===1) return {log,story:(ten.filled?'这笔扣费 '+yuan(ten.fee)+'。':'没有报单。')+purse(ten),
      figure:lots(ten),prompt:'十一点到了 20 元。这次呢？',choices:nextMoves}
    const decision=first===2&&!second?'没有第一笔可补，仍不动':nextMoves[second]
    log.push('十一点 20 元，'+decision+'。'+purse(eleven))
    if (path.length===2) return {log,story:decision+'。'+(eleven.filled?'这笔扣费 '+yuan(eleven.fee)+'。':'')+purse(eleven),
      figure:lots(eleven),prompt:'收盘时要跟原样拿着比，怎么比？',choices:['只比现金','把余股也算进来'],
      gate:{correct:1,message:'漏了手中 '+eleven.shares+' 股 × 收盘价，对面也漏了 200 股 × 收盘价。两边都重算。',help}}
    log.push('两边都按同一收盘价估余股。')
    const pin={key:'grid'+group,line:trade+'，十一点'+decision+'。'}
    const retry=originals[pin.key]&&originals[pin.key]!==pin.line?'重试。':''
    const tie='两边总值分别是 '+yuan(value)+'和 '+yuan(hold)+'。相差 '+money(diff,2,true)+' 元。'
    const figure=compared=>gridValues({quote:last,left:column(eleven.cash,eleven.shares,value),right:column(4000,200,hold),
      delta:compared?diff:undefined})
    const choices=['领先','一样','落后']
    const correct=1-Math.sign(diff)
    if (path.length===3) return {log,pin,story:retry+'收盘价 '+last+' 元。只估值，不把股票卖掉。',figure,
      prompt:'这本账跟原样拿着比呢？',choices,gate:{correct,message:tie,help}}
    log.push('收盘 '+last+' 元，'+choices[correct]+'。')
    return {log,pin,choices:[],figure,story:retry+'起初有 200 股旧股和 4,000 元。'+pin.line,
      prompt:'分清十点和十一点，再核对收盘的差。',
      checks:[
        amount('十点决定后持有','股',ten.shares,'原有股数加买入、减卖出，填整数。','算到第一步为止。'+purse(ten)),
        amount('十一点决定后还可卖','股',eleven.sellable,'原有旧股减去今天已卖的股数，填整数。','今天买的都不能卖。'+purse(eleven)),
        amount('收盘比原样拿着多','元',diff,'左边总值减右边总值，少填负数，相同填 0。保留到分。',tie)
      ],help:[{id:'A31',part:1,label:'回看旧股'},help],findings:[tie],
      passedText:'这一组已对清。换另一组再看，只做一边时股数还原了吗？'}
  }
}
