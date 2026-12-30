import {el,keepInView} from './dom.js'
import {fund,replay} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,input,message,panel,signed,swap,view} from './trial-five-demo-common.js'

const monthWeeks = [5,9,13]
const newRun = () => ({week:0,signed:false,fast:true,checked:{},entries:{},open:false,fault:'',trace:false})

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {same:false,share:newRun(),fund:newRun(),div:false,fee:false}
  const root = panel('逐周回放与三张月结')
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
    track.setAttribute('aria-label','已揭晓 '+r.week+' 周，共 13 周')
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
      el('span','','本人收盘 '+cashText(d.same?row.basePrice:row.price)+'，基准收盘 '+cashText(row.basePrice)))
    if (row.dividend) body.append(el('span','','净分配入账 '+cashText(row.dividend)))
    if (row.fee) body.append(el('span','','费用 '+cashText(row.fee)))
    if (row.unsettled) body.append(el('span','','卖款待收 '+cashText(row.unsettled)+'，只计入总值一次'))
    return body
  }

  function signedNext() {
    const r=run()
    const w=r.week
    if (!w) return d.same?'按同样条件买宽基':'最高 20，尝试买 200 股'
    if (d.same||w<9) return '按原计划持有'
    if (w===9) return '退出线已到，下周按收盘尝试卖出 200 股'
    return '继续等，数量 0'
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
    const amount = (cents) => Math.round(cents*100)
    const entry = r.entries[w] ??= {step:0,values:['','',''],done:false}
    const body = view('第 '+monthNo+' 张月结 · 第 '+w+' 周',
      '从前账顺着流水算，再用现金和持有倒算。两个结果对不上，就回原周。')
    body.append(rail())
    const trail = el('details','s5d-signed')
    trail.open = Boolean(entry.trail)
    trail.addEventListener('toggle',()=>{entry.trail=trail.open;ctx.save()})
    trail.append(el('summary','','翻本月原始流水'))
    for(let n=start+1;n<=w;n++) trail.append(line(n))
    const buy = all.slice(start,w).find(x=>x.action==='买入')
    const sale = all.slice(start,w).find(x=>x.action==='卖出')
    const fee = all.slice(start,w).reduce((sum,x)=>sum+x.fee,0)
    const dividends = all.slice(start,w).reduce((sum,x)=>sum+x.dividend,0)
    const moves = [fact('上期现金',cashText(previous?.cash??10002)),
      fact('买款',buy?cashText(buy.qty*(d.same?buy.basePrice:buy.price)):cashText(0)),
      fact('卖款',sale?cashText((all[sale.week-2]?.qty??0)*sale.price):cashText(0)),
      fact('净分配入账',cashText(dividends)),fact('费用',cashText(fee))]
    if (signal) {
      const diff = sums.cash-row.cash
      body.append(message('试填的现金 '+cashText(sums.cash)+'，比逐周复算少 '+cashText(-diff)+'。',true))
      if (!r.trace) body.append(actions(action('replay-find-difference','顺着差额回原周',()=>{r.trace=true;persist()},true)))
      else {
        body.append(line(signal),el('p','','第 '+signal+' 周先出现差额。'+(r.fault==='div'?'漏加了分配。':'同一笔卖出费用扣了两遍。')))
        body.append(actions(action('replay-repair','更正这一行',()=>{
          if(r.fault==='div')d.div=true
          if(r.fault==='fee')d.fee=true
          r.fault='';r.trace=false;persist()
        },true)))
      }
      return body
    }
    if (!entry.done) {
      const labels = ['月末现金（'+ctx.unit+'）','月末持有（'+(d.same?'份':'股')+'）','基准总值（'+ctx.unit+'）']
      const checks = [sums.cash,sums.qty,sums.benchmark]
      const step = entry.step
      if (step===0) body.append(facts(...moves),el('p','s5d-note','现金＝上期现金＋卖款＋到账净分配−买款−费用。金额四舍五入到分。已经计入的待收卖款别再加。'))
      if (step===1) body.append(facts(fact('上期持有',fmt(previous?.qty??0)),fact('买入',fmt(buy?.qty??0)),
        fact('卖出',fmt(sale?(all[sale.week-2]?.qty??0):0))),el('p','s5d-note','持有数量＝上期持有＋买入−卖出。'))
      if (step===2) body.append(facts(fact('基准持有',fmt(baseQty)+' 份'),fact('每份收盘',cashText(row.basePrice)),fact('现金与应收',cashText(0))),
        el('p','s5d-note','基准总值＝持有份数 × 本周收盘。本题基准没有现金和应收款。金额算到分。'))
      const warning = message('',true)
      const check = ()=>{
        if (!/^\d+(?:\.\d{1,2})?$/.test(entry.values[step].trim())||amount(Number(entry.values[step]))!==amount(checks[step])) {
          warning.textContent=step===0?'现金对不上。从上期余额加卖款和实收分配，再减买款与费用。':
            step===1?'数量对不上。查本月买了几股或份、卖了几股或份，再和上期数量合起来。':'基准总值对不上。用本周基准收盘乘份数，核一下单位。'
          warning.hidden=false
          keepInView(warning)
          return
        }
        if(step===2){entry.done=true;r.checked[w]=true}
        else entry.step+=1
        persist()
      }
      const control = input('month-value',entry.values[step],value=>{entry.values[step]=value;warning.hidden=true;ctx.save()},true)
      const form = el('form')
      form.addEventListener('submit',event=>{event.preventDefault();check()})
      form.append(field(labels[step],control),actions(action('replay-check','核对'+labels[step].split('（')[0],()=>form.requestSubmit(),true)),warning)
      body.append(form,trail)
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
    body.append(facts(fact('现金＋持有×收盘',cashText(fromAssets)),fact('逐周加减所得',cashText(roll)),
      fact('基准',cashText(row.benchmark)),fact('本人减基准',signed(row.diff)+' '+ctx.unit)))
    body.append(el('p','s5d-note','逐周复算用前周持有 × 价差＋本周确认的净分配−本周费用。本例没有拆股或未收分红。'))
    if (w===9&&!d.same) body.append(message('收盘到 18，下一周才尝试卖出。这周仍持 200 股。'))
    if (w===13) body.append(message('相对起点，本人 '+(row.rate>0?'+':'')+row.rate.toFixed(2)+'%，基准 '+(row.baseRate>0?'+':'')+row.baseRate.toFixed(2)+'%。'))
    body.append(trail)
    const faults = []
    if(!d.same&&w===9)faults.push(action('replay-drop-dividend','试漏第 6 周分配',()=>{r.fault='div';persist()}))
    if(!d.same&&w===13)faults.push(action('replay-double-fee','试重复扣第 10 周费用',()=>{r.fault='fee';persist()}))
    const returnToWeek = action('replay-close-month',d.reviewNine?'回最后一周':w===13?'回放到末页':'合好月结，回到周检',()=>{r.open=false;d.reviewNine=false;persist()},true)
    body.append(actions(...faults,returnToWeek))
    return body
  }

  function render() {
    const r = run()
    const w = r.week
    if (d.reviewNine && !d.same) return fold(9)
    if (r.open) return fold(w)
    const body = view(w?'第 '+w+' 周 · '+(w===13?'最后一次周检':'模拟周检'):'按原单开始回放',
      w?'只显示已经核过的周。':'从两本各 10,002 '+ctx.unit+' 出发。先签一张示范单，再揭下一周。')
    body.append(rail())
    if (w) body.append(line(w))
    if (monthWeeks.includes(w)&&!r.checked[w]) {
      body.append(actions(action('replay-month','打开第 '+(monthWeeks.indexOf(w)+1)+' 张月结',()=>{r.open=true;persist()},true)))
      return body
    }
    if (w===13) {
      body.append(el('p','s5d-big',signed(rows()[12].diff)+' '+ctx.unit),
        el('p','s5d-note','三张月结都已核过。上面的差额是本人总值减基准总值。'))
      const open = action('replay-month','查看最后一张月结',()=>{r.open=true;persist()})
      const other = action('replay-same',d.same?'回到股票与基准':'换成同一只基金的两本账',()=>{d.same=!d.same;persist()})
      const restart = action('replay-reset','重新逐周回放',()=>{
        const reset=newRun()
        reset.fast=false
        if(d.same)d.fund=reset
        else d.share=reset
        persist()
      })
      const controls=[open,other,restart]
      if (!d.same && d.div && d.fee) controls.push(action('finish-three','完成月结练习',()=>finish(ctx),true))
      if (!d.same && !d.div) controls.push(action('replay-review-nine','回查第 9 周漏记',()=>{d.reviewNine=true;persist()}))
      body.append(actions(...controls))
      return body
    }
    body.append(el('p','s5d-note','下一张单 · '+signedNext()))
    const controls = []
    if (monthWeeks.includes(w)) controls.push(action('replay-month','再看这张月结',()=>{r.open=true;persist()}))
    if (!r.signed) controls.push(action('replay-sign','按这行签下一周',()=>{r.signed=true;persist()},true))
    else {
      controls.push(action('replay-week','揭第 '+(w+1)+' 周',()=>{r.week+=1;r.signed=false;persist()},true))
      if (w>0&&r.fast&&w!==9) {
        const target=monthWeeks.find(n=>n>w)
        if(target>w+1) controls.push(action('replay-fast','按原计划逐周签到第 '+target+' 周',()=>{r.week=target;r.signed=false;persist()}))
      }
    }
    if(!w) controls.push(action('replay-same',d.same?'回到股票与基准':'换成同一只基金的两本账',()=>{d.same=!d.same;persist()}))
    body.append(actions(...controls))
    return body
  }

  host.append(render())
  return root
}
