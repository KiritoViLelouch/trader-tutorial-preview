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
      const result=time+' 按现在的买卖单试算，每股 '+price(reference)+'，能配成 '+qty+' 股。'+delta+'你买到了多少股，要等交易所通知。'
      return {items,result}
    }
    items.push(switches('换一种开盘情况',/** @type {import('./watch-math.js').OpeningCase[]} */ (['甲','乙','无开盘成交','缺回执']),example,
      id=>change({example:id}),id=>id==='甲'||id==='乙'?id+'组':
        id==='缺回执'?'还没有收到成交的消息':'开盘时没有成交'))
    if (open==null) return {items,result:'还没有开盘价。'}
    if (bought==null) return {items,result:'开盘价 '+price(open)+'。还没收到你这张单的成交消息。买了多少股还不能填，也不能当成 0 股。'}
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
      time:t.time,ref:t.ref,detail:'一共买到 '+t.filled+' 股'+(t.cancelled?'，撤 '+t.cancelled+' 股已确认':''),
      matched:own.slice(0,through).includes(t)
    }))
    const trail=orderTrail(steps,i=>{
      const t=tickets[i]
      if (!t) return
      const next=own.indexOf(t)
      if (next<0) return change({notice:'02 号也买晴禾，但它是另一张单，和 01 号分开记。请点 01 号。'})
      if (next<through) return change({notice:'这张已经看过了，不能重复加。接着看同一单号的下一张。'})
      if (next>through) return change({notice:'时间顺序不对。先看 '+own[through].time+' 那张。'})
      if (!checkTicket(t,own[through-1]??null)) return change({notice:'累计买到的股数超过了你要买的股数。先核对单号。'})
      change({through:through+1,notice:''})
    })
    const items=[trail,action('price','只看今天的股价',()=>change({notice:'开盘价是 10 元。光看股价，看不出你买了多少。点 01 号单的记录查一查。'})),
      switches('换一组买单记录',/** @type {import('./watch-math.js').OrderCase[]} */ (['分次成交','开盘全成','数字有误']),sample,
        name=>change({...initial,sample:name}),name=>name==='开盘全成'?'开盘时全买到了':name)]
    const result=current?(current.waiting
      ? '原来要买 300 股，已经买到 '+current.filled+' 股，还有 '+current.waiting+' 股在等，没撤单。'
      : current.cancelled ? '已经买到 '+current.filled+' 股，另外 '+current.cancelled+' 股撤掉了，没有单子在等。'
      : '300 股全买到了，没有撤单，也没有单子在等。'):
      '原来要买 300 股。还不知道买到多少股。先点 01 号单最早的那张记录。'
    const added=current && through===2?'这次又买到 '+current.added+' 股。':''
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
      if (!next) return change({notice:'已经选了五个时间。再点一个选过的时间，取消后才能换。'})
      const note=next.includes(time)?time+'，'+viewNote(time)+'。':'取消 '+time+'。'
      change({selected:next,notice:note})
    })
    const items=[strip,row(action('five','试试一天看五次',()=>change(initial)),
      action('three','改成一天看三次',()=>change({mission:'三件事',selected:[...threeViews],notice:'比刚才少看两次。'})),
      action('close','只问收盘',()=>change({mission:'只问收盘',selected:['15:01'],notice:'今天只想知道收盘价。'})),
      action('none','没任务',()=>change({mission:'没任务',selected:[],notice:'没有要查的事。'})))]
    const todo=missed.length?'还缺'+missed.join('、')+'。':mission==='没任务'?'不看也可以。':'今天想查的都查到了。'
    const result=notice+'你选了 '+looks+' 次，能回答 '+answered+' 个问题。'+todo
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
    const items=[chart,switches('选一种情况，再看你查得早还是晚',/** @type {import('./watch-math.js').ClosingCase[]} */ (['撤回确认','又成一笔','缺回执','没有余单']),
      sample,name=>change({sample:name}),name=>({
        '又成一笔':'如果及时查，撤单前又买到 100 股','缺回执':'还没收到撤单确认',
        '没有余单':'已经没有单子在等','撤回确认':'如果及时查，能撤掉剩下的 200 股'
      })[name])]
    const reference=close==='14:58'?'参考价 '+price(status.reference)+'。':''
    const final=!close?'再选一个时间记下收盘价。':close+' 记下收盘价，'+(status.close==null?
      reference+'正式收盘价还没出来。等记录发出再看。':
      '正式收盘价 '+price(status.close)+'，比 14:58 参考价 '+price(status.reference)+'高 '+price(status.diff)+'。')
    const wait=skip?'没有还在排队的单子，直接选时间记下收盘价。':!order?'原来要买 300 股，14:50 已经买到 100 股。先选一个时间查原来的单。':
      missing?'还没收到撤单确认，不能当作已经撤掉。':early?(sample==='又成一笔'?'先买了 100 股，撤单前又买到 100 股。':'已经确认，没成交的部分撤掉了。'):
      order==='14:58'?'现在交易所已经不接受撤单了。':'竞价已结束。'
    const assumption=late && !skip && filled!=null?'亮着的按钮说的是 14:50 就查会怎样。这次你查晚了，没能撤单。这里假设剩下的股票在收盘时全买到了。':''
    const total=filled==null?'':filled===300?'300 股全成交了，一股也没撤掉。':'共成交 '+filled+' 股，确认撤掉 '+cancelled+' 股。'
    const stamp=order && !skip?order+' 查原来的单，':''
    return {items,result:stamp+wait+assumption+total+final}
  },s=>s.close==='15:01' && (!!s.order||s.sample==='没有余单'))
}

