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
  const readings=s.paperStep===0?[]:active==='pre'?[field('08:00 的报价',usd(tape.before))]:active==='after'?
    [field('17:00 的报价',tape.after==null?'没有卖家':usd(tape.after))]:
    [field('常规开盘',usd(tape.regular[0])),field('后来一笔',usd(tape.regular.at(-1)))]
  const items=/** @type {HTMLElement[]} */ ([overnightSessions({active,fields:readings,note:'独立试纸 · 只看这一段'}),
    selectOne('只看哪个时段',sessions,active,paperSession=>change({paperSession,paperStep:0}),sessionName),
    selectOne('试纸限价',day===2?[15,18]:[30],limit,paperLimit=>change({paperLimit,paperStep:0}),n=>usd(n))])
  if (s.paperStep===0) items.push(action('night-paper-run','按这段时段重放',()=>change({paperStep:1},'night-paper-switch'),true))
  else items.push(action('night-paper-cash',cash===18?'恢复试纸现金':'试现金只有 18 美元',()=>change({paperCash:cash===18?300:18})))
  items.push(action('night-paper-switch',day===2?'换看第 3 天盘后':'回第 2 天的试纸',()=>change({paperDay:day===2?3:2,
    paperSession:day===2?'after':'pre',paperLimit:day===2?30:15,paperStep:0,paperCash:300},'只看哪个时段')),back)
  const result=s.paperStep===0?'先选有效时段，打开后只读这段价。':receipt.filled?
    '成交价 '+usd(receipt.price)+'，含费实扣 '+usd(replay.paid)+'。':
    receipt.rejected?'没有发出。'+receipt.reason:
      (active==='after'&&tape.after==null?'17:00 没有卖家，过期未成。':receipt.reason||'这一段内没有符合限价的卖家。')+'没有扣款。'
  return {items,result,formula:s.paperStep>0&&!receipt.filled&&!receipt.rejected&&day===2&&active==='regular'?
    '08:00 那笔在盘前。这张常规盘单从 09:30 起，到 16:00 收盘结束。':undefined}
}

const days=['周五收盘','周日','周一盘前']

export function cashPaper(s,change,back) {
  const date=s.settleDate
  const cash=settlement(date)
  const mode=s.paperStep
  if (mode===1) return {items:[overnightSettlement({day:'独立试纸 · 周一买完',available:0,pending:0}),
    action('night-paper-back','回到交收日历',()=>change({paperStep:0},'试纸日期2')),back],
    result:'已交收 40 美元，买价 39 美元，加费 1 美元，剩 0 美元。'}
  if (mode===2||mode===3) return {items:[overnightReceipt({title:'允许先用卖款的券商 · 独立试纸',fields:[
    field('后买股票的钱',mode===2?'原卖款尚未交清':'周一原卖款已交清')]}),
    action('broker-review',mode===2?'改到周一交清后再卖':'看周五就再卖',()=>change({paperStep:mode===2?3:2})),
    action('night-paper-back','回到交收日历',()=>change({paperStep:0},'试纸日期0')),back],
    result:mode===2?'周五把待收 40 美元先用完，同日再卖新股有违规风险。这笔钱不能再花一次。':
      '等到周一交收付清后再卖，这个例子没有过早卖出的风险。'}
  const items=/** @type {HTMLElement[]} */ ([overnightSettlement({day:'独立试纸 · '+days[date],available:cash.cash,pending:cash.pending,
    settles:s.showSettlement?'周一盘前':undefined}),selectOne('试纸日期',[0,1,2],date,settleDate=>change({settleDate,showSettlement:false}),i=>days[i])])
  if (cash.pending) items.push(action('settle-next','这笔待收哪天移过去',()=>change({showSettlement:!s.showSettlement})))
  else items.push(action('settle-buy','周一按 39 美元买',()=>change({paperStep:1},'night-paper-back')))
  items.push(action('broker-review','换一家允许先用卖款的券商',()=>change({paperStep:2},'broker-review')),back)
  return {items,result:'已交收能用 '+usd(cash.cash)+'，待收 '+usd(cash.pending)+'。只搬一笔钱，不增加净值。'}
}

export function stopPaper(s,change,back,path,otherAllowed) {
  const step=s.paperStep
  const mode=s.stopMode
  const selected=s.otherPath?1-path:path
  const caseRun=step>=1?demoU(selected,mode,step===1?5:6):null
  const fifth=caseRun?.moves[4]
  const sixth=step>=2?caseRun.moves[5]:null
  const tape=sixth?nightTape(caseRun,6,0):null
  const trade=sixth?.receipt
  const next=(label,paperStep)=>action('stop-paper-next',label,()=>change({paperStep},'stop-paper-next'),true)
  const items=/** @type {HTMLElement[]} */ ([])
  if (step===0) {
    items.push(overnightSlip({title:'止损独立试纸',fields:[field('触发线','38 美元'),field('隔离的持仓','两股 71 号')]}),
      selectOne('试纸止损方式',['stop','floor','day'],mode,stopMode=>change({stopMode}),i=>
        ({stop:'两日 · 照买价卖',floor:'两日 · 至少要 37',day:'一日到期'})[i]),next('先核第 5 天的常规盘',1))
  } else if (step===1) {
    items.push(overnightSessions({active:'regular',fields:[field('最便宜的常规成交','40 美元')],note:'盘外盖住，不拿它判触发。'}))
    if (mode!=='day') items.push(next('只揭第 6 天合资格的成交',2))
  } else if (step===2) {
    items.push(overnightSessions({active:'regular',fields:[field('合资格触发',trade.triggerAt||'没有触发'),
      ...(trade.triggerPrice==null?[]:[field('触发那笔',usd(trade.triggerPrice))])]}),next('再看有没有对手买价',3))
  } else {
    items.push(overnightReceipt({title:'试纸的第 6 天回单',status:trade.filled?'已卖出':'已触发但没卖出',
      fields:trade.filled?[field('实际卖价',usd(trade.price)),field('当晚待收',usd(sixth.account.pending)),
        field('剩余持有',qty(sixth.account.held[0]))]:[field('最低肯卖','37 美元'),field('最高能接',usd(Math.max(...tape.regular))),
        field('仍持有',qty(sixth.account.held[0]))]}))
  }
  if (step>0) items.push(action('stop-paper-reset','重选试纸的止损方式',()=>change({paperStep:0},'试纸止损方式')))
  if (otherAllowed&&step===0) items.push(action('stop-paper-other','换另一套后续',()=>change({otherPath:!s.otherPath})))
  items.push(back)
  return {items,result:step===0?'只比较一张单的独立回放，和自己的回单不合并。':step===1?
    mode==='day'?'常规盘没有触发，当日已经过期，仍有 '+qty(fifth.account.held[0])+'。':'第 5 天没触发，仍保留到第 6 天。':
    step===2?'触发线只把委托启动，还没有给你一个卖价。':trade.filled?
      '待收 '+usd(sixth.account.pending)+'，剩余 '+qty(sixth.account.held[0])+'。交收后才是可用现金。':
      '没有合格买价，待收 0 美元。余股按常规收盘价估值 '+usd(sixth.value-sixth.account.cash)+'。'}
}
