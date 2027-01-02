import {action,adjusters,row,switches,experiment} from './experiment.js'
import {tint,verdict} from './alert.js'
import {el,keepInView} from './dom.js'
import {live} from './stock-art.js'
import {money,whole} from './numbers.js'
import {watchGaps} from './watch.js'
import {openingSlip,ticketStack,checkTicket,viewTimes,fiveViews,threeViews,inspectViews,toggleView,
  viewNote,closingSlip} from './watch-math.js'
import {matchSlips,orderTrail,visitStrip,reminders} from './watch-visuals.js'

const price=n=>money(n)+' 元'

/** @type {import('./story.js').Lab} */
function provisional(state,save) {
  const initial={time:/** @type {import('./watch-math.js').OpeningTime} */ ('9:18'),
    example:/** @type {import('./watch-math.js').OpeningCase} */ ('甲')}
  return experiment(state,save,initial,watchGaps[1],({time,example},change)=>{
    const ticket=openingSlip(time,example)
    const {reference,qty,open,bought,amount,priceGap,quantityGap}=ticket
    const items=[matchSlips(ticket,t=>change({time:t}))]
    if (time!=='9:25') {
      const delta=time==='9:23'?'比 9:18 高 '+price(priceGap)+'，多 '+quantityGap+' 股。':''
      const result=time+' 试配价 '+price(reference)+'，试配 '+qty+' 股。'+delta+'自己的成交还得看回执。'
      return {items,result}
    }
    items.push(switches('换开盘记录',/** @type {import('./watch-math.js').OpeningCase[]} */ (['甲','乙','无开盘成交','缺回执']),example,
      id=>change({example:id}),id=>id==='甲'||id==='乙'?id+'组':id))
    if (open==null) return {items,result:'还没有开盘价。'}
    if (bought==null) return {items,result:'开盘价 '+price(open)+'。没收到自己的回执，成交股数还不能填。'}
    const result='开盘价 '+price(open)+'，这张买单在开盘时成交 '+bought+' 股。'+
      (bought?'股款 '+money(open)+' × 100 ＝ '+whole(amount)+' 元。':'开盘价超过你愿付的 10.20 元。')
    return {items,result}
  },s=>s.time==='9:25')
}

/** @type {import('./story.js').Lab} */
function findOrder(state,save) {
  const initial={sample:/** @type {import('./watch-math.js').OrderCase} */ ('分次成交'),through:0,notice:''}
  return experiment(state,save,initial,watchGaps[2],({sample,through,notice},change)=>{
    const tickets=ticketStack(sample)
    const own=tickets.filter(t=>t.ref==='01')
    const current=through?checkTicket(own[through-1],own[through-2]??null):null
    const steps=tickets.map(t=>({
      time:t.time,ref:t.ref,detail:'累计成 '+t.filled+' 股'+(t.cancelled?'，撤 '+t.cancelled+' 股已确认':''),
      matched:own.slice(0,through).includes(t)
    }))
    const trail=orderTrail(steps,i=>{
      const t=tickets[i]
      if (!t) return
      const next=own.indexOf(t)
      if (next<0) return change({notice:'02 号也是晴禾，和 01 号分开记。'})
      if (next<through) return change({notice:'这张已核过，不能重复加。'})
      if (next>through) return change({notice:'先核 '+own[through].time+' 那张。'})
      if (!checkTicket(t,own[through-1]??null)) return change({notice:'累计数超过原报，先停下来查编号。'})
      change({through:through+1,notice:''})
    })
    const items=[trail,action('price','只看今天股价',()=>change({notice:'开盘 10 元。只看价格，自己的记录不变。'})),
      switches('换一组回执',/** @type {import('./watch-math.js').OrderCase[]} */ (['分次成交','开盘全成','数字有误']),sample,
        name=>change({...initial,sample:name}))]
    const result=current?'原报 300 股，已买 '+current.filled+' 股，已撤 '+current.cancelled+' 股，还有 '+current.waiting+' 股在等。':
      '原报 300 股。已买 —，已撤 —，还在等 —。'
    const added=current && through===2?'这次新增 '+current.added+' 股。':''
    return {items,result:(notice||added)+result}
  },s=>s.through===(s.sample==='开盘全成'?1:3))
}

