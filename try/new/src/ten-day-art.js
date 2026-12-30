import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,judged,row,switches,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {graduationChart,graduationHoldings,graduationReceipt,graduationSheet} from './graduation-visuals.js'
import {names,lossPaperA,planOf,signPlan,aNow,aBars,submitA,supplement,orderText,feeA,riskA,
  planRisk,orderRisk,optionalWait,countsForExecution,reviewedMove,excessText,reviewAt,writeReview} from './graduation-math.js'
import {graduationGaps} from './graduation.js'

/** @typedef {import('./graduation-math.js').GraduateLab} GraduateLab */
/** @typedef {import('./graduation-math.js').Order} Order */
/** @typedef {import('./graduation-math.js').Plan} Plan */
/** @typedef {import('./graduation-math.js').Move} Move */
/** @typedef {ReturnType<typeof aNow>} Eye */

const yuan=n=>money(n)+' 元'
const shares=n=>whole(n)+' 股'
const value=(label,value)=>({label,value})
const assets=[0,1,2,3]
const reasons=['原条件到了','还没到','钱或股不够','临时改意']
const phases=['开盘前','14:00']
const sections={2:{start:1,end:3},3:{start:4,end:7},4:{start:8,end:10}}
const actionName={buy:'买',sell:'卖',swap:'换',wait:'不动'}
const exitNames={cancel:'34 号订单取消，下一眼卖，没成再报',loss:'收盘亏到停手线，下一眼卖',hold:'先继续持有，到复查日再看',date:'预定开盘卖，没成再报'}
const setupDates=['首日开盘','首日 14:00','第 2 天开盘']
const audit=[
  ['只有收款公告才买','还没等到消息，先不动',true],
  ['订单取消就卖，没成再报','已经报卖，没有买家',true],
  ['没收到回款就不加','回款还没到，按约等',true],
  ['回款到了才加仓','还没回款，先加了一手',false]
]

const freshOrder=()=>({order:/** @type {Order} */ ({kind:'wait'}),limit:'',lots:'1',buyLots:'1',reason:'',fact:'',factEdited:false})

/** @typedef {{kind:'plan'|'order',edit:()=>void,keepCash:()=>void,override:()=>void}} LossChoices */
/** @param {import('./graduation-math.js').LossQuote} quote @param {LossChoices} choices
 * @returns {import('./experiment.js').Drawing} */
function lossLimitDraw(quote,{kind,edit,keepCash,override}) {
  const {cost,total,limit,excess}=quote
  const plan=kind==='plan'
  const fields=[value('新买若全失（含费）',yuan(cost))]
  if (total!==cost) fields.push(value('连同已占用的本金',yuan(total)))
  fields.push(value('自定损失上限',yuan(limit)),value('超过上限',yuan(excess)))
  return {items:[graduationSheet({title:'超过自己定的损失上限',fields}),
    row(action('ten-limit-edit','改手数或限价',edit,true),action('ten-limit-cash','留现金',keepCash)),
    action('ten-limit-override',plan?'坚持买，签这份计划':'坚持买，记一次破例',override)],
  result:plan?'留现金会签下等待计划。若坚持，实际报买前还会再核一次。':
    '留现金先写等待理由，现有持仓不变。若坚持，执行账会记下超出多少。'}
}

function numberField(name,label,unit,value,onInput) {
  const {node,input}=numericInput(label,unit,name)
  input.dataset.focus=name
  input.value=value
  input.oninput=()=>onInput(input.value)
  return node
}

function factField(label,current,onInput,key='ten-fact') {
  const field=el('label','widget-text-field')
  const text=el('textarea','widget-text-input candidate-note-input')
  text.name=key
  text.dataset.focus=key
  text.setAttribute('aria-label',label)
  text.rows=1
  text.maxLength=160
  text.value=current
  text.oninput=()=>onInput(text.value)
  field.append(text)
  return field
}