/** @type {Record<number,import('./story.js').Lab>} */
export const watchLab={1:provisional,2:findOrder,3:planViews,4:closeBell}

const reconnectChoices=['看看现在每股多少钱','按单号查刚才那张买单','再下一张买 1,000 股的单']
const reconnectReplies=[
  '看股价不知道你买到了多少股。请点「按单号查刚才那张买单」。',
  '先查原单买到了多少股，还差的部分有没有撤掉。',
  '断了网，刚才的买单也可能成交。再下一张单，可能买重了。请按单号查刚才那张买单。'
]
const reconnectReceipts=[
  {filled:'1,000 股',label:'还没买到',remaining:'0 股',choices:['再下一张买 1,000 股的单','不再买了'],answer:1,
    yes:'已经买到 1,000 股，不用补了。',no:'原来那张单已经买到 1,000 股了。再下单会买重，请选「不再买了」。'},
  {filled:'400 股',label:'还在排队等着买',remaining:'600 股',choices:['等原来的买单成交','再下一张买 1,000 股的单'],answer:0,
    yes:'剩下的 600 股还在排队。再买 1,000 股就可能买多了。',no:'那 600 股还在排队，可能接着成交。请选「等原来的买单成交」。'},
  {filled:'400 股',label:'已经撤掉',remaining:'600 股',choices:['等原来的买单成交','还想买就再买 600 股'],answer:1,
    yes:'你已经买到 400 股，另 600 股撤掉了。还想买到 1,000 股，就只补 600 股。',no:'这 600 股已经撤掉，不会再成交。请点「还想买就再买 600 股」。'}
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
    const decisions=adjusters('选好后就能看到答得对不对',...choices.map((choice,i)=>{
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
    title.textContent='发单后断网'+(complete?' · 已答对 '+complete+' / 3 张':'')
    /** @type {boolean|null} */
    let ok=null
    let message=''
    if (record.entry!==1) {
      prompt.textContent='模拟数据。你刚下单买 1,000 股就断网了。重新连上以后，先查什么？'
      work.replaceChildren(options(reconnectChoices,record.entry,1,i=>{
        record.entry=i
        save()
        render(i===1?'换一张买单记录0':'watch-reconnect-answer-'+i,true)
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
      prompt.textContent='你想买 1,000 股。看到下面这张记录，接下来怎么做？'
      const tabs=switches('换一张买单记录',positions,current,i=>{
        record.current=i
        save()
        render('换一张买单记录'+i)
      },i=>'第 '+(i+1)+' 张')
      const receipt=el('div','watch-panel')
      receipt.id='watch-reconnect-receipt'
      const paper=el('div','watch-paper watch-my-paper')
      const facts=el('dl','watch-paper-fields')
      facts.append(field('一共买到',item.filled),field(item.label,item.remaining))
      paper.append(el('strong','watch-paper-title','你这张买单的成交记录'),facts)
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
