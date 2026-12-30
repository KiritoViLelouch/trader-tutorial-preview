import {amount,choice} from './tasks.js'
import {bedtimeOrder} from './market-math.js'

const clockHelp = {id:'U2',part:1,label:'回看两地日历'}
const accessHelp = {id:'U2',part:3,label:'回看时段权限'}
const ticketsHelp = {id:'U2',part:5,label:'回看票根'}
const hint = '按卖方开价逐股相加，未发不扣款。填实际成交股数和剩余美元，都是整数。'
const early = '盘前只有 1 股要 10 美元，另 1 股要 12 美元。'
const regularQuote = '常规有 2 股各要 10 美元。'

/** @type {import('./story-end.js').StoryModel} */
export const marketStory = {
  title:'睡前的半小时',variants:['甲 · 七月','乙 · 十二月'],steps:4,
  frame(index,path) {
    const {date,time,opening,regular,waited,can,limit,order,example} = bedtimeOrder(index,path)
    const account = {start:24,now:order.cash/100,unit:'美元',note:'试算，只看这笔余额，不含已买的股票'}
    const log = []
    const start = (index?'乙':'甲')+'在北京，'+date+' 晚上 22:00，22:30 睡。手里 24 美元，想买 2 股，只看纽交所电子市场，不计费。'
    if (!path.length) return {account,log,story:start+'这天纽约 09:30 开盘时，北京是 '+opening+'。',
      prompt:'现在下，还是等常规开盘再看？',choices:['现在下','等常规开盘'],
      work:[amount('现在是纽约当地几点整？','时',Number(time.slice(0,2)),
        '用 22:00 减北京开盘时刻，差几分钟就从纽约 09:30 加或减几分钟。按 24 小时制填整数。',
        '对准开盘这一刻。北京 22:00 对应纽约 '+time+'。')],checkWork:true}
    const when = '北京 22:00，纽约 '+time+'。'+(regular?'常规已开，两种选择都从现在看。':
      waited?'常规开盘时北京已是 22:30，按计划睡觉，不下单。':'现在是盘前。')
    log.push(when)
    if (path.length===1) return {account,log,story:when,
      prompt:(waited?'纸上再比一下，':'')+'假设两种权限都可选，这张单允许在哪一段成交？',
      choices:['只许常规','也允许盘前']}
    const permission = can?(regular?'单子可进常规。':'允许参加盘前。'):
      waited?'已决定等到睡觉，不发单。':'这张单只参加常规交易。我决定等开盘再报。有的券商会先接下这样的单子，等开盘才参加撮合。'
    log.push(permission)
    const quote = regular?regularQuote:early
    if (path.length===2) {
      const work = can ? undefined : [10,12].map((value,i)=>
        amount('试读，若允许盘前、限 '+value+' 美元，能买几股？','股',i+1,
          '想买 2 股，钱够。只数不超过上限的卖单，填整数股。','限 10 美元只够第一股。限 12 美元可以配到两股。'))
      return {account,log,story:permission+quote+'手里 24 美元，想买 2 股。',
        prompt:can?'每股最多肯出多少？': '只读报价，不动现金。选一张样例回单。',
        choices:['限 10 美元','限 12 美元'],work,checkWork:!!work}
    }
    const slip = '上限 '+limit/100+' 美元。'+(can?'本例余单立即撤成。':
      '只试读，若能下单可买 '+example.quantity+' 股。实际没发单。')
    log.push(slip)
    if (path.length===3) return {account,log,story:slip+'早上醒来，想核对昨晚的买卖。',
      prompt:'看哪份记录？',choices:['查成交回单和委托记录','只看昨收'],
      gate:{correct:0,message:'只看昨收，缺成交数量。请回查成交回单和委托记录。',help:ticketsHelp}}
    const result = can? (order.unfilled?'部分成交，余下 1 股已撤。':'买齐了。') : '委托记录为空，没发单。'
    log.push(result)
    const final = '实际买到 '+order.quantity+' 股，付 '+order.paid/100+' 美元，剩 '+order.cash/100+' 美元。'
    return {account,log,story:result+final,
      prompt:'用实际回单对账。再看看乙若获准在 22:00 参加盘前，两种上限会怎样。'+early,
      choices:[],readings:{count:2,hint},
      checks:[
        amount('实际买到','股',order.quantity,hint,can?'按成交回单数股数，没买到的已经撤了。':'没有发单，实际 0 股。'),
        amount('实剩','美元',order.cash/100,hint,'24 美元减去实付的 '+order.paid/100+' 美元。'),
        choice('乙盘前试买 2 股，限 10 和限 12 美元各会怎样？',
          ['都没发出','前者部分成交，后者买齐','两张都买齐'],1,'限 10 买到 1 股，付 10 美元。限 12 能买齐，付 22 美元。'),
        choice('乙 22:30 睡觉，能看到这天的常规开盘吗？',['不能，正好到睡觉点','能，已开半小时'],0,
          '十二月样日的北京开盘时刻是 22:30。按计划睡觉也可以。')
      ],
      passedText:'能分清没发单、只买到一部分和买齐。按自己的作息等到明天也可以。',
      findings:['乙若等开盘或只接常规，保留 24 美元。允许盘前，限 10 剩 14 美元，限 12 剩 2 美元。'],
      help:[ticketsHelp,ticketsHelp,accessHelp,clockHelp]}
  }
}
