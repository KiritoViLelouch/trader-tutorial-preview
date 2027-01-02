import {el} from './dom.js'
import {action,experiment,switches,row} from './experiment.js'
import {calendar,feeTimeline,paydays,monthlyPrices,splitMoney,moveTen} from './timing-math.js'
import {feeChart,mealBoxes,balanceRows} from './time-visuals.js'
import {wholeUnits} from './basket-math.js'

function yearBook(state,save) {
  const initial = {year:0,rate:10,withdraw:null}
  return experiment(state,save,initial,null,(sample,change)=>{
    const {year,rate,withdraw} = sample
    const {rows,balance,drawer,total} = calendar(sample)
    const book = el('div','year-book')
    const caption = el('div','year-row')
    for (const title of ['第几年','年初有多少','利息','年底还剩多少']) caption.append(el('span','',title))
    book.append(caption)
    for (const item of rows) {
      const line = el('div','year-row')
      line.append(el('b','',String(item.year)),el('span','',String(item.opening)),
        el('span','',(withdraw && rate ? '取走 ' : '+') + item.interest),el('strong','',String(item.ending)))
      book.append(line)
    }
    if (!year) book.hidden = true
    const items = [
      switches('每年按多少算利息？',[10,0],rate,value=>change({rate:value}),n=>'每年 '+n+'%'),
      el('strong','year-heading','第 '+year+' 年，表里的钱都按元算'),book
    ]
    const deciding = year===1 && rate>0 && withdraw==null
    if (deciding) {
      items.push(row(
        action('keep','把 10 元利息留在账上',()=>change({withdraw:false},'year-next')),
        action('take','把 10 元利息取出来放进抽屉',()=>change({withdraw:true},'year-next'))))
    } else {
      if (year===1 && rate) items.push(el('p','note',withdraw ? '你每年都把利息取出来。下一年还是从 100 元开始算利息。' : '你每年都把利息留在账上。第二年从 110 元开始算利息。'))
      const controls = row()
      if (year<3) controls.append(action('year-next','过一年',()=>
        change({year:year+1},year===0 && rate && withdraw==null ? 'keep' : year===2 ? 'switch' : 'year-next'),true))
      if (year>=2 && rate) controls.append(action('switch',withdraw ? '换成每年都把利息留下' : '换成每年都把利息取出',()=>change({withdraw:!withdraw})))
      if (controls.childElementCount) items.push(controls)
    }
    const last = rows.at(-1)
    return {items,
      formula:last ? last.opening+' × '+rate+'% ＝ '+last.interest+' 元利息。\n'+
        (rate && withdraw ? '取出后，账上仍是 '+balance+' 元。' : last.opening+' ＋ '+last.interest+' ＝ '+balance+' 元。') : '',
      result:!year ? '你刚存进 100 元，抽屉里还没有钱。点「过一年」，看看能拿到多少利息。' : '过了 '+year+' 年，账上有 '+balance+' 元，抽屉里有 '+drawer+' 元，合计 '+total+' 元。'+
        (deciding ? '这 10 元利息要留在账上，还是取出来？选一次，以后每年都这样做。' :
          year===3 ? '这里只演示三年。想试每年按 10% 算、利息不取要多久才翻倍，去「工具」打开「复利计算器」。初始本金填 100，年增长率填 10，每年末追加填 0。调「年数」，看哪一年第一次超过 200 元。' : '')}
  },s=>s.year>=2)
}

