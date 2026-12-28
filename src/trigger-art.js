import {el} from './dom.js'
import {answerNumber,money} from './numbers.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {triggerGaps} from './trigger.js'
import {openings,fixedStop,followBids,follows,trailAt,validity,firstHit,events} from './trigger-math.js'
import {pairedStops,shareStubs,trailPlot,expiryTicket,triggerCard} from './trigger-visuals.js'

const signed = n=>money(n,2,true)+' 美元'

/** 独立的两份持仓。第一拍不传买价，第二拍才核回单。 */
function stopRow(minimum,qty,last,bid,step) {
  const kind=minimum==null?'止损市价':'止损限价'
  const order=fixedStop({qty,last:step?last:null,bid:step===2?bid:null,minimum})
  const status=!order.submitted?'不发单':!step?'等第一笔':
    step===1 && order.hit ? minimum==null?'找买家':'至少卖 47':order.status
  let detail='没卖出，仍持有 2 股。'
  if (!order.submitted) detail='检查卖出股数。'
  else if (order.sold) detail='（'+order.price+' − 52）× '+order.sold+' 股'
  else if (step===1 && order.hit) detail='先启动，再等下一位买家。'
  else if (!step) detail='触发价 48 美元。'
  return {kind,status,price:order.price,net:order.net,detail}
}

/** @type {import('./story.js').Lab} */
function compare(state,save) {
  const start={sample:0,step:0,qty:2,expanded:-1}
  // 行情和下一拍始终在同一行，保留选择框本身，键盘换行情不会丢掉焦点。
  const select=el('select','trigger-sample')
  select.setAttribute('aria-label','换一组行情')
  for (const {label} of openings) {
    const option=el('option','',label.startsWith('刚碰线') ? label : '行情 · '+label)
    option.value=label
    select.append(option)
  }
  const controls=row(select)
  controls.classList.add('trigger-play')
  return experiment(state,save,start,triggerGaps[1],({sample,step,qty,expanded},change)=>{
    const {last,bid}=openings[sample]
    const rows=[null,47].map(minimum=>stopRow(minimum,qty,last,bid,step))
    select.value=openings[sample].label
    select.onchange=()=>{
      const index=openings.findIndex(o=>o.label===select.value)
      if (index!==-1) change({...start,sample:index})
    }
    const next=action('next',['出现第一笔','看接下来谁肯买','回到开盘前'][step],
      ()=>change({step:(step+1)%3,expanded:-1}),step<2)
    if (qty!==2) next.setAttribute('aria-disabled','true')
    if (controls.childElementCount===1) controls.append(next)
    else controls.lastElementChild.replaceWith(next)
    const items=[controls,pairedStops(rows,expanded,i=>change({expanded:expanded===i?-1:i}))]
    if (step===0) {
      items.push(switches('每张卖单的数量',[0,2,3],qty,n=>change({qty:n}),n=>'卖 '+n+' 股'))
      if (qty!==2) return {items,result:qty?'只有 2 股，不能卖 3 股。整单不发。':'0 股不发单。'}
      return {items,result:'这节和下节的单都跨夜有效。常规时段成交到 48 或更低才启动。'}
    }
    if (step===1) {
      return {items,result:'开盘第一笔 '+last+' 美元。'+(last>48?'还没碰线，两张都没启动。':'两张都启动，先别填卖价。')}
    }
    const result=last>48?'成交 49 美元。后来只有 48 的报价，没有新成交，两张都未触发。':
      bid==null?'成交 '+last+' 美元，已启动。无可成交报价，查订单状态。':
      last+' 启动，买家出 '+bid+' 接 2 股。'+(bid<47?'限价还差 '+(47-bid)+' 美元，剩 2 股。':'两张都按 '+bid+' 美元卖完。')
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
    if (left===2 && !offers.length) items.push(row(add('只出 39',39),add('有人接一股',47)))
    else if (left===2) items.push(add('有人接一股',47))
    else if (left===1 && offers.at(-1)===47) items.push(row(add('又跌到 39',39),add('有人再接',47)))
    else if (left===1) items.push(add('有人再接',47))
    items.push(row(action('floor',minimum===47?'只换最低价为 40':'换回最低价 47',
      ()=>change({...start,minimum:minimum===47?40:47})),
      action('restart','重播开盘',()=>change({...start,minimum}))))
    if (left) items.push(action('mark',marked?'没有估价':'恢复估价',()=>change({marked:!marked})))
    const quote=offers.length ? '这位出 '+offers.at(-1)+' 美元，想买 '+(offers.at(-1)===47?1:2)+' 股。':
      '开盘成交 41 后已启动。第一位出 40 美元，能接两股。'
    const formula=quote+(left && mark!=null?'余股暂按 '+mark+' 美元估。':'')
    const result='已收 '+received+' 美元，还拿着 '+left+' 股。'+
      (net==null?'缺估价，先不算总盈亏。':(left?'总盈亏估计 ':'全部卖完，实际盈亏 ')+signed(net)+'。')
    return {items,formula,result,movement:net??undefined}
  })
}