/** @type {import('./story.js').Lab} */
function planViews(state,save) {
  const initial={mission:/** @type {import('./watch-math.js').Mission} */ ('三件事'),selected:[...fiveViews],notice:''}
  return experiment(state,save,initial,watchGaps[3],({mission,selected,notice},change)=>{
    const {looks,missed,answered}=inspectViews(mission,selected)
    const strip=visitStrip(viewTimes,selected,time=>{
      const next=toggleView(selected,time)
      if (!next) return change({notice:'本题已选五眼。先点掉一眼再选。'})
      const note=next.includes(time)?time+'，'+viewNote(time)+'。':'取消 '+time+'。'
      change({selected:next,notice:note})
    })
    const items=[strip,row(action('five','试五眼',()=>change(initial)),
      action('three','换三眼',()=>change({mission:'三件事',selected:[...threeViews],notice:'比五眼少两眼。'})),
      action('close','只问收盘',()=>change({mission:'只问收盘',selected:['15:01'],notice:'只查正式收盘。'})),
      action('none','没任务',()=>change({mission:'没任务',selected:[],notice:'没有要查的事。'})))]
    const todo=missed.length?'还缺'+missed.join('、')+'。':mission==='没任务'?'可以一眼也不选。':'今天想查的都查到了。'
    const result=notice+'你选了 '+looks+' 眼，答得出 '+answered+' 个问题。'+todo
    return {items,result}
  })
}

/** @type {import('./story.js').Lab} */
function closeBell(state,save) {
  const initial={order:/** @type {string|null} */ (null),close:/** @type {string|null} */ (null),
    sample:/** @type {import('./watch-math.js').ClosingCase} */ ('撤回确认')}
  return experiment(state,save,initial,watchGaps[4],({order,close,sample},change)=>{
    const status=closingSlip(sample,order,close)
    const {skip,early,late,missing,filled,cancelled}=status
    const chart=reminders(order,close,skip,(key,time)=>change({[key]:time}))
    const items=[chart,switches('试一张回执',/** @type {import('./watch-math.js').ClosingCase[]} */ (['撤回确认','又成一笔','缺回执','没有余单']),
      sample,name=>change({sample:name}),name=>name==='又成一笔'?'确认前又成 100 股':name)]
    const reference=close==='14:58'?'参考价 '+price(status.reference)+'。':''
    const final=!close?'再选记收盘的时刻。':close+' 记收盘，'+(status.close==null?
      reference+'正式收盘价还没出来。等记录发出再看。':
      '正式收盘价 '+price(status.close)+'，比 14:58 参考价 '+price(status.reference)+'高 '+price(status.diff)+'。')
    const wait=skip?'已没有在等的单，省掉查单。':!order?'原报 300 股，14:50 已成 100 股。请先选查原单的时刻。':
      missing?'缺少回执，不能当作已经撤掉。':early?(sample==='又成一笔'?'先成 100 股，确认前又成 100 股。':'余单撤销已确认。'):
      order==='14:58'?'已不受理这种撤销。':'竞价已结束。'
    const assumption=late && !skip && filled!=null?'假设收盘时余单全成。':''
    const total=filled==null?'':'共成交 '+filled+' 股，确认撤掉 '+cancelled+' 股。'
    const stamp=order && !skip?order+' 查原单，':''
    return {items,result:stamp+wait+assumption+total+final}
  },s=>s.close==='15:01' && (!!s.order||s.sample==='没有余单'))
}

/** @type {Record<number,import('./story.js').Lab>} */
export const watchLab={1:provisional,2:findOrder,3:planViews,4:closeBell}

const reconnectChoices=['看最新股价','按编号查原单','再报 1,000 股']
const reconnectReplies=[
  '最新股价看不出原单成交了多少。',
  '先查原单的成交和撤单状态。',
  '断网时原单仍可能成交，重报可能多买。'
]
const reconnectReceipts=[
  {filled:'1,000 股',label:'未成交',remaining:'0 股',choices:['再报 1,000 股','不用补'],answer:1,
    yes:'原单已买满 1,000 股，不用补。',no:'把原单已成的 1,000 股算进去。'},
  {filled:'400 股',label:'还在排',remaining:'600 股',choices:['等原单','再报 1,000 股'],answer:0,
    yes:'余下 600 股还可能成交，不能再报一整笔。',no:'那 600 股还在排，可能接着成交。'},
  {filled:'400 股',label:'确认已撤',remaining:'600 股',choices:['等原单','还想买才补 600 股'],answer:1,
    yes:'600 股已确认撤掉。还想买才补 600 股。',no:'这 600 股已经撤掉，不会再成交。'}
]

