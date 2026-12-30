import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {fundTrial} from './access-math.js'

const yuan = n=>money(n/100,Number.isInteger(n/100)?0:2)+' 元'
const useHelp = {id:'U1',part:1,label:'回看购汇用途'}
const fundHelp = {id:'U1',part:3,label:'回看两张价签'}
const fxHelp = {id:'U1',part:4,label:'回看折算'}
const hint = '各按 100 份。甲多付＝（1.10 − 1）× 份数。乙差额＝2.20 × 份数 − 210。填整数元。'

/** @type {import('./story-end.js').StoryModel} */
export const accessStory = {
  title:'这笔钱多花在哪儿？',variants:['甲 · 110 元','乙 · 210 元'],steps:4,
  frame(index,path) {
    const {start,nav,ask,cost,shortage,bought,cash,held,value,profit} = fundTrial(index,path)
    const account = {start:start/100,now:value/100,note:'试算，人民币现金加基金市值'}
    const log = []
    const first = (index?'乙':'甲')+'是境内个人，手里只有人民币 '+yuan(start)+'。想投美股，本例不计费。'
    if (!path.length) return {account,log,story:first,prompt:'先走哪条路？',
      choices:['用个人便利化购汇款直买境外股票','查境内基金合同']}
    const stopped = path[0]===0
    const use = stopped ? '这笔境内购汇款不能用来直买境外股票，停止。'+yuan(start)+'原款未动。' :
      '合同确认，这只境内合规的场内基金通过合格境内机构投资者渠道投美股。净值已折成人民币。'
    log.push(use)
    if (!stopped) {
      if (path.length===1) return {account,log,
        story:use+'同一时点每份净值 '+yuan(nav)+'，卖家只肯按 '+yuan(ask)+'卖。手里有 '+yuan(start)+'。',
        prompt:'试买 100 份，愿意出多少？',choices:['照开价买','最多出净值']}
      const order = path[1]===1 ? '出价低于唯一卖价，没成交。' :
        '按开价要 '+yuan(cost)+'。'+(shortage ? '还差 '+yuan(shortage)+'，整单没有发出。':'买到 100 份。')
      log.push(order)
      if (path.length===2) return {account,log,story:order+'次日成交价恰好回到每份净值 '+yuan(nav)+'，有买家也有卖家。',
        prompt:bought?'这 100 份，卖掉还是留着？':'今天要按净值买 100 份吗？',
        choices:bought?['全部卖掉','继续拿着']:['按净值买 100 份','不买']}
      log.push(path[2]===0?(bought?'全部卖回 '+yuan(nav*100)+'。':'按净值买到 100 份。'):bought?'继续拿着 100 份。':'没买，现金没动。')
    }
    const balances = '现金 '+yuan(cash)+'，持有 '+held+' 份，合计 '+yuan(value)+'。'
    if (path.length===(stopped?1:3)) return {account,log,step:4,
      story:stopped?use:log[2]+balances,
      prompt:stopped?'把金额缩小能再试同一用途吗？':'账上已经用人民币显示，还乘一次美元汇率吗？',
      choices:stopped?['可以','不能']:['再乘一次','不乘'],
      gate:{correct:1,help:stopped?useHelp:fxHelp,message:stopped?'金额变小，用途没变。原款不动，请重选。':'那会重复折算，保留原账，请重选。'}}
    log.push(stopped?'金额缩小也不改变用途限制。':'净值已是人民币，不重复折算。')
    const end = '总盈亏＝现金＋份数 × 次日净值 − 起始现金＝'+money(profit/100,0,true)+' 元。'
    return {account,log,step:4,choices:[],story:balances+end,
      prompt:'再对一张基金小票。甲净值 1 元，开价 1.10 元。乙开价 2.20 元，手里有 210 元。都照开价试买。',
      readings:{count:2,hint},checks:[
        amount('甲多付','元',10,hint,'甲比净值每份多付 0.10 元，100 份多付 10 元。'),
        amount('乙还差','元',10,hint,'乙需要 220 元，只有 210 元，还差 10 元。没成交不扣钱。'),
        choice('境内个人能用便利化购汇款直买境外股票吗？',['不能','金额小就能'],0,'先看购汇用途。只试 1 美元也要停。'),
        choice('已用人民币计价的净值还要乘美元汇率吗？',['要','不用'],1,'再乘就把同一笔金额折算了两次。')
      ],
      findings:['甲若照价买，回到净值少 10 元。乙买不起这 100 份，不能把差的 10 元记成亏损。'],
      help:[fundHelp,fundHelp,useHelp,fxHelp],passedText:'用途、两张小票和折算次数都对上了。'}
  }
}
