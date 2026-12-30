import {realMoneyComparison} from './real-money-comparison.js'
import {plate,verdict} from './alert.js'
import {el} from './dom.js'
import {action,experiment,row,switches,adjusters} from './experiment.js'
import {money} from './numbers.js'
import {revisit} from './revisit.js'
import {checkGap} from './methods.js'
import {db} from './store.js'
import {legacyMoneyText,realMoneyGate,realMoneyVersion} from './real-money.js'
import {realMoneyChecks} from './real-money-art.js'
import {compliance,countIssue,localDecisions,readCount,recordFacts,worstCase} from './readiness.js'

/** @typedef {{version:string,source:'local'|'sample',step:number,count:string,followed:string,
 *   why:string,drop:string,funds:string,limit:number,budget:string,shares:number|null,
 *   impact:string,stop:string,plan:string,route?:import('./trial-records.js').Market,
 *   living?:boolean,realMoneyVersion?:number}} SelfCheck */
const sample = {count:10,followed:8}
const note = text=>el('p','note',text)
const backTo = (id,part,label)=>revisit({id,part,label},'第 17 章第 6 节')

/** @param {string} label @param {string} name @param {string} value
 * @param {(value:string)=>void} update @param {boolean} [numeric] */
export function checkField(label,name,value,update,numeric=false) {
  const group = el('label','check-field')
  const input = el('input')
  input.name = name
  input.type = 'text'
  input.autocomplete = 'off'
  input.maxLength = numeric?8:70
  if (numeric) input.inputMode = 'decimal'
  input.value = value
  input.dataset.focus = name
  input.oninput = ()=>update(input.value)
  group.append(el('span','',label),input)
  return group
}

function submitStep(label,check,canJudge=()=>false) {
  const form = el('form','check-step')
  const message = el('p','feedback')
  message.setAttribute('role','alert')
  const submit = el('button','button-primary',label)
  submit.type = 'submit'
  form.onsubmit = event=>{
    event.preventDefault()
    message.textContent = check()
    if (message.isConnected && message.textContent && canJudge()) verdict(message,false)
  }
  form.addEventListener('input',()=>{
    message.textContent=''
    plate(message,null)
  })
  form.append(message,submit)
  return form
}

/** 旧自查保留原文，但不能拿手填的百分数替代余额。
 * @param {SelfCheck} old @param {boolean} previous */
function oldNote(old,previous) {
  const details = el('details','note')
  details.append(el('summary','',previous?'查看上次自查（日记已更新）':'查看旧自填原文（未核实）'))
  if (!previous && old.count && old.followed) details.append(note('原填 '+old.count+' 次，照做 '+old.followed+' 次。'))
  if (previous) {
    if (old.realMoneyVersion==null && readCount(old.budget??'')>0) details.append(note(legacyMoneyText))
    const unit=old.route==='U'?'美元':'元'
    details.append(note('当时的'+(old.source==='sample'?'题中样本':'本机记录')+'共 '+old.count+' 次，照做 '+old.followed+' 次。最深回撤未记录。'),
      note('当时拟用 '+old.budget+' '+unit+'。'+old.plan+'。全失的影响 · '+old.impact+'。停下的条件 · '+old.stop+'。'))
  }
  details.append(note('破例原因栏 · '+(old.why||'空白')+'。回撤栏 · '+(old.drop||'空白')+'。没有连续余额，不能据此算回撤。'))
  return details
}

/** @param {import('./experiment.js').Experiment & {previous?:SelfCheck,legacy?:SelfCheck}} state @param {()=>void} save
 * @param {import('./diary.js').Diary} [diary] */
