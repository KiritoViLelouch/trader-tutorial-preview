import {amount,choice} from './tasks.js'
import {money,whole} from './numbers.js'
import {storyRun} from './rules-math.js'
import {rulesReceipt} from './rules-visuals.js'

const budgets=[1100,1120]
const exits=['次日开盘卖','次日收盘卖']
const help=(part,label)=>({id:'A30',part,label})
const status=row=>row.kind==='blocked'?'未报':row.kind==='N'?'已报未成':'成交'
const change=row=>money(row.net,0,true)+' 元'
const yuan=n=>whole(n)+' 元'

/** 同一选择用在两笔，锁定后才显示回执。错加收益只提示，不改余额。
 * @type {import('./story-end.js').StoryModel} */
export const rulesStory={
  title:'昨天定的单，今天还照走吗？',steps:4,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const [funds,late,close]=path
    const log=[]
    if (!path.length) return {log,story:'现金 2,000 元。两次各从昨收 10 元开始，十点都到 11 元。每次只报 100 股。每笔成交扣 5 元。',
      prompt:'先把全部股款和买卖两笔费用都留出来。',choices:['预留 1,100 元','预留 1,120 元'],
      highlight:'两次用同一张单，余额接着算。两组的末款都要核对。'}
    const budget=budgets[funds]
    log.push('每次预留 '+yuan(budget)+'。')
    if (path.length===1) return {log,story:'这时离收盘还早。你要先把这两次会照做的报单条件写清楚。',
      prompt:'什么时候决定？',choices:['十点碰顶就报','等收盘确认却填十点成交'],
      gate:{correct:0,message:'十点看不到收盘。两笔都没发单，没扣费，仍有 2,000 元。回到十点重选。',help:help(1,'回看时点')}}
    const live=!late&&budget>=1110
    log.push(live?'十点碰顶就报，预算够。':'未报，现金不变。')
    if(path.length===2) return {log,story:live?'股款和两笔费用合计 1,110 元。现在还不知道会不会成交。':
      '股款 1,100 元，来回费用 10 元。预算不够，这两次都不报。仍可先写一条退出规则。',
      prompt:'先定好，买到以后什么时候卖？',choices:exits}
    const run=storyRun(group,budget,late,close)
    const [first,second]=run.rows
    log.push(exits[close]+'。两次都用这个时点。')
    const describe=row=>status(row)+(row.shares?'，11 元买 100 股，'+money(row.price)+' 元卖清':'')
    const figure=()=>rulesReceipt({title:exits[close]+' · 两张回执',fields:[
      {label:'第 1 次',value:describe(first)},{label:'第 2 次',value:describe(second)}
    ]})
    if (path.length===3) {
      const message=!live?'没有发单，也没有排队回执。':group?'两次都成交了，没有第三笔可补。':
        '第二次零股，不能把（12 − 11）× 100 ＝ 100 元添到账上。'
      return {log,story:live&&!group?'第二次没买到。次日开盘和收盘都是 12 元。':'每一笔都以实际回单为准。',
        figure,prompt:'日记怎么记？',choices:second.shares?['只记回单','连没买到的涨幅也加']:['只记回单','连没买到的涨幅也加','卖出第二批股票'],
        gate:{correct:0,message:message+'实际余额不变。',rejected:{2:'第二次可卖 0 股。没有卖单，也不再扣费。'},help:help(3,'回看成交股数')}}
    }
    const both=status(first)+'、'+status(second)
    log.push('只记回单。'+both+'。')
    const firstAmount=change(first),secondAmount=change(second)
    const answer=live?group?2:1:0
    return {log,choices:[],story:'原有 2,000 元，买卖各扣 5 元。没有成交就不收费用。',figure,
      prompt:'核对两次的实际记录。',
      checks:[
        choice('依次怎么记？',['都未报','成交、已报未成','两次成交'],answer,'对应的回单是'+both+'。'),
        amount('最后的现金','元',run.balance,'每次价差乘实买股数，再减两笔费用。把两次变化加回原钱，填整元。','两次的净变化是 '+firstAmount+'和 '+secondAmount+'，最后剩 '+yuan(run.balance)+'。')
      ],help:[help(3,'回看未成'),help(4,'回看扣费')],
      findings:['第 1 次 '+firstAmount+'，第 2 次 '+secondAmount+'，余额 '+yuan(run.balance)+'。'],
      passedText:'这组已核对。两组都做过，再看同一张单两次留下多少钱。'}
  }
}
