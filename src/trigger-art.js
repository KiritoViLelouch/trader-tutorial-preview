import {el} from './dom.js'
import {answerNumber,money} from './numbers.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {triggerGaps} from './trigger.js'
import {openings,fixedStop,followBids,follows,trailAt,validity,firstHit,events} from './trigger-math.js'
import {pairedStops,shareStubs,trailPlot,expiryTicket,triggerCard} from './trigger-visuals.js'

const scenarioLabels={'跳空':'开盘跌到 41 美元','刚碰线，有人出 48':'正好 48，有人出 48','刚碰线，有人出 47':'正好 48，有人出 47','刚碰线，有人出 46':'正好 48，有人出 46','没碰线':'开盘还在 49 美元','无买家':'开盘跌了，没人买'}
const gainOrLoss = n=>{
  const amount=money(Math.abs(n),2)+' 美元'
  return n===0?'不赚不亏（'+amount+'）':(n>0?'赚了 ':'亏了 ')+amount
}

/** 独立的两份持仓。第一拍不传买价，第二拍才核回单。 */
function stopRow(minimum,qty,last,bid,step) {
  const kind=minimum==null?'小安：没写最低价':'小北：最低卖 '+minimum+' 美元'
  const order=fixedStop({qty,last:step?last:null,bid:step===2?bid:null,minimum})
  const statuses={'未触发':'还没开始卖','已触发未成交':'开始卖了，还没有成交','已卖完':'已经全部卖出','已成交':'已经卖出'}
  const status=!order.submitted?'单子没送出':!step?'在等开盘第一笔成交':
    step===1 && order.hit ? minimum==null?'开始找买家':'在等出价够高的买家':statuses[order.status]
  let detail='这 2 股还没卖掉，还在这个人手里。'
  if (!order.submitted) detail='请看看卖出的股数是不是手里有的。'
  else if (order.sold) detail='（'+order.price+' − 52）× '+order.sold+' 股'
  else if (step===1 && order.hit) detail='单子开始等买家了。下一位买家出价前，还不知道会不会卖掉。'
  else if (!step) detail='成交价跌到 48 美元或更低，这张单才开始卖。'
  return {kind,status,price:order.price,net:order.net,detail}
}

/** @type {import('./story.js').Lab} */
function compare(state,save) {
  const start={sample:0,step:0,qty:2,expanded:-1,minimum:47}
  // 行情和下一拍始终在同一行，保留选择框本身，键盘换行情不会丢掉焦点。
  const select=el('select','trigger-sample')
  select.setAttribute('aria-label','换一种开盘的情况')
  for (const {label} of openings) {
    const option=el('option','',scenarioLabels[label])
    option.value=label
    select.append(option)
  }
  const controls=row(select)
  controls.classList.add('trigger-play')
  return experiment(state,save,start,triggerGaps[1],({sample,step,qty,expanded,minimum=47},change)=>{
    const {last,bid}=openings[sample]
    const rows=[null,minimum].map(minimum=>stopRow(minimum,qty,last,bid,step))
    select.value=openings[sample].label
    select.onchange=()=>{
      const index=openings.findIndex(o=>o.label===select.value)
      if (index!==-1) change({...start,sample:index,minimum})
    }
    const next=action('next',['看开盘第一笔成交','看接下来买家肯出多少钱','回到今天还没开盘的时候'][step],
      ()=>change({step:(step+1)%3,expanded:-1}),step<2)
    if (qty!==2) next.setAttribute('aria-disabled','true')
    if (controls.childElementCount===1) controls.append(next)
    else controls.lastElementChild.replaceWith(next)
    const items=[controls,pairedStops(rows,expanded,i=>change({expanded:expanded===i?-1:i}))]
    items.push(switches('给小北换一个最低卖价',[40,45,47],minimum,n=>change({minimum:n}),n=>'最低卖 '+n+' 美元'))
    if (step===0) {
      items.push(switches('试试他们各卖几股',[0,2,3],qty,n=>change({qty:n}),n=>'卖 '+n+' 股'))
      if (qty!==2) return {items,result:qty?'两个人各只有 2 股，不能各卖 3 股。这两张单都没送出去。':'你选了卖 0 股。这两张单都没送出去。'}
      return {items,result:'这两张单都可以留到第二天。正常交易时，成交价要跌到 48 美元或更低，单子才开始卖。'}
    }
    if (step===1) {
      return {items,result:'开盘第一笔成交是 '+last+' 美元。'+(last>48?'价钱还没跌到 48 美元，两张单都还没开始卖。':'两张单都开始等买家了，还不知道买家肯出多少钱。')}
    }
    const result=last>48?'第一笔成交是 49 美元。后来有买家出 48 美元，却没成交。两张单都还没开始卖。':
      bid==null?'成交到 '+last+' 美元，两张单都开始卖了。现在没有接这笔单的买家。':
      '成交到 '+last+' 美元以后，两张单都开始卖。买家出 '+bid+' 美元买 2 股。'+
      (bid<minimum?'小北的价钱还差 '+(minimum-bid)+' 美元，他的 2 股还在手里。':'两个人都能按 '+bid+' 美元卖完各自的 2 股。')
    return {items,result}
  },s=>s.step===2)
}