export function checkNext(state,save,diary) {
  const local = localDecisions(diary)
  /** @type {SelfCheck} */
  const start = {source:local.count?'local':'sample',version:local.version,step:0,
    count:'',followed:'',why:'',drop:'',funds:'',limit:12,budget:'',shares:null,impact:'',stop:'',plan:''}
  const original = /** @type {SelfCheck} */ (state.sample)
  if (original?.step===3&&original.realMoneyVersion==null&&readCount(original.budget??'')>0) {
    state.legacy ??= original
    state.sample = {...start}
    state.past = []
    save()
  }
  // 日记有新增或已清空时，不能给旧次数换一个新标题。
  if (state.sample?.version!==local.version) {
    const last = /** @type {SelfCheck} */ (state.sample)
    if (last?.step===3) state.previous = last
    state.sample = {...start}
    state.past = []
  }
  return experiment(state,save,start,checkGap,(s,change)=>{
    const usingSample = s.source==='sample'
    const expected = usingSample ? sample : local
    const unknown = !usingSample && local.records.some(r=>r.followed===null)
    const {why,drop,summary:detail} = recordFacts(expected)
    const source = usingSample ? '题中样本' : '本机模拟日记'
    const title = (local.count?'':'还没有记录。')+source
    /** @type {HTMLElement[]} */
    const items = [el('strong','audit-title',title)]
    if (state.previous && s.step===0) items.push(oldNote(state.previous,true))
    if (state.legacy) {
      const archive=oldNote(state.legacy,true)
      archive.querySelector('summary').textContent='查看旧规则下签过的自查'
      items.push(archive)
    }
    if ((s.drop && s.drop!==drop) || (s.why && s.why!==why) ||
      (unknown && s.step>0 && readCount(s.followed)!==expected.followed)) items.push(oldNote(s,false))
    const field = (key,label,numeric=false)=>checkField(label,key,s[key],value=>{
      s[key] = value
      save()
    },numeric)
    if (s.step===0) {
      const sources = /** @type {SelfCheck['source'][]} */ (['local','sample'])
      items.push(switches('按哪份记录核对',sources,s.source,source=>{
        if (s.source!==source) change({...start,source})
      },key=>key==='local'?'本机记录':'题中样本'))
      if (usingSample) items.push(note('例题共 10 次，8 次照做。破例原因和连续余额没有给出。'))
      else if (local.count) {
        const rows = el('div','audit-records')
        rows.tabIndex = 0
        for (const r of local.records) rows.append(note('第 '+r.id+' 条 · '+r.reason))
        items.push(note('这里数的是同一道题的练习记录，不计入三个月的周账。'),rows)
      } else items.push(note('本机有 0 次决定。可填两个 0，或切到题中样本。'))
      const form = submitStep('核对记录',()=>{
        const issue = countIssue({count:s.count,followed:s.followed,drop},expected)
        if (!issue) change({step:1,why,drop},'资金用途0')
        return issue
      },()=>readCount(s.count)!=null && readCount(s.followed)!=null && (
        readCount(s.count)!==expected.count || readCount(s.followed)!==expected.followed))
      const counts = el('div','audit-counts')
      counts.append(field('count','模拟决定几次',true),field('followed',unknown?'确认照做几次':'照做几次',true))
      form.prepend(counts)
      items.push(form,backTo('F16',4,'回看每次决定'))
      return {items,result:unknown?'每条决定只数一次。申报股数不详的，暂不算照做或破例。':
        '按计划不买也算照做。每条只数一次。分开的模拟日记不能拼成连续余额。'}
    }
    const rate = unknown ? null : compliance(expected.count,expected.followed)
    const percent = unknown?'有记录待核，不算执行率。':rate==null?'还没有记录，不算比例。':
      '执行率 '+expected.followed+' ÷ '+expected.count+' ＝ '+money(rate*100,
        Number.isInteger(rate*100)?0:2)+'%。'
    const unit = s.route==='U'?'美元':'元'
    const gate = realMoneyGate(db,s.route)
    const signed = s.step===3&&s.realMoneyVersion===realMoneyVersion
    const amountAvailable = gate.ok||signed
    const summary = '这份练习有 '+expected.count+' 次决定，'+(unknown?'确认':'')+'照做 '+expected.followed+' 次。'
    /** @type {HTMLFormElement} */
    let budgetForm
    if (s.step===1) {
      if (!s.funds && s.shares==null) {
        const tally=note('记录次数对上了。')
        plate(tally,true)
        items.push(tally)
      }
      const routes = /** @type {SelfCheck['route'][]} */ (['A','U'])
      items.push(note(percent+detail),switches('自查哪条路线',routes,s.route,route=>
        change({route,shares:null,budget:'',living:undefined,realMoneyVersion:undefined}),route=>route==='A'?'A 股':'美股'))
      if (!gate.ok) {
        items.push(realMoneyChecks(gate,s.route))
        items.push(action('size-0','本次填 0，继续自查',()=>
          change({step:2,shares:0,budget:'0',living:undefined,impact:''},'impact'),true))
        return {items,result:s.route?'首次拟用 0 '+unit+'。':'未选路线，本次首次拟用 0。'}
      }
      const ready = note('本路线的三个月练习和自查已通过，你仍然可以填 0。')
      ready.dataset.realMoneyGate='open'
      const comparison = realMoneyComparison(gate)
      items.push(ready,...(comparison?[comparison]:[]),note('沿用每股 10、买一次付 1 的例子，用'+unit+'填。这一步按全失且没有卖出费试算。'),
        switches('资金用途',['近期要用','另有闲钱'],s.funds,funds=>change({funds})),
        backTo('F1',2,'回看预留款'))
      if (!s.funds) return {items,result:summary+'这笔模拟现金有用途吗？'}
      items.push(switches('能承受的全失金额',[12,0],s.limit,limit=>change({limit}),n=>'承受 '+n+' '+unit))
      function choose(shares) {
        const amount = worstCase(shares,30,0,s.limit).cost
        if (shares>0&&!realMoneyGate(db,s.route).ok)
          return change({shares:0,budget:'0',living:undefined})
        change({shares,budget:String(amount),living:undefined})
      }
      const controls = [0,1,2,3].map(n=>action('size-'+n,n?n+' 股':'先不放钱',()=>choose(n)))
      budgetForm = submitStep('核对金额',()=>{
        const amount = readCount(s.budget)
        const n = [0,11,21,31].indexOf(amount)
        if (n<0) return '请填含费的 0、11、21 或 31 '+unit+'，也能点股数试算。'
        choose(n)
        return ''
      })
      budgetForm.prepend(field('budget','首次拟用金额（含费，'+unit+'）',true))
      budgetForm.oninput = ()=>{
        budgetForm.querySelector('.feedback').textContent = '新金额待核对，下方仍是上次试算。'
      }
      items.push(adjusters('选择股数',...controls),budgetForm,backTo('F7',5,'回看现金和损失上限'))
      if (s.shares==null) return {items,result:summary+'先选股数，或填含费金额再核对。'}
    }
    const reserved = s.funds==='近期要用' ? 30 : 0
    const {shares,cost,fee,within,missing,excess} = worstCase(amountAvailable?s.shares??0:0,30,reserved,s.limit)
    const bound = reserved && cost ? '会动用预留款' : excess ? '超出自定金额 '+excess+' '+unit : '在自定金额内'
    const risk = cost?'首次拟用 '+cost+' '+unit+'，若全失，'+bound+'。'+
      (missing?'现金还缺 '+missing+' '+unit+'。':''):'首次拟用 '+(s.route?'0 '+unit:'0')+'。'
    const formula = shares+' 股 × 10 ＋ '+fee+' '+unit+'费用 ＝ '+cost+' '+unit+'。'+(within?'':'先把金额调低。')
    if (s.step===1) {
      if (within) items.push(row(action('consider','想想全失的后果',()=>{
        if (readCount(s.budget)!==cost) {
          budgetForm.requestSubmit()
          return
        }
        change({step:2,impact:'',budget:String(cost)},'impact')
      },true)))
      return {items,formula,result:summary+risk}
    }
    if (s.step===2) {
      if (s.shares>0&&!gate.ok) items.push(realMoneyChecks(gate,s.route))
      if (cost>0&&s.living!==false) {
        items.push(note('这笔钱如果全部失去，会影响生活开支吗？'),row(
          action('impact-no','不会影响',()=>change({living:false},'impact')),
          action('impact-yes','会影响，本次填 0',()=>change({shares:0,budget:'0',living:true},'impact'))))
        return {items,formula,result:summary+risk}
      }
      const form = submitStep('记下下一步',()=>{
        if (!s.impact.trim() || !s.stop.trim() || !s.plan) return '请填全失的影响、停下的条件和下一步。'
        const current=realMoneyGate(db,s.route)
        if (cost>0&&!current.ok) {
          change({shares:0,budget:'0',living:undefined},'impact')
          return ''
        }
        change({step:3,shares,budget:String(cost),realMoneyVersion})
        return ''
      })
      form.prepend(field('impact','若这笔全失会怎样'),field('stop','哪种情况停下'),
        switches('下一步',['继续模拟','暂不交易'],s.plan,plan=>change({plan})))
      items.push(form,row(action('revise','重新试算',()=>change({step:1}))))
      return {items,formula,result:summary+risk}
    }
    const comparison = realMoneyComparison(gate)
    if (comparison) items.push(comparison)
    items.push(note(percent+detail),
      note('综合任务里有连续余额。先点下跌前的高点，再点后面的低点。'),
      note('全失的影响 · '+s.impact+'。停下的条件 · '+s.stop+'。'),
      row(action('recount','重查记录',()=>change({step:0,shares:null,budget:'',realMoneyVersion:undefined})),
        action('revise','重新试算',()=>change({step:1,shares:null,budget:'',realMoneyVersion:undefined}))))
    return {items,formula:s.plan+'。只作自查，没有发生交易。',result:summary+risk}
  },s=>s.step===3)
}
