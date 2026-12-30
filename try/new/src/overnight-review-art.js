import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {amount,readAmount} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {answerNumber,money} from './numbers.js'
import {revisit} from './revisit.js'
import {validDay,livingImpact,sparePurposeHint} from './docket.js'
import {overnightBook,overnightReceipt,overnightSlip} from './overnight-visuals.js'
import {auditU,demoU,disciplineAt,localReviewDay,markAudit,reservePurpose,names,orderText,signClosing,statsU} from './overnight-math.js'
import {overnightGaps} from './overnight.js'
import {closingDraw,closingStart} from './closing-art.js'
import {db} from './store.js'

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const percent=n=>money(n,Number.isInteger(n)?0:2)+'%'
const shares=n=>answerNumber(n)+' 股'
const field=(label,value)=>({label,value})
const days=Array.from({length:10},(_,i)=>i+1)
const dayName=i=>'第 '+i+' 天'
const books=['我的账户','只留现金','第一晚买宽基']
const routes=['示范第一种后续','示范第二种后续']

/** @template T @param {import('./experiment.js').Change<T>} change @param {string} next */
function focusAfterCheck(change,next) {
  const apply=(patch,focus)=>change(patch,focus)
  return Object.assign(apply,{answer:(patch,focus)=>change.answer(patch,focus??next)})
}

/** @param {import('./overnight-math.js').Run} run */
function cashDrawdown(run) {
  let high=300,peak=300,low=300,maximum=0
  for (const day of days) {
    const value=auditU(run,day).value
    peak=Math.max(peak,value)
    const fall=(peak-value)/peak
    if (fall>maximum) {maximum=fall;high=peak;low=value}
  }
  return {high,low}
}

/** 只处理尚未签署的美元草稿。切回闲钱时也不恢复以前填的正金额。
 * @param {ReturnType<typeof closingStart>} draft
 * @param {Partial<ReturnType<typeof closingStart>>} [patch] */
function prepareClosing(draft,patch={}) {
  if (draft.sealed&&!patch.sealed) return draft
  // 点选预设句时连同是否近期要用一起更新。手写用途不能解除已选的预留。
  if (patch.purpose!=null) draft={...draft,needed:reservePurpose(patch.purpose)}
  if (draft.needed||reservePurpose(draft.purpose)) {
    const retry=draft.step==='proposal'||draft.mode>=2&&!['purpose','limits','choice'].includes(draft.step)
    draft={...draft,needed:true,amount:'0',fee:'0',mode:draft.mode>=2?1:draft.mode,step:retry?'choice':draft.step}
  }
  // 旧版未签的正金额可能已经选了会缩减生活开支，不能从确认页直接带过去。
  if ((draft.living===true||draft.impact?.trim()===livingImpact)&&
      (readAmount(draft.amount??'')>0||readAmount(draft.fee??'')>0)) {
    return {...draft,amount:'0',fee:'0',mode:1,living:true,step:'choice',problem:'',error:''}
  }
  if ((draft.step==='ready'||draft.step==='whole')&&(!validDay(draft.date)||draft.date<localReviewDay()))
    return {...draft,step:'date',sealed:false,error:'date',problem:'复查日已过，请选当地今天或以后的日期。'}
  return draft
}