/** @type {import('./story.js').Lab} */
function tickets(state,save) {
  const start={minimum:47,offers:/** @type {number[]} */ ([]),marked:true}
  return experiment(state,save,start,triggerGaps[2],({minimum,offers,marked},change)=>{
    const {fills,left,received,net,mark}=followBids(minimum,offers,marked)
    const add=(label,price)=>action('offer'+price,label,()=>change({offers:[...offers,price],marked:true}))
    const items=[shareStubs(fills,minimum)]
    if (left===2 && !offers.length) items.push(row(add('来个买家，只出 39 美元',39),add('来个买家，出 47 美元，只要 1 股',47)))
    else if (left===2) items.push(add('来个买家，出 47 美元，只要 1 股',47))
    else if (left===1 && offers.at(-1)===47) items.push(row(add('再来个只出 39 美元的买家',39),add('再来个出 47 美元、只要 1 股的买家',47)))
    else if (left===1) items.push(add('再来个出 47 美元、只要 1 股的买家',47))
    items.push(row(action('floor',minimum===47?'把最低卖价改成 40 美元':'把最低卖价改回 47 美元',
      ()=>change({...start,minimum:minimum===47?40:47})),
      action('restart','回到开盘，重新开始等买家',()=>change({...start,minimum}))))
    if (left) items.push(action('mark',marked?'试试不知道剩下的股票值多少':'恢复剩下股票的估价',()=>change({marked:!marked})))
    const quote=offers.length ? '新来的买家出 '+offers.at(-1)+' 美元，想买 '+(offers.at(-1)===47?1:2)+' 股。':
      '开盘在 41 美元成交，卖单开始等买家。头一位买家出 40 美元，要 2 股。'
    const formula=quote+(left && mark!=null?'还没卖掉的股票，先按每股 '+mark+' 美元算。':'')
    const result='你已经收到 '+received+' 美元，手里还剩 '+left+' 股。'+
      (left?'这张单还在等人买剩下的股票。':'都卖完了，单子已经结束。')+
      (net==null?'还不知道剩下的股票值多少，先不能算这两股一共赚了还是亏了。点「恢复剩下股票的估价」，就能接着算。':
        (left?'把手里剩下的股票也按现在的估价算进去，这两股一共':'这两股一共')+gainOrLoss(net)+'。')
    return {items,formula,result,movement:net??undefined}
  })
}