function fees(state,save) {
  const initial = {year:0,equal:false,watchHigh:false}
  let chart
  const precision = el('details','fee-precision')
  // 第一次走到第 1 年才插入讲解，和首屏已有的回想、出处轮流展开。
  precision.setAttribute('name','lesson-note')
  precision.append(el('summary','','为什么自己减出来的数有时会差一分钱？'),el('p','note',
    '年费率是 1.5% 的账户，第一年要扣的钱是 105 × 1.5% ＝ 1.575 元，扣完还剩 103.425 元。两个账户相差 104.79 − 103.425 ＝ 1.365 元。余额和差额各自四舍五入到分，显示 103.43 元和 1.37 元。算下一年时，用的是四舍五入之前的数。'))
  return experiment(state,save,initial,null,({year,equal,watchHigh},change)=>{
    chart ??= feeChart(value=>change({year:value}))
    const series = feeTimeline(equal)
    chart.update(series,year)
    const point = series[year]
    const low = point.low.toFixed(2)
    const high = point.high.toFixed(2)
    const rate = equal ? '0.2%' : '1.5%'
    const years = switches('想看看第几年？',[0,1,10,20],year,value=>change({year:value}),n=>n===0 ? '起点' : '第 '+n+' 年')
    const mode = switches('两个账户收一样多的费用吗？',[false,true],equal,value=>change({equal:value}),v=>v?'同费率':'不同费率')
    const items = [chart.node,years,mode]
    if (!equal) items.push(switches('左上角要显示哪一个账户里的钱？',[false,true],watchHigh,value=>change({watchHigh:value}),
      v=>'左上角看年费率 '+(v?'1.5%':'0.2%')))
    const formula = year===1 ? '100 × 1.05 ＝ 105.00 元。\n'+
      (equal ? '两个账户都扣了 0.21 元。' : '按 0.2% 收费，扣了 0.21 元。按 1.5% 收费，扣了约 1.58 元。') :
      year ? '今年年底的钱 ＝ 去年年底的钱 × 1.05 ×（1 − 年费率）。' : ''
    if (year && !equal) items.push(precision)
    const result = !year ? '一开始，两个账户各有 100 元。' : '第 '+year+' 年结束，'+(equal ?
      '两个账户都按 0.2% 收费，各有 '+low+' 元，相差 0.00 元。' :
      '年费率 0.2% 的账户有 '+low+' 元，'+rate+' 的账户有 '+high+' 元，两边相差 '+point.gap.toFixed(2)+' 元。')
    return {items,formula,result}
  },s=>s.year>0)
}

function lunch(state,save) {
  return experiment(state,save,{price:10,wallet:120},null,({price,wallet},change)=>{
    const ticket = wholeUnits(wallet,price)
    const items = [
      el('strong','year-heading','一份午饭卖几元？'),
      switches('改一改午饭的价钱',[10,12,15,null],price,p=>change({price:p}),n=>n==null?'没标价':n+' 元'),
      mealBoxes(ticket?.count ?? null),
      switches('你带了多少钱买午饭？',[120,132,8],wallet,w=>change({wallet:w}),n=>'钱包里有 '+n+' 元')
    ]
    if (!ticket) return {items,result:'没标价，不能当作免费。先选上面的价钱再算。钱包里还是 '+wallet+' 元。'}
    const {count,change:left} = ticket
    return {items,
      formula:wallet+' ÷ '+price+'，能买 '+count+' 份完整的午饭。\n'+wallet+' − '+count+' × '+price+' ＝ '+left+' 元',
      result:'手里有 '+wallet+' 元，按每份 '+price+' 元能买 '+count+' 份午饭，还剩 '+left+' 元。'}
  },s=>s.price!=null && (s.price!==10 || s.wallet!==120))
}

