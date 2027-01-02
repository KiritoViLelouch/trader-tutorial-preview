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
        if (!reason.trim()) return change({editing:true,warning:'编号已经记下了。选一句理由，或点「自己写」写下为什么选它。'},'candidate-reason')
        if (!s.proof) return change({warning:'编号和理由都记下了。再点一个当天的数字，说明你当时看的是哪一项。'},'留哪项当天的凭据0')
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
      submit,archive.first?'存下这次补写的理由':'存下第一天'))
      if (archive.first) items.push(action('cancel','先收起补写的草稿',()=>change({extra:false,warning:''})))
    } else if (archive.first&&!archive.later) {
      items.push(action('extra','保留原话，再补写一条',()=>change({selected:chosen?.id??archive.first.id,extra:true},
        (s.editing??Boolean(s.reason))?'candidate-reason':'选一句理由0')))
    }
    if (archive.first&&!drafting) items.push(noteSlip('第一天的选择已经存好',archive.first))
    if (archive.later&&!drafting) items.push(more('看看后来补写的理由',noteSlip('另记',archive.later)))
    const checked=archive.first&&!drafting&&reviewState.reviewed?.[0]
    if (checked) items.push(link('learn/A23/6','回第 6 节看核对结果','review-link'))
    const leader=rows[0]
    const order='按'+(s.by==='rate'?'涨幅':'成交股数')+'排，当前第一是 '+name(leader.id)+'（'+
      (s.by==='rate'?signedPct(leader.rate):shares(leader.volume))+'）。'
    return {items,formula:checked?undefined:originalRule,result:s.warning||(archive.first&&!drafting?
      '第一天你选了 '+name(archive.first.id)+'，涨幅第 '+archive.first.rank+' 名。'+(checked?'甲组第 5 天已核对。':'还没看到第五天的结果。'):
      chosen?order+'给 '+name(chosen.id)+' 写下选它的理由，再选一个当天的数字作依据。':order+'点一个编号看当天的图。')}
  },()=>!!archive.first)
}

/** @type {import('./story.js').Lab} */
function topic(state,save) {
  const words=['试用','签单','交付']
  const texts=['100 家店试用过样机。','8 家已经签了订单。','3 家店已经收到设备。没说每家收到了几台。']
  const initial={count:0,tried:100,matched:-1,wrong:false,open:false,later:-1}
  return experiment(state,save,initial,candidateGaps[2],(s,change)=>{
    const signed=s.open&&s.later===1?20:8
    const delivered=3
    const rates=orders(s.tried,signed,delivered)
    const steps=/** @type {const} */ (['tried','signed','delivered'])
    const items=[candidateOrders({tried:s.tried,signed,delivered:s.open?null:delivered,active:steps[s.matched],revealed:s.count,
      rates:s.count<3?undefined:s.open?{...rates,delivery:null}:rates})]
    const picked=s.matched>=0&&s.count<=3?judged(!s.wrong,'放对了。','这句话说的是试用、签了订单，还是已经收到设备？看清做到哪一步，再选一次。'):undefined
    if (s.count<3) {
      items.push(note('这句话放在哪一行？'+texts[s.count]),
        switches('放到哪一行',[0,1,2],s.wrong?s.matched:-1,index=>change.answer({
          count:s.count+Number(index===s.count),matched:index,wrong:index!==s.count
        }),i=>words[i]))
      return {items,judgment:picked,result:'先把试用、签单、交付分开数。'}
    }
    if (!s.open) {
      items.push(switches('试用店数',[100,200],s.tried,tried=>change({tried,matched:-1}),n=>n+' 家试用'))
      if (s.tried===200) items.push(action('later','看看后来又有几家签了订单',()=>change({open:true,matched:-1}),true))
    } else {
      items.push(switches('后来又签了几家',[1,0],s.later,later=>change({later}),n=>n?'后来多签 12 家':'后来没有新订单'),
        action('back','回去看最初的消息',()=>change({open:false,later:-1})))
    }
    return {items,judgment:picked,formula:'试用的店里，签了订单的占 '+pct(rates.contract)+'。'+(s.open?'后来的消息没说又有几家收到设备。':'签了订单的店里，收到设备的占 '+pct(rates.delivery)+'。'),
      result:s.tried+' 家试用，'+signed+' 家已经签了订单。只知道有几家店，没说每家买几台。算不出总台数，也估不出能赚多少。'}
  },candidateReady[2])
}

