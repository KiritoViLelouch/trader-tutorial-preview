import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {confirmTrade} from './dialog.js'
import {more} from './chart-tools.js'
import {candidateGaps} from './candidate.js'
import {standings,orders,floatOf,fillOrder,evidence} from './candidate-math.js'
import {
  candidateBoard,candidateOrders,candidateFloat,candidateEvidence,candidateAccounts,candidateRecord
} from './candidate-visuals.js'
import {emptyNote,draftReason,sealNote,proofText,noteSlip,noteEntry} from './candidate-note.js'

/** @typedef {import('./experiment.js').Experiment} Experiment */
/** @typedef {import('./candidate-note.js').SealedNote} SealedNote */
/** @typedef {{first?:SealedNote,later?:SealedNote}} CandidateNotes */
/** @typedef {{candidateNotes?:CandidateNotes}} FirstState */
/** @typedef {Experiment & {secondNote?:SealedNote,replays?:Record<number,SealedNote>,reviewed?:Record<number,true>}} ReviewState */

const note=text=>el('p','note',text)
const pct=n=>n==null?'暂不算':money(n,Number.isInteger(n)?0:2)+'%'
const signedPct=n=>money(n,2,true)+'%'
const yuan=n=>whole(n)+' 元'
const shares=n=>whole(n)+' 股'
const name=id=>id+' 号'
const originalRule='等到第 5 天收盘，从第 0 天算起涨得最多的，才算这组第一。'

/** @param {Experiment & FirstState} state @param {()=>void} save @param {ReviewState} [reviewState] */
function firstLook(state,save,reviewState={}) {
  const archive=state.candidateNotes??={}
  const initial={...emptyNote(),extra:false,by:/** @type {'rate'|'volume'} */ ('rate')}
  return experiment(state,save,initial,candidateGaps[1],(s,change)=>{
    const rows=standings(0,1).slice().sort((a,b)=>b[s.by]-a[s.by]||a.id-b.id)
    const chosen=rows.find(item=>item.id===s.selected)
    const drafting=!archive.first||s.extra&&!archive.later
    const items=[candidateBoard({rows,selected:chosen?.id,onPick:selected=>change({selected,warning:''}),by:s.by,day:1}),
      switches('怎么排序',/** @type {('rate'|'volume')[]} */ (['rate','volume']),s.by,
        by=>change({by}),by=>by==='rate'?'只按涨幅排':'只按成交股数排')]
    if (drafting&&chosen) {
      const submit=()=>{
        const reason=draftReason({...s,...state.sample},chosen)
        if (!reason.trim()) return change({editing:true,warning:'编号已保留。还缺一句理由。'},'candidate-reason')
        if (!s.proof) return change({warning:'编号和理由已保留。再点一项当天的凭据。'},'留哪项当天的凭据0')
        // 封存页独立于 experiment 的撤回栈和重置。
        const key=archive.first?'later':'first'
        archive[key]??=sealNote(chosen,reason,s.proof)
        change({...emptyNote(),selected:chosen.id,extra:false})
      }
      items.push(...noteEntry(s,chosen,proof=>change({proof,warning:''}),reason=>{
        state.sample={...s,reason,preset:null,warning:''}
        save()
      },(editing,preset)=>change({editing,preset:preset??(state.sample??s).preset,warning:''},
        editing?(preset!=null?'candidate-choose':'candidate-reason'):'选一句理由0'),
      submit,archive.first?'存下另记一条':'存下第一天'))
      if (archive.first) items.push(action('cancel','收起另记的草稿',()=>change({extra:false,warning:''})))
    } else if (archive.first&&!archive.later) {
      items.push(action('extra','另外记一条',()=>change({selected:chosen?.id??archive.first.id,extra:true},
        (s.editing??Boolean(s.reason))?'candidate-reason':'选一句理由0')))
    }
    if (archive.first&&!drafting) items.push(noteSlip('第一天已封存',archive.first))
    if (archive.later&&!drafting) items.push(more('查看后来另记的一条',noteSlip('另记',archive.later)))
    const checked=archive.first&&!drafting&&reviewState.reviewed?.[0]
    if (checked) items.push(link('learn/A23/6','回第 6 节看核对结果','review-link'))
    const leader=rows[0]
    const order='按'+(s.by==='rate'?'涨幅':'成交股数')+'排，当前第一是 '+name(leader.id)+'（'+
      (s.by==='rate'?signedPct(leader.rate):shares(leader.volume))+'）。'
    return {items,formula:checked?undefined:originalRule,result:s.warning||(archive.first&&!drafting?
      '第一天你选了 '+name(archive.first.id)+'，涨幅第 '+archive.first.rank+' 名。'+(checked?'甲组第 5 天已核对。':'第五天还空着。'):
      chosen?order+'给 '+name(chosen.id)+' 留一句理由和一项凭据。':order+'点一个编号看当天的图。')}
  },()=>!!archive.first)
}

