import {choice,amount} from './tasks.js'
import {money} from './numbers.js'
import {splitTrade} from './charges-math.js'

const yuan = cents=>money(cents/100)+' 元'

/** @type {import('./story-end.js').StoryModel} */
export const chargesStory = {
  title:'同一笔股票，拆两张单试试',
  variants:['甲 · 2,008 元','乙 · 2,020 元'],
  steps:3,
  frame(index,path) {
    const trial = splitTrade(index,path)
    const {start,price,requested,held,shares,buys,sales,shortage,cash,afterBuying,commission,transfer,tax,profit} = trial
    const account = {start:start/100,now:(cash+shares*price)/100,note:'试算，现金加按题中价格计算的股票价值'}
    const log = []
    const first = '你已核对沪市主板账户，首日原来没持股，只有现钱。在连续竞价时段按题给价买入。'
    const fees = '每笔独立委托一次全成，佣金万 2.5，最低 5 元。过户费双向 0.01‰，印花税只收卖方 0.05%。'
    if (!path.length) return {account,log,story:first+'昨收和今天每股都是 10 元。'+(index?'乙':'甲')+'有 '+yuan(start)+'。'+fees,
      prompt:'买一手还是两手？',choices:['100 股','200 股']}
    const order = '选了 '+requested+' 股，股款 '+yuan(requested*1000)+'，还没扣。'
    log.push(order)
    if (path.length===1) return {account,log,story:order+'手里有 '+yuan(start)+'。'+fees+
      (requested===100?'只买一手，两种报法都是一张。':'每张单都要单独核钱。'),
      prompt:'一起报，还是每手单独报？',choices:['一起报','每手单独报']}
    const split = path[1]===1 && requested===200
    const receipt = split?'分开报，每张需 '+yuan(buys[0].net)+'。'+(shortage?
      '第一张成交后余 '+yuan(afterBuying)+'，第二张差 '+yuan(shortage)+'，没有发出。':'两张都成交。'):
      '一张买单实付 '+yuan(buys[0].net)+'。'
    const summary = '买到 '+held+' 股，余 '+yuan(afterBuying)+'。'
    log.push(receipt+summary)
    if (path.length===2) return {account,log,story:receipt+summary+'下一个交易日每股 '+yuan(price)+'，有足够买家。按实际买到的股数卖。',
      prompt:'下一个交易日，全部一起卖，还是每手各卖一次？',choices:['全部一起卖','每手各卖一次']}
    const sold = '按每股 '+yuan(price)+'卖掉 '+held+' 股，'+sales.length+' 张卖单，实收 '+yuan(cash-afterBuying)+'，余股 0 股。'
    log.push(sold)
    const count = buys.length+sales.length
    const end = '买进 '+held+' 股，买卖合计扣了 '+yuan(commission)+'佣金、'+yuan(transfer)+'过户费、'+yuan(tax)+'印花税。最后有 '+yuan(cash)+'，净盈亏 '+money(profit/100,2,true)+' 元。'
    const hint = '佣金收几次？数买卖两边成交的单，填整数。卖方税用每张卖单的股款 ÷ 2,000，逐张四舍五入到分再相加。填元，保留两位小数。'
    const taxLine = sales.length===1 ? '只算这一张卖单，卖出额 '+yuan(sales[0].amount)+'。' :
      '每张卖单收 '+yuan(sales[0].tax)+'，算两次，不能先合并股款。'
    return {account,log,choices:[],story:sold,
      prompt:'先核对自己的两笔数，再看甲的第二张买单。',readings:{count:2,hint},
      checks:[
        amount('收佣金','次',count,hint,'买单成交 '+buys.length+' 张，卖单成交 '+sales.length+' 张。没有发出的不收费。'),
        amount('卖方税','元',tax/100,hint,taxLine+'合计 '+yuan(tax)+'。'),
        choice('甲拿 2,008 元分开买两手，第二张为什么没发出？',['不能分开买','第二张还差 2.02 元'],1,
          '第一张扣完还剩 1,002.99 元，不够再付 1,005.01 元。'),
        choice('今天才买，为什么不能指望马上卖掉？',['得等下一交易日，到时还得有人接','有持股就能立刻成交'],0,
          '今天新买的普通 A 股要等下一交易日才能报卖，有可卖数量也可能等不到买家。')
      ],
      findings:[end,taxLine],
      passedText:'先查钱够不够，再看实际成交了几张、每张扣了多少。',
      help:[{id:'A5',part:2,label:'回看最低佣金'},{id:'A5',part:4,label:'回看卖方税'},
        {id:'A5',part:5,label:'回看买入实付'},{id:'A3',part:1,label:'回看可卖日'}]}
  }
}
