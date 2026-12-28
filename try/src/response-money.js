import {reply,notice,steps,pair,ledger,split} from './response-scenes.js'
import {reserveBills,runway,repayOrInvest,carMonth} from './cash-math.js'
import {whole} from './numbers.js'

const afterRent = reserveBills([0,1])
const bills = [
  {label:'看病备用',amount:afterRent.unreserved,value:whole(afterRent.unreserved)+' 元'},
  {label:'余下',amount:afterRent.free,value:whole(afterRent.free)+' 元'}
]
const balances = [1,2,3,4,5].map(month=>{
  const {left,missing} = runway(12000,3000,month)
  return missing ? '差 '+whole(missing) : whole(left)
})
const debt = repayOrInvest(100)
const payment = {投资取回:whole(debt.proceeds)+' 元',还钱和利息:whole(debt.due)+' 元',余下:whole(debt.after)+' 元'}
const car = carMonth(2)
const trips = {送货收进:car.received+' 元',用车花掉:car.spent+' 元',剩下:car.net+' 元'}

/** @type {import('./response-scenes.js').ChapterReplies} */
export const moneyReplies = {
  1:{
    '能':reply(notice('在群里给的软件上点「提现」','取钱失败','请先另转 300 元手续费。'),
      '钱没拿回来。','假软件能把赚到的数写成 1,000 元，钱却没到账。'),
    '还说不准':reply(notice('试着把屏幕上的钱取出来','提现被拦下','对方又要收 300 元手续费。'),
      '确实还说不准。','屏幕上的金额可以改，不能证明钱能取回来。')
  },
  2:{
    '可以':reply(split('如果把剩下的 8,000 元全投进去',bills,0),
      '看病的钱也投进去了。','这 8,000 元里还有 6,000 元要留着应急。'),
    '还得留一笔':reply(split('从 8,000 元里单独留出看病的钱',bills,1),
      '还剩 2,000 元。','先留出应急的钱，突然生病时才有钱用。')
  },
  3:{
    '够':reply(steps('每月花 3,000 元，逐月看余额（元）',balances,4),
      '第 5 个月付不出来。','第 4 个月底，12,000 元刚好用完。'),
    '不够':reply(steps('从第 1 个月开始，月底还剩多少（元）',balances,3),
      '确实只够 4 个月。','余额降到 0，下个月还得再找 3,000 元。')
  },
  4:{
    '0 元':reply(ledger('一年后两笔钱正好抵消',payment,2),
      '两种做法都剩 0 元。','多赚的 100 元刚好全用来付利息。'),
    '100 元':reply(ledger('还本金以外，别漏掉利息',payment,1),
      '手里留不下这 100 元。','晚一年还钱，还要另付 100 元利息。'),
    '200 元':reply(ledger('把赚到的钱和要付的钱分开',payment,0),
      '两笔 100 元方向相反。','赚的钱进来，利息出去，相减就剩 0 元。')
  },
  5:{
    '多了':reply(ledger('两趟送货，连额外开销一起算',trips,1),
      '没有多出来。','500 元固定支出以外，两趟还要多花 100 元。'),
    '少了':reply(ledger('算上两趟送货收到的钱',trips,0),
      '口袋里的钱没少。','两次各收 300 元，够付这个月的全部用车开销。'),
    '正好抵消':reply(ledger('本月用车收支',trips,2),
      '两边一样多。','两趟收到 600 元，花掉 500 ＋ 50 × 2 ＝ 600 元。')
  },
  6:{
    '一定':reply(pair('两人都从 2,000 元里少了 500 元',{小陈:'夜里睡不着',小林:'照常睡觉'}),
      '感受可能不同。','两人手里的钱一样多，心里能接受的损失却可能不同。'),
    '不一定':reply(pair('同样少了 500 元，听听两人的话',{小陈:'我一直惦记',小林:'我还能接受'}),
      '确实因人而异。','光看剩下多少钱，猜不出谁会睡不好。')
  }
}