/** @type {import('./story.js').Lab} */
function topic(state,save) {
  const words=['试用','签单','交付']
  const texts=['100 家摸过样机。','8 家已经签了订单。','3 家已收到设备。']
  const initial={count:0,tried:100,matched:-1,wrong:false,open:false,later:-1}
  return experiment(state,save,initial,candidateGaps[2],(s,change)=>{
    const signed=s.open&&s.later===1?20:8
    const delivered=3
    const rates=orders(s.tried,signed,delivered)
    const steps=/** @type {const} */ (['tried','signed','delivered'])
    const items=[candidateOrders({tried:s.tried,signed,delivered:s.open?null:delivered,active:steps[s.matched],revealed:s.count,
      rates:s.count<3?undefined:s.open?{...rates,delivery:null}:rates})]
    const picked=s.matched>=0&&s.count<=3?judged(!s.wrong,'放对了。','再读这句说的是哪一步。'):undefined
    if (s.count<3) {
      items.push(note('这句话放在哪一行？'+texts[s.count]),
        switches('放到哪一行',[0,1,2],s.wrong?s.matched:-1,index=>change.answer({
          count:s.count+Number(index===s.count),matched:index,wrong:index!==s.count
        }),i=>words[i]))
      return {items,judgment:picked,result:'先把试用、签单、交付分开数。'}
    }
    if (!s.open) {
      items.push(switches('试用店数',[100,200],s.tried,tried=>change({tried,matched:-1}),n=>n+' 家试用'))
      if (s.tried===200) items.push(action('later','关掉介绍，翻后来',()=>change({open:true,matched:-1}),true))
    } else {
      items.push(switches('签单后来怎样',[1,0],s.later,later=>change({later}),n=>n?'后来多签 12 家':'再没签'),
        action('back','回到介绍',()=>change({open:false,later:-1})))
    }
    return {items,judgment:picked,formula:'签单占试用 '+pct(rates.contract)+'。'+(s.open?'后来没有给新交付数。':'已交付占已签 '+pct(rates.delivery)+'。'),
      result:s.tried+' 家试用，'+signed+' 家已签。消息没说订单金额，暂不能估利润。'}
  },candidateReady[2])
}

