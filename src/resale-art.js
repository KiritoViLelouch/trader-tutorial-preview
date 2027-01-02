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
      return {items,result:'周五开市，手里还没有股票。点「买入」，按每股 10 元买 100 股。'}
    }
    if (!index) items.push(row(action('try','试着卖出',()=>change({attempt:'下午'}),true),
      action('post','收盘后再试着卖',()=>change({attempt:'盘后'}))))
    const next = days[index+1]
    const flip = next && (index<2 || holiday)
      ? action('calendar','翻到'+next,()=>change({index:index+1,attempt:''}),true)
      : action('calendar','回周五',()=>change({index:0,attempt:''}))
    const switchCalendar = action('holiday',holiday?'换成周一开市':'换成周一休市',
      ()=>change({holiday:!holiday,index:Math.min(index,2),attempt:''}))
    items.push(row(flip,switchCalendar))
    const when = closed?'今天休市':allowed?'今天开市以后，这 '+allowed+' 股就可以卖了':'今天刚买，今天不能卖'
    const result = '手里有 '+held+' 股。'+when+'。股票和现金合起来值 '+whole(total)+' 元。'
    let reason = '周末休市。翻一翻日历，看看哪天再开市。'
    if (attempt==='盘后') reason = '收盘以后还是周五。今天买的股票，今天不能卖。'
    else if (attempt) reason = '即使有买家，今天也不能卖。买到这天叫 T，下一个交易日叫 T+1。'
    if (closed) reason = '今天休市，股票先按上一次的收盘价 9 元一股来算。'+(holiday?'周一休市，周二正常开市。':'周一正常开市。')
    if (allowed) reason = '下一个交易日叫 T+1。休市的日子不算，这次要等到'+day+'。先按 9 元一股来算。可以卖，不等于已经卖掉。'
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
        action('sell-all','试着卖掉手里的全部 '+held+' 股',()=>offer(held,true)))]
    const formula = '持有 100 ＋ '+bought+' − '+sold+' ＝ '+held+' 股。可卖 100 − '+sold+' ＝ '+allowed+' 股。'
    const result = warning || '现在手里有 '+held+' 股'+(allowed?'，其中 '+allowed+' 股今天还能卖。':'，今天没有能卖的股票了。')+
      (bought?'今天买的 '+bought+' 股要等到下一个交易日才能卖。':'今天还没买入这只股票。')
    return {items,result,formula}
  },s=>s.bought>0 || s.sold>0)
}

const receiptNotes = {
  start:'早上你就有这 300 股。先试着卖 200 股。',
  sent:'你要卖的 200 股还没成交。放在信封里的股票不能再拿来下单。',
  half:'卖掉了 100 股。信封里还有 100 股在等买家。',
  pending:'你已经要求撤单。还没收到确认，信封里仍有 100 股。',
  cancelled:'撤单成功了。没卖掉的 100 股又能拿来下单了，已经卖掉的收不回来。',
  full:'200 股都成交了，信封已空，没有可撤的部分。'
}

/** @type {import('./story.js').Lab} */
function envelope(state,save) {
  return experiment(state,save,{stage:'start'},resaleGaps[3],({stage},change)=>{
    const {held,reserved,allowed,pending,next} = orderStatus(stage)
    const items = [orderEnvelope(held,reserved,allowed,pending)]
    const actions = Object.entries(next).map(([label,to],i)=>{
      const words = to==='pending' ? '请撤掉没卖出的 100 股'
        : to==='cancelled' ? '看看交易所确认撤单后会怎样'
        : stage==='half' ? '让剩下的 100 股也成交' : stage==='start' ? '挂单卖出 200 股' : label
      return action('slip'+i,words,()=>change({stage:String(to)}),i===0)
    })
    if (actions.length) items.push(row(...actions))
    return {items,formula:receiptNotes[stage],
      result:'手里还剩 '+held+' 股。'+
        (reserved ? '原来的单子还占着 '+reserved+' 股。' : '信封是空的。')+
        '现在最多还能卖 '+allowed+' 股。'}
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
    const detail = details?'基金跟着什么走，什么就是它的标的。这张说明写着，标的也能当天买、当天卖。':
      open && cross?'只知道它是跨境基金，还不知道它跟着什么走。':'今天新买 '+quantity+' '+unit
    const items = [switches('选一张说明，看看你买了什么',[0,1,2,3],index,i=>change({index:i}),i=>'第 '+(i+1)+' 张'),
      fundCard(heading,detail,correct?stampText(stamp):'')]
    if (!open) {
      items.push(action('read','看看买的是什么',()=>changeCard({open:true}),true))
      return {items,result:'先点「看看买的是什么」，只看简称还不能盖章。'}
    }
    items.push(switches('盖章',verdicts,stamp,label=>changeCard({stamp:label},true),stampText))
    if (cross && !details) items.push(action('look-up','再查跟踪对象',()=>changeCard({details:true,stamp:''})))
    if (index && correct && available!=null) {
      items.push(action('zero',quantity?'换成买到 0 份':'换回 100 份',()=>changeCard({quantity:quantity?0:100})))
    }
    if (!stamp) return {items,result:'按这张说明，今天买的能不能今天再卖？选一枚章。'}
    const judgment=judged(correct,'你盖对了。','你盖的章和说明对不上。','盖章'+verdicts.indexOf(stamp))
    if (!correct) {
      const reason = available==null?'只知道是跨境基金还不够。点「再查跟踪对象」，看它跟着什么走。':
        index?'按这张说明，这只基金今天买的份额今天就能卖。':'今天买的普通 A 股，要等到下一个交易日才能卖。'
      return {items,judgment,result:reason+'再选一次。'}
    }
    if (!quantity) return {items,judgment,result:'今天买到 0 份，没有新的份额可卖。'}
    const info = available==null?'还看不出它跟踪的东西能不能当天买、当天卖':available?'今天就能卖':'今天不能卖'
    const formula = available==null?'点「再查跟踪对象」，看看基金跟踪的是什么。':'这批今天能卖'+available+' '+unit+'。'
    return {items,judgment,formula,result:'今天新买的'+heading+'，按这份说明'+info+'。'}
  },s=>{
    const current = s.cards[s.index]
    return current.stamp===sameDay(s.index,current.details,current.quantity).verdict
  })
}

/** @type {Record<number,import('./story.js').Lab>} */
export const resaleLab = {1:turnDay,2:heldOrAvailable,3:envelope,4:readType}