function receipts(state,save) {
  const initial = {path:0,held:/** @type {boolean[]} */ ([]),compare:false}
  return experiment(state,save,initial,null,({path,held,compare},change)=>{
    const {income,receipts,shares,cash,total,upfront} = paydays({path,held})
    const last = receipts.at(-1)
    const items = [el('strong','bench-ticket','已发工资 '+held.length+' 次，一共发 3 次。你已经领了 '+income+' 元')]
    const book = el('div','pay-book')
    for (const r of receipts) {
      const line = el('div','pay-row')
      line.append(el('span','','第 '+r.month+' 月'),el('span','',r.price+' 元一份'),
        el('span','',r.bought?'买 '+r.bought+' 份':'留 20 元'),el('strong','','共 '+r.shares+' 份'))
      book.append(line)
    }
    if (last) items.push(book)
    const buttons = row()
    if (!upfront) buttons.append(action('pay','发薪',()=>change({held:[...held,false]},held.length===2 ? '每份价格（元）0' : 'pay'),true))
    if (last) {
      const keep = held.at(-1)
      buttons.append(action('save-pay',keep ? '改用这 20 元买基金' : '这笔留现金',
        ()=>change({held:[...held.slice(0,-1),!keep]})))
    }
    items.push(buttons)
    if (!last) return {items,result:'点「发薪」，领到 20 元就用它买基金。想把这笔钱留下来，就点「这笔留现金」。'}
    if (upfront) {
      const paths = switches('每份价格（元）',[0,1,2],path,p=>change({path:p}),p=>monthlyPrices[p].join(' → '))
      paths.classList.add('pay-paths')
      items.push(el('span','note','下面是三个月里每份基金的价格，单位是元。换一组价格，你每个月选买基金还是留现金，都照原来算。'),paths)
      items.push(action('compare-pay',compare?'收起两种买法的比较':'和第一天就拿 60 元全买的人比一比',()=>change({compare:!compare})))
      if (compare) {
        const pair = el('div','pay-pair')
        for (const plan of [{title:'每月领 20 元',shares,cash,total},{title:'第一天全买了',...upfront,cash:0}]) {
          const column = el('div')
          column.append(el('span','',plan.title),el('strong','',plan.total+' 元'),
            el('span','',plan.shares+' 份 × '+last.price+' 元'),el('span','','＋ '+plan.cash+' 元现金'))
          pair.append(column)
        }
        items.push(pair)
      }
    }
    const purchase = last.bought ? '20 ÷ '+last.price+' ＝ '+last.bought+' 份。' : '这次你把 20 元留作现金。'
    return {items,formula:purchase+shares+' × '+last.price+' ＋ '+cash+' ＝ '+total+' 元',
      result:'这个月买了 '+last.bought+' 份，现在共 '+shares+' 份。按每份 '+last.price+' 元算，加上留下的 '+cash+' 元，一共有 '+total+' 元。'}
  },s=>s.held.length>=2)
}

function rebalance(state,save) {
  const initial = {opening:70,moved:0,added:false,warning:''}
  return experiment(state,save,initial,null,(sample,change)=>{
    const {opening,added,warning} = sample
    const {fund,cash,plan} = splitMoney(sample)
    const items = [
      el('span','note','年底基金值多少钱？点一个金额换个例子。'),
      switches('年底基金值多少元？',[70,50,30,0],opening,n=>change({...initial,opening:n}),n=>n?n+' 元':'两边都是 0 元'),
      balanceRows(fund,cash)
    ]
    if (!plan) return {items,result:'基金和现金都是 0 元，算不出比例。选一个大于 0 的金额再试。'}
    items.push(row(
      action('sell-ten','卖掉 10 元的基金',()=>change(moveTen(sample,true))),
      action('buy-ten','用 10 元买基金',()=>change(moveTen(sample,false)))))
    if (opening===70 && !added) items.push(action('add-cash','不卖基金，另外放进 20 元现金',()=>change({added:true,warning:''},'sell-ten')))
    const trade = plan.sell ? '要让基金和现金各占一半，还需'+(plan.sell>0 ? '卖 ' : '买 ')+Math.abs(plan.sell)+' 元的基金。' : '两边的钱一样多，不用再调了。'
    return {items,formula:'（'+fund+' ＋ '+cash+'）÷ 2 ＝ '+plan.target+' 元。\n'+
      (added ? '你另外放进了 20 元现金。' : '卖基金，现金就增加。买基金，现金就减少。'),
      result:warning || '现在基金 '+fund+' 元，现金 '+cash+' 元。'+trade}
  },s=>s.moved!==0 || s.opening!==70 || s.added)
}

export function timingArt(part,state,save) {
  if (part===1) return yearBook(state,save)
  if (part===2) return fees(state,save)
  if (part===3) return lunch(state,save)
  if (part===4) return receipts(state,save)
  if (part===5) return rebalance(state,save)
  throw Error('未找到这节的演示')
}