/** @type {import('./story.js').Lab} */
function floating(state,save) {
  const initial={step:0,price:10,locked:30000,seenPrice:false,bids:100,submitted:false}
  return experiment(state,save,initial,candidateGaps[3],(s,change)=>{
    const total=50000
    const {shares:tradeable,value}=floatOf(total,s.locked,s.price)
    if (!s.step) return {items:[action('shares','只看股数',()=>change({step:1},'value'),true)],
      result:'先分出能交易的股份。'}
    if (s.step===1) return {items:[candidateFloat({stage:'shares',total,locked:s.locked,price:s.price}),
      action('value','按每股价格折钱',()=>change({step:2},'每股价格1'),true)],
      formula:shares(total)+' − '+shares(s.locked)+' ＝ '+shares(tradeable)+'。',
      result:'总股数里面有 '+shares(tradeable)+' 能流通。'}
    if (s.step===2) {
      const items=[candidateFloat({stage:'value',total,locked:s.locked,price:s.price}),
        switches('每股价格',[10,8],s.price,price=>change({price,seenPrice:s.seenPrice||price===8}),yuan)]
      if (s.seenPrice&&s.price===10) items.push(action('unlock',s.locked===30000?'只放开一格':'重新锁回一格',
        ()=>change({locked:s.locked===30000?20000:30000})))
      if (s.locked===20000&&s.price===10) items.push(action('order','盖住总股数，看一张卖单',()=>change({step:3},'sell'),true))
      items.push(action('back-shares','回到只看股数',()=>change({step:1},'value')))
      return {items,formula:shares(tradeable)+' × 每股 '+yuan(s.price)+' ＝ '+yuan(value)+'。',
        result:'按每股 '+yuan(s.price)+' 折合 '+yuan(value)+'。只改价格时，能交易多少股没有变。'}
    }
    const quantity=300,limit=10
    const {filled,left}=fillOrder(quantity,s.bids)
    const proceeds=yuan(filled*limit)
    const items=[candidateFloat({stage:'order',total,locked:s.locked,price:limit,bids:s.bids,
      filled:s.submitted?filled:undefined,left:s.submitted?left:undefined}),
      switches('肯按 10 元接多少',[100,500,0],s.bids,bids=>change({bids,submitted:false}),n=>n?'10 元有人接 '+shares(n):'10 元没有买单'),
      action('sell',s.submitted?'再试一张相同的卖单':'提交模拟卖出',()=>confirmTrade({
        side:'sell',quantity,limit,pending:true,name:'模拟原股',
        description:'按当前盘口能成交 '+shares(filled)+'，未扣费金额 '+proceeds+'。'+
          shares(quantity)+' 全部按限价成交才有 '+yuan(quantity*limit)+'。'
      },()=>change({submitted:true})),true),
      action('back-value','回到按价格折钱',()=>change({step:2,submitted:false},'order'))]
    return {items,formula:s.submitted?'按 10 元或更高愿接 '+shares(s.bids)+'；9.99 元的 500 股达不到限价。':undefined,
      result:s.submitted?'你这张单实际卖了 '+shares(filled)+'，没成交 '+shares(left)+'。未扣费金额 '+proceeds+'。':
        '可卖 '+shares(quantity)+'，限价 '+yuan(limit)+'。没有更高买价，你在同价卖方最前面。每次独立试一单。'}
  },s=>s.step===3&&s.submitted)
}