/** A8.2 随堂练习之后的三张独立模拟回单。
 * @param {{reconnect?:{entry?:number,current?:number,answers?:Record<number,number>}}} state
 * @param {()=>void} save */
export function reconnectCheck(state,save) {
  const record=state.reconnect ??= {}
  const panel=el('details','terms chart-more watch-reconnect')
  const title=el('summary','','发单后断网')
  const prompt=el('p','bench-formula')
  const work=el('div')
  const reply=live(el('p','feedback'))
  reply.setAttribute('role','status')
  panel.append(title,prompt,work,reply)

  /** @param {string} label @param {string} value */
  function field(label,value) {
    const node=el('div','watch-paper-field')
    node.append(el('dt','',label),el('dd','',value))
    return node
  }

  /** @param {boolean|null} ok @param {string} text @param {boolean} fresh */
  function mark(ok,text,fresh) {
    reply.textContent=ok===null?'':(ok?'答对了。':'再想想。')+text
    verdict(reply,ok,fresh)
    if (fresh && ok!==null) keepInView(reply)
  }

  /** @param {string[]} choices @param {number|undefined} picked @param {number} answer
   * @param {(choice:number)=>void} select */
  function options(choices,picked,answer,select) {
    const decisions=adjusters('选择后立即核对',...choices.map((choice,i)=>{
      const control=action('watch-reconnect-answer-'+i,choice,()=>select(i))
      control.setAttribute('aria-pressed',String(picked===i))
      if (picked===i) tint(control,i===answer)
      return control
    }))
    decisions.classList.add('art-choices')
    return decisions
  }

  function render(focus='',fresh=false) {
    const complete=reconnectReceipts.filter((item,i)=>record.answers?.[i]===item.answer).length
    title.textContent='发单后断网'+(complete?' · 核对 '+complete+' / 3 张':'')
    /** @type {boolean|null} */
    let ok=null
    let message=''
    if (record.entry!==1) {
      prompt.textContent='模拟题。报买 1,000 股后断网。连上后先查什么？'
      work.replaceChildren(options(reconnectChoices,record.entry,1,i=>{
        record.entry=i
        save()
        render(i===1?'换一张回单0':'watch-reconnect-answer-'+i,true)
      }))
      if (record.entry!=null) {
        ok=false
        message=reconnectReplies[record.entry]
      }
    } else {
      const positions=[0,1,2]
      const current=positions.includes(record.current)?record.current:0
      const item=reconnectReceipts[current]
      const picked=record.answers?.[current]
      prompt.textContent='原报 1,000 股，接下来怎么做？'
      const tabs=switches('换一张回单',positions,current,i=>{
        record.current=i
        save()
        render('换一张回单'+i)
      },i=>'第 '+(i+1)+' 张')
      const receipt=el('div','watch-panel')
      receipt.id='watch-reconnect-receipt'
      const paper=el('div','watch-paper watch-my-paper')
      const facts=el('dl','watch-paper-fields')
      facts.append(field('累计成交',item.filled),field(item.label,item.remaining))
      paper.append(el('strong','watch-paper-title','买入回单'),facts)
      receipt.append(paper)
      const decisions=options(item.choices,picked,item.answer,i=>{
        const answers=record.answers ??= {}
        answers[current]=i
        save()
        render('watch-reconnect-answer-'+i,true)
      })
      decisions.setAttribute('aria-describedby',receipt.id)
      work.replaceChildren(tabs,receipt,decisions)
      if (picked!=null) {
        ok=picked===item.answer
        message=ok?item.yes:item.no
      } else if (fresh) {
        ok=true
        message=reconnectReplies[1]
      }
    }
    if (focus) Array.from(work.querySelectorAll('button')).find(control=>control.dataset.focus===focus)?.focus({preventScroll:true})
    mark(ok,message,fresh)
  }
  render()
  return panel
}
