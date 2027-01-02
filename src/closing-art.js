import {realMoneyComparison} from './real-money-comparison.js'
import {el,keepInView} from './dom.js'
import {action,judged,row,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {graduationSheet} from './graduation-visuals.js'
import {purposes,validDay,localDay,reservePurpose,sparePurposeHint,usSparePurposeHint,livingImpact,usLivingImpact,certificateTexts,legacyMoney,usPlanLabels} from './docket.js'
import {db} from './store.js'
import {legacyMoneyText,realMoneyGate,realMoneyZero,usClosingZero} from './real-money.js'
import {realMoneyChecks} from './real-money-art.js'
import {money} from './numbers.js'
import {readAmount} from './tasks.js'
import {numericInput} from './widgets.js'

/** @typedef {{step:string,available:string,loss:string,amount:string,fee:string,purpose:string,needed:boolean|null,
 *   mode:number,living?:boolean,impact:string,stop:string,date:string,problem:string,error:string,sealed:boolean}} Closing */
/** @typedef {{label:string,amount:string,fee:string}} ClosingSample */
/** @typedef {{currency:'元'|'美元',samples?:readonly ClosingSample[],diversifiedSamples?:readonly ClosingSample[],
 *   policy?:{prepare:(draft:Closing,patch?:Partial<Closing>)=>Closing,today:()=>string,reserve:(text:string)=>boolean},
 *   onComplete?:(form:import('./docket.js').Closing)=>string|void,
 *   certificate?:()=>import('./docket.js').Certificate|undefined,after?:()=>HTMLElement|null,isExample?:boolean,guardBudget?:boolean}} ClosingOptions */

export function closingStart() {
  return /** @type {Closing} */ ({step:'purpose',available:'',loss:'',amount:'',fee:'',purpose:'',needed:null,
    mode:-1,impact:'',stop:'',date:'',problem:'',error:'',sealed:false})
}

const modes=['继续模拟','先放零元','只做分散投资','自己填金额']
const dollarModes=['继续模拟','先填零元','只做分散投资','自己定金额']
const usModes=['继续模拟','先填 0 美元','只做分散投资','自己填金额和手续费']
const usAmountLabel='这次一共打算花多少（含手续费）'
const usDecisionTitle='我第一次打算花多少钱'
const usSetPurpose='选一句这笔钱的用途'
const usSetStop='选一句亏光后会怎样，或什么时候停'
const usReturnChoice='回去改下一步'
const usReturnLimits='回去改这两个金额'
const usReviewPast='复查日已过，请选今天或以后的日期。'
const purposeMenu=['留给下个月当生活费','留着应急','近期不用，复查日再决定']
const purposeChoices=[
  '我会留这笔钱付下个月的生活费。',
  '这笔钱要留作应急。',
  '近期不用这笔钱，我会在复查日再决定。'
]
const consequenceChoices=[
  {name:'impact',text:livingImpact,option:'全亏了就得少花生活费',affectsLiving:true},
  {name:'impact',text:'如果这笔钱全部失去，我的应急储备会减少。',option:'全亏了，应急的钱会变少'},
  {name:'impact',text:'这次不投入真钱，生活开支不受这笔模拟影响。',option:'只做模拟，不影响生活费',zeroOnly:true},
  {name:'stop',text:'一旦需要动用生活费，我就停手。',option:'要动用生活费就停手'},
  {name:'stop',text:'拟用金额连同费用超过我的承受额，我就先停手。',option:'超过我能承受的数就停手'},
  {name:'stop',text:'当初写下的理由不再成立，我就先停手复查。',option:'原来的理由不成立就停手'}
]
const usConsequences=[
  usLivingImpact,
  '如果这笔钱全亏掉，我留着应急的钱就少了。',
  '这次只做模拟。生活开支不会受影响。',
  '如果接下来要用生活费，我就停下来。',
  '这笔钱加上手续费，如果超出我能亏掉的金额，我就停下来。',
  '如果当初买入的理由不再成立，我就停下来检查。'
]
const zeroText='本次不投入真钱。'
const cents=value=>Math.round(readAmount(value)*100)
const validAmount=value=>{
  const amount=readAmount(value)
  return Number.isFinite(amount)&&amount>=0&&Number.isSafeInteger(cents(value))&&Math.abs(amount*100-cents(value))<1e-6
}
const format=(amount,currency)=>money(amount/100,amount%100?2:0)+' '+currency

/** @param {Closing} draft @param {'元'|'美元'} currency @param {boolean} us @returns {import('./docket.js').Closing} */
function closingDecision(draft,currency,us) {
  // 新签的 A 股金额页标明用词版本，旧金额页仍按原来的列名回看。
  return {...(currency==='元'?{amountWords:2}:{}),usage:(draft.needed?'近期要用 · ':'近期不用 · ')+draft.purpose,free:cents(draft.available)/100,loss:cents(draft.loss)/100,
    choice:(us?usModes:currency==='美元'?dollarModes:modes)[draft.mode],budget:(cents(draft.amount)+cents(draft.fee))/100,
    ...(draft.living===undefined?{}:{living:draft.living}),impact:draft.impact,stop:draft.stop,date:draft.date}
}

/** @param {import('./docket.js').Closing} closing @param {'元'|'美元'} currency @param {boolean} us */
function closingLines(closing,currency,us) {
  if (us) return [
    {label:'我的下一步',value:closing.choice},
    {label:'这笔钱的用途',value:closing.usage},
    {label:'剩下的钱和最多能亏的钱',value:'还剩 '+format(closing.free*100,currency)+'，最多能亏 '+format(closing.loss*100,currency)+'。'},
    {label:usAmountLabel,value:format(closing.budget*100,currency)},
    ...(closing.living===undefined?[]:[{label:'亏光会影响下个月的生活吗？',
      value:closing.living?'会。那笔钱已经改填 0 美元。':'不会影响下个月的生活。'}]),
    {label:'亏光了会怎样',value:closing.impact},
    {label:'什么情况我会停下来',value:closing.stop},
    {label:'哪一天回来检查',value:closing.date}
  ]
  const current=currency==='元'&&closing.amountWords===2
  return [{label:'我的下一步',value:closing.choice},{label:'这笔钱的用途',value:closing.usage},
    {label:(current?'闲钱有多少／最多能亏多少':'闲钱／承受额'),value:format(closing.free*100,currency)+'／'+format(closing.loss*100,currency)},
    {label:(current?'加上费用要花的钱':'含费拟用'),value:format(closing.budget*100,currency)},
    ...(closing.living===undefined?[]:[{label:(current?'全亏了会影响生活吗':'全失会影响生活吗'),value:closing.living?(current?'会，所以这次改成 0 元了。':'原拟金额会，这次已归零。'):'不会。'}]),
    {label:(current?'全亏了会怎样':'全失的影响'),value:closing.impact},{label:'何时停手',value:closing.stop},{label:'下次复查',value:closing.date}]
}

/** @param {string} label @param {string} name @param {'text'|'date'|'amount'} kind @param {'元'|'美元'} currency */
function field(label,name,kind,currency) {
  if (kind==='amount') return numericInput(label,currency,'closing-'+name)
  const node=el('label','widget-number-field')
  const input=kind==='text' && currency==='元'
    ? el('textarea','widget-number-input')
    : el('input','widget-number-input')
  if (input instanceof HTMLTextAreaElement) {
    // 长句在框里自然换行，回车仍和原来的单行框一样提交。
    input.rows=3
    input.onkeydown=event=>{
      if (event.key!=='Enter'||event.isComposing) return
      event.preventDefault()
      input.form?.requestSubmit()
    }
    input.addEventListener('input',()=>{
      if (input.value.includes('\n')) input.value=input.value.replaceAll('\n','')
    })
  } else input.type=kind
  input.name='closing-'+name
  input.autocomplete='off'
  node.append(el('span','widget-field-label',label),input)
  return {node,input}
}

/** @param {string} text @param {HTMLElement} status @param {HTMLElement} panel @param {boolean} us */
async function copyDecision(text,status,panel,us) {
  try {
    if (!navigator.clipboard?.writeText) throw Error('no clipboard')
    await navigator.clipboard.writeText(text)
    status.textContent=us?'已经复制。':'已复制这张单。'
  } catch {
    const output=el('textarea','closing-copy')
    output.readOnly=true
    output.rows=4
    output.setAttribute('aria-label',us?'已经选中的记录全文':'已选中这张单的全文')
    output.value=text
    panel.replaceChildren(output)
    output.focus()
    output.select()
    status.textContent=us?'已经选中整份记录。用手机或电脑的复制功能保存。':'已选中全文，可用系统的复制命令保存。'
    keepInView(output)
  }
}

/** @param {import('./docket.js').Certificate} record @param {ClosingOptions} options
 * @returns {import('./experiment.js').Drawing} */
function signedDecision(record,options) {
  const us=options.guardBudget===true&&options.currency==='美元'&&record.sheet.market==='U'
  const planFields=(us?usPlanLabels:purposes).map((label,i)=>({label,value:record.sheet.lines[i]}))
  const original=record.closing
  const current=options.currency==='元'&&original.amountWords===2&&!!record.simulationText
  const amountFields=closingLines(current?original:{...original,amountWords:undefined},options.currency,us)
  const texts=certificateTexts(record)
  const split=options.currency==='美元'||texts.simulation!==undefined
  const sheet=el('div','closing-sheet')
  const draw=plan=>{
    const title=us?(plan?'我当时签下的模拟计划':usDecisionTitle):
      split?(plan?'当时签下的模拟计划':current?'我第一次打算投多少钱':'我的首次拟用金额'):'我的九句话和下一步'
    const rows=split?(plan?planFields:amountFields):[...planFields,...amountFields]
    sheet.replaceChildren(graduationSheet({title,signed:true,stamp:us?'已保存':undefined,fields:rows}))
  }
  draw(false)
  const live=el('p','closing-status')
  live.setAttribute('role','status')
  const fallback=el('div')
  // 手机没有剪贴板权限时，原处换成已全选的同一份文字，避免在长表后再堆一份副本。
  let plan=false
  const copyAmount=us?'复制我的金额决定':split?'复制金额记录':'复制文字'
  const seePlan=us?'查看当时签下的模拟计划':'核对签过的九句话'
  const copy=action('closing-copy',copyAmount,async()=>{
    await copyDecision(plan&&texts.simulation?texts.simulation:texts.decision,live,fallback,us)
    if(split&&fallback.querySelector('textarea')) {
      sheet.hidden=true
      const restore=action('closing-original',us?'回到刚才的记录':'回看签好的决定',()=>{
        fallback.replaceChildren()
        sheet.hidden=false
        live.textContent=''
        copy.focus({preventScroll:true})
        keepInView(copy)
      })
      fallback.append(restore)
    }
  })
  const items=/** @type {HTMLElement[]} */ ([sheet])
  if (legacyMoney(record)) items.unshift(el('p','note',us?
    '这张计划是按旧规则签的，原样保留。今天想投入真钱，要重新通过检查。':legacyMoneyText))
  if(split) {
    const turn=action('closing-page',seePlan,()=>{
      plan=!plan
      draw(plan)
      turn.textContent=plan?(us?'回到我打算花多少钱':'回看我定的下一步'):seePlan
      copy.textContent=plan?'复制模拟计划':copyAmount
      sheet.hidden=false
      fallback.replaceChildren()
      live.textContent=''
      keepInView(sheet)
    })
    items.push(turn)
  }
  items.push(copy,live,fallback)
  const link=options.after?.()
  if (link) items.push(link)
  const gate=realMoneyGate(db,record.sheet.market)
  const comparison=realMoneyComparison(gate,us)
  if (comparison) items.push(comparison)
  const checks=realMoneyChecks(gate,record.sheet.market,us)
  checks.open=false
  items.push(checks)
  const overdue=options.guardBudget&&validDay(record.closing.date)&&record.closing.date<localDay()
  if (us) return {items,result:overdue?'你原来定的复查日期已经过了。这张计划仍可查看。':
    '已经保存你的决定。到你选的那天再回来检查。'}
  return {items,result:overdue?'原定复查日已过，该复查了。已签记录仍保留。':'这次自查已保存。下次按自己写的日期复查。'}
}

/** K 把两地账户的自查接到各自的原单。素材中不含其他市场或其他人的金额。
 * @template {{closing:Closing}} K
 * @param {import('./experiment.js').Experiment} state @param {()=>void} save @param {K} sample
 * @param {import('./experiment.js').Change<K>} change @param {ClosingOptions} options
 * @returns {import('./experiment.js').Drawing} */
export function closingDraw(state,save,sample,change,options) {
  const certificate=options.certificate?.()
  if (certificate&&!options.isExample) return signedDecision(certificate,options)
  const {currency,policy,isExample}=options
  const market=currency==='美元'?'U':'A'
  const guardBudget=options.guardBudget===true
  const us=guardBudget&&market==='U'
  const gate=isExample?null:realMoneyGate(db,market)
  const allowed=!gate||gate.ok
  const prepare=policy?.prepare??(draft=>draft)
  const draft=prepare(sample.closing)
  const forceZero=!allowed&&(draft.mode===3||draft.step==='proposal'||draft.step==='living'||
    readAmount(draft.amount)>0||readAmount(draft.fee)>0)
  const current=forceZero?{...draft,step:'choice',mode:1,amount:'0',fee:'0',living:undefined,
    problem:'',error:'',sealed:false}:draft
  const edit=(patch,focus='',grade=false)=>{
    const next=prepare({...current,...patch},patch)
    const target=policy&&next.step!==(patch.step??current.step)&&next.error?'closing-'+next.error:focus
    return (grade?change.answer:change)(/** @type {Partial<K>} */ ({closing:next}),target)
  }
  const advance=(step,focus)=>edit({step,problem:'',error:''},focus)
  const fail=(name,problem)=>edit({error:name,problem},'closing-'+name,true)
  const conflict=()=>guardBudget&&current.needed===false&&reservePurpose(current.purpose)
  const checkUse=()=>edit({step:'purpose',problem:us?'生活费和应急的钱要先留出来。请选“近期要用”。'+usSparePurposeHint:
    '请核对用途。生活费或应急款请选“近期要用”。'+sparePurposeHint,error:'needed-1'},'closing-needed-1',true)
  const positive=validAmount(current.amount)&&validAmount(current.fee)&&cents(current.amount)+cents(current.fee)>0
  const goToZero=()=>edit({step:'choice',mode:1,amount:'0',fee:'0',living:true,
    problem:'',error:''},'closing-mode-1')
  // 两格都填好了还不过，才是金额算错。其余都是还没填完。
  const wrong=current.error==='amount'&&validAmount(current.amount)&&validAmount(current.fee)
  const judgment=!current.problem?undefined:wrong?judged(false,'',current.problem,'closing-amount'):
    unanswered(current.problem,'closing-'+current.error)
  const trace=(name,label,kind)=>{
    const input=field(label,name,kind,currency)
    input.input.value=current[name]
    input.input.dataset.focus='closing-'+name
    input.input.oninput=()=>{
      const next=prepare({...current,[name]:input.input.value,error:'',problem:''})
      state.sample={...sample,closing:next}
      if (policy) Object.assign(current,next)
      else current[name]=input.input.value
      save()
    }
    return input
  }
  function form(label,inputs,apply) {
    const form=el('form','lab-entry closing-form')
    const submit=el('button','button-secondary',label)
    submit.type='submit'
    // 设了最早日期时仍在原处给出中文反馈。
    if (policy&&current.step==='date') form.noValidate=true
    form.append(...inputs.map(item=>item.node),submit)
    form.onsubmit=event=>{
      event.preventDefault()
      apply()
    }
    return form
  }

  if (current.step==='purpose') {
    const purposes=us?[...purposeChoices.slice(0,2),'这笔钱近期不用。我会挑一天回来检查。']:purposeChoices
    const purpose=trace('purpose',us?'这笔钱准备做什么？':'这笔钱近期要做什么？','text')
    const pick=(needed,label)=>{
      const control=action('closing-needed-'+Number(needed),label,()=>edit({needed,problem:'',error:''}))
      control.setAttribute('aria-pressed',String(current.needed===needed))
      return control
    }
    const sentences=selectOne(us?usSetPurpose:'选一句用途',[-1,0,1,2],-1,i=>{
      if (i>=0) edit({purpose:purposes[i],...(guardBudget&&i<2?{needed:true}:{}),problem:'',error:''},'closing-purpose')
    },i=>i<0?(us?'选一句，或者自己写':'选一句用途，或自己写'):market==='A'?purposeMenu[i]:purposes[i])
    const needed=pick(true,'近期要用')
    const spare=pick(false,'近期不用')
    if (policy) {
      const sync=()=>{
        needed.setAttribute('aria-pressed',String(current.needed===true))
        spare.setAttribute('aria-pressed',String(current.needed===false))
        spare.disabled=policy.reserve(current.purpose)
      }
      sync()
      purpose.input.addEventListener('input',sync)
    }
    return {items:[row(needed,spare),sentences,
      form(us?'继续填写闲钱和最多能亏的钱':(market==='A'?'再填闲钱和最多能亏的钱':'再填闲钱和承受额'),[purpose],()=>{
        if (current.needed==null) return fail('needed-1',us?'先选“近期要用”或“近期不用”。':'先选这笔钱近期是否要用。')
        if (conflict()) return checkUse()
        if (!current.purpose.trim()) return fail('purpose',us?'请写这笔钱准备做什么。近期不用，也可以写哪天再来看。':'写下用途，近期不用也可以写准备什么时候再看。')
        advance('limits','closing-available')
      })],result:us?(current.needed?'先把这笔钱留出来。这次花 0 美元。':'先把生活费和应急的钱留出来。剩下的才是这次可以考虑用的钱。'):
      current.needed?(market==='A'?'这笔钱快要用了，先留着。这次打算投的钱按 0 元算。':'这笔钱先预留，这次拟用金额按零核对。'):'先把要用的钱和这次可动用的闲钱分开。',judgment}
  }
  if (current.step==='limits') {
    const available=trace('available',us?'扣除要用的钱后，还剩多少':(market==='A'?'留下要用的钱后，还有多少闲钱':'去掉预留款后的闲钱'),'amount')
    const loss=trace('loss',us?'最多能亏多少钱':(market==='A'?'就算全亏了，最多能承受多少':'全部失去也能承担的金额'),'amount')
    return {items:[form(us?'填好后选下一步':'选自己的下一步',[available,loss],()=>{
      if (!validAmount(current.available)) return fail('available',us?'手里剩下的钱要填 0 或更大的金额，最多两位小数。':(market==='A'?'请填 0 或比 0 大的金额，最多写两位小数。':'填零或正金额，最多两位小数。'))
      if (!validAmount(current.loss)) return fail('loss',us?'最多能亏的钱要填 0 或更大的金额，最多两位小数。':(market==='A'?'最多能亏多少钱？请填 0 或比 0 大的金额，最多写两位小数。':'承受额填零或正金额，最多两位小数。'))
      advance('choice','closing-mode-0')
    }),action('closing-back',us||market==='A'?'回去改这笔钱的用途':'回用途',()=>advance('purpose','closing-purpose'))],result:us?'比一比这两个数。较小的那个，就是这次能花的上限。':(market==='A'?'闲钱有多少、最多能亏多少，都要算。两者里小的那个数，才是这次的上限。':'闲钱和能承担的金额都要查，取较小的数。'),judgment}
  }
  if (current.step==='choice') {
    const select=(mode,label)=>action('closing-mode-'+mode,label,()=>{
      const diversified=mode===2&&currency==='元'&&allowed&&current.needed===false
      if (diversified&&conflict()) return checkUse()
      if (mode===3||diversified) return edit({mode,step:'proposal',problem:'',error:'',
        ...(currency==='元'&&current.mode>=2&&current.mode!==mode?{amount:'',fee:''}:{}),
        ...(policy&&current.living===true?{living:undefined,impact:current.impact===livingImpact||us&&current.impact===usLivingImpact?'':current.impact}:{})},'closing-amount')
      edit({mode,step:'consequence',amount:'0',fee:'0',problem:'',error:''},'closing-impact')
    })
    const limit=current.needed?0:Math.min(cents(current.available),cents(current.loss))
    const choices=us?usModes:currency==='美元'?dollarModes:modes
    const available=policy&&current.needed?choices.slice(0,2):allowed?choices:choices.slice(0,3)
    const comparison=realMoneyComparison(gate,us)
    return {items:[...(comparison?[comparison]:[]),row(...available.map((label,mode)=>select(mode,label))),
      ...(gate&&!gate.ok?[realMoneyChecks(gate,market,us)]:[]),
      action('closing-back',us?usReturnLimits:(market==='A'?'回去改闲钱和最多能亏的钱':'回闲钱和承受额'),()=>advance('limits','closing-available'))],
    result:!allowed?(us?'这次先填 0 美元。选你接下来想做什么，就能继续完成自查。':
      (market==='A'?'这次先填 0 ':'本次按 0 ')+currency+(market==='A'?'。选好接下来做什么，再继续检查。':'。选一个下一步，接着完成自查。')):
      current.living===true&&current.mode===1?(us?'那笔钱亏光会影响生活，金额已经改成 0 美元。点“'+choices[1]+'”继续。':
        (market==='A'?'你说全亏了会影响生活，所以这次的金额已经改成 0 元。点“':'全失会影响生活，原拟用金额已归零。点“')+choices[1]+'”继续。'):
      current.needed?(us?'这笔钱近期要用。这次花 0 美元。':(market==='A'?'这笔钱近期要用，这次就按 0 ':'有近期用途，本次按 0 ')+currency+' 考虑。'):
      us?'把刚才较小的数当上限。这次连手续费最多花 '+format(limit,currency)+'。':
        (market==='A'?'按两个数里小的那个算，这次最多能用 ':'按两项较小的金额，这次最多拟用 ')+format(limit,currency)+'。'}
  }
  if (current.step==='proposal') {
    const amount=trace('amount',us?(isExample?'模拟买入要花多少钱（不含手续费）':'第一次买入要花多少钱（不含手续费）'):isExample?(market==='A'?'模拟买入打算花多少钱（费用另填）':'模拟拟用金额（手续费另填）'):(market==='A'?'第一次打算投多少钱（费用另填）':'首次拟用金额（手续费另填）'),'amount')
    const fee=trace('fee',us?'这次的手续费一共多少':'费用合计','amount')
    const formNode=form(us?'检查加上手续费一共要花多少':(market==='A'?'算算加上费用要花多少钱':'核对含费金额'),[amount,fee],()=>{
      if (!validAmount(current.amount)) return fail('amount',us?'买入金额要填 0 或更大，最多两位小数。':(market==='A'?'打算花多少钱？请填 0 或比 0 大的金额，最多写两位小数。':'拟用金额填零或正金额，最多两位小数。'))
      if (!validAmount(current.fee)) return fail('fee',us?'手续费要填 0 或更大，最多两位小数。':(market==='A'?'费用请填 0 或比 0 大的金额，最多写两位小数。':'费用填零或正金额，最多两位小数。'))
      const total=cents(current.amount)+cents(current.fee)
      if (!isExample&&total>0&&!realMoneyGate(db,market).ok)
        return edit({step:'choice',mode:1,amount:'0',fee:'0',problem:'',error:''},'closing-mode-1')
      const available=cents(current.available)
      const loss=cents(current.loss)
      if (current.needed&&total>0) return fail('amount',us?'这笔钱近期要用，请先留出来。买入金额和手续费都填 0 美元。':
        (market==='A'?'这笔钱快要用了，先留下。请把这次要用的金额改为 0 ':'这笔近期要用，先预留。本次填 0 ')+currency+'。'+
        (reservePurpose(current.purpose)?sparePurposeHint:''))
      const issues=[
        total>available?(us?'比手里的闲钱多 ':'比闲钱多 ')+format(total-available,currency):'',
        total>loss?(us||market==='A'?'比你最多能亏的钱多 ':'比承受额多 ')+format(total-loss,currency):''
      ].filter(Boolean)
      if (issues.length) return fail('amount',us?
        '加上手续费一共是 '+format(total,currency)+'。这笔钱'+issues.join('，也')+'。请把金额调低。':
        (market==='A'?'加上费用一共要花 ':'含费共 ')+format(total,currency)+'，'+issues.join('，')+'。')
      if (guardBudget&&total>0) return edit({step:'living',living:undefined,problem:'',error:''},'closing-living-yes')
      advance('consequence','closing-impact')
    })
    /** @type {HTMLElement[]} */
    const items=[formNode]
    const comparison=realMoneyComparison(gate,us)
    if (comparison) items.unshift(comparison)
    const diversified=currency==='元'&&current.mode===2
    const examples=diversified?options.diversifiedSamples:options.samples
    if (examples?.length) {
      if (diversified) items.push(el('p','note','这里仍用模拟的宽基基金举例。每份 2 元，每笔成交收 5 元费用。实际交易前，先查券商的收费表。'))
      items.push(selectOne(us?'选一组金额和手续费试一试':(market==='A'?'选一笔买卖，连费用一起算':'试一个含费金额'),[-1,...examples.map((_,i)=>i)],-1,i=>{
        const example=examples[i]
        if (example) edit({amount:example.amount,fee:example.fee,problem:'',error:''},'closing-amount')
      },i=>i<0?(us?'选一组数字填进上面两格':(market==='A'?'选一笔买卖，连费用一起算':'试一个含费金额')):examples[i].label))
    }
    items.push(action('closing-back',us?usReturnChoice:(market==='A'?'回去重选下一步':'回下一步选项'),()=>advance('choice','closing-mode-0')))
    const total=validAmount(current.amount)&&validAmount(current.fee)?format(cents(current.amount)+cents(current.fee),currency):''
    return {items,result:us?(total?'按你填的数，加上手续费一共要花 '+total+'。':'先填买入金额，再填手续费。'):
      total?(market==='A'?'按你填的数，加上费用一共要用 ':'按目前所填，含费拟用 ')+total+'。':(market==='A'?'第一次准备投多少钱，也要把手续费算进去。':'首次拟用要把费用算进去。'),judgment}
  }
  // 旧版未签的草稿也要答。文字可以自由写，不靠关键词猜答案。
  const pastProposal=['consequence','date','ready','whole'].includes(current.step)
  if (guardBudget&&positive&&!current.sealed&&(current.step==='living'||pastProposal&&current.living!==false)) {
    return {items:[graduationSheet({title:us?'这笔钱全亏掉，会影响下个月的生活吗？':'全部失去，会影响下个月的生活吗？',fields:[
        {label:us?usAmountLabel:(market==='A'?'加上费用要花的钱':'含费拟用'),value:format(cents(current.amount)+cents(current.fee),currency)}
      ]}),row(action('closing-living-yes','会影响',goToZero),
        action('closing-living-no','不会影响',()=>edit({step:'consequence',living:false,problem:'',error:''},'closing-impact'))),
      action('closing-back',us?'回去改金额和手续费':'回去改金额',()=>advance('proposal','closing-amount'))],
      result:us?'如果亏光了就会影响下个月的生活，这次填 0 美元。':(market==='A'?'如果得少花生活费，这次先填 0 元。':'如果会缩减生活开支，这次先放零元。')}
  }
  if (current.step==='consequence') {
    const impact=trace('impact',us?'如果这笔钱全亏掉，会有什么影响？':(market==='A'?'这笔钱要是全亏了，生活会受什么影响？':'若全部失去，生活会少什么？'),'text')
    const stop=trace('stop',us?'遇到什么情况我会停下来？':'出现什么情况我就停手？','text')
    const choices=consequenceChoices.map((item,i)=>us?{...item,text:usConsequences[i]}:item).filter(item=>!positive||!item.zeroOnly)
    const sentences=selectOne(us?usSetStop:'选一句影响或停手条件',[-1,...choices.map((_,i)=>i)],-1,i=>{
      if (i<0) return
      const {name,text,affectsLiving}=choices[i]
      if (positive&&affectsLiving) return goToZero()
      edit({[name]:text,problem:'',error:''},'closing-'+name)
    },i=>i<0?(us?'选一句，或者自己写':'选一句影响或停手条件，或自己写'):
      market==='A'?choices[i].option:
        (us?(choices[i].name==='impact'?'亏光会怎样 · ':'什么时候停 · '):
          choices[i].name==='impact'?'全失影响 · ':'停手条件 · ')+choices[i].text)
    return {items:[sentences,form(us?'选哪一天回来检查':'再填复查日期',[impact,stop],()=>{
      if (!current.impact.trim()) return fail('impact',us?'请写下这笔钱全亏掉会有什么影响。如果只做模拟，也可以直接写出来。':'先用自己的话写出全部失去会影响什么。')
      if (!current.stop.trim()) return fail('stop',us?'请写下哪种情况出现时你会停下来。到时候你得能判断这件事有没有发生。':'补一条自己能检查的停手条件。')
      advance('date','closing-date')
    }),action('closing-back',us?usReturnChoice:(market==='A'?'回去重选下一步':'回下一步选项'),()=>advance('choice','closing-mode-0'))],
    result:current.mode===3||positive?(us?'这次连手续费打算花 ':(market==='A'?'加上费用一共要用 ':'含费拟用 '))+
      format(cents(current.amount)+cents(current.fee),currency)+
      (us?'。写下这笔钱全亏掉会怎样。':(market==='A'?'。再想想全亏了会不会影响生活。':'。自己确认全失的影响。')):zeroText,judgment}
  }
  if (current.step==='date') {
    const date=trace('date',us?'下一次哪天回来检查？':(market==='A'?'你准备哪天再检查一次':'下一次实际复查日期'),'date')
    if (policy && date.input instanceof HTMLInputElement) date.input.min=policy.today()
    return {items:[form(us?'确认我选的日期':'确认三项自查',[date],()=>{
      if (!validDay(date.input.value)) return fail('date',us?'请选一个实际日期，写下哪天回来检查。':'补一个实际的复查日期。')
      if (guardBudget&&date.input.value<localDay()) return fail('date',us?usReviewPast:'复查日已过，请填今天或以后的日期。')
      advance('ready','closing-show')
    }),action('closing-back',us?'回去改亏光的影响和什么时候停':(market==='A'?'回去改对生活的影响和停手条件':'回影响和停手条件'),()=>advance('consequence','closing-impact'))],
    result:us?'选你真能回来检查这份计划的那天。':'写明哪一天再检查自己的决定。',judgment}
  }
  if (current.step==='ready') return {items:[action('closing-show',us?'查看我刚写的决定':'读我的决定',()=>advance('whole','closing-seal'),true),
    action('closing-back',us?'回去改日期':(market==='A'?'回去改复查日期':'回复查日期'),()=>advance('date','closing-date'))],
    result:us?'你已写好什么时候停、哪天再查。现在可以看整份金额记录。':'复查日和停手条件已写下，可以查看金额记录。'}

  const closing=closingDecision(current,currency,us)
  const final=closingLines(closing,currency,us)
  const title=us?(isExample?'我第一次打算花多少钱（示范）':usDecisionTitle):
    isExample?'模拟自查 · 金额练习':market==='A'?'我第一次打算投多少钱':'我的首次拟用金额'
  const sheet=graduationSheet({title,signed:current.sealed,stamp:us&&current.sealed?'已保存':undefined,fields:final})
  sheet.classList.add('closing-sheet')
  const items=[sheet]
  if (!current.sealed) {
    items.push(action('closing-seal',us?'保存这份决定':'保存这次自查',()=>{
      if (conflict()) return checkUse()
      if (guardBudget&&(!validDay(closing.date)||closing.date<localDay())) {
        return edit({step:'date',problem:us?'请选择今天或以后哪天回来检查。':'请填今天或以后的复查日。',error:'date'},'closing-date',true)
      }
      if (!isExample&&closing.budget>0&&!realMoneyGate(db,market).ok)
        return edit({step:'choice',mode:1,amount:'0',fee:'0',problem:us?usClosingZero:realMoneyZero,error:'mode-1'},'closing-mode-1',true)
      const problem=isExample?'':options.onComplete?.(closing)
      if (problem) return edit({problem,error:'seal'},'closing-seal',true)
      edit({sealed:true},options.isExample?'closing-show':'closing-copy',true)
    },true),action('closing-back',us?'回去改亏光会怎样、什么时候停':(market==='A'?'回去改刚才填的三项':'回三项自查'),()=>advance('consequence','closing-impact')))
  }
  return {items,result:us?(current.sealed?'示范已经做完。':isExample?'看一遍这份示范，再保存。':'检查金额、什么时候停和日期。都对了就保存，之后可以复制。'):
    current.sealed?'这次示范自查已完成。':'这张单由你自己确认。保存后可再复制文字。',judgment}
}
