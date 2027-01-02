import {whole} from './numbers.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {saleCalendar,holdingRows,orderEnvelope,fundCard} from './resale-visuals.js'
import {days,calendarTicket,sharesNow,stockChange,orderStatus,types,verdicts,sameDay} from './resale-math.js'
import {resaleGaps} from './resale.js'

/** @type {import('./story.js').Lab} */
function turnDay(state,save) {
  const start = {bought:false,index:0,holiday:false,attempt:''}
  return experiment(state,save,start,resaleGaps[1],(s,change)=>{
    const {bought,index,holiday,attempt} = s
    const day = days[index]
    const {held,closed,allowed,cash,value,total} = calendarTicket(day,holiday,bought)
    const items = [saleCalendar(day,holiday,held,allowed)]
    if (!bought) {
      items.push(action('purchase','买入',()=>change({bought:true},'try'),true))
      return {items,result:'周五开市，手里还没有股票。试用 10 元买入 100 股。'}
    }
    if (!index) items.push(row(action('try','试卖',()=>change({attempt:'下午'}),true),
      action('post','盘后试卖',()=>change({attempt:'盘后'}))))
    const next = days[index+1]
    const flip = next && (index<2 || holiday)
      ? action('calendar','翻到'+next,()=>change({index:index+1,attempt:''}),true)
      : action('calendar','回周五',()=>change({index:0,attempt:''}))
    const switchCalendar = action('holiday',holiday?'换成周一开市':'换成周一休市',
      ()=>change({holiday:!holiday,index:Math.min(index,2),attempt:''}))
    items.push(row(flip,switchCalendar))
    const when = closed?'今天休市':allowed?'今天开市后可报卖 '+allowed+' 股':'今天刚买，今天不能卖'
    const result = '手里有 '+held+' 股。'+when+'。股票和现金合起来值 '+whole(total)+' 元。'
    let reason = '周末休市。试着翻到下一个开市日。'
    if (attempt==='盘后') reason = '盘后仍是周五，不能提前卖这批股票。'
    else if (attempt) reason = '即使有买家，今天也不能卖。买到这天叫 T，下一个交易日叫 T+1。'
    if (closed) reason = '休市按前一收盘价 9 元计值。'+(holiday?'周一休市，周二正常开市。':'周一正常开市。')
    if (allowed) reason = '下一个交易日叫 T+1，跳过休市日才到'+day+'。沿用 9 元估值，能报卖还要等成交。'
    const formula = '3,000 − 10 × 100 ＝ '+whole(cash)+' 元。股票 9 × 100 ＝ '+whole(value)+' 元。'+reason
    return {items,formula,result}
  },s=>s.bought && (!!s.attempt || s.index>0))
}

/** @type {import('./story.js').Lab} */
function heldOrAvailable(state,save) {
  const start = {bought:0,sold:0,warning:''}
  return experiment(state,save,start,resaleGaps[2],({bought,sold,warning},change)=>{
    const {held,older,allowed} = sharesNow(100,bought,sold)
    const offer = (n,sale=false)=>change(stockChange(bought,sold,n,sale))
    const buy = action('buy-more','再买 100 股',()=>offer(100))
    buy.disabled = bought===200
    const items = [holdingRows(older,bought,allowed),
      row(buy,action('sell-one','卖出 100 股',()=>offer(100,true))),
      row(action('buy-none','试买 0 股',()=>offer(0)),
        action('sell-all','试卖全部 '+held+' 股',()=>offer(held,true)))]
    const formula = '持有 100 ＋ '+bought+' − '+sold+' ＝ '+held+' 股。可卖 100 − '+sold+' ＝ '+allowed+' 股。'
    const result = warning || '现在手里有 '+held+' 股，其中 '+allowed+' 股今天还能报卖。'+
      (bought?'今天买的 '+bought+' 股要另等。':'今天还没买入这只股票。')
    return {items,result,formula}
  },s=>s.bought>0 || s.sold>0)
}

