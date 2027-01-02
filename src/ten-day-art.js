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
const conditionText=text=>text==='订单已经取消。'?'34 号公司接的订单已经取消。':text
const shares=n=>whole(n)+' 股'
const value=(label,value)=>({label,value})
const assets=[0,1,2,3]
const reasons=['计划里的条件已经满足','计划里的条件还没满足','钱或股票不够','我临时改了主意']
const phases=['开盘前','14:00']
const sections={2:{start:1,end:3},3:{start:4,end:7},4:{start:8,end:10}}
const actionName={buy:'买',sell:'卖',swap:'换',wait:'不动'}
const cancelNote=()=>el('p','widget-note','如果 34 号公司公告说订单取消了，下次看盘就挂单卖出。没卖掉，下次看盘再挂单。')
const exitNames={cancel:'34 号公司的订单取消就卖',loss:'收盘时亏到停手线，下次看盘就卖',hold:'先继续持有，到复查日再看',date:'按计划开盘卖，没卖掉再挂单'}
const setupDates=['首日开盘','首日 14:00','第 2 天开盘']
const audit=[
  ['等公司公告说收到钱了再买','还没等到消息，先不动',true],
  ['订单取消就卖，没卖掉再挂单','挂了卖单，还没有人买',true],
  ['没收到钱就不再买','还没收到钱，按计划等着',true],
  ['收到钱再买更多','还没回款，先加了一手',false]
]

const freshOrder=()=>({order:/** @type {Order} */ ({kind:'wait'}),limit:'',lots:'1',buyLots:'1',reason:'',fact:'',factEdited:false})

/** @typedef {{kind:'plan'|'order',edit:()=>void,keepCash:()=>void,override:()=>void}} LossChoices */
/** @param {import('./graduation-math.js').LossQuote} quote @param {LossChoices} choices
 * @returns {import('./experiment.js').Drawing} */