/** @type {import('./story.js').Lab} */
function floating(state,save) {
  const initial={step:0,price:10,locked:30000,seenPrice:false,bids:100,submitted:false}
  return experiment(state,save,initial,candidateGaps[3],(s,change)=>{
    const total=50000
    const {shares:tradeable,value}=floatOf(total,s.locked,s.price)
    if (!s.step) return {items:[action('shares','只看股数',()=>change({step:1},'value'),true)],
      result:'先把还不能卖的股票分出去，看看剩下多少股能买卖。'}
    if (s.step===1) return {items:[candidateFloat({stage:'shares',total,locked:s.locked,price:s.price}),
      action('value','乘上股价，算算一共值多少钱',()=>change({step:2},'每股价格1'),true)],
      formula:shares(total)+' − '+shares(s.locked)+' ＝ '+shares(tradeable)+'。',
      result:'总股数里面有 '+shares(tradeable)+' 能流通。'}
    if (s.step===2) {
      const items=[candidateFloat({stage:'value',total,locked:s.locked,price:s.price}),
        switches('每股价格',[10,8],s.price,price=>change({price,seenPrice:s.seenPrice||price===8}),yuan)]
      if (s.seenPrice&&s.price===10) items.push(action('unlock',s.locked===30000?'让一格股票可以卖':'让这一格重新变成不能卖',
        ()=>change({locked:s.locked===30000?20000:30000})))
      if (s.locked===20000&&s.price===10) items.push(action('order','先不看总股数，试着挂一张卖单',()=>change({step:3},'sell'),true))
      items.push(action('back-shares','回去看能买卖的股数',()=>change({step:1},'value')))
      return {items,formula:shares(tradeable)+' × 每股 '+yuan(s.price)+' ＝ '+yuan(value)+'。',
        result:'按每股 '+yuan(s.price)+' 折合 '+yuan(value)+'。只改价格时，能交易多少股没有变。'}
    }
    const quantity=300,limit=10
    const {filled,left}=fillOrder(quantity,s.bids)
    const proceeds=yuan(filled*limit)
    const items=[candidateFloat({stage:'order',total,locked:s.locked,price:limit,bids:s.bids,
      filled:s.submitted?filled:undefined,left:s.submitted?left:undefined}),
      switches('有多少股买单愿意出 10 元',[100,500,0],s.bids,bids=>change({bids,submitted:false}),n=>n?'有人愿意按 10 元买 '+shares(n):'10 元没有买单'),
      action('sell',s.submitted?'再试一张相同的卖单':'提交模拟卖出',()=>confirmTrade({
        side:'sell',quantity,limit,pending:true,name:'模拟原股',
        description:'按现在的买单，你能卖掉 '+shares(filled)+'，还没扣费能拿到 '+proceeds+'。'+
          shares(quantity)+' 全部按最低卖价成交才能拿到'+yuan(quantity*limit)+'。'
      },()=>change({submitted:true})),true),
      action('back-value','回去算流通市值',()=>change({step:2,submitted:false},'order'))]
    return {items,formula:s.submitted?'愿意出 10 元或更高买入的有 '+shares(s.bids)+'。另外 500 股只肯出 9.99 元，低于你的最低卖价。':undefined,
      result:s.submitted?'你这张单实际卖了 '+shares(filled)+'，没成交 '+shares(left)+'。还没扣费，收到 '+proceeds+'。':
        '你手里有 '+shares(quantity)+' 可以卖，最低卖价是 '+yuan(limit)+'。没有人出更高的买价。出价相同的卖单里你排第一。每次都重新试一张单。'}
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
        value=>value==='close'?'收盘在涨停价':value==='volume'?'今天的成交量是昨天的几倍':'两日 RSI')]
    if (s.phase) items.push(switches('遮住哪一列',covers.slice(0,s.phase===1?2:3),s.hide,
      hide=>change({hide,phase:Math.max(s.phase,hide==='price'?2:hide==='volume'?3:1)}),
      hide=>hide==='price'?'盖住价格':hide==='volume'?'盖住成交量':'两列都放回'))
    if (s.phase>=3&&s.id===1) items.push(action('volume',s.reduced?'把 1 号的成交量改回去':'只把 1 号的成交量改成 500 股',
      ()=>change({reduced:!s.reduced,hide:'',active:'volume'})))
    if (s.phase>=3) items.push(switches('比较第几只',[1,2],s.id,id=>change({id,hide:''}),name))
    const formula=s.hide==='price'?'看不到价格，就不知道有没有涨停，也算不出 RSI。还能算出成交量是昨天的几倍。':
      s.hide==='volume'?'看不到成交量，没法算出今天成交了昨天的几倍。收盘价和 RSI 没变。':
      s.reduced&&s.id===1?'只改了成交量。现在的成交量是昨天的 '+money(data.multiple)+' 倍。有没有涨停、RSI 是多少，都没变。':undefined
    const result=s.active==='volume'?'把今天成交的股数除以昨天成交的股数，就知道是昨天的几倍。':
      s.active==='close'?'用昨天的收盘价算出今天的涨停价，再看今天收盘时有没有到这个价。':
      s.active==='rsi'?'RSI 用三次收盘计算两次涨跌。':'点一个信号，看看要用哪些数字才能算出来。'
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
      if (!s.hidden) items.push(action('hide','先把群里那句话盖住',()=>change({hidden:true},'账号怎么归0'),true))
      if (s.hidden) items.push(switches('账号怎么归',[0,1,2],s.owners,owners=>change({owners}),
        n=>n===1?'每人一个账号':n===2?'每人两个账号':'只知道有几个账号'),
        action('real','看一份真实的处罚文件',()=>change({mode:1},'reveal'),true))
      return {items,result:s.hidden?s.owners?
        '按刚才选的情况，背后有 '+(10/s.owners)+' 人。知道有几个人报名，也不能断定他们各自怎么想。':'只知道报名的账号有 10 个，还不知道背后有几个人。':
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
      return {items,result:'这里只看处罚文件里已经公布的事实。文件没写这些人为什么买卖，就不能靠猜。'}
    }
    const items=[note('群聊截图 · 无原始出处，也没有处罚文号。'),switches('怎么处理',[0,1],s.answer,
      answer=>change.answer({answer}),n=>n?'按截图先下单':'暂停这笔操作，自己查公示'),
      action('record','回看真实记录',()=>change({mode:1},'screenshot'))]
    const judgment=s.answer<0?undefined:judged(s.answer===0,'先停下来找原文。','这张截图没有出处，不能凭它下单。请选先停下来查公示的做法。','怎么处理'+s.answer)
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
        note('还没找到你在第 1 节存的纸条。'),link('learn/A23/1','回第 1 节存下第一天','review-link'),
        action('replay','先写一张纸条，试走一遍',()=>walk({replay:true}),true)],
        result:'两组走势都可以试。甲组第一次选的是谁，只看第 1 节当时存下的纸条。'}
      const picked=rows.find(row=>row.id===s.selected)
      const items=[candidateBoard({rows,selected:picked?.id,onPick:selected=>change({selected,warning:''}),day:1})]
      if (picked) {
        const saveNote=()=>{
          const reason=draftReason({...s,...state.sample},picked)
          if (!reason.trim()) return change({editing:true,warning:'编号已经记下了。选一句理由，或点「自己写」写下为什么选它。'},'candidate-reason')
          if (!s.proof) return change({warning:'再点一个当天的数字，记下你做判断的依据。'},'留哪项当天的凭据0')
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
        saveNote,s.replay?'存下这次重试的纸条':'存下第二组第一天的选择'))
      }
      return {items,formula:originalRule,result:s.warning||
        (s.replay?'十只股票都在。你可以重写一张纸条，第一次选的股票和当时的日期都会保留。':'第二组也先看十只股票。写下这次选择的理由，再看后面四天。')}
    }
    const group=s.group===0?'甲组':'乙组'
    const originals=[firstState.candidateNotes?.first,state.secondNote]
    const tally=!s.replay&&originals.every((record,i)=>record&&state.reviewed?.[i])?
      '按两组第一次的选择，你一共猜对了 '+originals.filter((record,i)=>standings(i,5).some(row=>row.id===record.id&&row.top)).length+' 次。':''
    if (s.mode==='winner') {
      // 只借最终排名决定哪些编号留下。画面上的数据仍严格停在第一天。
      const winners=standings(s.group,5).filter(row=>row.top).map(row=>row.id)
      const rows=standings(s.group,1).filter(row=>winners.includes(row.id))
      const items=[candidateBoard({rows,selected:rows[0]?.id,day:1})]
      if (!s.tooNarrow) items.push(action('only','只剩 '+name(rows[0]?.id),()=>change({tooNarrow:true},'restore'),true))
      else items.push(action('restore','把当时的十只股票都放回来',()=>change({mode:'restored',selected:archived.id},'other-group'),true))
      return {items,result:s.tooNarrow?'只剩一只股票，无论怎么选都会选中。这次不能算你提前猜对了。':
        '已经倒回第一天。只在这份名单里挑，你还能选谁？'}
    }
    if (s.mode==='restored') {
      const rows=standings(s.group,1)
      const winner=standings(s.group,5).find(row=>row.top)
      const excluded=rows.find(row=>row.id===(winner?.id===1?3:1))
      const comparison=el('div','candidate-note-compare')
      comparison.append(noteSlip(s.replay?'重试时写的纸条':'第一天存的纸条',archived))
      const removed=el('div','candidate-note-slip')
      removed.append(el('strong','','刚才藏掉的 '+name(excluded.id)),
        el('p','note','第一天收盘 '+money(excluded.close)+' 元，累计 '+signedPct(excluded.rate)+'，成交 '+shares(excluded.volume)+'。'))
      comparison.append(removed)
      const items=[candidateBoard({rows,selected:archived.id,day:1,chart:false}),comparison,
        action('other-group',s.group?'回甲组第一天':'换第二组，回到第一天',
          ()=>walk({group:1-s.group}),true)]
      const repeat=row(action('walk','重走这五天',()=>walk({replay:s.replay})))
      if (original) repeat.append(action('replay',s.replay?'回去看看第一次的选择':repeated?'回到这次重试的第一天':'保留第一次的选择，再试一次',
        ()=>walk({replay:!s.replay})))
      if (original&&repeated) {
        const copies=el('div','candidate-note-compare')
        copies.append(noteSlip('原条',original),noteSlip('重放',repeated))
        items.push(more('把第一次和重试时写的纸条放在一起看',copies))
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
        v=>v==='pick'?'只看我选的':v==='leaders'?'看截至今天累计涨幅排第一的股票':'看全部十只')]
    const lead=leaders.length?'累计第一是 '+leaders.map(row=>name(row.id)).join('、')+'。':'没有一只股票的收盘价高于第 0 天。'
    const result=group+'第 '+s.day+' 天，'+(s.replay?'你重试时选的 ':'你选的 ')+name(picked.id)+' 排第 '+picked.rank+' 名，累计 '+signedPct(picked.rate)+'。'
    if (s.day<5) {
      items.push(action('next','再过一天',()=>{
        if (s.day===4&&!s.replay) (state.reviewed??={})[s.group]=true
        change({day:s.day+1,selected:0},s.day===4?'hide-nine':'next')
      },true))
      return {items,result:result+lead}
    }
    items.push(action('hide-nine','回到第一天，把其他九只藏起来',()=>change({mode:'winner',tooNarrow:false},'only'),true),
      noteSlip(s.replay?'你重试时写的是':'你当时写的是',archived))
    return {items,result:result+lead+(s.replay?'这是重试，不能算你提前猜对了。':picked.top?'你第一次选的股票，到最后累计涨幅排第一。':'你第一次选的股票，到最后累计涨幅没有排第一。')+tally}
  },s=>s.day===5)
}

// 兼顾新版操作结点和已经通过旧版后续题的记录。
export const candidateReady={
  2:s=>s?.count===3&&(s.tried===200||s.later>=0),
  5:s=>s?.record>=recordFacts.length-1||s?.answer===0
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const candidateLab={1:firstLook,2:topic,3:floating,4:repeatedEvidence,5:verifySource,6:review}
