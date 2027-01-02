import {realMoneyComparison} from './real-money-comparison.js'
import {el,keepInView} from './dom.js'
import {action,judged,row,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {graduationSheet} from './graduation-visuals.js'
import {purposes,validDay,localDay,reservePurpose,sparePurposeHint,livingImpact,certificateTexts,legacyMoney} from './docket.js'
import {db} from './store.js'
import {legacyMoneyText,realMoneyGate,realMoneyZero} from './real-money.js'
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
const purposeChoices=[
  '我会留这笔钱付下个月的生活费。',
  '这笔钱要留作应急。',
  '近期不用这笔钱，我会在复查日再决定。'
]
const consequenceChoices=[
  {name:'impact',text:livingImpact,affectsLiving:true},
  {name:'impact',text:'如果这笔钱全部失去，我的应急储备会减少。'},
  {name:'impact',text:'这次不投入真钱，生活开支不受这笔模拟影响。',zeroOnly:true},
  {name:'stop',text:'一旦需要动用生活费，我就停手。'},
  {name:'stop',text:'拟用金额连同费用超过我的承受额，我就先停手。'},
  {name:'stop',text:'当初写下的理由不再成立，我就先停手复查。'}
]
const zeroText='本次不投入真钱。'
const cents=value=>Math.round(readAmount(value)*100)
const validAmount=value=>{
  const amount=readAmount(value)
  return Number.isFinite(amount)&&amount>=0&&Number.isSafeInteger(cents(value))&&Math.abs(amount*100-cents(value))<1e-6
}
const format=(amount,currency)=>money(amount/100,amount%100?2:0)+' '+currency

/** @param {Closing} draft @param {'元'|'美元'} currency @returns {import('./docket.js').Closing} */
function closingDecision(draft,currency) {
  return {usage:(draft.needed?'近期要用 · ':'近期不用 · ')+draft.purpose,free:cents(draft.available)/100,loss:cents(draft.loss)/100,
    choice:(currency==='美元'?dollarModes:modes)[draft.mode],budget:(cents(draft.amount)+cents(draft.fee))/100,
    ...(draft.living===undefined?{}:{living:draft.living}),impact:draft.impact,stop:draft.stop,date:draft.date}
}

/** @param {import('./docket.js').Closing} closing @param {'元'|'美元'} currency */
function closingLines(closing,currency) {
  return [{label:'我的下一步',value:closing.choice},{label:'这笔钱的用途',value:closing.usage},
    {label:'闲钱／承受额',value:format(closing.free*100,currency)+'／'+format(closing.loss*100,currency)},
    {label:'含费拟用',value:format(closing.budget*100,currency)},
    ...(closing.living===undefined?[]:[{label:'全失会影响生活吗',value:closing.living?'原拟金额会，这次已归零。':'不会。'}]),
    {label:'全失的影响',value:closing.impact},{label:'何时停手',value:closing.stop},{label:'下次复查',value:closing.date}]
}

/** @param {string} label @param {string} name @param {'text'|'date'|'amount'} kind @param {'元'|'美元'} currency */
function field(label,name,kind,currency) {
  if (kind==='amount') return numericInput(label,currency,'closing-'+name)
  const node=el('label','widget-number-field')
  const input=el('input','widget-number-input')
  input.type=kind
  input.name='closing-'+name
  input.autocomplete='off'
  node.append(el('span','widget-field-label',label),input)
  return {node,input}
}

/** @param {string} text @param {HTMLElement} status @param {HTMLElement} panel */
async function copyDecision(text,status,panel) {
  try {
    if (!navigator.clipboard?.writeText) throw Error('no clipboard')
    await navigator.clipboard.writeText(text)
    status.textContent='已复制这张单。'
  } catch {
    const output=el('textarea','closing-copy')
    output.readOnly=true
    output.rows=4
    output.setAttribute('aria-label','已选中这张单的全文')
    output.value=text
    panel.replaceChildren(output)
    output.focus()
    output.select()
    status.textContent='已选中全文，可用系统的复制命令保存。'
    keepInView(output)
  }
}

/** @param {import('./docket.js').Certificate} record @param {ClosingOptions} options
 * @returns {import('./experiment.js').Drawing} */
function signedDecision(record,options) {
  const planFields=purposes.map((label,i)=>({label,value:record.sheet.lines[i]}))
  const amountFields=closingLines(record.closing,options.currency)
  const texts=certificateTexts(record)
  const split=options.currency==='美元'||texts.simulation!==undefined
  const sheet=el('div','closing-sheet')
  const draw=plan=>{
    const title=split?(plan?'当时签下的模拟计划':'我的首次拟用金额'):'我的九句话和下一步'
    const rows=split?(plan?planFields:amountFields):[...planFields,...amountFields]
    sheet.replaceChildren(graduationSheet({title,signed:true,fields:rows}))
  }
  draw(false)
  const live=el('p','closing-status')
  live.setAttribute('role','status')
  const fallback=el('div')
  // 手机没有剪贴板权限时，原处换成已全选的同一份文字，避免在长表后再堆一份副本。
  let plan=false
  const copy=action('closing-copy',split?'复制金额记录':'复制文字',async()=>{
    await copyDecision(plan&&texts.simulation?texts.simulation:texts.decision,live,fallback)
    if(split&&fallback.querySelector('textarea')) {
      sheet.hidden=true
      const restore=action('closing-original','回看签好的决定',()=>{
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
  if (legacyMoney(record)) items.unshift(el('p','note',legacyMoneyText))
  if(split) {
    const turn=action('closing-page','核对签过的九句话',()=>{
      plan=!plan
      draw(plan)
      turn.textContent=plan?'回看我定的下一步':'核对签过的九句话'
      copy.textContent=plan?'复制模拟计划':'复制金额记录'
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
  const comparison=realMoneyComparison(gate)
  if (comparison) items.push(comparison)
  const checks=realMoneyChecks(gate,record.sheet.market,options.guardBudget&&record.sheet.market==='U')
  checks.open=false
  items.push(checks)
  const overdue=options.guardBudget&&validDay(record.closing.date)&&record.closing.date<localDay()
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
  const guardBudget=options.guardBudget===true
  const conflict=()=>guardBudget&&current.needed===false&&reservePurpose(current.purpose)
  const checkUse=()=>edit({step:'purpose',problem:'请核对用途。生活费或应急款请选“近期要用”。'+sparePurposeHint,error:'needed-1'},'closing-needed-1',true)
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
    const purpose=trace('purpose','这笔钱近期要做什么？','text')
    const pick=(needed,label)=>{
      const control=action('closing-needed-'+Number(needed),label,()=>edit({needed,problem:'',error:''}))
      control.setAttribute('aria-pressed',String(current.needed===needed))
      return control
    }
    const sentences=selectOne('选一句用途',[-1,0,1,2],-1,i=>{
      if (i>=0) edit({purpose:purposeChoices[i],...(guardBudget&&i<2?{needed:true}:{}),problem:'',error:''},'closing-purpose')
    },i=>i<0?'选一句用途，或自己写':purposeChoices[i])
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
      form('再填闲钱和承受额',[purpose],()=>{
        if (current.needed==null) return fail('needed-1','先选这笔钱近期是否要用。')
        if (conflict()) return checkUse()
        if (!current.purpose.trim()) return fail('purpose','写下用途，近期不用也可以写准备什么时候再看。')
        advance('limits','closing-available')
      })],result:current.needed?'这笔钱先预留，这次拟用金额按零核对。':'先把要用的钱和这次可动用的闲钱分开。',judgment}
  }
  if (current.step==='limits') {
    const available=trace('available','去掉预留款后的闲钱','amount')
    const loss=trace('loss','全部失去也能承担的金额','amount')
    return {items:[form('选自己的下一步',[available,loss],()=>{
      if (!validAmount(current.available)) return fail('available','填零或正金额，最多两位小数。')
      if (!validAmount(current.loss)) return fail('loss','承受额填零或正金额，最多两位小数。')
      advance('choice','closing-mode-0')
    }),action('closing-back','回用途',()=>advance('purpose','closing-purpose'))],result:'闲钱和能承担的金额都要查，取较小的数。',judgment}
  }
  if (current.step==='choice') {
    const select=(mode,label)=>action('closing-mode-'+mode,label,()=>{
      const diversified=mode===2&&currency==='元'&&allowed&&current.needed===false
      if (diversified&&conflict()) return checkUse()
      if (mode===3||diversified) return edit({mode,step:'proposal',problem:'',error:'',
        ...(currency==='元'&&current.mode>=2&&current.mode!==mode?{amount:'',fee:''}:{}),
        ...(policy&&current.living===true?{living:undefined,impact:current.impact===livingImpact?'':current.impact}:{})},'closing-amount')
      edit({mode,step:'consequence',amount:'0',fee:'0',problem:'',error:''},'closing-impact')
    })
    const limit=current.needed?0:Math.min(cents(current.available),cents(current.loss))
    const choices=currency==='美元'?dollarModes:modes
    const available=policy&&current.needed?choices.slice(0,2):allowed?choices:choices.slice(0,3)
    const comparison=realMoneyComparison(gate)
    return {items:[...(comparison?[comparison]:[]),row(...available.map((label,mode)=>select(mode,label))),
      ...(gate&&!gate.ok?[realMoneyChecks(gate,market,guardBudget&&market==='U')]:[]),
      action('closing-back','回闲钱和承受额',()=>advance('limits','closing-available'))],
    result:!allowed?(guardBudget&&market==='U'?'这次先填 0 美元。选你接下来想做什么，就能继续完成自查。':
      '本次按 0 '+currency+'。选一个下一步，接着完成自查。'):
      current.living===true&&current.mode===1?'全失会影响生活，原拟用金额已归零。点“'+choices[1]+'”继续。':
      current.needed?'有近期用途，本次按 0 '+currency+' 考虑。':'按两项较小的金额，这次最多拟用 '+format(limit,currency)+'。'}
  }
  if (current.step==='proposal') {
    const amount=trace('amount',isExample?'模拟拟用金额（手续费另填）':'首次拟用金额（手续费另填）','amount')
    const fee=trace('fee','费用合计','amount')
    const formNode=form('核对含费金额',[amount,fee],()=>{
      if (!validAmount(current.amount)) return fail('amount','拟用金额填零或正金额，最多两位小数。')
      if (!validAmount(current.fee)) return fail('fee','费用填零或正金额，最多两位小数。')
      const total=cents(current.amount)+cents(current.fee)
      if (!isExample&&total>0&&!realMoneyGate(db,market).ok)
        return edit({step:'choice',mode:1,amount:'0',fee:'0',problem:'',error:''},'closing-mode-1')
      const available=cents(current.available)
      const loss=cents(current.loss)
      if (current.needed&&total>0) return fail('amount','这笔近期要用，先预留。本次填 0 '+currency+'。'+
        (reservePurpose(current.purpose)?sparePurposeHint:''))
      const issues=[total>available?'比闲钱多 '+format(total-available,currency):'',total>loss?'比承受额多 '+format(total-loss,currency):''].filter(Boolean)
      if (issues.length) return fail('amount','含费共 '+format(total,currency)+'，'+issues.join('，')+'。')
      if (guardBudget&&total>0) return edit({step:'living',living:undefined,problem:'',error:''},'closing-living-yes')
      advance('consequence','closing-impact')
    })
    /** @type {HTMLElement[]} */
    const items=[formNode]
    const comparison=realMoneyComparison(gate)
    if (comparison) items.unshift(comparison)
    const diversified=currency==='元'&&current.mode===2
    const examples=diversified?options.diversifiedSamples:options.samples
    if (examples?.length) {
      if (diversified) items.push(el('p','note','这里仍用模拟的宽基基金举例。每份 2 元，每笔成交收 5 元费用。实际交易前，先查券商的收费表。'))
      items.push(selectOne('试一个含费金额',[-1,...examples.map((_,i)=>i)],-1,i=>{
        const example=examples[i]
        if (example) edit({amount:example.amount,fee:example.fee,problem:'',error:''},'closing-amount')
      },i=>i<0?'试一个含费金额':examples[i].label))
    }
    items.push(action('closing-back','回下一步选项',()=>advance('choice','closing-mode-0')))
    const total=validAmount(current.amount)&&validAmount(current.fee)?format(cents(current.amount)+cents(current.fee),currency):''
    return {items,result:total?'按目前所填，含费拟用 '+total+'。':'首次拟用要把费用算进去。',judgment}
  }
  // 旧版未签的草稿也要答。文字可以自由写，不靠关键词猜答案。
  const pastProposal=['consequence','date','ready','whole'].includes(current.step)
  if (guardBudget&&positive&&!current.sealed&&(current.step==='living'||pastProposal&&current.living!==false)) {
    return {items:[graduationSheet({title:'全部失去，会影响下个月的生活吗？',fields:[
        {label:'含费拟用',value:format(cents(current.amount)+cents(current.fee),currency)}
      ]}),row(action('closing-living-yes','会影响',goToZero),
        action('closing-living-no','不会影响',()=>edit({step:'consequence',living:false,problem:'',error:''},'closing-impact'))),
      action('closing-back','回去改金额',()=>advance('proposal','closing-amount'))],
      result:'如果会缩减生活开支，这次先放零元。'}
  }
  if (current.step==='consequence') {
    const impact=trace('impact','若全部失去，生活会少什么？','text')
    const stop=trace('stop','出现什么情况我就停手？','text')
    const choices=consequenceChoices.filter(item=>!positive||!item.zeroOnly)
    const sentences=selectOne('选一句影响或停手条件',[-1,...choices.map((_,i)=>i)],-1,i=>{
      if (i<0) return
      const {name,text,affectsLiving}=choices[i]
      if (positive&&affectsLiving) return goToZero()
      edit({[name]:text,problem:'',error:''},'closing-'+name)
    },i=>i<0?'选一句影响或停手条件，或自己写':
      (choices[i].name==='impact'?'全失影响 · ':'停手条件 · ')+choices[i].text)
    return {items:[sentences,form('再填复查日期',[impact,stop],()=>{
      if (!current.impact.trim()) return fail('impact','先用自己的话写出全部失去会影响什么。')
      if (!current.stop.trim()) return fail('stop','补一条自己能检查的停手条件。')
      advance('date','closing-date')
    }),action('closing-back','回下一步选项',()=>advance('choice','closing-mode-0'))],
    result:current.mode===3||positive?'含费拟用 '+format(cents(current.amount)+cents(current.fee),currency)+'。自己确认全失的影响。':zeroText,judgment}
  }
  if (current.step==='date') {
    const date=trace('date','下一次实际复查日期','date')
    if (policy) date.input.min=policy.today()
    return {items:[form('确认三项自查',[date],()=>{
      if (!validDay(date.input.value)) return fail('date','补一个实际的复查日期。')
      if (guardBudget&&date.input.value<localDay()) return fail('date','复查日已过，请填今天或以后的日期。')
      advance('ready','closing-show')
    }),action('closing-back','回影响和停手条件',()=>advance('consequence','closing-impact'))],
    result:'写明哪一天再检查自己的决定。',judgment}
  }
  if (current.step==='ready') return {items:[action('closing-show','读我的决定',()=>advance('whole','closing-seal'),true),
    action('closing-back','回复查日期',()=>advance('date','closing-date'))],
    result:'复查日和停手条件已写下，可以查看金额记录。'}

  const closing=closingDecision(current,currency)
  const final=closingLines(closing,currency)
  const title=isExample?'模拟自查 · 金额练习':'我的首次拟用金额'
  const sheet=graduationSheet({title,signed:current.sealed,fields:final})
  sheet.classList.add('closing-sheet')
  const items=[sheet]
  if (!current.sealed) {
    items.push(action('closing-seal','保存这次自查',()=>{
      if (conflict()) return checkUse()
      if (guardBudget&&(!validDay(closing.date)||closing.date<localDay())) {
        return edit({step:'date',problem:'请填今天或以后的复查日。',error:'date'},'closing-date',true)
      }
      if (!isExample&&closing.budget>0&&!realMoneyGate(db,market).ok)
        return edit({step:'choice',mode:1,amount:'0',fee:'0',problem:realMoneyZero,error:'mode-1'},'closing-mode-1',true)
      const problem=isExample?'':options.onComplete?.(closing)
      if (problem) return edit({problem,error:'seal'},'closing-seal',true)
      edit({sealed:true},options.isExample?'closing-show':'closing-copy',true)
    },true),action('closing-back','回三项自查',()=>advance('consequence','closing-impact')))
  }
  return {items,result:current.sealed?'这次示范自查已完成。':'这张单由你自己确认。保存后可再复制文字。',judgment}
}