/** 用同一费率的独立试纸，不给十天账户写一笔钱。 */
function paper(part,s,change,returnButton,canSeeSale) {
  const step=s.paperStep
  const paperNext=(label,paperStep)=>action('paper-next',label,()=>change({paperStep,paperAnswer:null},'paper-next'),true)
  const items=/** @type {HTMLElement[]} */ ([])
  if (part===2) {
    const buy=feeA(0,10,1)
    const sell=feeA(0,10,1,true)
    const cash=5000-buy.net
    if (step===0) {
      items.push(graduationSheet({title:'试纸',fields:[value('现金',yuan(5000)),value('当时成交价',yuan(10))]}),
        paperNext('按 10 元买一手',1))
    } else if (step===1) {
      items.push(graduationReceipt({title:'试纸 · 买成一手',fields:[value('股款',yuan(buy.amount)),value('余款',yuan(cash))]}),
        paperNext('拆开试纸费用',2))
    } else if (step===2) {
      items.push(graduationReceipt({title:'试纸 · 费用两项',fields:[value('佣金',yuan(buy.commission)),value('过户费',yuan(buy.transfer))]}),
        switches('把买入票贴到哪里',['today','tomorrow'],s.paperAnswer,answer=>change.answer({paperAnswer:answer}),
          v=>v==='today'?'试纸：今天能卖':'试纸：明天再看'))
      if (s.paperAnswer==='tomorrow') items.push(paperNext('试当天下午换',3))
    } else if (step===3) {
      items.push(graduationReceipt({title:'试纸 · 换股先看卖出',status:'今天买的 100 股还不能卖。卖出没成，买入也就取消。',
        fields:[value('现金没动',yuan(cash))]}),paperNext('隔天开盘卖',4))
    } else if (step===4) {
      items.push(graduationReceipt({title:'试纸 · 隔天卖出',fields:[value('印花税',yuan(sell.tax)),value('实收',yuan(sell.net)),
        value('余款',yuan(cash+sell.net))]}),paperNext('试现金只有 1,005 元',5))
    } else if (step===5) items.push(graduationReceipt({title:'试纸 · 买入被拒',fields:[value('含费应付',yuan(buy.net)),value('还差',yuan(buy.net-1005))]}),
      paperNext('另试卖出、买入都成交',6))
    else if (step===6) items.push(graduationReceipt({title:'新试纸 · 先看卖出',fields:[value('卖出实收',yuan(sell.net))]}),
      paperNext('再看试纸的买入',7))
    else {
      const other=feeA(1,8,1)
      items.push(graduationReceipt({title:'新试纸 · 再看买入',fields:[value('买入含费',yuan(other.net)),value('卖款扣去买价后',yuan(sell.net-other.net))]}))
    }
    return {items:[...items,returnButton],result:step===2?'买入日是第 1 天，按日期分可卖栏。':'这张试纸独立结算。',
      judgment:step===2&&s.paperAnswer!=null?judged(s.paperAnswer==='tomorrow','第 1 天买入，第 2 天才可卖。','买入日是第 1 天，今天还不能卖。',
        '把买入票贴到哪里'+(s.paperAnswer==='today'?0:1)):undefined}
  }
  if (part===3) {
    const stress=[180,90,0]
    if (step===0||!canSeeSale) {
      items.push(graduationSheet({title:'试纸 · 两笔同时跌',fields:[value('两笔股票的市值','1,000 元和 800 元'),value('一起少一成',yuan(stress[s.stress]))]}),
        switches('把两笔股留多少',[0,1,2],s.stress,stress=>change({stress}),i=>['一起少一成','先留一半现金','全留现金'][i]))
      if (canSeeSale) items.push(paperNext('拿试纸报一张卖单',1))
    }
    else if (step===1) items.push(graduationSheet({title:'试纸 · 想卖出 100 股',fields:[value('昨收',yuan(10)),value('跌停价',yuan(9))]}),paperNext('再看买家一侧',2))
    else if (step===2) items.push(graduationReceipt({title:'试纸 · 卖单未成',status:'现在没有买家接这张卖单。',fields:[value('仍持有','100 股'),value('按 9 元估值',yuan(900))]}),
      paperNext('隔天开盘再报',3))
    else if (step===3) items.push(graduationReceipt({title:'试纸 · 隔天有买家',fields:[value('卖出价格',yuan(9)),value('实收',yuan(feeA(0,9,1,true).net))]}))
    return {items:[...items,returnButton],result:step===0?'只算持仓掉的价格，现金不跟着跌。':'试纸里的卖单和个人账分开。'}
  }
  if (step>=5) {
    const {values,loss,sale,cash,held}=lossPaperA()
    if (step===5) return {items:[graduationSheet({title:'独立试纸 · 10 元买了 400 股',fields:[
      value('起点',yuan(5000)),value('收盘价','10、9.60、9.20 元'),
      value('第 2 天净值',yuan(values[1])),value('第 3 天净值',yuan(values[2])),value('累计亏损',yuan(loss))]}),
      paperNext('到第 4 天开盘前',6),returnButton],result:'你事先约好，收盘时累计亏损达到 300 元，就停止买入，下一次看盘时报卖单。第 3 天收盘时，亏损第一次达到了这条停手线。'}
    if (step===6) return {items:[graduationSheet({title:'第 4 天开盘前',fields:[
      value('可卖','400 股'),value('卖出限价',yuan(9.2))]}),paperNext('报卖 400 股',7),returnButton],
      result:'停手线已经触到。报卖以后，还要看回单。'}
    return {items:[graduationReceipt({title:'本例按限价全成',fields:[value('实收',yuan(sale.net)),
      value('余股',held+' 股'),value('现金',yuan(cash))]}),paperNext('再试触线',5),returnButton],
      result:'停手线管的是何时行动。价格跳过了线，加上费用，实际损失超过 300 元。'}
  }
  const example=audit[step]
  if (!example) return {items:[graduationSheet({title:'试纸 · 执行小结',fields:[value('照做','3 次'),value('机会','4 次'),value('照做比例','75%')]}),
    paperNext('另试收盘触到停手线',5),
    action('paper-again','再核一次试纸',()=>change({paperStep:0,paperAnswer:null})),returnButton],result:'卖单未成也可以是照做。'}
  const [plan,submitted,followed]=example
  items.push(graduationSheet({title:'试纸 · 第 '+(step+1)+' 次核对',fields:[value('原句',plan),value('实际动作',submitted)]}),
    switches('当时做法',[true,false],s.paperAnswer,answer=>change.answer({paperAnswer:answer}),ok=>ok?'照做':'破例'))
  if (s.paperAnswer===followed) items.push(paperNext(step===audit.length-1?'合计这四次':'对下一次',step+1))
  return {items:[...items,returnButton],result:'按做决定时知道的事核。',
    judgment:s.paperAnswer==null?undefined:judged(s.paperAnswer===followed,'和原句核对过了。',
      followed?'已经按计划做了这一眼该做的事。':'当时还没满足原条件，照样要记这次。','当时做法'+(s.paperAnswer?0:1))}
}