/** @type {import('./story.js').Lab} */
function trailing(state,save) {
  const start={example:0,count:1,trial:0,sale:false}
  return experiment(state,save,start,triggerGaps[3],({example,count,trial,sale},change)=>{
    const {prices,distance,percent}=follows[example]
    const {high,line,hit,points,net,sold,price}=trailAt(example,count,sale)
    const hiding=count===3 && trial!==line
    const items=[
      switches('设单条件',follows.map((_,i)=>i),example,i=>change({...start,example:i}),i=>follows[i].label),
      trailPlot(points,hiding?null:line,example===3 && count===3)]
    if (hiding) {
      const choices=percent?[18,20.7,21.6]:distance===1?[19,22,23]:[18,21,22]
      items.push(switches('补出触发线',choices,trial,v=>change.answer({trial:v},v===line?'next':''),v=>v+' 美元'))
      return {items,judgment:trial?judged(false,'','这条线的位置不对。','补出触发线'+choices.indexOf(trial)):undefined,
        result:trial?'回到设单后的最高价再减，线不会跟着回落。':'价格回落了。点出线该停的位置。'}
    }
    const judgment=count===3 && trial===line ? judged(true,'线的位置对了。','') : undefined
    const formula='最高 '+high+' 美元，'+(percent?high+' × 90%':high+' − '+distance)+' ＝ '+answerNumber(line)+' 美元。'
    if (sold) {
      items.push(action('next','从设单重看',()=>change({...start,example})))
      const result='卖在 '+price+' 美元，实际盈亏 '+signed(net)+'。'+(example===1?'后来涨到 26，已经没有持股。':'')
      return {items,formula,result,movement:net}
    }
    if (hit!=null) {
      items.push(action('next','看成交回单',()=>change({sale:true}),true))
      return {items,formula,judgment,result:hit+' 美元已经启动，线停在 '+line+' 美元。等实际成交。'}
    }
    const end=count===prices.length
    items.push(end?action('next','从设单重看',()=>change({...start,example})):
      action('next',example===3 && count===2?'过一夜看开盘':'下一笔',()=>change({count:count+1},count===2?'补出触发线0':'next'),true))
    return {items,formula,judgment,result:'线在 '+line+' 美元。'+(end?'最新 22 美元，未触发，仍持有 1 股。':'还没启动，继续跟。')}
  },s=>s.count>=3 && s.trial===trailAt(s.example,s.count).line)
}

const moments=[
  {label:'受理前',day:14,minute:899},{label:'周一收盘',day:14,minute:960},
  {label:'周二开盘',day:15,minute:570},{label:'周三收盘',day:16,minute:960}
]