function lossLimitDraw(quote,{kind,edit,keepCash,override}) {
  const {cost,total,limit,excess}=quote
  const plan=kind==='plan'
  const fields=[value('新买的全亏了，加上费用要亏多少',yuan(cost))]
  if (total!==cost) fields.push(value('加上已经投进去的本金',yuan(total)))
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
      items.push(graduationSheet({title:'先试算一笔买卖',fields:[value('现金',yuan(5000)),value('当时成交价',yuan(10))]}),
        paperNext('每股出 10 元买一手',1))
    } else if (step===1) {
      items.push(graduationReceipt({title:'试算 · 买成一手',fields:[value('股款',yuan(buy.amount)),value('余款',yuan(cash))]}),
        paperNext('看看买这一手花了哪些费用',2))
    } else if (step===2) {
      items.push(graduationReceipt({title:'试算 · 费用两项',fields:[value('佣金',yuan(buy.commission)),value('过户费',yuan(buy.transfer))]}),
        switches('今天买到的股票什么时候能卖',['today','tomorrow'],s.paperAnswer,answer=>change.answer({paperAnswer:answer}),
          v=>v==='today'?'我觉得今天就能卖':'我等下个交易日再看'))
      if (s.paperAnswer==='tomorrow') items.push(paperNext('试试今天下午换股',3))
    } else if (step===3) {
      items.push(graduationReceipt({title:'试算 · 先看看原来的股票能不能卖掉',status:'这次约好先卖再买。今天买的 100 股还不能卖。卖出没成，买入也就取消。要是用手里的现金另外买，就会同时拿着两只股票。',
        fields:[value('现金没动',yuan(cash))]}),paperNext('下一个交易日开盘卖',4))
    } else if (step===4) {
      items.push(graduationReceipt({title:'试算 · 下一个交易日卖掉',fields:[value('印花税',yuan(sell.tax)),value('实收',yuan(sell.net)),
        value('余款',yuan(cash+sell.net))]}),paperNext('要是只有 1,005 元呢',5))
    } else if (step===5) items.push(graduationReceipt({title:'试算 · 钱不够，买单没交上去',fields:[value('加上费用一共要付',yuan(buy.net)),value('还差',yuan(buy.net-1005))]}),
      paperNext('再试一次，这次卖出和买入都成交',6))
    else if (step===6) items.push(graduationReceipt({title:'另一个例子 · 先看卖了多少钱',fields:[value('卖出实收',yuan(sell.net))]}),
      paperNext('再看买股票花了多少钱',7))
    else {
      const other=feeA(1,8,1)
      items.push(graduationReceipt({title:'另一个例子 · 再看买入的花费',fields:[value('买股票和付费用一共花了',yuan(other.net)),value('卖出收到的钱减去买入花的钱',yuan(sell.net-other.net))]}))
    }
    return {items:[...items,returnButton],result:step===2?'你在第 1 天买到这些股票。再选一次，今天就能卖吗？':'这里先试算，钱和股票都不记进十天账户。',
      judgment:step===2&&s.paperAnswer!=null?judged(s.paperAnswer==='tomorrow','第 1 天买入，第 2 天才可卖。','买入日是第 1 天，今天还不能卖。',
        '今天买到的股票什么时候能卖'+(s.paperAnswer==='today'?0:1)):undefined}
  }
  if (part===3) {
    const stress=[180,90,0]
    if (step===0||!canSeeSale) {
      items.push(graduationSheet({title:'试算 · 两只股票一起跌',fields:[value('两笔股票的市值','1,000 元和 800 元'),value('一起少一成',yuan(stress[s.stress]))]}),
        switches('这两只股票要留多少',[0,1,2],s.stress,stress=>change({stress}),i=>['一起少一成','先留一半现金','全留现金'][i]))
      if (canSeeSale) items.push(paperNext('试着下一张卖单',1))
    }
    else if (step===1) items.push(graduationSheet({title:'试算 · 想卖出 100 股',fields:[value('昨天的收盘价',yuan(10)),value('跌停价',yuan(9))]}),paperNext('再看看有没有人愿意买',2))
    else if (step===2) items.push(graduationReceipt({title:'试算 · 还没卖掉',status:'现在没有买家接这张卖单。',fields:[value('仍持有','100 股'),value('每股先按 9 元算',yuan(900))]}),
      paperNext('下个交易日开盘再挂单',3))
    else if (step===3) items.push(graduationReceipt({title:'试算 · 下个交易日有人买',fields:[value('卖出价格',yuan(9)),value('实收',yuan(feeA(0,9,1,true).net))]}))
    return {items:[...items,returnButton],result:step===0?'股票跌了，手里的现金不变。只算这两只股票少了多少钱。':'这张卖单只用来练习，不记进你的十天账户。'}
  }
  if (step>=5) {
    const {values,loss,sale,cash,held}=lossPaperA()
    if (step===5) return {items:[graduationSheet({title:'另做一次试算 · 每股 10 元买了 400 股',fields:[
      value('起点',yuan(5000)),value('收盘价','10、9.60、9.20 元'),
      value('第 2 天净值',yuan(values[1])),value('第 3 天净值',yuan(values[2])),value('累计亏损',yuan(loss))]}),
      paperNext('到第 4 天开盘前',6),returnButton],result:'你事先约好，收盘时累计亏损达到 300 元，就停止买入，下一次看盘时报卖单。第 3 天收盘时，亏损第一次达到了这条停手线。'}
    if (step===6) return {items:[graduationSheet({title:'第 4 天开盘前',fields:[
      value('可卖','400 股'),value('卖出限价',yuan(9.2))]}),paperNext('挂单卖出 400 股',7),returnButton],
      result:'亏损已经到了停手线。挂单卖出以后，还得查有没有卖掉。'}
    return {items:[graduationReceipt({title:'这次全按限价卖掉了',fields:[value('实收',yuan(sale.net)),
      value('余股',held+' 股'),value('现金',yuan(cash))]}),paperNext('再试一次亏到停手线的情况',5),returnButton],
      result:'停手线管的是何时行动。价格跳过了线，加上费用，实际损失超过 300 元。'}
  }
  const example=audit[step]
  if (!example) return {items:[graduationSheet({title:'试算 · 这四次有几次照做了',fields:[value('照做','3 次'),value('机会','4 次'),value('照做比例','75%')]}),
    paperNext('再试试收盘时亏到停手线的情况',5),
    action('paper-again','重新判断这四次',()=>change({paperStep:0,paperAnswer:null})),returnButton],result:'按约定挂了卖单，就算没卖掉，也可能是照做了。'}
  const [plan,submitted,followed]=example
  items.push(graduationSheet({title:'试算 · 第 '+(step+1)+' 次核对',
    note:'这四次都到了约好要做决定的时候。决定先不买，也算一次。平时只是看看行情，不算。',fields:[value('计划里怎么写的',plan),value('当时怎么做的',submitted)]}),
    switches('当时做法',[true,false],s.paperAnswer,answer=>change.answer({paperAnswer:answer}),ok=>ok?'照做':'破例'))
  if (s.paperAnswer===followed) items.push(paperNext(step===audit.length-1?'合计这四次':'看看下一次',step+1))
  return {items:[...items,returnButton],result:'只看当时知道的事。和原来写的比一比，这次照做了吗？',
    judgment:s.paperAnswer==null?undefined:judged(s.paperAnswer===followed,'你判断对了。',
      followed?'当时该做的事都做了。选「照做」。':'还没等到约好的条件就动手了。选「破例」。','当时做法'+(s.paperAnswer?0:1))}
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
      const practice=action('ten-paper','先用例子试算',()=>change({view:'paper',paperStep:0,paperAnswer:null,problem:''},'paper-next'))
      const salePaperKnown=run.moves.length>=12&&run.moves.some(move=>Boolean(move.announcement))
      if (s.view==='paper') return paper(part,s,change,action('ten-return','回'+label,()=>startAgain('eye','ten-buy')),
        salePaperKnown)

      const active=planOf(run)
      const originalFor=move=>run.versions[move.version-1]?.sheet
      const linesToShow=sheet=>sheet?[value('准备怎么做',sheet.lines[3]),value('什么时候认错',sheet.lines[4])]:[]
      const error=text=>({items:[graduationSheet({title:label}),practice],result:text})
      if (!run.aim) return error('先回第 1 节写下自己的决定。你也可以先用这里的例子试算。')
      const unsignedFact=run.moves.find(move=>move.counted&&(!move.reason||!move.fact))
      if (unsignedFact&&(s.last!==unsignedFact.time||!['receipt','proof','audit','amend'].includes(s.view))) {
        return {items:[graduationSheet({title:'先补上一次看盘时见到的事实',fields:[value('已签的动作',orderText(unsignedFact.order))]}),
          action('ten-add','补一句当时的事实',()=>change({view:'proof',last:unsignedFact.time,fact:unsignedFact.fact,problem:''},'ten-fact'),true)],
        result:'第 '+unsignedFact.day+' 天已签下动作。补完当时的事实才继续。'}
      }

      // 两步签下开盘动作与退出条件。草稿中的数还没有写进账户。
      if (part===2&&!run.versions.length) {
        if (s.view==='eye') return {items:[graduationSheet({title:label,fields:[value('起始现金',yuan(5000)),value('目前选的对象',names[active.item])]}),
          action('ten-plan','先写开盘前的计划',()=>change({view:'entry-plan',planLots:String(active.lots),planCap:String(active.cap),exit:active.exit},
            active.item===4?'ten-exit-plan':'打算什么时候买'),true),practice],result:'十天账户里另有 5,000 元。第 1 节预留的钱还在账户外。试算不扣钱，先写计划再看下单结果。'}
        if (s.view==='entry-plan') {
          const fields=/** @type {HTMLElement[]} */ ([graduationSheet({title:'准备怎么做',fields:[value('对象',names[active.item])]})])
          if (active.item!==4) fields.push(selectOne('打算什么时候买',[0,1,2],s.timetable,timetable=>change({timetable}),i=>setupDates[i]),
            numberField('plan-lots','买入手数','手',s.planLots,text=>setDraft('planLots',text)),
            numberField('plan-cap','最高买价','元',s.planCap,text=>setDraft('planCap',text)))
          fields.push(action('ten-exit-plan','写退出条件',()=>change({view:'exit-plan'},'怎么退出'),true),
            action('ten-return','返回',()=>startAgain()))
          return {items:fields,result:active.item===4?'写清这次为什么先等。没打算买，就不用填买价。':'股票一手是 100 股，基金一手是 100 份。时间和价格都合适才下单。'}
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
            ...(quote?[value('按最高价买，连费用一起最多会亏',yuan(quote.cost)),value('自定损失上限',yuan(quote.limit))]:[])]})])
        if (active.item!==4) items.push(selectOne('怎么退出',/** @type {Plan['exit'][]} */ (['cancel','loss','hold','date']),exit,
          exit=>change({exit}),n=>exitNames[n]),...(exit==='cancel'?[cancelNote()]:[]),
          action('ten-retry',s.retry?'改成没买到就不再追':'改成没买到就等下次看盘再查',()=>change({retry:!s.retry})))
        items.push(action('ten-plan-sign','签下开盘前的计划',()=>{
          if (quote?.excess) change({view:'plan-limit',problem:''},'ten-limit-edit')
          else commit()
        },true),action('ten-return','回去改买入计划',()=>change({view:'entry-plan',problem:''},'打算什么时候买')))
        return {items,result:s.problem||(active.item===4?'买入的条件还没满足，今天先留现金。':exit==='date'?'这个例子预定第 7 天开盘卖。':
          '没买到'+(s.retry?'下次看盘再查。':'不追。'))}
      }

      // 每一轮的中段计划按当时持仓写。切换压力试算不会改变真实的模拟持仓。
      if (part===3&&!s.supplemented&&run.moves.length===6&&run.versions.at(-1)?.from<6&&
        ['eye','risk-plan','reserve-plan'].includes(s.view)) {
        const risk=riskA(run)
        if (s.view==='eye') return {items:[graduationSheet({title:'第 4 天开盘前 · 先看看整个账户可能亏多少',fields:[value('这时的持仓一起少一成',yuan(risk))]}),
          action('ten-risk','写下风险和停手条件',()=>change({view:'risk-plan'},'风险试算0'),true),practice],
          result:'要是同一条坏消息让两只股票一起跌，你会亏多少？算完再写哪天回来检查。'}
        if (s.view==='risk-plan') return {items:[graduationSheet({title:'一起下跌的影响',fields:[value('按当前持仓试算',yuan(risk*[1,.5,0][s.stress]))]}),
          switches('风险试算',[0,1,2],s.stress,stress=>change({stress}),i=>['一起少一成','先留一半现金','全留现金'][i]),
          action('ten-reserve','再写剩下的钱怎么放，什么时候停手',()=>change({view:'reserve-plan'},'没买的钱'),true)],
          result:'先留现金是一种假设，这一步没有下单。'}
        const quote=planRisk(active)
        const over=quote?.excess&&!active.noMoreBuys?quote:null
        return {items:[graduationSheet({title:'第 4 天起怎样复查',fields:[value('当前持仓一起少一成',yuan(risk))]}),
          selectOne('没买的钱',[true,false],s.reserve,reserve=>change({reserve}),n=>n?'余款留现金':'暂不拿余款加仓'),
          selectOne('哪天复查',['第 10 天收盘','第 7 天收盘'],s.review,review=>change({review})),
          selectOne('累计亏到多少停止新买',[200,300,500],s.stop,stop=>change({stop}),n=>yuan(n)),
          action('ten-supplement-plan',over?'不再买入，签下复查条件':'签下风险和复查条件',()=>{
            if (run.versions.at(-1)?.from>=6) return change({view:'eye',supplemented:true,problem:''},'ten-buy')
            const problem=signPlan(run,{...active,risk,reserve:s.reserve?'留现金':'暂不拿余款加仓',review:s.review,
              stop:s.stop,stopOnCancel:true,noMoreBuys:active.noMoreBuys||!!over},
              over?'原买入条件高过承受额，先停止新增，已有持仓按约退出。':'第 3 天收盘后补上风险、余款、复查和停手条件。')
            if (problem) change({problem})
            else change({view:'eye',supplemented:true,problem:''},'ten-buy')
          },true)],result:s.problem||(over?excessText(over)+'按这份计划，不再买入。手里的股票还按原来的约定卖。':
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
        const fields=last?[value('现金',yuan(last.account.cash)),value('看过几个时间点',seen.length+' 个'),
          value('签了决定',decided+' 次'),value('只查看',seen.length-decided+' 次')]:[]
        const summary=graduationSheet({title:label+' · 第 '+end+' 天收盘已核对',signed:true,fields})
        const review=reviewAt(run,end)
        const next=part===4?'十天都已走完。接着核对两本账。':'下一天接着用这份账。'
        if (!review) return {items:[summary,practice],result:'这一节每次看盘的决定都核对过了。'+next}
        const facts=[value('原先签下的依据',review.basis),value('到这天收盘时，你已经知道什么',review.known)]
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
        const example=action('ten-review-example','先用这句话，再改成自己的话',()=>change({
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
          title:identify(picked)+'到今天为止的日线',current:{label:open?'昨天的收盘价':'14:00 成交价',price:priceAt(picked)}}),
          selectOne('看哪只的价格',assets,picked,look=>change({look,positions:false}),identify),
          action('ten-holdings',s.positions?'回去看当时的价格':'看看有几股，今天能卖几股',()=>change({positions:!s.positions})),
          action('ten-return','回去做这次决定',()=>startAgain('eye','ten-buy'))],formula:'大盘 '+whole(now.index)+' 点。',
          result:now.announcement||conditionText(now.condition)}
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
          current:{label:stamp+(open?' · 昨天的收盘价':' · 当前价'),price:priceAt(picked)}}):
          graduationSheet({title,fields:[value('账户现金',yuan(now.account.cash)),value(identify(picked)+(open?'昨天的收盘价':'当前价'),yuan(priceAt(picked))),
            value('大盘',whole(now.index)+' 点')]})
        const guide=part===4&&open&&now.day===start?
          [el('p','note','要先分清哪几件事照计划做了，点「先用例子试算」。分完四件，再回账户做最后三天的决定。')]:[]
        return {items:[...guide,view,row(...buttons),action('ten-look','看价格和持仓',()=>change({view:'lookup'},'看哪只的价格')),
          ...(open&&(now.day===start||part===3&&salePaperKnown)?[practice]:[])],formula:part===3?label+'，大盘 '+whole(now.index)+' 点。':undefined,
          result:now.stopped&&now.expected.kind==='sell'?'按原计划停止新买。'+conditionText(now.condition)+
            (now.time<19?'按约定，这次挂单卖出。没卖掉，下次看盘再挂单。':'这是最后一次看盘，按约定挂单卖出。'):
            conditionText(now.condition)+(part===3&&!now.stopped?'按上一个交易日收盘时的账户总值算，离停手线还差 '+yuan(now.remaining)+'。今天收盘后再算一次。':'')}
      }

      if (s.view==='wait') {
        const items=[graduationSheet({title,fields:[value('这次看盘','不动')]}),
          action('ten-reason','写为什么等',()=>change({view:'reason'},'当时为什么0'),true),
          action('ten-return','回去改动作',()=>startAgain('eye','ten-wait'))]
        const canSkip=optionalWait(now.expected,now.time,active.item)
        if (canSkip) items.push(action('ten-skip','跳过这次看盘',()=>issue({kind:'wait'},true)))
        return {items,result:canSkip?'这次是你自己多看了一次。写下为什么等，或直接跳过，都不影响照做的比例。':active.item===4?
          '你本来打算留现金。写清楚还在等什么条件，再签字。':'按原计划，你这次该买卖。就算决定不动，也要签字写清楚。'}
      }

      if (s.view==='order'||s.view==='buy-leg') {
        const second=s.view==='buy-leg'
        const order=s.order
        const item=second?order.to??assets.find(i=>i!==order.item):order.item
        const choices=second?assets.filter(i=>i!==order.item):assets
        const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:order.kind==='swap'?(second?'再写要买的':'先写要卖的'):title,
          fields:[value(identify(item)+(open?'昨天的收盘价':'当前价'),yuan(priceAt(item)))]}),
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
        },true),action('ten-return','回去改手数或限价',()=>second?change({view:'order'},'这张单的对象'):startAgain('eye','ten-buy')))
        return {items,result:s.problem||(second?'先卖掉原来的股票，再用收到的钱按现在的价格买另一家。':'每手 100 股或份。按这次看到的价格做决定。')}
      }

      const evidence=(order)=>{
        const item=order.item??picked
        if (order.kind==='wait') return now.announcement||conditionText(now.condition)||'这次看盘时，情况还没有变化。'
        return (now.announcement?now.announcement:'')+identify(item)+(open?'昨天的收盘价是 ':'这时的价格是 ')+yuan(priceAt(item))+
          '，现在可卖 '+shares(now.account.available[item])+'。'
      }
      if (s.view==='reason') return {items:[graduationSheet({title:'这次准备'+actionName[s.order.kind],fields:[value('还没签的动作',orderText(s.order))]}),
        switches('当时为什么',reasons,s.reason,reason=>change({view:'sign',reason,fact:s.factEdited?s.fact:evidence(s.order),problem:''},'ten-confirm')),
        action('ten-return','回去改动作',()=>s.order.kind==='wait'?change({view:'wait'},'ten-reason'):
          change({view:s.order.kind==='swap'?'buy-leg':'order'},'这张单的对象'))],result:'先选一个理由。下一步可以改写你当时看到的事实。'}

      if (s.view==='order-limit') {
        const quote=orderRisk(run,s.order)
        if (quote?.excess) return lossLimitDraw(quote,{kind:'order',
          edit:()=>change({view:s.order.kind==='swap'?'buy-leg':'order',problem:''},
            s.order.kind==='swap'?'ten-buy-lots':'ten-lots'),
          keepCash:()=>change({...freshOrder(),view:'reason',problem:''},'当时为什么0'),
          override:()=>issue(s.order,false,true)})
      }
      if (s.view==='sign'||s.view==='order-limit') return {items:[graduationSheet({title:'签字前再检查一次',fields:[value('动作',orderText(s.order)),value('理由',s.reason)]}),
        factField('写下当时看见的事实',s.fact,text=>setDraft('fact',text)),action('ten-confirm','签下这次决定',()=>issue(s.order),true),
        action('ten-return','换一句理由',()=>change({view:'reason'},'当时为什么0'))],result:s.problem||'请核对你写的事实。当时没看见的价格，留到后来再记。'}

      if (!past) return error('先签下这次决定，再看这笔买卖的结果。')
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
          ...(exit==='cancel'?[cancelNote()]:[]),
          selectOne('为什么从下次看盘起改计划',['重新审视原判断','暂时拿不准，先少动','等待公司下一条公告'],s.amendReason||'重新审视原判断',
            amendReason=>change({amendReason})),
          action('ten-amend-sign',over?'停止新增，再签改动':'从下次看盘起用新计划',()=>{
            if (run.versions.length!==revisionAt) return change({view:'audit'},'ten-receipt')
            const problem=signPlan(run,{...active,exit,exitDay:exit==='date'?nextOpen:undefined,exitPhase:'open',
              noMoreBuys:active.noMoreBuys||!!over},
              s.amendReason||'重新审视原判断')
            if (problem) change({problem})
            else change({view:'audit',problem:''},'ten-receipt')
          },true),action('ten-return','回到原记录',()=>change({view:'audit'},'ten-receipt'))],
        result:s.problem||(over?excessText(over)+'这版停止新增，已有持仓按新退出条件处理。':nextOpen>10?'最后一次开盘已过。新条件只用于第 10 天 14:00。':
          exit==='date'?'约在第 '+nextOpen+' 天开盘卖。从下次看盘开始，才用新计划。':'这次决定的时间已经记下了。下次看盘才开始用新条件。')}
      }

      if (s.view==='audit') return {items:[graduationSheet({title:'第 '+past.day+' 天 · 当时的第 '+past.version+' 版',signed:true,
        stamp:phases[past.phase==='open'?0:1],fields:[...linesToShow(original),value('当时条件',conditionText(past.condition)),value('实际提交',orderText(past.order)),
          ...(past.reason?[value('当时理由',past.reason)]:[])]}),action('ten-receipt','回去看下单结果',()=>change({view:'receipt'},'ten-next'),true)],
      result:!countsForExecution(run,past)?
        (past.counted?'这次的选择与当时原计划相符。你签了字，写明继续等。这次只是自己看看行情，不计入需要核对的决定总数。':'这次只看了行情，不算做了一次决定。'):
        past.followed?(past.limitUnknown?'原账记为照做，旧单未记承受额。':'与当时原计划相符。'):
          (past.riskQuote?.excess?excessText(past.riskQuote):'和当时原计划不同。')+'这次记一次破例。'}

      if (s.view==='proof') return {items:[graduationSheet({title:'补写当时的事实',fields:[value('原动作',orderText(past.order))]}),
        factField('补写当时看到的一条事实',s.fact,text=>setDraft('fact',text)),
        action('ten-known','填入这次看盘时知道的事实',()=>change({fact:past.receipts[0]?
          identify(past.receipts[0].item)+'当时的报价是 '+yuan(past.receipts[0].limit)+'。'+conditionText(past.condition):conditionText(past.condition)},'ten-fact')),
        action('ten-proof','保存当时的事实',()=>{
          const note=settings().fact
          const problem=supplement(run,past.time,past.reason||'计划里的条件还没满足',note)
          if (problem) change({problem})
          else change({view:'receipt',problem:''},'ten-next')
        },true),action('ten-return','回去看下单结果',()=>change({view:'receipt'},'ten-next'))],result:s.problem||'补写事实不会改掉你当时的决定。'}

      const receipt=past.receipts[s.leg]
      const swap=past.order.kind==='swap'
      const firstLeg=swap&&s.leg===0
      const needsTag=part===2&&receipt?.filled&&receipt.kind==='buy'
      const tagged=!needsTag||s.tag==='tomorrow'
      const incomplete=past.counted&&(!past.reason||!past.fact)
      const hasNew=Boolean(past.announcement)
      const legStep=firstLeg?action('ten-other-leg','再看买入',()=>change({leg:1,details:false,tag:null},'ten-next'),true):null
      const heading='第 '+past.day+' 天 · '+(past.phase==='open'?'开盘时下单的结果':'收盘后核对')
      const fields=receipt?(receipt.filled?[value('成交股款',yuan(receipt.amount)),...(s.details?[value('佣金',yuan(receipt.commission)),
        value('过户费',yuan(receipt.transfer)),...(receipt.kind==='sell'?[value('印花税',yuan(receipt.tax))]:[])]:[])]:
        [value('为什么没成交',receipt.reason),...(receipt.short>0?[value('还差',receipt.kind==='buy'?yuan(receipt.short):shares(receipt.short))]:[])]):[]
      if (receipt?.filled&&receipt.kind==='sell'&&!s.details) {
        fields.push(value('卖出扣的税费',yuan(receipt.fees)),value('实际收到',yuan(receipt.net)))
      }
      if (!firstLeg&&!s.details) fields.push(value(receipt?.filled?'账户现金':'现金未再动',yuan(past.account.cash)))
      if (receipt?.filled&&!firstLeg&&!s.details) fields.push(value('现在可卖',shares(past.account.available[receipt.item])))
      const status=receipt?receipt.filled?(receipt.kind==='sell'?'卖出成交':'买入成交'):'这张单没成交':
        swap?'旧股没卖成，买入也就取消。':past.counted?'已签等待。':'这次只看了行情。'
      const items=/** @type {HTMLElement[]} */ ([graduationReceipt({title:heading+(swap?(firstLeg?' · 先看卖出':' · 再看买入'):''),status,fields,
        note:s.readNews?past.announcement:undefined})])
      if (receipt?.filled&&part===2) items.push(action('ten-fees',s.details?'回去看成交记录':'拆开费用',()=>change({details:!s.details})))
      if (!tagged) items.push(switches('今天买的什么时候能卖',['today','tomorrow'],s.tag,tag=>change.answer({tag},tag==='tomorrow'?'ten-next':'今天买的什么时候能卖0'),
        tag=>tag==='today'?'今天就能卖':'等下个交易日再看'))
      const nextButton=action('ten-next',readonly?'看这几天的结果':'看下一个时间点',()=>startAgain(readonly?'finished':'eye','ten-buy'),true)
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
          (part===4&&!readonly?(now.stopped?'下次看盘也先别买。':'下次看盘再检查原来的条件。'):''):(conditionText(past.condition)||'你已经签下了这次决定。')
      return {items,formula:s.readNews?'公告已在收盘后发布。':undefined,
        result:s.tag==='today'?'买入是在第 '+past.day+' 天，今天还不能卖。':incomplete?'签单已记下，补一句当时的事实才能继续。':outcome,
        judgment:needsTag&&s.tag?judged(tagged,'今天新买的，等下一个交易日再看看能卖多少。','今天刚买，还不能卖。选「等下个交易日再看」。','今天买的什么时候能卖0'):undefined}
    },s=>s.view==='finished'||run.moves.length>end*2,{locked:true})
  }
  return lab
}

/** @satisfies {Record<number,GraduateLab>} */
export const tenDayLab={2:tenDays(2),3:tenDays(3),4:tenDays(4)}
