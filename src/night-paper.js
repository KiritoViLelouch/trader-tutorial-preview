import {money,whole} from './numbers.js'
import {action,row,switches} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {demoU,nightTape,paperSession,settlement} from './overnight-math.js'
import {overnightReceipt,overnightSessions,overnightSettlement,overnightSlip} from './overnight-visuals.js'

/** @typedef {import('./overnight-math.js').Session} Session */
const sessions=/** @type {Session[]} */ (['pre','regular','after'])
export const sessionName=kind=>kind==='pre'?'盘前':kind==='after'?'盘后':'常规盘'
export const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
export const qty=n=>money(n,Number.isInteger(n)?0:2)+' 股'
export const field=(label,value)=>({label,value})

/** 对独立场次重新出纸面回单；另外两段不入 DOM。 */
export function sessionPaper(s,change,back) {
  const day=s.paperDay
  const active=s.paperSession
  const limit=s.paperLimit
  const cash=s.paperCash
  const replay=paperSession(day,active,limit,cash)
  const {receipt,tape}=replay
  const readings=s.paperStep===0?[]:active==='pre'?[field('08:00 开盘前的报价',usd(tape.before))]:active==='after'?
    [field('17:00 收盘后的报价',tape.after==null?'没有卖家':usd(tape.after))]:
    [field('白天开盘时的报价',usd(tape.regular[0])),field('白天稍后的报价',usd(tape.regular.at(-1)))]
  const items=/** @type {HTMLElement[]} */ ([overnightSessions({active,fields:readings,note:'这个小练习只打开选中的时段，不改十晚账户。'}),
    selectOne('选择这张单子在哪段有效',sessions,active,paperSession=>change({paperSession,paperStep:0}),sessionName),
    selectOne('选择这一股最高肯出多少钱',day===2?[15,18]:[30],limit,paperLimit=>change({paperLimit,paperStep:0}),n=>usd(n))])
  if (s.paperStep===0) items.push(action('night-paper-run','把同一张单子放到这段来试',()=>change({paperStep:1},'night-paper-switch'),true))
  else items.push(action('night-paper-cash',cash===18?'把模拟账户里的钱恢复到原来的金额':'试试手里只有 18 美元',()=>change({paperCash:cash===18?300:18})))
  items.push(action('night-paper-switch',day===2?'看第三天收盘以后的模拟单子':'回到第二天的模拟单子',()=>change({paperDay:day===2?3:2,
    paperSession:day===2?'after':'pre',paperLimit:day===2?30:15,paperStep:0,paperCash:300},'选择这张单子在哪段有效')),back)
  const result=s.paperStep===0?'选这张单子在哪段有效。点“把同一张单子放到这段来试”，就只看这一段的报价。':receipt.filled?
    '每股成交在 '+usd(receipt.price)+'。加上手续费，一共付了 '+usd(replay.paid)+'。':
    receipt.rejected?'这张单子没有发出去。'+receipt.reason:
      (active==='after'&&tape.after==null?'17:00 没有人肯卖。这张单子到期了，一股也没买到。':receipt.reason||'这段里没有卖家愿意按你的最高出价卖。')+'没有扣款。'
  return {items,result,formula:s.paperStep>0&&!receipt.filled&&!receipt.rejected&&day===2&&active==='regular'?
    '08:00 那笔在开盘之前。白天的单子从 09:30 才有效，到 16:00 收盘就结束了。':undefined}
}

const days=['星期五收盘','星期日','星期一开盘前']

export function cashPaper(s,change,back) {
  const date=s.settleDate
  const cash=settlement(date)
  const mode=s.paperStep
  if (mode===1) return {items:[overnightSettlement({day:'星期一买完以后的模拟账户',available:0,pending:0}),
    action('night-paper-back','回到钱到账的日历',()=>change({paperStep:0},'选日历上要看的那天2')),back],
    result:'到账的 40 美元能用了。你花 39 美元买股，再付 1 美元手续费，账户剩 0 美元。'}
  if (mode===2||mode===3) return {items:[overnightReceipt({title:'试一家允许先用还没到账的卖款的券商',fields:[
    field('后一笔买股票的钱从哪儿来',mode===2?'前一笔卖股票的 40 美元还在路上':'星期一，前一笔卖股票的钱已经到账')]}),
    action('broker-review',mode===2?'改到星期一等卖款到账以后再卖':'看星期五马上再卖有什么风险',()=>change({paperStep:mode===2?3:2})),
    action('night-paper-back','回到钱到账的日历',()=>change({paperStep:0},'选日历上要看的那天0')),back],
    result:mode===2?'星期五先用还没到账的 40 美元买入。当日又卖掉刚买的股票，可能违反现金账户规则。这 40 美元已经拿去付款，不能再花一次。':
      '等到星期一先用到账的卖款付清买入的钱，再卖掉新买的股票。这个例子里就没有过早卖出的问题。'}
  const items=/** @type {HTMLElement[]} */ ([overnightSettlement({day:'模拟日历 · '+days[date],available:cash.cash,pending:cash.pending,
    settles:s.showSettlement?'星期一开盘前':undefined}),selectOne('选日历上要看的那天',[0,1,2],date,settleDate=>change({settleDate,showSettlement:false}),i=>days[i])])
  if (cash.pending) items.push(action('settle-next','看这笔钱哪天能用',()=>change({showSettlement:!s.showSettlement})))
  else items.push(action('settle-buy','在星期一用 39 美元买',()=>change({paperStep:1},'night-paper-back')))
  items.push(action('broker-review','试一家允许先用还没到账的钱的券商',()=>change({paperStep:2},'broker-review')),back)
  return {items,result:'已经到账、可以用的是 '+usd(cash.cash)+'。还在路上的是 '+usd(cash.pending)+'。交收只是同一笔钱到账，账户总价值没有增加。'}
}