/** @type {import('./story.js').Lab} */
function trailing(state,save) {
  const start={example:0,count:1,trial:0,sale:false}
  return experiment(state,save,start,triggerGaps[3],({example,count,trial,sale},change)=>{
    const {prices,distance,percent}=follows[example]
    const {high,line,hit,points,net,sold,price}=trailAt(example,count,sale)
    const hiding=trial!==line && !sale
    const items=[
      switches('你要从最高价往下留多远？',follows.map((_,i)=>i),example,i=>change({...start,example:i}),i=>follows[i].label),
      trailPlot(points,hiding?null:line,example===3 && count===3)]
    if (hiding) {
      const choices=[line-1,line,line+1]
      items.push(switches('你会把开始卖的线画在哪里？',choices,trial,v=>change.answer({trial:v},v===line?'next':''),v=>v+' 美元'))
      return {items,judgment:trial?judged(false,'','你画的线位置不对。','你会把开始卖的线画在哪里？'+choices.indexOf(trial)):undefined,
        result:trial?'从下单以来的最高价往下算。股价回落时，这条线不会往下走。':'看到这笔成交以后，选一个价钱，把开始卖的线画上去。'}
    }
    const judgment=trial===line ? judged(true,'你把线画对了。','') : undefined
    const formula='下单以后最高到了 '+high+' 美元。所以卖出线定在 '+(percent?high+' × 90%':high+' − '+distance)+' ＝ '+answerNumber(line)+' 美元。'
    if (sold) {
      items.push(action('next','回到第一笔，重新画线',()=>change({...start,example})))
      const result='你以 '+price+' 美元卖掉了这股，'+gainOrLoss(net)+'。'+(example===1?'后来涨到 26 美元，你手里已经没有这股了。':'')
      return {items,formula,result,movement:net}
    }
    if (hit!=null) {
      items.push(action('next','看看最后卖了多少钱',()=>change({sale:true}),true))
      return {items,formula,judgment,result:'成交到了 '+hit+' 美元，碰到或低过 '+line+' 美元的线，单子开始等买家。'}
    }
    const end=count===prices.length
    items.push(end?action('next','回到第一笔，重新画线',()=>change({...start,example})):
      action('next',example===3 && count===2?'过一夜，看看开盘第一笔':'看下一笔成交',()=>change({count:count+1,trial:0},'你会把开始卖的线画在哪里？0'),true))
    return {items,formula,judgment,result:'你把开始卖的线画在了 '+line+' 美元。'+(end?'最后一笔成交是 22 美元，还没有开始卖。你手里还有 1 股。':'卖单还没开始卖。看看下一笔价格会不会碰到这条线。')}
  },s=>s.count>=3 && s.trial===trailAt(s.example,s.count).line)
}

const validityText={'未启用':'券商还没接单','已卖完':'这两股都已经卖完了','已撤余单':'剩下的单子已经撤掉','已到期':'单子到期了','撤单处理中':'券商还没确认撤单','部分成交':'单子已经卖掉一部分','仍有效':'单子还在等买家'}
const moments=[
  {label:'看星期一还没接单时',day:14,minute:899},{label:'看星期一收盘时',day:14,minute:960},
  {label:'看星期二开盘时',day:15,minute:570},{label:'看星期三收盘时',day:16,minute:960}
]

/** @type {import('./story.js').Lab} */
function expiry(state,save) {
  const start={point:-1,end:14,sold:0,cancel:'未撤',guess:-1}
  return experiment(state,save,start,triggerGaps[4],({point,end,sold,cancel,guess},change)=>{
    const current=moments[point]
    const ticket=current && validity({...current,end,sold,cancel})
    const remainingQuestion='猜星期二还有几股挂着等卖'
    const hidden=!ticket || point===2 && guess<0 && ticket.active!=null
    const items=[
      switches('选这张单能留到什么时候',[14,16],end,d=>change({end:d,cancel:'未撤',guess:-1}),d=>d===14?'只管星期一这一天':'一直留到星期三收盘'),
      expiryTicket(end+'日 16:00',current?.label??'星期一 15:00 接单',hidden?null:ticket.held,
        hidden?null:ticket.active,hidden?'先看看单子什么时候结束':validityText[ticket.status]),
      switches('找一个时间看看单子还在不在',moments.map((_,i)=>i),point,i=>change({point:i,guess:-1}),i=>moments[i].label)]
    if (!current) return {items,result:'券商在纽约时间 12 月 14 日接下这张卖 2 股的单。单子能留多久，要看确认单上的日期。先选一个时间来看。'}
    if (!point) return {items,result:'星期一 15:00，券商才接这张单。现在还没有接单，所以不会开始卖。'}
    items.push(switches('星期一卖掉了几股？',[0,1,2],sold,n=>change({sold:n,cancel:'未撤',guess:-1}),
      n=>['试试星期一没有卖出','试试星期一卖了 1 股','试试星期一全部卖出'][n]))
    if (point===2 && end===16 && sold<2) items.push(
      switches('星期二要不要撤掉剩下的单？',['未撤','处理中','已确认'],cancel,c=>change({cancel:c,guess:-1}),c=>c==='未撤'?'保留这张卖单':c==='处理中'?'请求撤掉，等券商确认':'查看券商确认撤掉之后'))
    if (ticket.active===null) return {items,result:'券商还在处理撤单。先等确认，再看还有几股在单里，以免把同一批股票又挂一遍。'}
    if (point===2) {
      items.push(switches(remainingQuestion,[0,1,2],guess,n=>change.answer({guess:n}),n=>'我猜还有 '+n+' 股挂着'))
      if (hidden) return {items,result:'先猜一下，星期二早上还有几股挂着等卖？'}
    }
    const judgment=point===2?judged(ticket.active===guess,'你猜对了还挂着的股数。','你没猜对。手里还有几股，和单子还在卖几股，要分开数。',remainingQuestion+guess):undefined
    const result=validityText[ticket.status]+'。你手里还有 '+ticket.held+' 股，这张单还有 '+ticket.active+' 股挂着等卖。'
    return {items,result,judgment}
  },s=>s.point===1 || s.point===3 || s.point===2 && s.guess>=0)
}