/** @type {import('./overnight-math.js').NightLab} */
export function overnightReview(state,save,ctx) {
  const run=ctx.run
  const round=(ctx.demo?'示范':'本人')+run.number
  if (state.sample?.round!==round) {
    delete state.sample
    delete state.past
    delete state.tried
  }
  const initial={round,day:10,view:'money',reference:0,pocket:false,checked:false,execution:false,execAnswer:-1,receipt:false,
    route:0,limit:false,demos:[{answer:-1,shown:false},{answer:-1,shown:false}],auditError:false,
    exception:0,trial:0,trialAnswer:-1,closing:closingStart(),...emptyEntry()}
  const stats=statsU(run)
  const points=cashDrawdown(run)
  const lab=experiment(state,save,initial,overnightGaps[6],(s,change)=>{
    if (s.view==='closing'||run.certificate) {
      const drawing=closingDraw(state,save,s,change,{
        currency:'美元',guardBudget:true,policy:{prepare:prepareClosing,today:localReviewDay,reserve:reservePurpose},
        isExample:ctx.demo,
        samples:[{label:'试拟买 80 美元，加费 1 美元',amount:'80',fee:'1'}],
        onComplete:closing=>signClosing(run,closing,db),certificate:()=>run.certificate,
        after:()=>revisit({id:'F17',part:6,label:'带回第 17 章核对'},'美股第 12 章第 6 节')
      })
      if (run.certificate&&run.certificate.closing.date<localReviewDay())
        drawing.result='这是当时签下的决定，原复查日已过。'
      else if (!run.certificate&&s.closing.step==='purpose')
        drawing.result='生活费和应急款要预留，含费拟用 0 美元。'+sparePurposeHint
      return drawing
    }

    const {day,view,reference,route}=s
    const facts=auditU(run,day)
    const source=ctx.demo?'示范账户':'我的账户'
    const date=()=>selectOne('翻同一日的晨报',days,day,day=>change({day,execAnswer:-1,receipt:false}),dayName)
    const title=source+' · '+dayName(day)+'日终'

    if (view==='money') {
      const positions=facts.held.flatMap((count,i)=>count?[field('持有 '+names[i],shares(count)+' × '+usd(facts.prices[i]))]:[])
      const pocket=overnightBook({title,fields:[field('已交收可用',usd(facts.cash)),field('还在待收',usd(facts.pending)),...positions]})
      if (!s.checked) {
        const task=amount('补上日终净值','美元',facts.value,'可用现金 + 待收 + 按同日收盘价估值的余股。填到分。',
          '把待收算一次。仍持有的股票按同一收盘价估值。')
        const entry=labEntry(state,save,s,focusAfterCheck(change,'翻同一日的晨报'),'overnight-worth',[task],'核对日终净值')
        if (!entry.ok) return {items:[pocket,entry.form],formula:task.hint,result:entry.message||'先在第 10 天晨间回单补日终数。',judgment:entry.judgment}
      }
      const comparison=reference===1?300:facts.fund
      const gap=reference===1?facts.value-300:facts.difference
      const ledger=reference===0?(s.pocket?pocket:overnightBook({title,fields:[field('日终净值',usd(facts.value)),
        field('较起点',signed(facts.value-300))]})):overnightBook({title,left:{label:source,fields:[field('同日净值',usd(facts.value))]},
        right:{label:books[reference],fields:[field('同日净值',usd(comparison))]},
        note:reference===2?'第一晚用 299 美元买 14.95 股宽基，另收 1 美元。':undefined})
      const items=[ledger,selectOne('翻同一日的晨报',days,day,day=>change({day,checked:true,execAnswer:-1,receipt:false}),dayName),
        selectOne('换同日参照',[0,1,2],reference,reference=>change({reference,checked:true,pocket:false}),n=>books[n]),
        action('overnight-execution','翻当晚执行账',()=>change({view:'execution',checked:true},'night-follow'))]
      if (reference===0) items.push(action('night-wallet',s.pocket?'回日终净值':'核可用、待收和持股',()=>change({pocket:!s.pocket,checked:true})))
      if (s.execution) items.push(action('overnight-demo','看两条示范后续',()=>change({view:'demo'},'换示范后续'),true))
      const result=reference===0?'日终净值 '+usd(facts.value)+'，较起点 '+signed(facts.value-300)+'。':
        '仍是'+dayName(day)+'，'+source+'比'+books[reference]+' '+signed(gap)+'。'
      return {items,result,judgment:!s.checked?judged(true,'日终净值已对平，待收只算一次。',''):undefined}
    }

    if (view==='execution'||view==='count-ledger') {
      const move=facts.move
      const old=run.versions.find(item=>item.sheet.version===move.version)?.sheet
      const {tolerance,risk,excess,label}=disciplineAt(run,move)
      const relevant=move.expected.kind==='stop'||move.expected.kind==='floor'||move.expected.kind==='keep'||move.expected.kind==='sell'||move.expected.kind==='open'?4:3
      const ledger=overnightBook({title:dayName(day)+' · 查执行',left:{label:'当时的原句',fields:[
        field('已签原句',old?.lines[relevant]??orderText(move.expected)),field('这一晚按原约',orderText(move.expected))]},
      right:{label:'当晚行动',fields:[field('实际签下',orderText(move.order)),field('当时事实',move.fact)]},
      fields:risk?[field('原定承受额',usd(tolerance)),field(label,usd(risk.worst))]:[]})
      const actual=Number(move.followed)
      const same=s.execAnswer===actual
      const items=[s.receipt?overnightReceipt({title:dayName(day)+' · 实际回单',status:move.receipt.status,
        fields:[field('执行',move.followed?'照做':'破例'),field('成交',move.receipt.filled?shares(move.receipt.shares):'未成交'),
          field('这一笔待收',usd(facts.pending))],note:move.unresolved||move.receipt.reason||undefined}):ledger,date()]
      if (view==='count-ledger') {
        items.push(action('night-receipt',s.receipt?'回当晚原约':'查实际回单',()=>change({receipt:!s.receipt})),
          action('night-count-back','回次数题',()=>change({view:'counts'},'night-count-1'),true))
        return {items,result:s.receipt?dayName(day)+'，'+(move.followed?'照做。':'破例。')+excess:
          '选一天，核对原约和当晚签下的动作。再看回单核对是否照做。'}
      }
      if (!s.receipt) items.push(row(action('night-follow','这一晚照做了',()=>change.answer({execAnswer:1,
        execution:s.execution||actual===1},'night-follow')),
      action('night-exception','这一晚破例了',()=>change.answer({execAnswer:0,execution:s.execution||actual===0},'night-exception'))))
      if (same) items.push(action('night-receipt',s.receipt?'回当晚执行':'查实际回单',()=>change({receipt:!s.receipt})))
      items.push(s.execution?action('overnight-demo','看两条示范后续',()=>change({view:'demo'},'换示范后续'),true):
        action('overnight-audit-back','回钱账',()=>change({view:'money'},'翻同一日的晨报')))
      const judgment=s.execAnswer<0||s.receipt?undefined:judged(same,
        excess||(move.followed?'签下的动作符合原约。即使没有成交，也单独看回单。':'签下的动作跟原约不同。后来的盈亏不改变这一晚的执行记录。'),
        excess||'核对这一晚的实际委托、原约和适用的风险上限。',s.execAnswer?'night-follow':'night-exception')
      return {items,result:s.receipt?'成交和待收是回单结果，和是否照做分开记。':(s.execAnswer<0?'先判这一晚是否照原约做，再翻结果。':same?'再查成交回单。':'请重选这一晚的判断。'),judgment}
    }

    if (view==='demo') {
      const record=s.demos[route]
      const correct=record.answer===1
      const edit=(patch,focus='',grade=false)=>(grade?change.answer:change)({demos:s.demos.map((item,i)=>i===route?{...item,...patch}:item)},focus)
      const selectRoute=selectOne('换示范后续',[0,1],route,route=>change({route,limit:false}),n=>routes[n])
      if (!record.shown) {
        const items=[overnightBook({title:routes[route]+' · 先只查行动',left:{label:'原约继续有效',fields:[field('第五晚','交两个常规日的止损单'),field('第六晚','保留原单')]},
          right:{label:'中途改了主意',fields:[field('第五晚','交同样的止损单'),field('第六晚','撤回原单，继续持有')]}}),selectRoute,
        row(action('demo-prior','第五晚交原单时',()=>edit({answer:0},'demo-prior',true)),
          action('demo-cancel','第六晚撤回时',()=>edit({answer:1},'demo-cancel',true)))]
        items.push(correct?action('demo-reveal','揭开这条的盈亏',()=>edit({shown:true},'换示范后续'),true):
          action('overnight-audit-back','回我的钱账',()=>change({view:'money'},'翻同一日的晨报')))
        return {items,result:'原约这一晚保留仍有效的退出单。哪一晚擅自偏离了？',judgment:record.answer<0?undefined:
          judged(correct,'第六晚撤回本来该保留的单，属于破例。','第五晚提交的是原约，到第六晚撤回才改了行动。',correct?'demo-cancel':'demo-prior')}
      }
      const branch=/** @type {0|1} */ (route)
      const followed=demoU(branch,'stop')
      const chosen=demoU(branch,s.limit?'floor':'hold')
      const first=followed.moves[0]
      const sale=followed.moves[5].receipt
      const originalValue=auditU(followed,10).value
      const oppositeValue=auditU(chosen,10).value
      const sixth=auditU(chosen,6)
      const comparison=overnightBook({title:routes[route]+' · 独立试算',
        note:'另一个账户买 '+shares(first.receipt.shares)+'后余 '+usd(first.account.cash)+'。按原约第六晚每股卖 '+usd(sale.price)+'，每笔成交收 '+usd(sale.fee)+'。',
        left:{label:'按原约止损',fields:[field('第 10 天净值',usd(originalValue))]},
        right:{label:s.limit?'止损限价 37 美元':'撤单一直持有',fields:[field('第 10 天净值',usd(oppositeValue)),
          ...(s.limit?[field('第 6 天待收',usd(sixth.pending)),field('第 6 天余股',shares(sixth.held[0]))]:[])]}})
      const items=[comparison,selectRoute,action('demo-floor',s.limit?'回撤单一直持有':'另查止损限价 37 美元',()=>change({limit:!s.limit})),
        action('overnight-audit-back','回我的钱账',()=>change({view:'money',limit:false},'翻同一日的晨报'))]
      if (s.execution&&s.demos.every(item=>item.shown)) items.push(action('night-finish','完成两本账，去自查',()=>{
        if (!ctx.demo&&!markAudit(run)) return change({auditError:true},'overnight-audit-back')
        change({view:'counts',...emptyEntry()},'night-count-0')
      },true))
      const result=s.auditError?'还有当时的理由或事实未补。回本人晨报核清，再完成两本账。':s.limit?
        (sixth.pending?'找到符合 37 美元底价的买家，卖款先待收。':'没有符合 37 美元底价的买家，股票仍在。'):
        '撤单一直拿着，比按原约止损 '+signed(oppositeValue-originalValue)+'。后来涨跌不改变有没有照做。'
      return {items,result}
    }

    if (view==='counts') {
      const count=readAmount(s.values[1]??'')
      const under=count<stats.followed
      const review=run.moves.filter(move=>move.followed===under).map(move=>move.day)
      const hint=!Number.isInteger(count)||count<0?'次数填零或正整数。':
        count>stats.total?'照做次数不能超过模拟决定总数。每晚只计一次。':
        (under?'照做次数少报了。':'照做次数多报了。')+'回看第 '+review.join('、')+' 晚的原约和回单。'
      const checkLedger=action('night-count-ledger','回十晚执行账',()=>change({view:'count-ledger',receipt:false,
        day:s.submitted&&count!==stats.followed&&review.length?review[0]:day},'翻同一日的晨报'))
      const tasks=[amount('模拟决定次数','次',stats.total,'签过的等待也算一次，回放不重复算。','按已经签下的晚数查。'),
        amount('照做次数','次',stats.followed,'按当夜原约和承受额核对。',hint)]
      const entry=labEntry(state,save,s,focusAfterCheck(change,'night-exceptions'),'night-count',tasks,'核对次数')
      const practiced=kinds=>run.moves.some(m=>kinds.includes(m.order.kind))?'已报过':'尚未练报'
      if (entry.ok) return {items:[overnightBook({title:'我的执行自查',fields:[
        field('模拟决定',stats.total+' 次'),field('照做',stats.followed+' 次'),
        field('模拟买单',practiced(['amount','buy'])),field('模拟卖单',practiced(['open','sell','stop','floor']))]}),
        action('night-exceptions','查破例原因',()=>change({view:'exceptions',...emptyEntry()},'night-drawdown'),true),checkLedger],
      result:stats.rate==null?'还没有可计的决定，不算执行率。':'按原约执行 '+percent(stats.rate)+'。'}
      return {items:[entry.form,checkLedger],result:entry.message||'把十晚的签字和照做次数对上。守约等待也算，超额记破例。',judgment:entry.judgment}
    }

    if (view==='exceptions') {
      const items=[overnightBook({title:'破例核对',fields:[stats.exceptions.length?field('当时的原因',stats.exceptions[s.exception]):field('这次记录','没有破例')]})]
      if (stats.exceptions.length>1) items.push(selectOne('换一条破例记录',stats.exceptions.map((_,i)=>i),s.exception,
        exception=>change({exception}),i=>'第 '+(i+1)+' 条'))
      items.push(action('night-drawdown','再核最深回撤',()=>change({view:'drawdown',...emptyEntry()},'night-drawdown-0'),true))
      return {items,result:'用当时的事实解释这一晚。后来涨跌不替代你的原因。'}
    }

    if (view==='drawdown') {
      const task=amount('最深收盘回撤','%',stats.drawdown,'（此前最高净值 − 后来较低净值）÷ 前高，再乘 100%。百分数四舍五入到小数点后两位。',
        '按日终净值算，填四舍五入后的百分数，最多两位小数。')
      const entry=labEntry(state,save,s,focusAfterCheck(change,'night-trial'),'night-drawdown',[task],'核对回撤')
      const book=overnightBook({title:'核最深收盘回撤',fields:[field('此前最高净值',usd(points.high)),field('后来较低净值',usd(points.low))]})
      if (entry.ok) return {items:[book,action('night-trial','先进试纸核三种情况',()=>change({view:'trial'},'night-reserve'),true)],
        result:'最深收盘回撤 '+percent(stats.drawdown)+'。'}
      return {items:[book,entry.form],result:entry.message||'看最深的一段，比前面的高点少了几成。',formula:task.hint,judgment:entry.judgment}
    }

    if (s.trial===0) {
      const reserved=s.trialAnswer===0
      const items=[overnightSlip({title:'独立试纸 · 近期有用途',fields:[field('要预留的生活开支','80 美元')]}),
        row(action('night-reserve','先把这笔预留',()=>change.answer({trialAnswer:0},'night-reserve')),
          action('night-use','仍拿来试买',()=>change.answer({trialAnswer:1},'night-use')))]
      if (reserved) items.push(action('trial-next','换一张没有近期用途的试纸',()=>change({trial:1,trialAnswer:-1},'trial-cost'),true))
      return {items,result:'这 80 美元眼下有别的用途。先决定本次能动多少。',judgment:s.trialAnswer<0?undefined:
        judged(reserved,'先预留 80 美元，本次用 0 美元。','近期要用的钱不能当这次的闲钱。',s.trialAnswer?'night-use':'night-reserve')}
    }
    const enough=s.trial===2
    const limit=enough?90:80
    const items=[overnightBook({title:'独立试纸 · 含费检查',fields:[field('闲钱与承受额','各 '+usd(limit)),
      field('拟买和费用','80 美元 + 1 美元')]}),action('trial-cost','核对 80 加 1',()=>change.answer({trialAnswer:0},'trial-cost'))]
    if (s.trialAnswer>=0) items.push(enough?action('trial-next','写我自己的决定',()=>change({view:'closing'},'closing-needed-1'),true):
      action('trial-next','换成两项都为 90 美元',()=>change({trial:2,trialAnswer:-1},'trial-cost'),true))
    return {items,result:'先对照闲钱和能承受的金额，再算含费首次拟用。',judgment:s.trialAnswer<0?undefined:
      judged(enough,'含费 81 美元，这张试纸的两项都够。','含费 81 美元，两项都超了 1 美元。','trial-cost')}
  },s=>s.closing.sealed||!!run.certificate,{locked:true})
  lab.classList.add('overnight-review')
  return lab
}