/** @type {import('./story.js').Lab} */
function repeatedEvidence(state,save) {
  const choices=/** @type {const} */ (['close','volume','rsi'])
  const covers=/** @type {(''|'price'|'volume')[]} */ (['','price','volume'])
  const initial={id:1,active:/** @type {typeof choices[number]|undefined} */ (undefined),hide:covers[0],phase:0,reduced:false}
  return experiment(state,save,initial,candidateGaps[4],(s,change)=>{
    const volume=s.id===1&&s.reduced?500:undefined
    const data=evidence(s.id,volume,s.hide)
    const items=[candidateEvidence({id:s.id,volume,hide:s.hide,active:s.active,data}),
      switches('选哪项判断',[...choices],s.active,active=>change({active,phase:Math.max(1,s.phase)}),
        value=>value==='close'?'收盘在涨停价':value==='volume'?'量是昨天几倍':'两日 RSI')]
    if (s.phase) items.push(switches('遮住哪一列',covers.slice(0,s.phase===1?2:3),s.hide,
      hide=>change({hide,phase:Math.max(s.phase,hide==='price'?2:hide==='volume'?3:1)}),
      hide=>hide==='price'?'盖掉价格':hide==='volume'?'盖掉成交量':'两列都放回'))
    if (s.phase>=3&&s.id===1) items.push(action('volume',s.reduced?'恢复 1 号原成交量':'只改 1 号到 500 股',
      ()=>change({reduced:!s.reduced,hide:'',active:'volume'})))
    if (s.phase>=3) items.push(switches('比较第几只',[1,2],s.id,id=>change({id,hide:''}),name))
    const formula=s.hide==='price'?'价格缺了，涨停和 RSI 都暂不算。只有量倍数还能核对。':
      s.hide==='volume'?'量缺了，暂不算倍数。收盘和 RSI 仍用原数。':
      s.reduced&&s.id===1?'只改了量，量倍数变成 '+money(data.multiple)+' 倍，两项价格判断一样。':undefined
    const result=s.active==='volume'?'量倍数用今天和昨天的成交股数。':
      s.active==='close'?'用昨收算上限，再看今天的收盘有没有到。':
      s.active==='rsi'?'RSI 用三次收盘计算两次涨跌。':'点一句判断，看看它用了哪些原数。'
    return {items,formula,result}
  },s=>s.phase>=3&&s.reduced)
}

const recordFacts=[
  {label:'发布日期',text:'2023 年 3 月 24 日'},
  {label:'行为期间',text:'2020 年 2 月至 11 月'},
  {label:'处罚文号',text:'行政处罚决定书〔2022〕64 号'},
  {label:'监管认定',text:'证监会披露王某控制使用 145 个证券账户、先后操纵 8 只股票，已处罚。'}
]
const source='证监会 2023 年 3 月 24 日公布的 2022 年典型案例第十四项'

/** @type {import('./story.js').Lab} */
function verifySource(state,save) {
  const initial={mode:0,hidden:false,owners:0,record:0,answer:-1}
  return experiment(state,save,initial,candidateGaps[5],(s,change)=>{
    if (s.mode===0) {
      const items=[candidateAccounts({count:10,people:s.owners?10/s.owners:undefined,inference:!s.hidden})]
      if (!s.hidden) items.push(action('hide','遮掉群里的推断',()=>change({hidden:true},'账号怎么归0'),true))
      if (s.hidden) items.push(switches('账号怎么归',[0,1,2],s.owners,owners=>change({owners}),
        n=>n===1?'各归一人':n===2?'每人两个':'只知账号数'),
        action('real','另翻真实记录',()=>change({mode:1},'reveal'),true))
      return {items,result:s.hidden?s.owners?
        '题设下有 '+(10/s.owners)+' 人。报名人数不能证明有多少种意见。':'能核对的是 10 个报名账号，背后有几个人仍未知。':
        '这是模拟报名表。有人由账号数推断有十个人独立赞同，先把这句推断遮住。'}
    }
    if (s.mode===1) {
      const items=[candidateRecord({lines:recordFacts.slice(0,s.record+1)})]
      if (s.record<3) items.push(action('reveal',recordFacts[s.record+1].label,()=>change({record:s.record+1},
        s.record===2?'screenshot':'reveal'),true))
      else {
        const citation=el('a','review-link',source)
        citation.href='https://www.csrc.gov.cn/csrc/c100028/c7397653/content.shtml'
        items.push(citation,action('screenshot','再看一张来路不明的截图',()=>change({mode:2},'怎么处理0'),true))
      }
      items.push(action('demo','回到模拟报名表',()=>change({mode:0},'real')))
      return {items,result:'只用已公布的处罚事实。文书没有写的买卖理由，先留空。'}
    }
    const items=[note('群聊截图 · 无原始出处，也没有处罚文号。'),switches('怎么处理',[0,1],s.answer,
      answer=>change.answer({answer}),n=>n?'按截图先下单':'暂停这笔操作，自己查公示'),
      action('record','回看真实记录',()=>change({mode:1},'screenshot'))]
    const judgment=s.answer<0?undefined:judged(s.answer===0,'先停下来找原文。','截图缺出处，不能拿来作下单依据。','怎么处理'+s.answer)
    return {items,judgment,result:'能核对的是截图上写了什么。账号归谁、为什么交易都缺少依据。'}
  },candidateReady[5])
}