/** @type {import('./story.js').Lab} */
function conditions(state,save) {
  const start={rule:'甲',begin:0,count:0,message:'',previewing:false,guess:-1}
  return experiment(state,save,start,triggerGaps[5],({rule,begin,count,message,previewing,guess},change)=>{
    const extended=rule==='乙'
    const quote=rule==='丙'
    const switchTo=next=>change({...start,rule:next,begin})
    /** @type {HTMLElement[]} */
    const items=[
      switches('换一家模拟券商，看看它按什么规则办',['甲','乙','丙','没写明'],rule,r=>switchTo(r),r=>r==='没写明'?'看没写清楚的说明':'看券商'+r+'的说明')]
    if (rule==='没写明') return {items,result:'这份说明没写什么时候看价格，也没写看哪种价。先向券商查清楚，才能判断单子会不会开始卖。'}
    const basis=quote?'买一':'合资格成交'
    const card=triggerCard(extended?'开盘前、正常开市时和收盘后':'只在正常开市时',basis,
      ()=>quote?change({message:'券商丙只在正常开市时看价格。先点看哪种价，换回券商甲再试。'}):switchTo(extended?'甲':'乙'),
      ()=>extended?change({message:'券商乙只看成交价。先点什么时候看价格，换回券商甲再试。'}):switchTo(quote?'甲':'丙'))
    items.push(card,switches('选单子从什么时候开始看价钱',[0,1],begin,b=>change({...start,rule,begin:b}),
      b=>b===0?'星期一收盘前开始看价':'星期二开盘前开始看价'))
    const record=firstHit(rule,begin,count)
    const finished=record?.hit || count+begin===events.length
    const describe = event=>event.when+' '+event.period+'。成交 '+event.last+' 美元'+
      (event.bid==null?'。':'，买家最高出 '+event.bid+' 美元。')
    if (previewing && !finished) {
      const event = events[begin+count]
      items.push(switches('看了这条价格，你觉得单子会不会开始卖？',[1,0],guess,
        n=>change.answer({count:count+1,guess:n,previewing:false,message:''},'event'),
        n=>n?'我猜会开始卖':'我猜还不会开始卖'))
      return {items,formula:describe(event),result:'先猜一猜，这笔价格会不会让单子开始卖。'}
    }
    items.push(action('event',finished?'从第一条价格重新试':'看看下一条价格',
      ()=>change({count:finished?0:count,previewing:!finished,guess:-1,message:''}),true))
    if (message) return {items,result:message}
    const priceName=quote?'买家出的最高价':'刚刚的成交价'
    if (!record) return {items,result:'券商'+rule+'看'+priceName+'，价钱到 48 美元或更低才开始卖。'+
      (extended?'开盘前、正常开市时和收盘后都可以送单。这家券商的夜盘另算。':'这张单只在正常开市时看价格。')}
    const {event,price,status,hit}=record
    const result=status==='时段不符'?'这笔不算。单子只在正常开市时看价，开盘也不会补算旧成交。':
      !hit?'这个时段会看价，但'+priceName+(status==='缺少记录'?'没有写出来，要先查券商。':'还高于 48 美元，单子接着等。'):
      '这张单开始卖了。这个时段会看价，'+priceName+'到了 48 美元或更低。'+
        (price==null?'现在还没成交。':'随后有买家出 '+price+' 美元，这 1 股卖掉了。')
    const judgment=guess>=0?judged(hit===Boolean(guess),'你猜对了。','你没有猜对，看看是时间不对还是价钱不对。'):undefined
    return {items,formula:describe(event),result,judgment}
  },s=>s.count>0 && !!firstHit(s.rule,s.begin,s.count)?.hit)
}

/** @type {Record<number,import('./story.js').Lab>} */
const experiments={1:compare,2:tickets,3:trailing,4:expiry,5:conditions}
export function triggerLab(part,state,save) {
  const lab=experiments[part](state,save)
  lab.classList.add('trigger-controls')
  return lab
}