const receiptNotes = {
  start:'从报单前看起。这 300 股全是早上就有的旧股。',
  sent:'报了 200 股，还没成交。先装进信封，不能再用一次。',
  half:'成交 100 股，另 100 股留在原单里。',
  pending:'撤单请求已送出，等确认。信封里还留着 100 股。',
  cancelled:'余单撤销已确认。只把未成的 100 股还给可用数。',
  full:'200 股都成交了，信封已空，没有可撤的部分。'
}

/** @type {import('./story.js').Lab} */
function envelope(state,save) {
  return experiment(state,save,{stage:'start'},resaleGaps[3],({stage},change)=>{
    const {held,reserved,allowed,pending,next} = orderStatus(stage)
    const items = [orderEnvelope(held,reserved,allowed,pending)]
    const actions = Object.entries(next).map(([label,to],i)=>
      action('slip'+i,label,()=>change({stage:String(to)}),i===0))
    if (actions.length) items.push(row(...actions))
    return {items,formula:receiptNotes[stage],
      result:'手里还剩 '+held+' 股。原来的单子还占着 '+reserved+' 股，现在最多能再报 '+allowed+' 股。'}
  },s=>s.stage!=='start')
}

function cardStart() {
  const cards = types.map(()=>({open:false,details:false,stamp:'',quantity:100}))
  return {index:0,cards}
}

/** @type {import('./story.js').Lab} */
function readType(state,save) {
  return experiment(state,save,cardStart(),resaleGaps[4],({index,cards},change)=>{
    const card = cards[index]
    const {open,details,quantity,stamp} = card
    const changeCard = (patch,answer=false)=>(answer?change.answer:change)({cards:cards.map((c,i)=>i===index?{...c,...patch}:c)})
    const heading = open ? types[index] : index?'ETF':'股票'
    const cross = index===3
    const unit = index?'份':'股'
    const stampText = label=>label==='当天可回转'?'今天能卖':label
    const {verdict,available} = sameDay(index,details,quantity)
    const correct = verdict===stamp
    const detail = details?'这只基金跟踪的证券或其他对象叫标的。说明确认，标的也能当日回转。':
      open && cross?'说明上只有“跨境”，还没写跟踪对象（标的）的情况。':'今天新买 '+quantity+' '+unit
    const items = [switches('选一张品种说明',[0,1,2,3],index,i=>change({index:i}),i=>'第 '+(i+1)+' 张'),
      fundCard(heading,detail,correct?stampText(stamp):'')]
    if (!open) {
      items.push(action('read','揭开完整类别',()=>changeCard({open:true}),true))
      return {items,result:'先看完整类别，不能只凭这几个字盖章。'}
    }
    items.push(switches('盖章',verdicts,stamp,label=>changeCard({stamp:label},true),stampText))
    if (cross && !details) items.push(action('look-up','再查跟踪对象',()=>changeCard({details:true,stamp:''})))
    if (index && correct && available!=null) {
      items.push(action('zero',quantity?'换成买到 0 份':'换回 100 份',()=>changeCard({quantity:quantity?0:100})))
    }
    if (!stamp) return {items,result:'按这张说明，今天买的能不能今天再卖？选一枚章。'}
    const judgment=judged(correct,'这枚章符合说明。','这枚章和说明不符。','盖章'+verdicts.indexOf(stamp))
    if (!correct) {
      const reason = available==null?'跨境两个字还不够，要先看跟踪的对象。':
        index?'这张基金说明符合题中的当日回转条件。':'普通 A 股今天新买的要等。'
      return {items,judgment,result:reason+'再选一次。'}
    }
    if (!quantity) return {items,judgment,result:'今天买到 0 份，没有新的份额可卖。'}
    const info = available==null?'还缺标的能否当日回转的信息':available?'可在当天再报卖':'今天不能卖'
    const formula = available==null?'先查基金跟踪的对象，也叫标的。':'这批今天可报卖 '+available+' '+unit+'。'
    return {items,judgment,formula,result:'今天新买的'+heading+'，按这份说明'+info+'。'}
  },s=>{
    const current = s.cards[s.index]
    return current.stamp===sameDay(s.index,current.details,current.quantity).verdict
  })
}

/** @type {Record<number,import('./story.js').Lab>} */
export const resaleLab = {1:turnDay,2:heldOrAvailable,3:envelope,4:readType}
