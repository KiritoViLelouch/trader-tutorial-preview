import {el} from './dom.js'
import {money} from './numbers.js'
import {experiment,action,adjusters,row,switches} from './experiment.js'
import {more} from './chart-tools.js'
import {averagesGaps} from './averages.js'
import {averageFigure} from './average-figure.js'
import {receiptBins} from './average-pieces.js'
import {bookOfEight,walk} from './average-receipts.js'

const note=text=>el('p','note',text)
const signed=value=>money(value,2,true)+' 元'
const score=summary=>summary.wins+' 赢、'+summary.losses+' 输、'+summary.ties+' 平'
const feeSwitch=(charged,pick)=>switches('模拟费用',[false,true],charged,pick,value=>value?'买和卖各收 6 元':'先不算费用')

/** 八张不是同一个账户，不能拿它们的合计除以任一个起点。 */
function eight(s,change) {
  const summary=bookOfEight(s.route,s.charged)
  const receipt=summary.rows.find(r=>r.id===s.selected)
  const items=[note('每轮在两天开盘时各交易 100 股。前四次先买后卖。后四次先卖再买回，和一直拿着比。'),
    receiptBins({rows:summary.rows,selected:s.selected},id=>change({selected:id},'receipt-'+id)),
    feeSwitch(s.charged,charged=>change({charged}))]
  if (receipt) {
    const buy=receipt.id<=4
    const {first,second,ticket,name}=receipt
    items.push(note(name+' · '+(buy?'买 ':'卖 ')+money(first)+' 元，'+(buy?'卖 ':'买回 ')+money(second)+' 元。'+
      '未扣费 '+signed(ticket.gross)+'，扣 '+money(ticket.charges)+' 元，结果 '+signed(ticket.net)+'。'))
  } else items.push(note('点一张记录，看两次开盘时各花了或收了多少钱。先试试法则二和法则七。'))
  items.push(row(action('route',s.route?'八次都换回原来的走势':'八次都换一种后来的走势',()=>change({route:1-s.route})),
    action('walk','跟着一个人看完十一天',()=>change({ledger:true}))))
  return {items,formula:'这八次分开算，一共扣了 '+money(summary.charges)+' 元。加起来的结果不能当成同一个账户的收益率。',
    result:(s.route?'另一种走势':'原记录')+' · '+score(summary)+'，八项合计 '+signed(summary.total)+'。'}
}

function ledger(s,change) {
  const summary=walk(s.count,s)
  const {days,prices,account,charges,rounds,total,pending}=summary
  const today=days[s.day-1]
  const {slip,bar}=today
  const items=[
    averageFigure(prices,[3],{title:'第 '+s.day+' 日 · '+(s.changed?'另一路':'原记录'),selected:s.day-1,
      cover:11-s.count,points:[s.day-1]},day=>change({day})),
    feeSwitch(s.charged,charged=>change({charged}))]
  if (s.count<11) {
    const next=pending?'下次开盘'+(pending==='buy'?'买入':'卖出'):'再放一天'
    items.push(action('next',next,()=>change({day:s.count+1,count:s.count+1}),true))
  }
  const buttons=[action('stay',s.hold?'继续一天一天算':'看看一次都不买卖会怎样',()=>change({hold:!s.hold,day:s.count}))]
  if (s.count>=9) buttons.push(action('suffix',s.changed?'换回最后几天原来的走势':'换一种最后几天的走势',
    ()=>change({changed:!s.changed,day:9,count:9,hold:false})))
  items.push(adjusters('选择试算路线',...buttons))
  const navigation=[action('back','回到八次买卖的记录',()=>change({ledger:false}))]
  if (s.count===11) navigation.push(action('again','从第一天再看一次',()=>change({count:1,day:1,hold:false},'next')))
  items.push(row(...navigation))
  items.push(more('先写好这次怎样做','现金 10,000 元，没有股票。没股时只在法则一出现后买，有 100 股时只在法则五出现后卖。今日开盘先执行昨天的决定，再看今天收盘。每次 100 股。'))
  const paid=slip?'开盘 '+money(bar.open)+' 元'+(slip.side==='buy'?'买入':'卖出')+'，收 '+money(slip.charge)+' 元。':'开盘没动。'
  const observation=today.pending?'收盘见法则'+(today.number===1?'一':'五')+'，等下一次开盘'+(today.pending==='buy'?'买。':'卖。')+
    (s.day===11?'记录到这里为止，这一次不算进来。':''):'今天收盘时没有新的买卖决定。'
  const formula='第 '+s.day+' 日 '+paid+(today.net!=null?'这轮 '+signed(today.net)+'。':'')+observation+
    (s.day===s.count?'':'当日现金 '+money(today.account.cash)+' 元、'+today.account.shares+' 股。')
  const active=account.shares?'股票还没卖掉，这一轮还没结束。':''
  return {items,formula,result:'到第 '+s.count+' 日，完成 '+rounds+' 轮，'+score(summary)+'。做完的几轮合计盈亏是 '+signed(total)+'，共扣 '+money(charges)+
    ' 元。现金 '+money(account.cash)+' 元、'+account.shares+' 股。'+active}
}

/** @type {import('./story.js').Lab} */
export function receiptsLab(state,save) {
  const initial={route:0,charged:false,selected:0,ledger:false,count:4,day:4,hold:false,changed:false}
  return experiment(state,save,initial,averagesGaps[5],(s,change)=>s.ledger?ledger(s,change):eight(s,change),
    s=>s.charged||s.count>4)
}
