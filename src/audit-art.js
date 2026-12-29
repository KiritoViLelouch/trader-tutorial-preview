import {el} from './dom.js'
import {action,experiment,judged,row,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {amount} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {money,whole} from './numbers.js'
import {revisit} from './revisit.js'
import {purposes} from './docket.js'
import {graduationBook,graduationHoldings} from './graduation-visuals.js'
import {auditA,demoA,feeA,fundShares,markAudit,names,orderText,pendingA,signClosing,statsA,supplement} from './graduation-math.js'
import {graduationGaps} from './graduation.js'
import {closingDraw,closingStart} from './closing-art.js'

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const percent=n=>money(n,Number.isInteger(n)?0:2)+'%'
const field=(label,value)=>({label,value})
const days=Array.from({length:10},(_,i)=>i+1)
const dayName=i=>'第 '+i+' 天'
const references=['我的账户','全现金','一直拿宽基']
const dayParts=['开盘前签单','盘中签单']
const routes=['示范第一种后续','示范第二种后续']

/** @template T @param {import('./experiment.js').Change<T>} change @param {string} next */
function focusChecked(change,next) {
  const apply=(patch,focus)=>change(patch,focus)
  return Object.assign(apply,{answer:(patch,focus)=>change.answer(patch,focus??next)})
}

/** @param {import('./experiment.js').Experiment} state @param {import('./graduation-math.js').GradContext} ctx */
function startRound(state,ctx) {
  const round=(ctx.demo?'示范':'本人')+ctx.run.number
  if (state.sample?.round!==round) {
    delete state.sample
    delete state.past
    delete state.tried
  }
  return round
}

/** @type {import('./graduation-math.js').GraduateLab} */
function auditBooks(state,save,ctx) {
  const run=ctx.run
  const round=startRound(state,ctx)
  const initial={round,day:10,view:'money',reference:0,eye:0,reason:false,pocket:false,patching:false,fact:'',supplementReason:'',error:'',
    checked:false,executed:false,route:0,demos:[{answer:-1,shown:false},{answer:-1,shown:false}],done:false,...emptyEntry()}
  return experiment(state,save,initial,graduationGaps[5],(s,change)=>{
    const {day,view,reference,eye,route}=s
    const facts=auditA(run,day)
    const source=ctx.demo?'示范账户':'我的账户'
    const dateSelect=()=>selectOne('翻同一日的账',days,day,day=>change({day,eye:0,reason:false}),dayName)
    const title=source+' · '+dayName(day)+'收盘'

    if (view==='demo') {
      const record=s.demos[route]
      const correct=record.answer===0
      const update=(patch,focus='',answer=false)=>(answer?change.answer:change)({demos:s.demos.map((item,i)=>i===route?{...item,...patch}:item)},focus)
      const left={label:'照原约报卖',fields:[field('第 6 天','已报，没卖成'),field('第 7 天','照约再次报卖')]}
      const right={label:'不报卖，继续拿着',fields:[field('第 6 天','没有提交卖单'),field('第 7 天','也没有重报')]}
      const routePick=selectOne('换示范后续',[0,1],route,route=>change({route}),n=>routes[n])
      if (record.shown) {
        const followed=auditA(demoA(route===1?1:0,false),10).value
        const broken=auditA(demoA(route===1?1:0,true),10).value
        const items=[graduationBook({title:routes[route]+' · 第 10 天',left:{label:left.label,fields:[field('净值',yuan(followed))]},
          right:{label:right.label,fields:[field('净值',yuan(broken))]}}),routePick,
        action('audit-back','回自己的账',()=>change({view:'money'},'翻同一日的账'))]
        if (s.demos.every(item=>item.shown)&&s.executed&&!s.done) items.push(action('audit-finish','完成两本账核对',()=>{
          const pending=run.moves.find(pendingA)
          if (!ctx.demo&&pending) return change({view:'execute',day:pending.day,eye:pending.time%2,patching:true,
            fact:'',supplementReason:'',error:''},pending.reason?'audit-fact':'audit-reason')
          if (!ctx.demo&&!markAudit(run)) return change({error:'当时的事实还没补齐。'},'audit-back')
          change({done:true},'换示范后续')
        },true))
        const stats=statsA(run)
        return {items,result:s.done?'两本账已核对。'+(stats.total?'模拟决定 '+stats.total+' 次，照做 '+stats.followed+' 次。':'还没有可计的决定。'):
          s.error||'没报卖的和照原约报卖的相比 '+signed(broken-followed)+'。原来是否照做，仍查当时提交的动作。'}
      }
      const items=[graduationBook({title:routes[route]+' · 先看执行',left,right}),routePick,
        row(action('demo-follow','按约报卖的那笔',()=>update({answer:0},'demo-follow',true)),
          action('demo-breach','继续拿着的那笔',()=>update({answer:1},'demo-breach',true)))]
      items.push(correct?action('demo-show','揭开这条的盈亏',()=>update({shown:true},'换示范后续'),true):
        action('audit-back','回自己的账',()=>change({view:'money'},'翻同一日的账')))
      const judgment=record.answer<0?undefined:judged(correct,'报了两次，第一天没卖成也照做了。',
        '原句写着订单取消后应报卖。没报卖才是破例。',correct?'demo-follow':'demo-breach')
      return {items,result:'原句是订单取消就报卖，卖不掉下一眼再报。哪一笔守约？',judgment}
    }

    if (view==='execute') {
      const move=facts.entries[eye]
      const sheet=move?run.versions[move.version-1]?.sheet:undefined
      const receipts=move?.receipts.filter(item=>!item.filled)??[]
      const original=move?.expected.kind==='sell'?sheet?.lines[4]:sheet?.lines[3]
      const fields=move?[field('原话',original??orderText(move.expected)),field('实际签下',orderText(move.order))]:[]
      if (s.reason) fields.push(...receipts.map(item=>field('未成交',item.reason)))
      const ledger=graduationBook({title:title+' · 查执行',fields,note:move?.fact||undefined})
      if (move&&s.patching&&pendingA(move)&&!ctx.demo) {
        const form=el('form','lab-entry')
        const reasons=['','原条件到了','还没到','钱或股不够','临时改意']
        if (!move.reason) {
          const select=selectOne('audit-reason',reasons,s.supplementReason,supplementReason=>{
            s.supplementReason=supplementReason
            state.sample={...s}
            save()
          },reason=>reason||'选当时理由')
          select.setAttribute('aria-label','选当时理由')
          form.append(select)
        }
        if (!move.fact) {
          const input=el('input','widget-number-input')
          input.type='text'
          input.value=s.fact
          input.dataset.focus='audit-fact'
          input.placeholder='当时查到的一条事实'
          input.setAttribute('aria-label','补当时查到的一条事实')
          input.oninput=()=>{s.fact=input.value;state.sample={...s};save()}
          form.append(input)
        }
        const submit=el('button','button-secondary','只补当时证据')
        submit.type='submit'
        form.append(submit)
        form.onsubmit=event=>{
          event.preventDefault()
          const error=supplement(run,move.time,s.supplementReason,s.fact)
          change.answer({error,patching:!!error},error?(move.reason?'audit-fact':'audit-reason'):'同日换一眼')
        }
        return {items:[ledger,form,action('audit-cancel','回这一眼',()=>change({patching:false,error:''},'audit-supplement'))],
          result:'只补当时已经知道的事实和理由，原话和提交动作留在原处。',judgment:s.error?unanswered(s.error):undefined}
      }
      const items=[ledger,dateSelect(),selectOne('同日换一眼',[0,1],eye,eye=>change({eye,reason:false}),i=>dayParts[i]),
        action('audit-money','回钱账',()=>change({view:'money',reason:false},'翻同一日的账'))]
      if (receipts.length) items.push(action('audit-unfilled',s.reason?'收起未成原因':'翻未成的原因',()=>change({reason:!s.reason})))
      if (move&&pendingA(move)&&!ctx.demo) items.push(action('audit-supplement','补当时理由',()=>change({patching:true,
        supplementReason:'',fact:'',error:''},move.reason?'audit-fact':'audit-reason'),true))
      else if (!receipts.length) items.push(action('audit-demos','看两条示范结局',()=>change({view:'demo'},'换示范后续'),true))
      const result=!move||!move.counted?'这一眼没有需要做的决定。':move.followed?
        '这一眼照做了。'+(receipts.length?'成交与否另看回单。':''):
        '这一眼记为破例。'+(move.reason?'当时理由：'+move.reason+'。':'当时理由还待补。')
      return {items,result}
    }

    const held=facts.held.flatMap((count,i)=>count?[field('还持有 '+names[i],whole(count)+(i===3?' 份':' 股')+' × '+yuan(facts.prices[i]))]:[])
    if (!s.checked) {
      const task=amount('按同一天收盘算净值','元',facts.value,'现金 + 各持有数量 × 当天的收盘价。填到分。','把余股按当日收盘价估值，再加现金。')
      const answer=labEntry(state,save,s,focusChecked(change,'翻同一日的账'),'audit-worth',[task],'核对净值')
      if (!answer.ok) return {items:[graduationBook({title,fields:[field('现金',yuan(facts.cash)),...held]}),answer.form],
        formula:task.hint,result:answer.message||'先在第十天补自己的净值。',judgment:answer.judgment}
    }
    const compare=reference===1?5000:facts.fund
    const delta=reference===1?facts.value-5000:facts.difference
    const positions=facts.held.flatMap((held,i)=>held?[{label:names[i],held,sellable:facts.available[i],unit:i===3?'份':'股'}]:[])
    const own=s.pocket?graduationHoldings({rows:positions,cash:facts.cash}):
      graduationBook({title,fields:[field('净值',yuan(facts.value)),field('比起点',signed(facts.value-5000))]})
    const book=reference===0?own:
      graduationBook({title,left:{label:source,fields:[field('同日净值',yuan(facts.value))]},
        right:{label:references[reference],fields:[field('同日净值',yuan(compare))]},
        note:reference===2?'第一天按 2 元买 '+whole(fundShares)+' 份，佣金 5 元，留现金 195 元。':undefined})
    const items=[book,
      selectOne('翻同一日的账',days,day,day=>change({day,checked:true,eye:0,reason:false}),dayName),
      selectOne('换同日参照',[0,1,2],reference,reference=>change({reference,checked:true,pocket:false}),n=>references[n]),
      action('audit-execute','翻执行账',()=>change({view:'execute',checked:true,executed:true},'同日换一眼'))]
    if (reference===0) items.push(action('audit-pocket',s.pocket?'回净值':'核现金和余股',()=>change({pocket:!s.pocket,checked:true})))
    if (s.executed) items.push(action('audit-demos','看两条示范结局',()=>change({view:'demo'},'换示范后续'),true))
    const result=reference===0?'净值 '+yuan(facts.value)+'，较起点 '+signed(facts.value-5000)+'。':
      '仍是'+dayName(day)+'，'+source+'比'+references[reference]+' '+signed(delta)+'。'
    return {items,result,judgment:!s.checked?judged(true,'净值已对平。',''):undefined}
  },s=>s.done,{locked:true})
}

/** @param {import('./graduation-math.js').Run} run */
function drawdownPoints(run) {
  let peak=5000, high=5000,low=5000,worst=0
  for (const day of days) {
    const value=auditA(run,day).value
    peak=Math.max(peak,value)
    const loss=(peak-value)/peak
    if (loss>worst) {worst=loss;high=peak;low=value}
  }
  return {high,low}
}

/** @type {import('./graduation-math.js').GraduateLab} */
function ownReview(state,save,ctx) {
  const run=ctx.run
  const initial={round:startRound(state,ctx),stage:'counts',exception:0,closing:closingStart(),...emptyEntry()}
  const stats=statsA(run)
  const points=drawdownPoints(run)
  const sheet=run.versions.at(-1).sheet
  return experiment(state,save,initial,graduationGaps[6],(s,change)=>{
    if (s.stage==='close'||!!run.certificate) return closingDraw(state,save,s,change,{
      currency:'元',lines:purposes.map((label,i)=>field(label,sheet.lines[i])),isExample:ctx.demo,
      samples:[0,1,2].map(lots=>({label:lots===0?'试 0 手':'试 '+lots+' 手',amount:String(lots*1000),fee:money(lots?feeA(0,10,lots).net-lots*1000:0)})),
      onComplete:closing=>signClosing(run,closing),certificate:()=>run.certificate,
      after:()=>revisit({id:'F17',part:6,label:'带回第 17 章核对'},'第 34 章第 6 节')
    })

    if (s.stage==='counts') {
      const tasks=[amount('模拟决定次数','次',stats.total,'只数当时有机会和实际额外出手的眼。','无机会的查看不计。'),
        amount('照做次数','次',stats.followed,'照约等待和报了未成，都有执行记录。','不能多过模拟决定次数。')]
      const answer=labEntry(state,save,s,focusChecked(change,'audit-count-next'),'audit-count',tasks,'核对次数')
      if (answer.ok) return {items:[graduationBook({fields:[field('模拟决定',stats.total+' 次'),field('照做',stats.followed+' 次')]}),
        action('audit-count-next','再查破例原因',()=>change({stage:'exceptions',...emptyEntry()},'audit-exception-next'),true)],
      result:stats.rate==null?'还没有可计的决定，不算执行率。':'按原约执行 '+percent(stats.rate)+'。'}
      return {items:[answer.form],result:answer.message||'按执行账核次数。按约等待也是决定，无机会的查看不计。',judgment:answer.judgment}
    }
    if (s.stage==='exceptions') {
      const fields=stats.exceptions.length?[field('这一眼的原因',stats.exceptions[s.exception])]:[field('破例记录','这一遍没有破例')]
      const items=[graduationBook({title:'看破例原因',fields})]
      if (stats.exceptions.length>1) items.push(selectOne('换一个破例记录',stats.exceptions.map((_,i)=>i),s.exception,
        exception=>change({exception}),i=>'第 '+(i+1)+' 条'))
      items.push(action('audit-exception-next','再核最深回撤',()=>change({stage:'drawdown',...emptyEntry()},'audit-drawdown-0'),true))
      return {items,result:'看当时的事实和原句，后来有盈亏也不改那天的判断。'}
    }
    const task=amount('最深收盘回撤','%',stats.drawdown,'（此前的最高净值 − 后来的较低净值）÷ 最高净值，再乘 100%。',
      '用此前最高净值作分母，填四舍五入到两位小数的百分数。')
    const answer=labEntry(state,save,s,focusChecked(change,'audit-plan'),'audit-drawdown',[task],'核对回撤')
    const fields=[field('此前最高净值',yuan(points.high)),field('后来的较低净值',yuan(points.low))]
    const exhibits=[graduationBook({title:'最深的一段收盘回撤',fields})]
    if (answer.ok) {
      exhibits.push(action('audit-plan','写我下一步的决定',()=>change({stage:'close'},'closing-needed-1'),true))
      return {items:exhibits,result:'最深收盘回撤 '+percent(stats.drawdown)+'。'+(!run.audited&&!ctx.demo?'随后还要完成第 5 节的两本账核对。':'')}
    }
    return {items:[...exhibits,answer.form],result:answer.message||'按自己的收盘净值算，不用那天的最低股价。',formula:task.hint,judgment:answer.judgment}
  },s=>s.closing.sealed||!!run.certificate,{locked:true})
}

export const auditLab={5:auditBooks,6:ownReview}