/** @param {ReviewState} state @param {()=>void} save @param {FirstState} [firstState] */
function review(state,save,firstState={}) {
  const initial={...emptyNote(),group:0,day:1,mode:'walk',view:'all',replay:false,tooNarrow:false}
  return experiment(state,save,initial,candidateGaps[6],(s,change)=>{
    const original=s.group===0?firstState.candidateNotes?.first:state.secondNote
    const repeated=state.replays?.[s.group]
    const archived=s.replay?repeated:original
    const walk=patch=>change({...initial,group:s.group,...patch})
    if (!archived) {
      const rows=standings(s.group,1)
      if (s.group===0&&!s.replay) return {items:[
        note('没有找到第 1 节的封存纸条。'),link('learn/A23/1','回第 1 节存下第一天','review-link'),
        action('replay','先写一张重放纸条',()=>walk({replay:true}),true)],
        result:'重放可以核对两组走势。只把在第 1 节封存的纸条记为甲组原选。'}
      const picked=rows.find(row=>row.id===s.selected)
      const items=[candidateBoard({rows,selected:picked?.id,onPick:selected=>change({selected,warning:''}),day:1})]
      if (picked) {
        const saveNote=()=>{
          const reason=draftReason({...s,...state.sample},picked)
          if (!reason.trim()) return change({editing:true,warning:'编号已保留。还缺一句理由。'},'candidate-reason')
          if (!s.proof) return change({warning:'再点一项凭据，留下当时的数。'},'留哪项当天的凭据0')
          const paper=sealNote(picked,reason,s.proof)
          if (s.replay) (state.replays??={})[s.group]??=paper
          else state.secondNote??=paper
          change({...emptyNote(),view:'all'})
        }
        items.push(...noteEntry(s,picked,proof=>change({proof,warning:''}),reason=>{
          state.sample={...s,reason,preset:null,warning:''}
          save()
        },(editing,preset)=>change({editing,preset:preset??(state.sample??s).preset,warning:''},
          editing?(preset!=null?'candidate-choose':'candidate-reason'):'选一句理由0'),
        saveNote,s.replay?'封存重放纸条':'存下第二组第一天'))
      }
      return {items,formula:originalRule,result:s.warning||
        (s.replay?'十只都在。另写一张重放纸条，原日期和原选仍保留。':'第二组先看十只。写下新理由再开封后四天。')}
    }
    const group=s.group===0?'甲组':'乙组'
    const originals=[firstState.candidateNotes?.first,state.secondNote]
    const tally=!s.replay&&originals.every((record,i)=>record&&state.reviewed?.[i])?
      '两组原选共猜中 '+originals.filter((record,i)=>standings(i,5).some(row=>row.id===record.id&&row.top)).length+' 次。':''
    if (s.mode==='winner') {
      // 只借最终排名决定哪些编号留下。画面上的数据仍严格停在第一天。
      const winners=standings(s.group,5).filter(row=>row.top).map(row=>row.id)
      const rows=standings(s.group,1).filter(row=>winners.includes(row.id))
      const items=[candidateBoard({rows,selected:rows[0]?.id,day:1})]
      if (!s.tooNarrow) items.push(action('only','只剩 '+name(rows[0]?.id),()=>change({tooNarrow:true},'restore'),true))
      else items.push(action('restore','把当时十只还回来',()=>change({mode:'restored',selected:archived.id},'other-group'),true))
      return {items,result:s.tooNarrow?'名单只剩一个选项。这样挑中不算预测成绩。':
        '已经倒回第一天。只在这份名单里挑，你还能选谁？'}
    }
    if (s.mode==='restored') {
      const rows=standings(s.group,1)
      const winner=standings(s.group,5).find(row=>row.top)
      const excluded=rows.find(row=>row.id===(winner?.id===1?3:1))
      const comparison=el('div','candidate-note-compare')
      comparison.append(noteSlip(s.replay?'重放时另记':'第一天原条',archived))
      const removed=el('div','candidate-note-slip')
      removed.append(el('strong','','刚才藏掉的 '+name(excluded.id)),
        el('p','note','第一天收盘 '+money(excluded.close)+' 元，累计 '+signedPct(excluded.rate)+'，成交 '+shares(excluded.volume)+'。'))
      comparison.append(removed)
      const items=[candidateBoard({rows,selected:archived.id,day:1,chart:false}),comparison,
        action('other-group',s.group?'回甲组第一天':'换第二组，回到第一天',
          ()=>walk({group:1-s.group}),true)]
      const repeat=row(action('walk','重走这五天',()=>walk({replay:s.replay})))
      if (original) repeat.append(action('replay',s.replay?'重走第一次':repeated?'回到重放的第一天':'另记一次重放',
        ()=>walk({replay:!s.replay})))
      if (original&&repeated) {
        const copies=el('div','candidate-note-compare')
        copies.append(noteSlip('原条',original),noteSlip('重放',repeated))
        items.push(more('同时核对第一次和重放',copies))
      }
      items.push(repeat)
      return {items,result:group+'第一天，你本来有十个选择。'+tally}
    }
    const rows=standings(s.group,s.day).slice().sort((a,b)=>a.rank-b.rank||a.id-b.id)
    const picked=rows.find(row=>row.id===archived.id)
    const leaders=rows.filter(row=>row.top)
    const showing=s.view==='pick'?[picked]:s.view==='leaders'?leaders:rows
    const selected=showing.some(row=>row.id===s.selected)?s.selected:showing.find(row=>row.id===picked.id)?.id??showing[0]?.id
    const items=[candidateBoard({rows:showing,selected,onPick:selected=>change({selected}),by:'rate',day:s.day}),
      switches('名单怎么比',['all','pick','leaders'],s.view,view=>change({view,selected:0}),
        v=>v==='pick'?'只看我选的':v==='leaders'?'看今天累计第一':'看全部十只')]
    const lead=leaders.length?'累计第一是 '+leaders.map(row=>name(row.id)).join('、')+'。':'没有正涨幅领头者。'
    const result=group+'第 '+s.day+' 天，'+(s.replay?'重放选的 ':'你选的 ')+name(picked.id)+' 排第 '+picked.rank+' 名，累计 '+signedPct(picked.rate)+'。'
    if (s.day<5) {
      items.push(action('next','再过一天',()=>{
        if (s.day===4&&!s.replay) (state.reviewed??={})[s.group]=true
        change({day:s.day+1,selected:0},s.day===4?'hide-nine':'next')
      },true))
      return {items,result:result+lead}
    }
    items.push(action('hide-nine','把其他九只藏起来',()=>change({mode:'winner',tooNarrow:false},'only'),true),
      noteSlip(s.replay?'重放原话':'你当时写的是',archived))
    return {items,result:result+lead+(s.replay?'这是重放，不计事前成绩。':picked.top?'原选是最后的累计第一。':'原选没有成为最后的累计第一。')+tally}
  },s=>s.day===5)
}

// 兼顾新版操作结点和已经通过旧版后续题的记录。
export const candidateReady={
  2:s=>s?.count===3&&(s.tried===200||s.later>=0),
  5:s=>s?.record>=recordFacts.length-1||s?.answer===0
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const candidateLab={1:firstLook,2:topic,3:floating,4:repeatedEvidence,5:verifySource,6:review}
