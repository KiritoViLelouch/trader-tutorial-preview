import {el,keepInView} from './dom.js'
import {calendar} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,input,message,panel,swap,view} from './trial-five-demo-common.js'

/** @typedef {{side:string,reason:string,qty:string,price:string,budget:string,loss:string,whole:string,exit:string,unfilled:string}} Draft */
/** @typedef {Draft & {week:number,version:number,signedAt:string,cash:number,holding:number}} Signature */

const calendars = ['2021-01-01','2025-01-31']
const sides = ['买','卖','持有','继续等']
const nextPrice = [20,20,NaN]
const empty = () => ({side:'',reason:'',qty:'',price:'',budget:'',loss:'',whole:'',exit:'',unfilled:''})
const labelDate = date => Number(date.slice(5,7))+' 月 '+Number(date.slice(8))+' 日'
const validAmount = value => /^\d+(?:\.\d{1,2})?$/.test(value.trim()) && Number.isFinite(Number(value))

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {
    phase:'calendar',monthEnd:false,week:0,versions:[],archive:[],draft:empty(),cash:10002,holding:0,short:false,
    didBuy:false,didWait:false,didDraft:false,basis:''
  }
  /** @type {Signature[]} */
  const versions = d.versions
  /** @type {Signature[][]} */
  const archive = d.archive ??= []
  /** @type {Draft} */
  const draft = d.draft
  const lot = ctx.market==='A' ? 100 : 1
  const source = ctx.market==='A' ? '当地市场普通日线收盘' : '美东常规盘收盘和当地日期'
  const root = panel('在报价前签模拟单')
  const host = el('div')
  root.append(host)
  const money = value => fmt(value)+' '+ctx.unit
  const persist = () => { ctx.save(); swap(host,stage()) }

  function dateStage() {
    const body = view('把签日和核价日分开','第 0 周周五收盘后签。首张单查第 1 周的约定收盘。')
    const index = d.monthEnd ? 1 : 0
    const dates = calendar(calendars[index])
    const line = el('ol','s5d-calendar')
    for (const [i,item] of dates.entries()) {
      const row = el('li')
      row.append(el('strong','','第 '+(i+1)+' 个满月 · '+labelDate(item.date)),
        el('span','','签后 '+item.days+' 天，第 '+item.week+' 周周五结账'))
      line.append(row)
    }
    body.append(el('p','s5d-big','从 '+labelDate(calendars[index])+' 签起'),line)
    body.append(el('p','s5d-note','每次从原签日数日历月。没有相同的日号，就取该月最后一天。到期当天或之后的第一次周检才结账。'))
    body.append(actions(action('calendar-month',d.monthEnd ? '换成月初签' : '试试月末签',()=>{d.monthEnd=!d.monthEnd;persist()}),
      action('calendar-next','打开模拟纸本',()=>{d.phase='setup';persist()},true)))
    return body
  }

  function setupStage() {
    const body = view('这两本纸账从哪里开始？','一份记自己的决定，一份用同市场的宽基指数基金做对照。宽基覆盖多个行业。')
    const compare = el('select')
    compare.dataset.s5dField = 'basis'
    for (const [value,name] of [['','请选择纸本'],['share','跟踪模拟股票，宽基做对照'],['fund','两本都跟踪同一只模拟宽基']]) {
      const item = el('option','',name)
      item.value = value
      compare.append(item)
    }
    compare.value = d.basis
    const note = message('')
    const begin = action('paper-start','到第 0 周签字',()=>{
      if (!compare.value) {
        note.textContent = '先选择跟踪的模拟品种。'
        note.hidden = false
        compare.focus()
        return
      }
      d.phase = 'sign'
      persist()
    },true)
    compare.addEventListener('change',()=>{d.basis=compare.value;ctx.save();note.hidden=true})
    body.append(facts(fact('约定起始日',labelDate(calendars[d.monthEnd?1:0])+'，第 0 周周五'),
      fact('每周查看','每周五收盘后'),fact('每本本金',money(10002)),fact('核价口径',source)),
    field('选择跟踪品种',compare),note,
    actions(action('paper-calendar','回看月历',()=>{d.phase='calendar';persist()}),begin))
    return body
  }

  /** @param {Signature} sig */
  function signFacts(sig) {
    const denom = d.basis==='fund'?'份':'股'
    return facts(fact('预先选定',sig.side+' '+sig.qty+' '+denom),fact('依据',sig.reason+'（第 '+sig.week+' 周）'),
      fact('价格条件',sig.price ? (sig.side==='买'?'最高 ':'最低 ')+money(Number(sig.price)) : '本周不下单'),fact('含费支出上限',money(Number(sig.budget))),
      fact('计划损失上限',money(Number(sig.loss))),fact('整笔可失去上限',money(Number(sig.whole))),
      fact('退出或再看',sig.exit),fact('未成怎么办',sig.unfilled),
      fact('下次查看','第 '+(sig.week+1)+' 周周五'),fact('本机签署时间',new Date(sig.signedAt).toLocaleString('zh-CN')))
  }

  function history() {
    const box = el('details','s5d-signed')
    box.append(el('summary','','查看已签版本（'+versions.length+'）'))
    for (const sig of versions) {
      box.append(el('h4','','第 '+sig.week+' 周 · 版本 '+sig.version),signFacts(sig))
    }
    if (!versions.length) box.append(el('p','s5d-note','本轮第一张单还没签。'))
    for (const [i,round] of archive.entries()) {
      const older = el('details','s5d-signed')
      older.append(el('summary','','之前第 '+(i+1)+' 轮 · '+round.length+' 版'))
      for (const sig of round) older.append(el('h4','','第 '+sig.week+' 周 · 版本 '+sig.version),signFacts(sig))
      box.append(older)
    }
    return box
  }

  function restart() {
    if (versions.length) archive.push(versions.splice(0))
    Object.assign(d,{week:0,phase:'sign',cash:10002,holding:0,short:false})
    Object.assign(draft,empty())
    persist()
  }

  function ready() {
    const body = view('第 '+d.week+' 周 · 已签字','收盘未知。若周五交易所休市，就找本周两样本该都开市的最后一天。查看日仍是周五。')
    body.append(history(),actions(action('advance','翻到第 '+(d.week+1)+' 周查看',advance,true),action('sandbox-replay','另开一轮模拟',restart)))
    return body
  }

  function advance() {
    const sig = versions.at(-1)
    if (!sig) return
    d.week += 1
    const price = d.basis==='fund' ? [10,10.1,NaN][d.week-1] : nextPrice[d.week-1]
    const fee = d.basis==='fund' ? 2 : 6
    const qty = Number(sig.qty)
    let filled = 0
    if (Number.isFinite(price)) {
      if (sig.side==='买' && price<=Number(sig.price) && qty*price+fee<=Math.min(Number(sig.budget),Number(sig.whole),d.cash)) {
        filled = qty
        d.cash = Math.round((d.cash-qty*price-fee)*100)/100
        d.didBuy = true
      }
      if (sig.side==='卖' && price>=Number(sig.price) && qty<=d.holding) {
        filled = -qty
        d.cash = Math.round((d.cash+qty*price-fee)*100)/100
      }
      if (sig.side==='继续等' && qty===0) d.didWait = true
    }
    d.holding += filled
    d.receipt = {filled,price:Number.isFinite(price)?price:null}
    d.phase = 'receipt'
    persist()
  }

  function receiptStage() {
    const lookup = ['','周五收盘','周四收盘','整周休市'][d.week]
    const count = d.receipt.filled
    const denom = d.basis==='fund'?'份':'股'
    const body = view('第 '+d.week+' 周 · '+lookup,d.week===2 ?
      '周五休市，周四两样都开市。周五查看时用周四的收盘。' :
      d.week===3 ? '整周休市，留下本周记录。旧收盘不能拿来补成交。' :
      '周五正常开市，按上周封存的条件核对本周收盘。')
    body.append(facts(fact('本周收盘',d.receipt.price===null?'无':money(d.receipt.price)),
      fact('模拟回单',count>0?'买 '+count+' '+denom:count<0?'卖 '+(-count)+' '+denom:'0 '+denom),
      fact('还剩现金',money(d.cash)),fact('还持有',fmt(d.holding)+' '+denom)),history())
    if (d.week<3) {
      body.append(actions(action('next-draft','写第 '+(d.week+1)+' 周的单',()=>{
        Object.assign(draft,empty());d.short=false;d.phase='sign';persist()
      },true)))
    } else {
      const missing = [!d.didBuy&&'模拟买入',!d.didWait&&'零份等待',!d.didDraft&&'缺上限时存草稿'].filter(Boolean)
      body.append(message(missing.length ? '还可以再试一轮，补练'+missing.join('、')+'。' : '你已看过正常收盘、提前一天核价和整周休市。三周都保留原签单。'))
      body.append(actions(action('sandbox-replay','另开一轮模拟',restart),...(missing.length ? [] : [action('finish-one','完成日历练习',()=>finish(ctx),true)])))
    }
    return body
  }

  function signStage() {
    const body = view('第 '+d.week+' 周 · 写下下周的决定',d.week===0?'先试一张买单，留空一个上限，看能不能签。补齐再签，下一周试数量为零的等待。':'先检查旧账，再按下一周的条件签。保存的时间和版本可回看。')
    const current = d.basis==='fund' ? {qty:100,price:10,budget:1002,loss:100,whole:1002,exit:'同一只宽基继续观察，偏离计划再核对'} :
      {qty:200,price:20,budget:4006,loss:420,whole:4006,exit:'客户取消订单或周收盘低至 18，签下一周尝试全卖'}
    const note = message('',true)
    const select = el('select')
    select.dataset.s5dField = 'side'
    for (const name of ['',...sides]) {
      const option = el('option','',name||'选一种决定')
      option.value = name
      select.append(option)
    }
    select.value = draft.side
    select.addEventListener('change',()=>{draft.side=select.value;draft.price='';d.short=false;persist()})
    const entries = el('div','s5d-fields')
    const noTrade = draft.side==='持有'||draft.side==='继续等'
    const trade = draft.side==='买'||draft.side==='卖'
    const lossLine = el('p','s5d-note')
    const tradeFee = d.basis==='fund'?2:6
    const plannedExit = d.basis==='fund'?9.1:18
    const plannedLoss = () => Math.max(0,Math.round((Number(draft.qty)*(Number(draft.price)-plannedExit)+2*tradeFee)*100)/100)
    function updateLoss() {
      if(draft.side!=='买')return
      const canEstimate = /^\d+$/.test(draft.qty)&&Number.isSafeInteger(Number(draft.qty))&&validAmount(draft.price)&&Number(draft.price)>0
      lossLine.textContent = canEstimate ? '按 '+money(plannedExit)+' 卖，买卖各费 '+money(tradeFee)+'。计划损失 '+money(plannedLoss())+'。更低时可能损失更多。' :
        '先填数量和最高买价，再计算假设按 '+money(plannedExit)+' 卖的计划损失。'
    }
    if (draft.side==='买') lossLine.setAttribute('aria-live','polite')
    updateLoss()
    /** @param {keyof Draft} key @param {string} title @param {boolean} [numeric] */
    function put(key,title,numeric=false) {
      entries.append(field(title,input(key,draft[key],value=>{draft[key]=value;note.hidden=true;updateLoss();ctx.save()},numeric)))
    }
    entries.append(field('下周决定',select))
    if (draft.side) {
      put('reason','写下理由和依据')
      put('qty','数量（'+(d.basis==='fund'?'份':'股')+'）',true)
      if (trade) put('price',(draft.side==='买'?'最高买价':'最低卖价')+'（'+ctx.unit+'）',true)
      if (!d.short) {
        put('budget','含费支出上限（'+ctx.unit+'）',true)
        put('loss','计划损失上限（'+ctx.unit+'）',true)
        put('whole','整笔可失去上限（'+ctx.unit+'）',true)
        put('exit',noTrade?'下次再看的条件':'退出或撤回的条件')
        put('unfilled','未成怎么办')
      }
    }
    const form = el('form')
    const seed = action('paper-example',draft.side ? '填入这项示范' : '填入示范买单',()=>{
      if (!draft.side) draft.side='买'
      const waiting = draft.side==='继续等'||draft.side==='持有'
      const selling = draft.side==='卖'
      Object.assign(draft,{reason:waiting?'等下次核对公告':selling?'按上次写的退出条件处理':(d.basis==='fund'?'按纸本约定买入模拟宽基':'模拟公司公告拿到一批订单'),
        qty:String(waiting?0:selling?d.holding:current.qty),price:waiting?'':String(selling?0:current.price),
        budget:String(waiting||selling?0:current.budget),loss:String(waiting||selling?0:current.loss),
        whole:String(waiting||selling?0:current.whole),exit:waiting?'下周查看新公告和同日收盘':selling?'退出条件已触发，本周尝试退出':current.exit,
        unfilled:'记 0，留原记录，下周重查'})
      d.short=false;persist()
    })
    const sign = action('paper-sign','核对并签字',()=>form.requestSubmit(),true)
    if (draft.side && !d.short) {
      const omit = action('paper-missing','留空上限再试',()=>{
        draft.whole=''; d.short=true; d.didDraft=true; persist()
      })
      form.append(entries,actions(seed,sign,omit))
    } else form.append(entries,actions(seed,sign))
    if (d.short) {
      note.textContent = '已存草稿。整笔可失去上限空着，这一版不能签字。'
      note.hidden = false
      form.append(actions(action('paper-fix','回去补上限',()=>{d.short=false;persist()})))
    }
    form.append(note)
    form.addEventListener('submit',event=>{
      event.preventDefault()
      const qty = Number(draft.qty)
      const fee = d.basis==='fund'?2:6
      const unit = d.basis==='fund'?100:lot
      const spend = qty*Number(draft.price)+fee
      let error = ''
      if (!draft.side) error='先选一种决定。'
      else if (!draft.whole.trim()) {
        d.didDraft=true;ctx.save()
        error='已存草稿。整笔可失去上限空着，这一版不能签字。'
      } else if (![draft.reason,draft.exit,draft.unfilled].every(text=>text.trim())) error='补写理由、退出或再看条件以及未成的处理。'
      else if (![draft.budget,draft.loss,draft.whole].every(validAmount)) error='金额请填 0 或正数，最多留两位小数。'
      else if (!/^\d+$/.test(draft.qty) || !Number.isSafeInteger(qty) || (noTrade&&qty!==0) || (trade&&(qty<=0||qty%unit!==0))) {
        error='等待或持有填 0。课堂模拟买卖用 '+unit+' 为一批。'
      } else if (trade&&(!validAmount(draft.price)||(draft.side==='买'&&Number(draft.price)===0))) error='先填交易价格条件。买价应大于 0。'
      else if (draft.side==='卖'&&qty>d.holding) error='持有 '+d.holding+'，卖出数量不能超过可卖数量。'
      else if (draft.side==='买'&&plannedLoss()>Number(draft.loss)) error='按这个数量和价格，计划损失 '+money(plannedLoss())+'，超过你写的计划损失上限。'
      else if (draft.side==='买'&&spend>Math.min(d.cash,Number(draft.budget),Number(draft.whole))+1e-7) {
        error='最高价下含费需 '+money(spend)+'。现金、含费上限和全损上限都要够，不借钱补足。'
      } else if (noTrade&&[draft.budget,draft.loss,draft.whole].some(v=>Number(v)!==0)) error='本周不动，支出和两项损失上限填 0。'
      if (error) {
        note.textContent=error
        note.hidden=false
        keepInView(note)
        return
      }
      versions.push({...draft,week:d.week,version:versions.length+1,signedAt:new Date().toISOString(),cash:d.cash,holding:d.holding})
      d.phase='ready'
      persist()
    })
    body.append(el('p','s5d-note','现金 '+money(d.cash)+' · 持有 '+d.holding+' · 下次检查第 '+(d.week+1)+' 周周五'),form)
    if(draft.side==='买')body.append(lossLine)
    if (versions.length) body.append(history())
    return body
  }

  function stage() {
    if (d.phase==='calendar') return dateStage()
    if (d.phase==='setup') return setupStage()
    if (d.phase==='ready') return ready()
    if (d.phase==='receipt') return receiptStage()
    return signStage()
  }

  host.append(stage())
  return root
}