/** @type {import('./story.js').Lab} */
function expiry(state,save) {
  const start={point:-1,end:14,sold:0,cancel:'未撤',guess:-1}
  return experiment(state,save,start,triggerGaps[4],({point,end,sold,cancel,guess},change)=>{
    const current=moments[point]
    const ticket=current && validity({...current,end,sold,cancel})
    const hidden=!ticket || point===2 && guess<0 && ticket.active!=null
    const items=[
      switches('期限',[14,16],end,d=>change({end:d,cancel:'未撤',guess:-1}),d=>d===14?'当日有效':'跨日到周三'),
      expiryTicket(end+'日 16:00',current?.label??'周一 15:00 受理',hidden?null:ticket.held,
        hidden?null:ticket.active,hidden?'先看到期日':ticket.status),
      switches('查看委托记录',moments.map((_,i)=>i),point,i=>change({point:i,guess:-1}),i=>moments[i].label)]
    if (!current) return {items,result:'美东 12 月 14 日受理 2 股，按确认书上印的日期到期。先点一个时刻。'}
    if (!point) return {items,result:'周一 15:00 才受理，现在尚未启用，不能启动卖出。'}
    items.push(switches('周一成交股数',[0,1,2],sold,n=>change({sold:n,cancel:'未撤',guess:-1}),
      n=>['周一没卖','周一卖 1 股','周一卖完'][n]))
    if (point===2 && end===16 && sold<2) items.push(
      switches('周二撤余单',['未撤','处理中','已确认'],cancel,c=>change({cancel:c,guess:-1}),c=>c==='未撤'?'不撤单':c==='处理中'?'撤单处理中':'撤销已确认'))
    if (ticket.active===null) return {items,result:'撤单申请处理中，余量先查结果，别另发重复单。'}
    if (point===2) {
      items.push(switches('周二仍挂几股',[0,1,2],guess,n=>change.answer({guess:n}),n=>'挂 '+n+' 股'))
      if (hidden) return {items,result:'翻开前先猜，周二还挂几股？'}
    }
    const judgment=point===2?judged(ticket.active===guess,'余单股数对了。','持有和挂着分开数。','周二仍挂几股'+guess):undefined
    const result=ticket.status+'。还持有 '+ticket.held+' 股，这张单还管 '+ticket.active+' 股。'
    return {items,result,judgment}
  },s=>s.point===1 || s.point===3 || s.point===2 && s.guess>=0)
}

/** @type {import('./story.js').Lab} */
function conditions(state,save) {
  const start={rule:'甲',begin:0,count:0,message:''}
  return experiment(state,save,start,triggerGaps[5],({rule,begin,count,message},change)=>{
    const extended=rule==='乙'
    const quote=rule==='丙'
    const switchTo=next=>change({rule:next,count:0,message:''})
    /** @type {HTMLElement[]} */
    const items=[
      switches('券商的模拟说明',['甲','乙','丙','没写明'],rule,r=>switchTo(r))]
    if (rule==='没写明') return {items,result:'先查说明。没有写明时段和依据，不猜启动或成交。'}
    const basis=quote?'买一':'合资格成交'
    const card=triggerCard(extended?'盘前、常规和盘后':'仅常规',basis,
      ()=>quote?change({message:'丙只给出常规时段。先点触发依据换回甲。'}):switchTo(extended?'甲':'乙'),
      ()=>extended?change({message:'乙只看成交。先点生效时段换回甲。'}):switchTo(quote?'甲':'丙'))
    items.push(card,switches('启用时间',[0,1],begin,b=>change({begin:b,count:0,message:''}),
      b=>b===0?'周一收盘前启用':'周二盘前启用'))
    const record=firstHit(rule,begin,count)
    const finished=record?.hit || count+begin===events.length
    items.push(action('event',finished?'重放':'下一条行情',()=>change({count:finished?0:count+1,message:''}),true))
    if (message) return {items,result:message}
    if (!record) return {items,result:rule+'看'+basis+'，到 48 美元或更低才启动。'+
      (extended?'允许在这三段送出并执行，不含夜盘。':'只看常规。')}
    const {event,price,status,hit}=record
    const formula=event.when+' '+event.period+'。成交 '+event.last+' 美元'+(event.bid==null?'。':'，买一 '+event.bid+' 美元。')
    const result=status==='时段不符'?'跳过这条。只看常规，开盘也不补算旧成交。':
      !hit?'时段符合，'+basis+(status==='缺少记录'?'没有记录，先查说明。':'还高于 48，继续等。'):
      '时段符合，'+basis+'到线或更低，启动。'+(price==null?'还没成交。':'随后有人出 '+price+' 美元，1 股卖完。')
    return {items,formula,result}
  },s=>s.count>0 && !!firstHit(s.rule,s.begin,s.count)?.hit)
}

/** @type {Record<number,import('./story.js').Lab>} */
const experiments={1:compare,2:tickets,3:trailing,4:expiry,5:conditions}
export function triggerLab(part,state,save) {
  const lab=experiments[part](state,save)
  lab.classList.add('trigger-controls')
  return lab
}