export function stopPaper(s,change,back,path,otherAllowed) {
  const step=s.paperStep
  const mode=s.stopMode
  const selected=s.otherPath?1-path:path
  const minimum=s.paperFloor??37
  const caseRun=step>=1?demoU(selected,mode,step===1?5:6,minimum):null
  const fifth=caseRun?.moves[4]
  const sixth=step>=2?caseRun.moves[5]:null
  const tape=sixth?nightTape(caseRun,6,0):null
  const trade=sixth?.receipt
  const next=(label,paperStep)=>action('stop-paper-next',label,()=>change({paperStep},'stop-paper-next'),true)
  const items=/** @type {HTMLElement[]} */ ([])
  if (step===0) {
    items.push(overnightSlip({title:'单独试一张止损单',fields:[field('跌到多少才开始卖','38 美元'),field('这次模拟拿着多少股票','2 股 71 号股票')]}),
      selectOne('选择要试的卖单',['stop','floor','day'],mode,stopMode=>change({stopMode}),i=>
        ({stop:'留两天，卖时按买家愿出的价',floor:'留两天，设一个最低卖价',day:'只有第一天有效'})[i]),next('先看第五天白天的成交',1))
    if (mode==='floor') items.splice(2,0,selectOne('选择最低肯卖多少钱',[31,32,37],minimum,
      paperFloor=>change({paperFloor}),usd))
  } else if (step===1) {
    items.push(overnightSessions({active:'regular',fields:[field('白天成交的最低价格','40 美元')],note:'这里只看白天已经成交的价格。盘前、盘后即使跌过这条线，也不会让这张卖单开始找买家。'}))
    if (mode!=='day') items.push(next('看第六天哪笔成交让卖单启动',2))
  } else if (step===2) {
    items.push(overnightSessions({active:'regular',fields:[field('哪笔成交让单子开始工作',trade.triggerAt||'没有一笔成交让这张单子开始找买家'),
      ...(trade.triggerPrice==null?[]:[field('让单子启动的成交价',usd(trade.triggerPrice))])]}),next('再看有没有买家愿意买',3))
  } else {
    items.push(overnightReceipt({title:'第六天的模拟成交记录',status:trade.filled?'已卖出':'卖单启动了，可是没有卖掉',
      fields:trade.filled?[field('实际每股卖了多少钱',usd(trade.price)),field('这晚没有到账的卖款',usd(sixth.account.pending)),
        field('卖完以后还剩几股',qty(sixth.account.held[0]))]:[field('卖方最低肯收多少钱',usd(minimum)),field('买家最高肯出多少钱',usd(Math.max(...tape.regular))),
        field('手里还剩几股',qty(sixth.account.held[0]))]}))
  }
  if (step>0) items.push(action('stop-paper-reset','回去换一种卖单或最低卖价',()=>change({paperStep:0},'选择要试的卖单')))
  if (otherAllowed&&step===0) items.push(action('stop-paper-other','看另一种后来的价格走势',()=>change({otherPath:!s.otherPath})))
  items.push(back)
  return {items,result:step===0?'这里单独重做这张单。你原来签的股票单子不会改动。':step===1?
    mode==='day'?'白天没有启动这张单子。收盘后它就过期了，手里仍有 '+qty(fifth.account.held[0])+'。':'第五天这张单没开始卖，还能留到第六天。':
    step===2?'跌到这条线，只是让单子开始找买家。卖在什么价，还要看买家肯出多少。':trade.filled?
      '还没到账的卖款有 '+usd(sixth.account.pending)+'。手里还剩 '+qty(sixth.account.held[0])+'。卖款到账后才能用。':
      '没有买家出到最低卖价，卖款是 0 美元。手里还没卖的股票按白天收盘价算值 '+usd(sixth.value-sixth.account.cash)+'。'}
}
