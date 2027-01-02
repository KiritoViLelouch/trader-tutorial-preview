import {el,keepInView} from './dom.js'
import {demoBuy,fund} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,input,message,numericText,panel,swap,view} from './trial-five-demo-common.js'

const paths = [
  {label:'收盘 19，比最高买价低',close:19},
  {label:'收盘 20，正好等于最高买价',close:20},
  {label:'收盘 21，比最高买价高',close:21},
  {label:'停牌，看不到收盘价',close:null}
]
const empty = () => ({basis:'',date:'',price:''})

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {case:0,stage:'share',cases:{},fund:{copies:[empty(),empty()]},wrong:false,same:false}
  const local = ctx.market==='A' ? '当地交易日' : '美东当地日期'
  const closeName = ctx.market==='A' ? '日线里的收盘价' : '常规交易时段的 Close / Last'
  const root = panel('把两个收盘价各抄两次')
  const host = el('div')
  root.append(host)
  const money = n => fmt(n)+' '+ctx.unit
  const persist = () => {ctx.save();swap(host,render())}
  const active = () => d.cases[d.case] ??= {copies:[empty(),empty()]}
  const scenario = () => paths[d.case]

  /** @param {string} key @param {string} value @param {string[]} entries @param {(value:string)=>void} commit */
  function choose(key,value,entries,commit) {
    const select = el('select')
    select.dataset.s5dField = key
    for (const option of ['请选择',...entries]) {
      const row = el('option','',option)
      row.value = option=== '请选择' ? '' : option
      select.append(row)
    }
    select.value=value
    select.addEventListener('change',()=>commit(select.value))
    return select
  }

  /** @param {boolean} base */
  function sourceSheet(base) {
    const body = el('div','s5d-source')
    const close = base ? 10 : scenario().close
    body.append(el('p','s5d-note','模拟交易所，第 1 周周五，'+local),
      facts(fact('代码',base?'模拟宽基':'模拟股'),fact(closeName,close===null?'停牌，无收盘':money(close)),
      fact(base||ctx.market==='A'?'指数点数那一栏':'其他交易时段',base||ctx.market==='A'?'指数点数 1,000 点':'盘后 21 '+ctx.unit)))
    return body
  }

  /** @param {boolean} base */
  function copyStage(base) {
    const row = base ? d.fund : active()
    const second = Boolean(row.second)
    const index = second ? 1 : 0
    const copy = row.copies[index]
    const lost = !base&&scenario().close===null
    const expected = base ? 10 : scenario().close
    const basis = lost?'停牌，无收盘':'普通未调价收盘'
    const body = view((base?'只买基金的账':'你的账')+'，'+(second?'再抄一次':'第一次抄收盘价'),base?
      '另一本账只买一只模拟宽基基金。从上面抄每份的收盘价。' :
      '你上周写好了一张买 200 股的单子。最高买价是 20 '+ctx.unit+'，算上费用最多付 4,006 '+ctx.unit+'。这次要查第 1 周周五的收盘价。')
    body.append(sourceSheet(base))
    const warning = message('',true)
    const changed = (key,value) => {copy[key]=value;warning.hidden=true;ctx.save()}
    const form = el('form')
    const fields = el('div','s5d-fields')
    const date = choose('quote-date',copy.date,['第 1 周周五','第 1 周周四'],v=>changed('date',v))
    const kind = choose('quote-basis',copy.basis,['普通未调价收盘','指数点数','其他时段','停牌，无收盘'],v=>changed('basis',v))
    const price = input('quote-price',copy.price,v=>changed('price',v),true)
    fields.append(field('那一天开市的日期',date),field('你抄的是哪一栏？',kind))
    if (!lost) fields.append(field('每'+(base?'份':'股')+'的收盘价（'+ctx.unit+'）',price))
    const next = action('quote-verify',second?'比较两次抄的内容':'再抄一次收盘价',()=>form.requestSubmit(),true)
    const wrong = action('quote-wrong','试着抄旁边那一栏',()=>{
      copy.date='第 1 周周五'
      copy.basis=base||ctx.market==='A'?'指数点数':'其他时段'
      copy.price=copy.basis==='指数点数'?'1000':'21'
      persist()
    })
    const retry = action('quote-recopy','改第一次填的内容',()=>{row.second=false;row.ok=false;persist()})
    form.append(fields,actions(next,...(lost ? [] : [wrong]),...(second ? [retry] : [])),warning)
    form.addEventListener('submit',event=>{
      event.preventDefault()
      let error = ''
      if (copy.basis==='指数点数'||copy.basis==='其他时段') {
        error=copy.basis==='指数点数'?'你抄了指数点数。请换成上面'+(base?'每份基金':'每股')+'的普通收盘价。':'你抄了其他时段的价格。请换成上面常规交易时段的收盘价。'
        d.wrong=true;ctx.save()
      } else if (second && row.copies[0].date !== copy.date) {
        error='两次填的日期不一样。请看上面那行的交易日，再改第二次填的日期。'
      } else if (second && row.copies[0].basis !== copy.basis) {
        error='两次选的栏目不一样。请看上面的收盘价在哪一栏，再改第二次的选择。'
      } else if (second && !lost && numericText(copy.price) && Number(numericText(row.copies[0].price)) !== Number(numericText(copy.price))) {
        error='两次填的收盘价不一样。请对照上面的报价，改第二次填的价格。要改第一次，就点“改第一次填的内容”。'
      } else if (copy.date!=='第 1 周周五'||copy.basis!==basis) error='日期或栏目没选对。日期选第 1 周周五，栏目按上面显示的内容选。停牌时选“停牌，无收盘”。'
      else if (!lost&&(!/^\d+(?:\.\d+)?$/.test(numericText(copy.price))||Number(numericText(copy.price))!==expected)) {
        error='价格还没抄对。请看上面每'+(base?'份':'股')+'的收盘价，改好以后再核对。'
      }
      if (error) {
        warning.textContent=error;warning.hidden=false
        keepInView(warning)
        return
      }
      if (!second) {row.second=true;persist();return}
      row.ok=true
      row.copiedAt=new Date().toISOString()
      d.stage=base||d.fund.ok?'result':'fund'
      persist()
    })
    body.append(form,el('p','s5d-note','这里能对照上面的模拟报价。以后记自己的账时，页面会比对你填的两次价格，来源要自己确认。'))
    return body
  }

  /** @param {boolean} base @param {number|null} close @param {number} qty @param {number} cash @param {boolean} [pending] */
  function receipt(base,close,qty,cash,pending=false) {
    const state = base||d.same?d.fund:active()
    const ticket = el('section','s5d-ticket')
    const title = base?'只买基金的回单':'你的回单'
    const denom = base||d.same?'份':'股'
    const fee = base||d.same?2:6
    ticket.append(el('h4','',title),el('p','s5d-note','第 1 周周五 · '+local+' · 模拟交易所'),
      facts(fact('代码',base||d.same?'模拟宽基':'模拟股'),fact(closeName,close===null?'停牌，无收盘':money(close)),
      fact('记下报价的时间',new Date(state.copiedAt).toLocaleString('zh-CN'))))
    ticket.append(el('p','s5d-note',pending?'模拟结果，先等两本账都能开始':'模拟成交结果'),el('p','s5d-big',fmt(qty)+' '+denom),
      facts(fact('模拟费用',money(qty?fee:0)),fact('还剩多少钱',money(cash))))
    return ticket
  }

  function results() {
    const close = scenario().close
    const bench = fund(10002,10,2)
    const buy = d.same ? bench : demoBuy(close??0,close!==null)
    const price = d.same ? 10 : close
    const pending = price===null
    const body = view('看看两个账分别买到多少','上面保留了你抄的收盘价。下面用那个价算模拟成交。真的下单时，还要看当时有没有人接单。')
    const sheets = el('div','s5d-tickets')
    sheets.append(receipt(false,price,buy.qty,buy.cash,pending),
      receipt(true,10,pending?0:bench.qty,pending?10002:bench.cash,pending))
    const readout = pending ? '你选的股票停牌了。两本账都先留下 10,002，等下一个事先约好的日子，两样都能查到价格、也能交易，再一起开始。' :
      d.same ? '两本账都只买那只基金。各有 10,002，扣 2 的费用之后都买到 1,000 份，剩下 0。' :
      buy.qty ? '收盘 '+money(price)+'，没超过最高买价，所以买到 200 股。10,002 −（200 × '+fmt(price)+' ＋ 6）＝ '+money(buy.cash)+'。' :
      '收盘 '+money(price)+'，高过 20 '+ctx.unit+'。本周一股都没买到，现金还是 '+money(buy.cash)+'。'
    body.append(sheets,message(readout))
    if (!pending) {
      const calc = el('details')
      calc.append(el('summary','','只买基金的账，买了多少份？'),
        el('p','','两本账各有 10,002 '+ctx.unit+'。基金一份 10，100 份一批。先扣 2 的费用，再看剩下的钱够买几整批。'),
        el('p','s5d-note','（10,002 − 2）÷（10 × 100）＝ 10 批，共 1,000 份，剩下 0。买不起一批时，现金全留下，费用也不扣。'))
      body.append(calc)
    }
    const next = paths.findIndex((_,index)=>!d.cases[index]?.ok)
    body.append(field('换一个收盘结果',choose('quote-case',scenario().label,paths.map(p=>p.label),label=>{
      const index=paths.findIndex(p=>p.label===label)
      if(index<0)return
      d.case=index;d.same=false;d.stage=active().ok?'result':'share';persist()
    })))
    body.append(actions(
      ...(next<0 ? [] : [action('quote-next','接着试：'+paths[next].label,()=>{d.case=next;d.same=false;d.stage='share';persist()})]),
      action('quote-same',d.same?'回到股票和基金两本账':'试试两本账都只买基金',()=>{d.same=!d.same;persist()}),
      ...(next<0&&d.wrong ? [action('finish-two','完成回单练习',()=>finish(ctx),true)] : []),
      ...(!d.wrong ? [action('quote-test-wrong','回基金的报价试抄指数点数',()=>{d.stage='fund';persist()})] : [])
    ))
    return body
  }

  function render() {
    if (d.stage==='result') return results()
    return copyStage(d.stage==='fund')
  }
  host.append(render())
  return root
}
