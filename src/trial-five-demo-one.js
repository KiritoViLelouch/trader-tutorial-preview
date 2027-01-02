import {el,keepInView} from './dom.js'
import {calendar} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,input,message,numericText,panel,swap,view} from './trial-five-demo-common.js'

/** @typedef {{side:string,reason:string,qty:string,price:string,budget:string,loss:string,whole:string,exit:string,unfilled:string}} Draft */
/** @typedef {Draft & {week:number,version:number,signedAt:string,cash:number,holding:number}} Signature */

const calendars = ['2021-01-01','2025-01-31']
const sides = ['买','卖','持有','继续等']
const nextPrice = [20,20,NaN]
const empty = () => ({side:'',reason:'',qty:'',price:'',budget:'',loss:'',whole:'',exit:'',unfilled:''})
const labelDate = date => Number(date.slice(5,7))+' 月 '+Number(date.slice(8))+' 日'
const validAmount = value => /^\d+(?:\.\d{1,2})?$/.test(numericText(value)) && Number.isFinite(Number(numericText(value)))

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
  const source = ctx.market==='A' ? '找当地市场日线上的收盘价' : '找美东当天常规交易时段的收盘价'
  const root = panel('先写下周的模拟单，再看价格')
  const host = el('div')
  root.append(host)
  const money = value => fmt(value)+' '+ctx.unit
  const persist = () => { ctx.save(); swap(host,stage()) }

  function dateStage() {
    const body = view('哪天写单，哪天看价格？','在一个周五收盘后写第一张单。等到下一个周五收盘，再看这张单有没有买到。')
    const index = d.monthEnd ? 1 : 0
    const dates = calendar(calendars[index])
    const line = el('ol','s5d-calendar')
    for (const [i,item] of dates.entries()) {
      const row = el('li')
      row.append(el('strong','',labelDate(item.date)+'满 '+(i+1)+' 个月'),
        el('span','','写完单后过了 '+item.days+' 天，在第 '+item.week+' 周的周五对账。'))
      line.append(row)
    }
    body.append(el('p','s5d-big','你在 '+labelDate(calendars[index])+' 写了第一张单。'),line)
    body.append(el('p','s5d-note','从写第一张单那天起算一、二、三个月。如果那个月没有同一天，就用月底。到了日期，再在当天或下一个周五对账。'))
    body.append(actions(action('calendar-month',d.monthEnd ? '改成月初写单' : '改成月底写单',()=>{d.monthEnd=!d.monthEnd;persist()}),
      action('calendar-next','选两本账各记什么',()=>{d.phase='setup';persist()},true)))
    return body
  }

  function setupStage() {
    const body = view('这两本账各记什么？','一本记你怎么做。另一本只买同一市场的宽基指数基金，用来比较。宽基基金里有好几个行业的股票。')
    const compare = el('select')
    compare.dataset.s5dField = 'basis'
    for (const [value,name] of [['','请选择两本账各买什么'],['share','我的账买模拟股票，另一本只买宽基基金'],['fund','两本账都买同一只模拟宽基基金']]) {
      const item = el('option','',name)
      item.value = value
      compare.append(item)
    }
    compare.value = d.basis
    const note = message('')
    const begin = action('paper-start','开始写第一张单',()=>{
      if (!compare.value) {
        note.textContent = '你还没选两本账要买什么。选好后再点“开始写第一张单”。'
        note.hidden = false
        compare.focus()
        return
      }
      d.phase = 'sign'
      persist()
    },true)
    compare.addEventListener('change',()=>{d.basis=compare.value;ctx.save();note.hidden=true})
    body.append(facts(fact('哪天写第一张单',labelDate(calendars[d.monthEnd?1:0])+'（周五）'),
      fact('每周什么时候查账','每周五收盘后'),fact('两本账各从多少钱开始',money(10002)),fact('从哪里找收盘价',source)),
    field('这两本账各买什么？',compare),note,
    actions(action('paper-calendar','回去看哪天对账',()=>{d.phase='calendar';persist()}),begin))
    return body
  }

  /** @param {Signature} sig */
  function signFacts(sig) {
    const denom = d.basis==='fund'?'份':'股'
    return facts(fact('当时打算怎么做',sig.side+' '+sig.qty+' '+denom),fact('当时为什么这样做',sig.reason),
      fact('当时写的买价或卖价',sig.price ? (sig.side==='买'?'最高 ':'最低 ')+money(Number(numericText(sig.price))) : '本周不下单'),fact('连费用一共最多花多少',money(Number(numericText(sig.budget)))),
      fact('按计划卖出，最多能亏多少',money(Number(numericText(sig.loss)))),fact('这笔钱全没了，最多受得了多少',money(Number(numericText(sig.whole)))),
      fact('什么情况要卖，或什么时候再看',sig.exit),fact('没有买到或卖掉，怎么办？',sig.unfilled),
      fact('下次查看','第 '+(sig.week+1)+' 周周五'),fact('什么时候存好这张单',new Date(sig.signedAt).toLocaleString('zh-CN')))
  }

  function history() {
    const box = el('details','s5d-signed')
    box.append(el('summary','','查看已经写好的单子（'+versions.length+'）'))
    for (const sig of versions) {
      box.append(el('h4','','第 '+(sig.week+1)+' 周的单子（第 '+sig.version+' 版）'),signFacts(sig))
    }
    if (!versions.length) box.append(el('p','s5d-note','这一轮还没写好第一张单。'))
    for (const [i,round] of archive.entries()) {
      const older = el('details','s5d-signed')
      older.append(el('summary','','之前第 '+(i+1)+' 轮 · '+round.length+' 版'))
      for (const sig of round) older.append(el('h4','','第 '+(sig.week+1)+' 周的单子（第 '+sig.version+' 版）'),signFacts(sig))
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
    const body = view('第 '+(d.week+1)+' 周的单子写好了','到了约好的周五再看价格。如果那天休市，就用这一周两样都开市的最后一天的收盘价。仍然在周五查看。')
    body.append(history(),actions(action('advance','翻到第 '+(d.week+1)+' 周看收盘和成交',advance,true),action('sandbox-replay','从第一周再试一遍',restart)))
    return body
  }

  function advance() {
    const sig = versions.at(-1)
    if (!sig) return
    d.week += 1
    const price = d.basis==='fund' ? [10,10.1,NaN][d.week-1] : nextPrice[d.week-1]
    const fee = d.basis==='fund' ? 2 : 6
    const qty = Number(numericText(sig.qty))
    let filled = 0
    if (Number.isFinite(price)) {
      if (sig.side==='买' && price<=Number(numericText(sig.price)) && qty*price+fee<=Math.min(Number(numericText(sig.budget)),Number(numericText(sig.whole)),d.cash)) {
        filled = qty
        d.cash = Math.round((d.cash-qty*price-fee)*100)/100
        d.didBuy = true
      }
      if (sig.side==='卖' && price>=Number(numericText(sig.price)) && qty<=d.holding) {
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
      '周五休市，两样东西周四都开过市。到了周五，就用周四的收盘价。' :
      d.week===3 ? '这周没开市，买卖都记零。把休市也记下来。' :
      '周五正常开市。把今天的收盘价和上周写好的条件对一对。')
    body.append(facts(fact('本周收盘',d.receipt.price===null?'无':money(d.receipt.price)),
      fact('这周模拟买到或卖掉多少',count>0?'买 '+count+' '+denom:count<0?'卖 '+(-count)+' '+denom:'0 '+denom),
      fact('还剩现金',money(d.cash)),fact('手里还剩多少',fmt(d.holding)+' '+denom)),history())
    if (d.week<3) {
      body.append(actions(action('next-draft','写第 '+(d.week+1)+' 周的单',()=>{
        Object.assign(draft,empty());d.short=false;d.phase='sign';persist()
      },true)))
    } else {
      const missing = [!d.didBuy&&'模拟买入',!d.didWait&&'写数量为零的等待单',!d.didDraft&&'少填一个上限，看看能不能存'].filter(Boolean)
      body.append(message(missing.length ? '再试一轮，就能补做：'+missing.join('、')+'。' : '你看过正常开市、提前一天取收盘价和整周休市。三周都还能找到原来的单。'))
      body.append(actions(action('sandbox-replay','从第一周再试一遍',restart),...(missing.length ? [] : [action('finish-one','完成写单练习',()=>finish(ctx),true)])))
    }
    return body
  }

  function signStage() {
    const body = view('填写第 '+(d.week+1)+' 周的单子',d.week===0?'先写一张模拟买单。把其中一个上限留空，再试着存好这张单。补齐后再存。等你写第 2 周的单子时，可以选继续等，数量填 0。':'先看看刚对过的账里还剩多少钱、持有多少，再填这张单。先前的单子和保存时间都可以回看。')
    const current = d.basis==='fund' ? {qty:100,price:10,budget:1002,loss:100,whole:1002,exit:'我先观察同一只宽基基金。和计划不符，我会再查原因。'} :
      {qty:200,price:20,budget:4006,loss:420,whole:4006,exit:'如果客户取消订单，或周收盘跌到 18，我下周就试着卖掉全部。'}
    const note = message('',true)
    const select = el('select')
    select.dataset.s5dField = 'side'
    for (const name of ['',...sides]) {
      const option = el('option','',name||'选买、卖、持有或继续等')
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
    const plannedLoss = () => Math.max(0,Math.round((Number(numericText(draft.qty))*(Number(numericText(draft.price))-plannedExit)+2*tradeFee)*100)/100)
    function updateLoss() {
      if(draft.side!=='买')return
      const canEstimate = /^\d+$/.test(numericText(draft.qty))&&Number.isSafeInteger(Number(numericText(draft.qty)))&&validAmount(draft.price)&&Number(numericText(draft.price))>0
      lossLine.textContent = canEstimate ? '假如按 '+money(plannedExit)+' 卖，买和卖各花 '+money(tradeFee)+'。这样一共会亏 '+money(plannedLoss())+'。如果卖得更便宜，可能亏得更多。' :
        '填好数量和最高买价，就能看到按 '+money(plannedExit)+' 卖会亏多少。'
    }
    if (draft.side==='买') lossLine.setAttribute('aria-live','polite')
    updateLoss()
    /** @param {keyof Draft} key @param {string} title @param {boolean} [numeric] */
    function put(key,title,numeric=false) {
      entries.append(field(title,input(key,draft[key],value=>{draft[key]=value;note.hidden=true;updateLoss();ctx.save()},numeric)))
    }
    entries.append(field('我下周打算怎么做？',select))
    if (draft.side) {
      put('reason','我为什么这样做？')
      put('qty','数量（'+(d.basis==='fund'?'份':'股')+'）',true)
      if (trade) put('price',(draft.side==='买'?'最高买价':'最低卖价')+'（'+ctx.unit+'）',true)
      if (!d.short) {
        put('budget','连费用一共最多花多少（'+ctx.unit+'）',true)
        put('loss','按计划卖出，最多能亏多少（'+ctx.unit+'）',true)
        put('whole','这笔钱全没了，最多受得了多少（'+ctx.unit+'）',true)
        put('exit',noTrade?'什么情况下要回来再看？':'什么情况下要卖掉或撤回这张单？')
        put('unfilled','没有买到或卖掉，怎么办？')
      }
    }
    const form = el('form')
    const seed = action('paper-example',draft.side ? '用这个做法的示范' : '用一张示范买单',()=>{
      if (!draft.side) draft.side='买'
      const waiting = draft.side==='继续等'||draft.side==='持有'
      const selling = draft.side==='卖'
      Object.assign(draft,{reason:waiting?'我等到下次再查公告。':selling?'上次写的退出条件到了，我打算卖。':(d.basis==='fund'?'我照两本账的约定买入模拟宽基基金。':'模拟公司发公告说拿到一批订单。'),
        qty:String(waiting?0:selling?d.holding:current.qty),price:waiting?'':String(selling?0:current.price),
        budget:String(waiting||selling?0:current.budget),loss:String(waiting||selling?0:current.loss),
        whole:String(waiting||selling?0:current.whole),exit:waiting?'我下周再看新公告和同一天的收盘价。':selling?'到了写好的退出条件，我这周试着卖掉。':current.exit,
        unfilled:'我把买卖记成 0，留下这张单，下周再看。'})
      d.short=false;persist()
    })
    const sign = action('paper-sign','核对并存好这张单',()=>form.requestSubmit(),true)
    if (draft.side && !d.short) {
      const omit = action('paper-missing','试着少填一个上限',()=>{
        draft.whole=''; d.short=true; d.didDraft=true; persist()
      })
      form.append(entries,actions(seed,sign,omit))
    } else form.append(entries,actions(seed,sign))
    if (d.short) {
      note.textContent = '已经留下草稿。“这笔钱全没了，最多受得了多少”还空着。点“补上没填的金额”，再存这张单。'
      note.hidden = false
      form.append(actions(action('paper-fix','补上没填的金额',()=>{d.short=false;persist()})))
    }
    form.append(note)
    form.addEventListener('submit',event=>{
      event.preventDefault()
      const qty = Number(numericText(draft.qty))
      const fee = d.basis==='fund'?2:6
      const unit = d.basis==='fund'?100:lot
      const spend = qty*Number(numericText(draft.price))+fee
      let error = ''
      if (!draft.side) error='你还没选下周怎么做。请先选买、卖、持有或继续等。'
      else if (!draft.whole.trim()) {
        d.didDraft=true;ctx.save()
        error='已经留下草稿。“这笔钱全没了，最多受得了多少”还空着。点“补上没填的金额”，再存这张单。'
      } else if (![draft.reason,draft.exit,draft.unfilled].every(text=>text.trim())) error='还有内容没填。请补写理由、什么时候卖或再看，以及没买到或没卖掉怎么办。'
      else if (![draft.budget,draft.loss,draft.whole].every(validAmount)) error='金额填了负数或太多小数位。请填 0 或正数，最多两位小数。'
      else if (!/^\d+$/.test(numericText(draft.qty)) || !Number.isSafeInteger(qty) || (noTrade&&qty!==0) || (trade&&(qty<=0||qty%unit!==0))) {
        error='买卖数量跟选的做法对不上。等待或持有时填 0，买或卖时填 '+unit+' 的整数倍。'
      } else if (trade&&(!validAmount(draft.price)||(draft.side==='买'&&Number(numericText(draft.price))===0))) error='价格还没填对。请写最高买价或最低卖价，最高买价要大于 0。'
      else if (draft.side==='卖'&&qty>d.holding) error='手里有 '+d.holding+'，卖出的数量超过了手里能卖的。请改成能卖的数量。'
      else if (draft.side==='买'&&plannedLoss()>Number(numericText(draft.loss))) error='按这个数量和价格算，会亏 '+money(plannedLoss())+'，超过你愿意亏的金额。请减少数量，或重新看看价格条件。'
      else if (draft.side==='买'&&spend>Math.min(d.cash,Number(numericText(draft.budget)),Number(numericText(draft.whole)))+1e-7) {
        error='按最高买价算，连费用一共需要 '+money(spend)+'。这超过现金或你写的一个上限。请少买一些。'
      } else if (noTrade&&[draft.budget,draft.loss,draft.whole].some(v=>Number(numericText(v))!==0)) error='你选了持有或等待。请把支出和两个损失上限都填 0。'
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
