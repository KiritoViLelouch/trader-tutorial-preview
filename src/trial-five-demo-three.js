import {el} from './dom.js'
import {fund,replay} from './trial-five-math.js'
import {action,actions,fact,facts,finish,fmt,message,panel,signed,swap,view} from './trial-five-demo-common.js'

const monthWeeks = [5,9,13]
const newRun = () => ({week:0,signed:false,fast:true,checked:{},entries:{},open:false,fault:'',trace:false})

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {same:false,share:newRun(),fund:newRun(),div:false,fee:false}
  const root = panel('一周一周看，再对三次月底的账')
  const host = el('div')
  root.append(host)
  const cashText = n => fmt(n)+' '+ctx.unit
  const rows = () => replay(d.same)
  const run = () => d.same?d.fund:d.share
  const persist = () => {ctx.save();swap(host,render())}
  const baseQty = fund(10002,10,2).qty

  function rail() {
    const track = el('div','s5d-week-track')
    const r = run()
    track.setAttribute('aria-label','已经看过 '+r.week+' 周，一共 13 周')
    for (let week=1;week<=13;week++) {
      const stop = el('span','',monthWeeks.includes(week) ? String(week) : '')
      stop.toggleAttribute('data-seen',week<=r.week)
      stop.toggleAttribute('data-stop',monthWeeks.includes(week))
      stop.toggleAttribute('data-now',week===r.week)
      stop.setAttribute('aria-hidden','true')
      track.append(stop)
    }
    return track
  }

  /** @param {number} w */
  function line(w) {
    const row = rows()[w-1]
    const body = el('div','s5d-week-line')
    body.append(el('strong','','第 '+w+' 周 · '+row.action),
      el('span','','你跟踪的收盘价 '+cashText(d.same?row.basePrice:row.price)+'，对照基金的收盘价 '+cashText(row.basePrice)))
    if (row.dividend) body.append(el('span','','扣过税、实际收到的分红 '+cashText(row.dividend)))
    if (row.fee) body.append(el('span','','费用 '+cashText(row.fee)))
    if (row.unsettled) body.append(el('span','','卖款 '+cashText(row.unsettled)+' 还没到账，总值里已经算了一次。'))
    return body
  }

  function signedNext() {
    const r=run()
    const w=r.week
    if (!w) return d.same?'两本账按同样条件买宽基基金':'最高买价 20，试着买 200 股'
    if (d.same||w<9) return '按上次写好的计划继续持有'
    if (w===9) return '收盘到了写好的卖出价。下周按收盘价试着卖出 200 股。'
    return '继续等，买卖数量记成 0。'
  }

  /** @param {number} w */
  function fold(w) {
    const all = rows()
    const r = run()
    const row = all[w-1]
    const mi = monthWeeks.indexOf(w)
    const start = mi===0?0:monthWeeks[mi-1]
    const previous = all[start-1]
    const signal = r.fault==='div'?6:r.fault==='fee'?10:0
    const faultValue = r.fault==='div'?20:r.fault==='fee'?6:0
    const sums = {cash:row.cash-faultValue,qty:row.qty,benchmark:row.benchmark}
    const endPx = d.same?row.basePrice:row.price
    const monthNo = mi+1
    const entry = r.entries[w] ??= {step:0,done:false}
    const body = view('第 '+monthNo+' 个月的账，在第 '+w+' 周对',
      '从上个月的账往下算，再用现在的现金和持有数量算一次。如果两个数不同，就回到出错的那一周。')
    body.append(rail())
    const trail = el('details','s5d-signed')
    trail.open = Boolean(entry.trail)
    trail.addEventListener('toggle',()=>{entry.trail=trail.open;ctx.save()})
    trail.append(el('summary','','看这个月每周的钱是怎么变的'))
    for(let n=start+1;n<=w;n++) trail.append(line(n))
    const buy = all.slice(start,w).find(x=>x.action==='买入')
    const sale = all.slice(start,w).find(x=>x.action==='卖出')
    const fee = all.slice(start,w).reduce((sum,x)=>sum+x.fee,0)
    const dividends = all.slice(start,w).reduce((sum,x)=>sum+x.dividend,0)
    const moves = [fact('上次剩下的现金',cashText(previous?.cash??10002)),
      fact('买东西花了多少',buy?cashText(buy.qty*(d.same?buy.basePrice:buy.price)):cashText(0)),
      fact('卖东西收回多少',sale?cashText((all[sale.week-2]?.qty??0)*sale.price):cashText(0)),
      fact('扣过税、实际收到的分红',cashText(dividends)),fact('费用',cashText(fee))]
    if (signal) {
      const diff = sums.cash-row.cash
      body.append(message('这张账把现金记成 '+cashText(sums.cash)+'，比从每周记录算出来的少 '+cashText(-diff)+'。点下面的按钮找出先差在哪一周。',true))
      if (!r.trace) body.append(actions(action('replay-find-difference','找出差额从哪一周开始',()=>{r.trace=true;persist()},true)))
      else {
        body.append(line(signal),el('p','','第 '+signal+' 周的记录先对不上。'+(r.fault==='div'?'那周收到的分红忘了加进去。':'同一笔卖出费用扣了两次。')))
        body.append(actions(action('replay-repair','更正这周，再看月底结果',()=>{
          if(r.fault==='div')d.div=true
          if(r.fault==='fee')d.fee=true
          r.fault='';r.trace=false;persist()
        },true)))
      }
      return body
    }
    if (!entry.done) {
      const step = entry.step
      const quantity = d.same?'份':'股'
      const sold = sale?(all[sale.week-2]?.qty??0):0
      if (step===0) {
        body.append(facts(...moves),el('p','s5d-big',cashText(sums.cash)),
          el('p','s5d-note','用上次剩下的现金加上卖款和到账的分红，再减去买入花的钱和费用。上面是算到分的结果。'))
      }
      if (step===1) {
        body.append(facts(fact('上次持有',fmt(previous?.qty??0)+' '+quantity),
          fact('本月买入',fmt(buy?.qty??0)+' '+quantity),fact('本月卖出',fmt(sold)+' '+quantity)),
          el('p','s5d-big',fmt(sums.qty)+' '+quantity),
          el('p','s5d-note','用上次持有的数量加上买入的，再减去卖出的。'))
      }
      if (step===2) {
        body.append(facts(fact('基金持有',fmt(baseQty)+' 份'),fact('每份收盘价',cashText(row.basePrice)),
          fact('余下现金和还没到账的钱',cashText(0))),el('p','s5d-big',cashText(sums.benchmark)),
          el('p','s5d-note','拿基金的份数乘这周的收盘价。这本账没有余下的现金，也没有还没到账的钱。'))
      }
      const labels = ['接着看还持有多少','接着算只买基金的账','比较两本账的总值']
      const check = ()=>{
        if(step===2){entry.done=true;r.checked[w]=true}
        else entry.step+=1
        persist()
      }
      body.append(actions(action('replay-check',labels[step],check,true)),trail)
      return body
    }
    let roll = previous?.total??10002
    for (let n=start+1;n<=w;n++) {
      const before=all[n-2]
      const after=all[n-1]
      const change=before ? before.qty*((d.same?after.basePrice:after.price)-(d.same?before.basePrice:before.price)) : 0
      roll = Math.round((roll+change+after.dividend-after.fee)*100)/100
    }
    const fromAssets = Math.round((row.cash+row.qty*endPx)*100)/100
    body.append(facts(fact('用现金和持有量来算',cashText(fromAssets)),fact('从每周记录往前算',cashText(roll)),
      fact('只买基金的账',cashText(row.benchmark)),fact('你的账比只买基金的多或少多少',signed(row.diff)+' '+ctx.unit)))
    body.append(el('p','s5d-note','用上周持有的数量乘价格的变化，加上这周收到的分红，再减费用。本例没有拆股，也没有未到账的分红。'))
    if (w===9&&!d.same) body.append(message('这周收盘到 18，你还持有 200 股。要等下一周才按单子试着卖。'))
    if (w===13) body.append(message('和开始时比，你的账变化了 '+(row.rate>0?'+':'')+row.rate.toFixed(2)+'%，只买基金的账变化了 '+(row.baseRate>0?'+':'')+row.baseRate.toFixed(2)+'%。'))
    body.append(trail)
    const faults = []
    if(!d.same&&w===9)faults.push(action('replay-drop-dividend','试试少记第 6 周的分红',()=>{r.fault='div';persist()}))
    if(!d.same&&w===13)faults.push(action('replay-double-fee','试试把第 10 周的费用扣两次',()=>{r.fault='fee';persist()}))
    const returnToWeek = action('replay-close-month',d.reviewNine?'回第 13 周':w===13?'看完三个月的总结果':'对完这个月底，回到本周',()=>{r.open=false;d.reviewNine=false;persist()},true)
    body.append(actions(...faults,returnToWeek))
    return body
  }

  function render() {
    const r = run()
    const w = r.week
    if (d.reviewNine && !d.same) return fold(9)
    if (r.open) return fold(w)
    const body = view(w?'第 '+w+' 周 · '+(w===13?'最后一周看账':'看账'):'按写好的单子开始看账',
      w?'每翻到一周，再看那周的收盘价和账单。':'两本账各从 10,002 '+ctx.unit+' 开始。先写好示范单，再看下一周发生了什么。')
    body.append(rail())
    if (w) body.append(line(w))
    if (monthWeeks.includes(w)&&!r.checked[w]) {
      body.append(actions(action('replay-month','打开第 '+(monthWeeks.indexOf(w)+1)+' 个月的账',()=>{r.open=true;persist()},true)))
      return body
    }
    if (w===13) {
      body.append(el('p','s5d-big',signed(rows()[12].diff)+' '+ctx.unit),
        el('p','s5d-note','三个月的月底账都对过了。上面显示你的账比只买基金的账多了还是少了多少。'))
      const open = action('replay-month','查看最后一个月的账',()=>{r.open=true;persist()})
      const other = action('replay-same',d.same?'回到股票和基金的两本账':'换成两本都只买基金',()=>{d.same=!d.same;persist()})
      const restart = action('replay-reset','从第一周重新看账',()=>{
        const reset=newRun()
        reset.fast=false
        if(d.same)d.fund=reset
        else d.share=reset
        persist()
      })
      const controls=[open,other,restart]
      if (!d.same && d.div && d.fee) controls.push(action('finish-three','完成三个月的对账练习',()=>finish(ctx),true))
      if (!d.same && !d.div) controls.push(action('replay-review-nine','回第二个月查漏掉的分红',()=>{d.reviewNine=true;persist()}))
      body.append(actions(...controls))
      return body
    }
    body.append(el('p','s5d-note','下周打算这样做：'+signedNext()))
    const controls = []
    if (monthWeeks.includes(w)) controls.push(action('replay-month','再看这个月的账',()=>{r.open=true;persist()}))
    if (!r.signed) controls.push(action('replay-sign','照这个计划写好下周的单',()=>{r.signed=true;persist()},true))
    else {
      controls.push(action('replay-week','看第 '+(w+1)+' 周发生了什么',()=>{r.week+=1;r.signed=false;persist()},true))
      if (w>0&&r.fast&&w!==9) {
        const target=monthWeeks.find(n=>n>w)
        if(target>w+1) controls.push(action('replay-fast','照这个计划看到第'+target+' 周',()=>{r.week=target;r.signed=false;persist()}))
      }
    }
    if(!w) controls.push(action('replay-same',d.same?'回到股票和基金的两本账':'换成两本都只买基金',()=>{d.same=!d.same;persist()}))
    body.append(actions(...controls))
    return body
  }

  host.append(render())
  return root
}
