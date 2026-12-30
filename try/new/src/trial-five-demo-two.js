import {el,keepInView} from './dom.js'
import {demoBuy,fund} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,input,message,panel,swap,view} from './trial-five-demo-common.js'

const paths = [
  {label:'收盘 19 · 低于上限',close:19},
  {label:'收盘 20 · 正好相等',close:20},
  {label:'收盘 21 · 高过上限',close:21},
  {label:'停牌 · 等待复核',close:null}
]
const empty = () => ({basis:'',date:'',price:''})

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {case:0,stage:'share',cases:{},fund:{copies:[empty(),empty()]},wrong:false,same:false}
  const local = ctx.market==='A' ? '当地交易日' : '美东当地日期'
  const closeName = ctx.market==='A' ? '日线 · 收盘' : '常规时段 · Close / Last'
  const root = panel('抄两张价格回单')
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
    body.append(el('p','s5d-note','模拟交易所 · 第 1 周周五 · '+local),
      facts(fact('代码',base?'模拟宽基':'模拟股'),fact(closeName,close===null?'停牌，无收盘':money(close)),
      fact(base||ctx.market==='A'?'指数栏':'其他时段',base||ctx.market==='A'?'指数点数 1,000 点':'盘后 21 '+ctx.unit)))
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
    const body = view((base?'基准':'本人')+' · '+(second?'对照原行':'抄第一遍'),base?
      '基准是一只模拟的宽基指数基金。抄每份的收盘，保留来源。' :
      '第 0 周签买 200 股，查第 1 周周五收盘。最高 20 '+ctx.unit+'，含费最多 4,006 '+ctx.unit+'。')
    body.append(sourceSheet(base))
    const warning = message('',true)
    const changed = (key,value) => {copy[key]=value;warning.hidden=true;ctx.save()}
    const form = el('form')
    const fields = el('div','s5d-fields')
    const date = choose('quote-date',copy.date,['第 1 周周五','第 1 周周四'],v=>changed('date',v))
    const kind = choose('quote-basis',copy.basis,['普通未调价收盘','指数点数','其他时段','停牌，无收盘'],v=>changed('basis',v))
    const price = input('quote-price',copy.price,v=>changed('price',v),true)
    fields.append(field('交易日',date),field('抄价口径',kind))
    if (!lost) fields.append(field('每'+(base?'份':'股')+'报价（'+ctx.unit+'）',price))
    const next = action('quote-verify',second?'核对两次输入':'对照原行',()=>form.requestSubmit(),true)
    const wrong = action('quote-wrong','试抄容易看错的一栏',()=>{
      copy.date='第 1 周周五'
      copy.basis=base||ctx.market==='A'?'指数点数':'其他时段'
      copy.price=copy.basis==='指数点数'?'1000':'21'
      persist()
    })
    const retry = action('quote-recopy','回到第一遍',()=>{row.second=false;row.ok=false;persist()})
    form.append(fields,actions(next,...(lost ? [] : [wrong]),...(second ? [retry] : [])),warning)
    form.addEventListener('submit',event=>{
      event.preventDefault()
      let error = ''
      if (copy.basis==='指数点数'||copy.basis==='其他时段') {
        error=copy.basis==='指数点数'?'这是指数点数。回原行找'+(base?'每份基金':'每股')+'的普通收盘。':'这行在约定时段之外。回原行找普通交易时段的收盘。'
        d.wrong=true;ctx.save()
      } else if (copy.date!=='第 1 周周五'||copy.basis!==basis) error='核交易日和口径。周五普通收盘才进价栏。停牌须如实记。'
      else if (!lost&&(!/^\d+(?:\.\d+)?$/.test(copy.price.trim())||Number(copy.price)!==expected)) {
        error='价格待核。请按原行抄每'+(base?'份':'股')+'价格，缺价不要填 0。'
      }
      if (error) {
        warning.textContent=error;warning.hidden=false
        keepInView(warning)
        return
      }
      if (!second) {row.second=true;persist();return}
      const first=row.copies[0]
      if (first.date!==copy.date||first.basis!==copy.basis||(!lost&&Number(first.price)!==Number(copy.price))) {
        warning.textContent='两遍的日期、口径或价格有差异，请回到原行。'
        warning.hidden=false
        return
      }
      row.ok=true
      row.copiedAt=new Date().toISOString()
      d.stage=base||d.fund.ok?'result':'fund'
      persist()
    })
    body.append(form,el('p','s5d-note','课堂按示范原行核数字。本人练习需自己核来源，网站只核对两遍输入。'))
    return body
  }

  /** @param {boolean} base @param {number|null} close @param {number} qty @param {number} cash @param {boolean} [pending] */
  function receipt(base,close,qty,cash,pending=false) {
    const state = base||d.same?d.fund:active()
    const ticket = el('section','s5d-ticket')
    const title = base?'基准回单':'本人回单'
    const denom = base||d.same?'份':'股'
    const fee = base||d.same?2:6
    ticket.append(el('h4','',title),el('p','s5d-note','第 1 周周五 · '+local+' · 模拟交易所'),
      facts(fact('代码',base||d.same?'模拟宽基':'模拟股'),fact(closeName,close===null?'停牌，无收盘':money(close)),
      fact('抄录时点',new Date(state.copiedAt).toLocaleString('zh-CN'))))
    ticket.append(el('p','s5d-note',pending?'模型推算 · 起点待核':'模型推算'),el('p','s5d-big',fmt(qty)+' '+denom),
      facts(fact('模拟费用',money(qty?fee:0)),fact('所余现金',money(cash))))
    return ticket
  }

  function results() {
    const close = scenario().close
    const bench = fund(10002,10,2)
    const buy = d.same ? bench : demoBuy(close??0,close!==null)
    const price = d.same ? 10 : close
    const pending = price===null
    const body = view('一张抄价，两种账','抄来的价和按这价计算的模拟回单分开。真实买卖还要看当时有没人接单。')
    const sheets = el('div','s5d-tickets')
    sheets.append(receipt(false,price,buy.qty,buy.cash,pending),
      receipt(true,10,pending?0:bench.qty,pending?10002:bench.cash,pending))
    const readout = pending ? '本人停牌，首个共同起点待核。两本都暂不记成交，保留 10,002，各自在下一个事先约好的共同核价日开始。' :
      d.same ? '同一只基金，两本各从 10,002 起算。每本扣 2 后买 1,000 份，余 0。' :
      buy.qty ? '收盘 '+money(price)+'，符合上限。10,002 −（200 × '+fmt(price)+' ＋ 6）＝ '+money(buy.cash)+'。' :
      '收盘 '+money(price)+'，高过 20 '+ctx.unit+'。本周记 0 股，现金仍是 '+money(buy.cash)+'。'
    body.append(sheets,message(readout))
    if (!pending) {
      const calc = el('details')
      calc.append(el('summary','','基准的份数怎么算？'),
        el('p','','两本各有 10,002 '+ctx.unit+'。基准按每份 10 买入，100 份一批。先扣买费 2，用剩余的钱除以每批价款，舍去小数。'),
        el('p','s5d-note','（10,002 − 2）÷（10 × 100）＝ 10 批，共 1,000 份，余 0。若买不起一批，就留现金，不扣费。'))
      body.append(calc)
    }
    const next = paths.findIndex((_,index)=>!d.cases[index]?.ok)
    body.append(field('换一张模拟行情',choose('quote-case',scenario().label,paths.map(p=>p.label),label=>{
      const index=paths.findIndex(p=>p.label===label)
      if(index<0)return
      d.case=index;d.same=false;d.stage=active().ok?'result':'share';persist()
    })))
    body.append(actions(
      ...(next<0 ? [] : [action('quote-next','再试'+paths[next].label.split(' · ')[1],()=>{d.case=next;d.same=false;d.stage='share';persist()})]),
      action('quote-same',d.same?'回到股票与基准':'两本都用同一只基金',()=>{d.same=!d.same;persist()}),
      ...(next<0&&d.wrong ? [action('finish-two','完成回单练习',()=>finish(ctx),true)] : []),
      ...(!d.wrong ? [action('quote-test-wrong','回基准试抄一次指数点数',()=>{d.stage='fund';persist()})] : [])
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