function tenDays(part) {
  /** @type {GraduateLab} */
  const lab=(state,save,ctx)=>{
    const {run}=ctx
    const {start,end}=sections[part]
    const initial={view:'eye',eye:-1,last:-1,leg:0,details:false,tag:/** @type {string|null} */ (null),
      readNews:false,look:run.aim?.item<4?run.aim.item:0,positions:false,
      paperStep:0,paperAnswer:/** @type {boolean|string|null} */ (null),stress:0,
      timetable:0,planLots:'1',planCap:'',exit:/** @type {Plan['exit']|null} */ (null),retry:false,
      reserve:true,review:'第 10 天收盘',reviewDraft:'',stop:300,stopOnCancel:true,supplemented:false,
      revision:/** @type {Plan['exit']|null} */ (null),amendReason:'',problem:'',...freshOrder()}
    const label=ctx.demo?'示范账户':'十天账户'
    return experiment(state,save,initial,graduationGaps[part],(s,change)=>{
      const recorded=run.moves.find(move=>move.time===s.last)
      const past=recorded&&reviewedMove(run,recorded)
      const startAgain=(view='eye',focus='')=>change({view,eye:-1,leg:0,details:false,tag:null,readNews:false,problem:'',...freshOrder()},focus)
      const settings=()=>({...s,...state.sample})
      const setDraft=(key,text)=>{
        state.sample={...settings(),[key]:text,factEdited:key==='fact'||s.factEdited,problem:''}
        save()
      }
      const practice=action('ten-paper','先用试纸走一遍',()=>change({view:'paper',paperStep:0,paperAnswer:null,problem:''},'paper-next'))
      const salePaperKnown=run.moves.length>=12&&run.moves.some(move=>Boolean(move.announcement))
      if (s.view==='paper') return paper(part,s,change,action('ten-return','回'+label,()=>startAgain('eye','ten-buy')),
        salePaperKnown)

      const active=planOf(run)
      const originalFor=move=>run.versions[move.version-1]?.sheet
      const linesToShow=sheet=>sheet?[value('准备怎么做',sheet.lines[3]),value('什么时候认错',sheet.lines[4])]:[]
      const error=text=>({items:[graduationSheet({title:label}),practice],result:text})
      if (!run.aim) return error('先到第 1 节留下一张决策单。试纸仍可独立走。')
      const unsignedFact=run.moves.find(move=>move.counted&&(!move.reason||!move.fact))
      if (unsignedFact&&(s.last!==unsignedFact.time||!['receipt','proof','audit','amend'].includes(s.view))) {
        return {items:[graduationSheet({title:'先补前一眼的事实',fields:[value('已签的动作',orderText(unsignedFact.order))]}),
          action('ten-add','补一句当时的事实',()=>change({view:'proof',last:unsignedFact.time,fact:unsignedFact.fact,problem:''},'ten-fact'),true)],
        result:'第 '+unsignedFact.day+' 天已签下动作。补完当时的事实才继续。'}
      }

      // 两步签下开盘动作与退出条件。草稿中的数还没有写进账户。
      if (part===2&&!run.versions.length) {
        if (s.view==='eye') return {items:[graduationSheet({title:label,fields:[value('起始现金',yuan(5000)),value('目前选的对象',names[active.item])]}),
          action('ten-plan','先写开盘前的计划',()=>change({view:'entry-plan',planLots:String(active.lots),planCap:String(active.cap),exit:active.exit},
            active.item===4?'ten-exit-plan':'哪一眼打算买'),true),practice],result:'正式账户与试纸各用各的钱。先写动作，再看回单。'}
        if (s.view==='entry-plan') {
          const fields=/** @type {HTMLElement[]} */ ([graduationSheet({title:'准备怎么做',fields:[value('对象',names[active.item])]})])
          if (active.item!==4) fields.push(selectOne('哪一眼打算买',[0,1,2],s.timetable,timetable=>change({timetable}),i=>setupDates[i]),
            numberField('plan-lots','买入手数','手',s.planLots,text=>setDraft('planLots',text)),
            numberField('plan-cap','最高买价','元',s.planCap,text=>setDraft('planCap',text)))
          fields.push(action('ten-exit-plan','写退出条件',()=>change({view:'exit-plan'},'怎么退出'),true),
            action('ten-return','返回',()=>startAgain()))
          return {items:fields,result:active.item===4?'写这一轮为什么只等，不填虚构的买价。':'一手是 100 股或份。只在约定的时段和价格内报。'}
        }
        const exit=s.exit??active.exit
        /** @type {Plan} */
        const opening={...active,day:s.timetable===2?2:1,phase:s.timetable===1?'pm':'open',
          cap:active.item===4?0:readAmount(s.planCap),lots:active.item===4?0:readAmount(s.planLots),retry:s.retry,
          exit:active.item===4?'hold':exit,exitDay:exit==='date'?7:undefined,exitPhase:'open'}
        const quote=planRisk(opening)
        const commit=(cash=false,override=false)=>{
          if (run.versions.length) return startAgain('eye','ten-buy')
          const plan=cash?{...opening,item:4,stopOnCancel:false,retry:false,
            basis:'原选'+names[opening.item]+'，含费会超上限，先等。'}:opening
          const problem=signPlan(run,plan,'开盘前先写好的动作和退出条件。',override)
          if (problem) change({view:'exit-plan',problem},'ten-plan-sign')
          else startAgain('eye','ten-buy')
        }
        if (s.view==='plan-limit'&&quote?.excess) return lossLimitDraw(quote,{kind:'plan',
          edit:()=>change({view:'entry-plan',problem:''},'plan-lots'),
          keepCash:()=>commit(true),override:()=>commit(false,true)})
        const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'什么时候认错',fields:active.item===4?
          [value('现金计划','理由仍没到就不买')]:[value('原来选的对象',names[active.item]),
            ...(quote?[value('按最高价含费全失',yuan(quote.cost)),value('自定损失上限',yuan(quote.limit))]:[])]})])
        if (active.item!==4) items.push(selectOne('怎么退出',/** @type {Plan['exit'][]} */ (['cancel','loss','hold','date']),exit,
          exit=>change({exit}),n=>exitNames[n]),action('ten-retry',s.retry?'改为买单未成不追':'改为买单未成下一眼再查',()=>change({retry:!s.retry})))
        items.push(action('ten-plan-sign','签下开盘前的计划',()=>{
          if (quote?.excess) change({view:'plan-limit',problem:''},'ten-limit-edit')
          else commit()
        },true),action('ten-return','回到准备买的那一格',()=>change({view:'entry-plan',problem:''},'哪一眼打算买')))
        return {items,result:s.problem||(active.item===4?'理由仍没到，今天先留现金。':exit==='date'?'这个例子预定第 7 天开盘卖。':
          '买单未成'+(s.retry?'下一眼再查。':'不追。'))}
      }

      // 每一轮的中段计划按当时持仓写。切换压力试算不会改变真实的模拟持仓。
      if (part===3&&!s.supplemented&&run.moves.length===6&&run.versions.at(-1)?.from<6&&
        ['eye','risk-plan','reserve-plan'].includes(s.view)) {
        const risk=riskA(run)
        if (s.view==='eye') return {items:[graduationSheet({title:'第 4 天开盘前 · 先核整张账',fields:[value('这时的持仓一起少一成',yuan(risk))]}),
          action('ten-risk','写下风险和停手条件',()=>change({view:'risk-plan'},'风险试算0'),true),practice],
          result:'这次先估同一坏消息同时影响多少，再留自己的复查时间。'}
        if (s.view==='risk-plan') return {items:[graduationSheet({title:'一起下跌的影响',fields:[value('按当前持仓试算',yuan(risk*[1,.5,0][s.stress]))]}),
          switches('风险试算',[0,1,2],s.stress,stress=>change({stress}),i=>['一起少一成','先留一半现金','全留现金'][i]),
          action('ten-reserve','再写余款和停手条件',()=>change({view:'reserve-plan'},'没买的钱'),true)],
          result:'先留现金是一种假设，这一步没有下单。'}
        const quote=planRisk(active)
        const over=quote?.excess&&!active.noMoreBuys?quote:null
        return {items:[graduationSheet({title:'第 4 天起怎样复查',fields:[value('当前持仓一起少一成',yuan(risk))]}),
          selectOne('没买的钱',[true,false],s.reserve,reserve=>change({reserve}),n=>n?'余款留现金':'暂不拿余款加仓'),
          selectOne('哪天复查',['第 10 天收盘','第 7 天收盘'],s.review,review=>change({review})),
          selectOne('累计亏到多少停止新买',[200,300,500],s.stop,stop=>change({stop}),n=>yuan(n)),
          action('ten-supplement-plan',over?'停止新增，签下复查条件':'签下风险和复查条件',()=>{
            if (run.versions.at(-1)?.from>=6) return change({view:'eye',supplemented:true,problem:''},'ten-buy')
            const problem=signPlan(run,{...active,risk,reserve:s.reserve?'留现金':'暂不拿余款加仓',review:s.review,
              stop:s.stop,stopOnCancel:true,noMoreBuys:active.noMoreBuys||!!over},
              over?'原买入条件高过承受额，先停止新增，已有持仓按约退出。':'第 3 天收盘后补上风险、余款、复查和停手条件。')
            if (problem) change({problem})
            else change({view:'eye',supplemented:true,problem:''},'ten-buy')
          },true)],result:s.problem||(over?excessText(over)+'这版停止新增，已有持仓仍按原约退出。':
            '订单取消也停止新买，退出仍按原约定。')}
      }

      const now=aNow(run)
      const open=now.phase==='open'
      const stamp='第 '+now.day+' 天 · '+phases[open?0:1]
      const priceAt=item=>now.prices[item]
      const picked=assets.includes(s.look)?s.look:0
      const identify=item=>names[item]
      const title=label+' · '+stamp
      const readonly=run.moves.length>=end*2
      if (s.view==='finished'||readonly&&!['receipt','audit','amend','proof'].includes(s.view)) {
        const seen=run.moves.filter(move=>move.time<end*2)
        const last=seen.at(-1)
        const decided=seen.filter(move=>countsForExecution(run,move)).length
        const fields=last?[value('现金',yuan(last.account.cash)),value('看过时点',seen.length+' 个'),
          value('签了决定',decided+' 次'),value('只查看',seen.length-decided+' 次')]:[]
        const summary=graduationSheet({title:label+' · 第 '+end+' 天收盘已核对',signed:true,fields})
        const review=reviewAt(run,end)
        const next=part===4?'十天都已走完。接着核对两本账。':'下一天接着用这份账。'
        if (!review) return {items:[summary,practice],result:'本节各眼已经核对。'+next}
        const facts=[value('原先签下的依据',review.basis),value('到这天收盘已知',review.known)]
        if (review.note||run.certificate) {
          facts.push(value('签下的复查',review.note||'原记录没有这句复查。'))
          return {items:[summary,graduationSheet({title:'第 '+end+' 天复查记录',signed:true,fields:facts}),practice],
            result:(review.note?'复查已记下。':'原单保留。')+next}
        }
        const exhibit=graduationSheet({title:'第 '+end+' 天收盘 · 按约复查',fields:facts})
        let draft=s.reviewDraft??''
        const form=el('form','lab-entry')
        const input=factField('写一句继续等什么，或下次改什么',draft,text=>{
          draft=text
          setDraft('reviewDraft',text)
        },'ten-review-note')
        const submit=el('button','button-secondary','保存这句复查')
        submit.type='submit'
        form.append(input,submit)
        form.onsubmit=event=>{
          event.preventDefault()
          const problem=writeReview(run,end,draft)
          if (problem) change.answer({problem},'ten-review-note')
          else change({reviewDraft:'',problem:''},'ten-paper')
        }
        const example=action('ten-review-example','用一句再改',()=>change({
          reviewDraft:'等下一条公告，再核对原来的理由。',problem:''},'ten-review-note'))
        return {items:[summary,exhibit,example,form,practice],result:'写一句继续等什么，或下次改什么。复查不改变仓位。',
          judgment:s.problem?unanswered(s.problem,'ten-review-note'):undefined}
      }

      const issue=(order,skip=false,override=false)=>{
        // 旧页面即使还留着按钮，当前账户也只能签现在这一眼。
        const time=s.eye<0?now.time:s.eye
        const found=run.moves.find(move=>move.time===time)
        if (found) {
          change({view:'receipt',last:time,leg:0,details:false,tag:null,readNews:false,problem:''},'ten-next')
          return
        }
        const text=settings()
        if (!override&&(order.kind==='buy'||order.kind==='swap')&&orderRisk(run,order)?.excess) {
          return change({view:'order-limit',problem:''},'ten-limit-edit')
        }
        const problem=submitA(run,order,skip?'':text.reason,skip?'':text.fact,time,skip,override)
        if (problem) change({view:'sign',problem})
        else change({view:'receipt',last:time,leg:0,details:false,tag:null,readNews:false,problem:''},'ten-next')
      }

      if (s.view==='lookup') {
        const held=now.account.held.map((count,i)=>({label:names[i],held:count,sellable:now.account.available[i],unit:i===3?'份':'股'}))
        return {items:[s.positions?graduationHoldings({rows:held,cash:now.account.cash}):graduationChart({bars:aBars(run,picked),
          title:identify(picked)+'到今天为止的日线',current:{label:open?'昨收':'14:00 成交价',price:priceAt(picked)}}),
          selectOne('看哪只的价格',assets,picked,look=>change({look,positions:false}),identify),
          action('ten-holdings',s.positions?'切回已知价格':'看持股和可卖数',()=>change({positions:!s.positions})),
          action('ten-return','回这一眼决定',()=>startAgain('eye','ten-buy'))],formula:'大盘 '+whole(now.index)+' 点。',
          result:now.announcement||now.condition}
      }

      if (s.view==='eye') {
        const openOrder=(kind)=>{
          const item=assets.includes(active.item)?active.item:picked
          change({...freshOrder(),view:kind==='wait'?'wait':'order',eye:now.time,order:{kind,item},
            limit:String(priceAt(item)),problem:''},kind==='wait'?'ten-reason':'这张单的对象')
        }
        const buttons=[action('ten-buy','买',()=>openOrder('buy')),action('ten-sell','卖',()=>openOrder('sell'))]
        if (!open) buttons.push(action('ten-swap','换一家',()=>openOrder('swap')))
        buttons.push(action('ten-wait','不动',()=>openOrder('wait')))
        const view=part===3?graduationChart({bars:aBars(run,picked),title:identify(picked)+'到今天为止的日线',
          current:{label:stamp+(open?' · 昨收':' · 当前价'),price:priceAt(picked)}}):
          graduationSheet({title,fields:[value('账户现金',yuan(now.account.cash)),value(identify(picked)+(open?'昨收':'当前价'),yuan(priceAt(picked))),
            value('大盘',whole(now.index)+' 点')]})
        return {items:[view,row(...buttons),action('ten-look','看价格和持仓',()=>change({view:'lookup'},'看哪只的价格')),
          ...(open&&(now.day===start||part===3&&salePaperKnown)?[practice]:[])],formula:part===3?label+'，大盘 '+whole(now.index)+' 点。':undefined,
          result:now.stopped&&now.expected.kind==='sell'?'按原计划停止新买。'+now.condition+
            (now.time<19?'这一眼按约报卖，没成下一眼再报。':'这是最后一眼，按约报卖。'):
            now.condition+(part===3&&!now.stopped?'离按亏损停手的线还差 '+yuan(now.remaining)+'。':'')}
      }

      if (s.view==='wait') {
        const items=[graduationSheet({title,fields:[value('这一眼','不动')]}),
          action('ten-reason','写为什么等',()=>change({view:'reason'},'当时为什么0'),true),
          action('ten-return','回去改动作',()=>startAgain('eye','ten-wait'))]
        const canSkip=optionalWait(now.expected,now.time,active.item)
        if (canSkip) items.push(action('ten-skip','跳过这眼',()=>issue({kind:'wait'},true)))
        return {items,result:canSkip?'这是自选查看。签下等待理由或直接跳过，执行率都不变。':active.item===4?
          '原计划留现金。签一次等待，写下什么条件还没到。':'原计划有动作。这次不做也得签清楚。'}
      }

      if (s.view==='order'||s.view==='buy-leg') {
        const second=s.view==='buy-leg'
        const order=s.order
        const item=second?order.to??assets.find(i=>i!==order.item):order.item
        const choices=second?assets.filter(i=>i!==order.item):assets
        const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:order.kind==='swap'?(second?'再写要买的':'先写要卖的'):title,
          fields:[value(identify(item)+(open?'昨收':'当前价'),yuan(priceAt(item)))]}),
          selectOne('这张单的对象',choices,item,item=>change(second?{order:{...order,to:item}}:{order:{...order,item},limit:String(priceAt(item))}),identify),
          numberField(second?'ten-buy-lots':'ten-lots','手数','手',second?s.buyLots:s.lots,text=>setDraft(second?'buyLots':'lots',text))])
        if (!second) items.push(numberField('ten-limit','限价','元',s.limit,text=>setDraft('limit',text)))
        items.push(action('ten-order-next',!second&&order.kind==='swap'?'接着写要买的':'接着写理由',()=>{
          const draft=settings()
          const lots=readAmount(second?draft.buyLots:draft.lots)
          const limit=readAmount(draft.limit)
          if (!Number.isFinite(lots)) return change({problem:'先填手数。'},second?'ten-buy-lots':'ten-lots')
          if (!Number.isFinite(limit)) return change({problem:'先填限价。'},'ten-limit')
          const patch=second?{to:item,buyLots:lots}:{lots,limit}
          const selecting=!second&&order.kind==='swap'
          change({order:{...order,...patch},view:selecting?'buy-leg':'reason',problem:''},selecting?'这张单的对象':'当时为什么0')
        },true),action('ten-return','回去改一格',()=>second?change({view:'order'},'这张单的对象'):startAgain('eye','ten-buy')))
        return {items,result:s.problem||(second?'旧股卖出后，才用到账的钱按当前价买另一家。':'每手 100 股或份。按这一眼看到的价格做决定。')}
      }

      const evidence=(order)=>{
        const item=order.item??picked
        if (order.kind==='wait') return now.announcement||now.condition||'这一眼还没有新的条件。'
        return (now.announcement?now.announcement:'')+identify(item)+(open?'的昨收是 ':'这时的价格是 ')+yuan(priceAt(item))+
          '，现在可卖 '+shares(now.account.available[item])+'。'
      }
      if (s.view==='reason') return {items:[graduationSheet({title:'这次准备'+actionName[s.order.kind],fields:[value('还没签的动作',orderText(s.order))]}),
        switches('当时为什么',reasons,s.reason,reason=>change({view:'sign',reason,fact:s.factEdited?s.fact:evidence(s.order),problem:''},'ten-confirm')),
        action('ten-return','回去改动作',()=>s.order.kind==='wait'?change({view:'wait'},'ten-reason'):
          change({view:s.order.kind==='swap'?'buy-leg':'order'},'这张单的对象'))],result:'先点一句理由，下一步可以改现场事实。'}

      if (s.view==='order-limit') {
        const quote=orderRisk(run,s.order)
        if (quote?.excess) return lossLimitDraw(quote,{kind:'order',
          edit:()=>change({view:s.order.kind==='swap'?'buy-leg':'order',problem:''},
            s.order.kind==='swap'?'ten-buy-lots':'ten-lots'),
          keepCash:()=>change({...freshOrder(),view:'reason',problem:''},'当时为什么0'),
          override:()=>issue(s.order,false,true)})
      }
      if (s.view==='sign'||s.view==='order-limit') return {items:[graduationSheet({title:'签这一眼前再核一次',fields:[value('动作',orderText(s.order)),value('理由',s.reason)]}),
        factField('写下当时看见的事实',s.fact,text=>setDraft('fact',text)),action('ten-confirm','签这一眼',()=>issue(s.order),true),
        action('ten-return','换一句理由',()=>change({view:'reason'},'当时为什么0'))],result:s.problem||'请核对你写的事实。当时没看见的价格，留到后来再记。'}

      if (!past) return error('先签这一眼，再查这一笔。')
      const original=originalFor(past)
      const revisionAt=run.versions.length
      if (s.view==='amend') {
        const nextOpen=Math.ceil(now.time/2)+1
        /** @type {Plan['exit'][]} */
        const exits=['cancel','loss','hold']
        if (nextOpen<=10) exits.push('date')
        const selected=s.revision??active.exit
        const exit=exits.includes(selected)?selected:'hold'
        const quote=planRisk(active)
        const over=quote?.excess&&!active.noMoreBuys?quote:null
        return {items:[graduationSheet({title:'以后才改，原单留下',fields:linesToShow(original)}),
          selectOne('以后的退出条件',exits,exit,
            revision=>change({revision,problem:''}),item=>exitNames[item]),
          selectOne('为什么从下一眼改',['重新审视原判断','暂时拿不准，先少动','等待公司下一条公告'],s.amendReason||'重新审视原判断',
            amendReason=>change({amendReason})),
          action('ten-amend-sign',over?'停止新增，再签改动':'把改动留给下一眼',()=>{
            if (run.versions.length!==revisionAt) return change({view:'audit'},'ten-receipt')
            const problem=signPlan(run,{...active,exit,exitDay:exit==='date'?nextOpen:undefined,exitPhase:'open',
              noMoreBuys:active.noMoreBuys||!!over},
              s.amendReason||'重新审视原判断')
            if (problem) change({problem})
            else change({view:'audit',problem:''},'ten-receipt')
          },true),action('ten-return','回到原记录',()=>change({view:'audit'},'ten-receipt'))],
        result:s.problem||(over?excessText(over)+'这版停止新增，已有持仓按新退出条件处理。':nextOpen>10?'最后一次开盘已过。新条件只用于第 10 天 14:00。':
          exit==='date'?'约在第 '+nextOpen+' 天开盘卖。改动只从下一眼起算。':'这一眼已经有时间戳。新句子从下一眼才拿来核对。')}
      }

      if (s.view==='audit') return {items:[graduationSheet({title:'第 '+past.day+' 天 · 当时的第 '+past.version+' 版',signed:true,
        stamp:phases[past.phase==='open'?0:1],fields:[...linesToShow(original),value('当时条件',past.condition),value('实际提交',orderText(past.order)),
          ...(past.reason?[value('当时理由',past.reason)]:[])]}),action('ten-receipt','回到回单',()=>change({view:'receipt'},'ten-next'),true)],
      result:!countsForExecution(run,past)?
        (past.counted?'这次的选择与当时原计划相符。你签了字，写明继续等。这次只是自己看看行情，不计入需要核对的决定总数。':'这一眼只查看，未计入决策次数。'):
        past.followed?(past.limitUnknown?'原账记为照做，旧单未记承受额。':'与当时原计划相符。'):
          (past.riskQuote?.excess?excessText(past.riskQuote):'和当时原计划不同。')+'这次记一次破例。'}

      if (s.view==='proof') return {items:[graduationSheet({title:'补写当时的事实',fields:[value('原动作',orderText(past.order))]}),
        factField('补写当时看到的一条事实',s.fact,text=>setDraft('fact',text)),
        action('ten-known','用这一眼已知的事实',()=>change({fact:past.receipts[0]?
          identify(past.receipts[0].item)+'当时的报价是 '+yuan(past.receipts[0].limit)+'。'+past.condition:past.condition},'ten-fact')),
        action('ten-proof','保存当时的事实',()=>{
          const note=settings().fact
          const problem=supplement(run,past.time,past.reason||'还没到',note)
          if (problem) change({problem})
          else change({view:'receipt',problem:''},'ten-next')
        },true),action('ten-return','回到回单',()=>change({view:'receipt'},'ten-next'))],result:s.problem||'补事实不改那一眼的动作。'}

      const receipt=past.receipts[s.leg]
      const swap=past.order.kind==='swap'
      const firstLeg=swap&&s.leg===0
      const needsTag=part===2&&receipt?.filled&&receipt.kind==='buy'
      const tagged=!needsTag||s.tag==='tomorrow'
      const incomplete=past.counted&&(!past.reason||!past.fact)
      const hasNew=Boolean(past.announcement)
      const legStep=firstLeg?action('ten-other-leg','再看买入',()=>change({leg:1,details:false,tag:null},'ten-next'),true):null
      const heading='第 '+past.day+' 天 · '+(past.phase==='open'?'开盘回单':'收盘后核对')
      const fields=receipt?(receipt.filled?[value('成交股款',yuan(receipt.amount)),...(s.details?[value('佣金',yuan(receipt.commission)),
        value('过户费',yuan(receipt.transfer)),...(receipt.kind==='sell'?[value('印花税',yuan(receipt.tax))]:[])]:[])]:
        [value('未成原因',receipt.reason),...(receipt.short>0?[value('还差',receipt.kind==='buy'?yuan(receipt.short):shares(receipt.short))]:[])]):[]
      if (!firstLeg&&!s.details) fields.push(value(receipt?.filled?'账户现金':'现金未再动',yuan(past.account.cash)))
      if (receipt?.filled&&!firstLeg&&!s.details) fields.push(value('现在可卖',shares(past.account.available[receipt.item])))
      const status=receipt?receipt.filled?(receipt.kind==='sell'?'卖出成交':'买入成交'):'本单未成':
        swap?'旧股没卖成，买入也就取消。':past.counted?'已签等待。':'只查看这一眼。'
      const items=/** @type {HTMLElement[]} */ ([graduationReceipt({title:heading+(swap?(firstLeg?' · 先看卖出':' · 再看买入'):''),status,fields,
        note:s.readNews?past.announcement:undefined})])
      if (receipt?.filled&&part===2) items.push(action('ten-fees',s.details?'回到成交回单':'拆开费用',()=>change({details:!s.details})))
      if (!tagged) items.push(switches('买入票怎么贴',['today','tomorrow'],s.tag,tag=>change.answer({tag},tag==='tomorrow'?'ten-next':'买入票怎么贴0'),
        tag=>tag==='today'?'贴到今天能卖':'贴到明天再看'))
      const nextButton=action('ten-next',readonly?'结束本节这几天':'下一眼',()=>startAgain(readonly?'finished':'eye','ten-buy'),true)
      if (tagged) {
        if (legStep) items.push(legStep)
        else if (incomplete) items.push(action('ten-add','补一句当时的事实',()=>change({view:'proof',fact:past.fact||'',problem:''},'ten-fact'),true))
        else if (hasNew&&!s.readNews) items.push(action('ten-news','打开收盘后的公告',()=>change({readNews:true},'ten-next'),true))
        else items.push(nextButton)
        if (!firstLeg&&part===4) {
          items.push(action('ten-audit','核对当时的计划',()=>change({view:'audit'},'ten-receipt')))
          if (!readonly) items.push(action('ten-amend','改以后用的计划',()=>change({view:'amend',revision:null,amendReason:'',problem:''},'以后的退出条件')))
        }
      }
      const outcome=past.riskQuote?.excess&&!firstLeg?excessText(past.riskQuote)+'这一次记为破例。':firstLeg?'换股先看卖出成没成，买入另外再看。':
        past.phase==='pm'?'这一天已记下。'+(past.status?past.status+'。':'')+
          (part===4&&!readonly?(now.stopped?'下一眼仍停止新买。':'下一眼再按原条件检查。'):''):(past.condition||'这一眼已经签下。')
      return {items,formula:s.readNews?'公告已在收盘后发布。':undefined,
        result:s.tag==='today'?'买入是在第 '+past.day+' 天，今天还不能卖。':incomplete?'签单已记下，补一句当时的事实才能继续。':outcome,
        judgment:needsTag&&s.tag?judged(tagged,'新买的份额，明天再查可卖数。','先看这张票的买入日期。','买入票怎么贴0'):undefined}
    },s=>s.view==='finished'||run.moves.length>end*2,{locked:true})
  }
  return lab
}

/** @satisfies {Record<number,GraduateLab>} */
export const tenDayLab={2:tenDays(2),3:tenDays(3),4:tenDays(4)}
