import {el} from './dom.js'
import {amount} from './tasks.js'
import {action,experiment,switches,row} from './experiment.js'
import {calendar,feeTimeline,paydays,monthlyPrices,splitMoney,moveTen} from './timing-math.js'
import {feeChart,mealBoxes,balanceRows} from './time-visuals.js'
import {wholeUnits} from './basket-math.js'

function yearBook(state,save) {
  const gap = amount('前两年利息都留下，账上已有 121 元。第三年按 10% 算，单是这年能得多少利息？','元',12.1,
    '当年利息 ＝ 年初的钱 × 10%。四舍五入到分。','121 × 10% ＝ 12.10 元。加上原来的 121 元才是合计。')
  const initial = {year:0,rate:10,withdraw:null}
  return experiment(state,save,initial,gap,(sample,change)=>{
    const {year,rate,withdraw} = sample
    const {rows,balance,drawer,total} = calendar(sample)
    const book = el('div','year-book')
    const caption = el('div','year-row')
    for (const title of ['年','年初','利息','年末账上']) caption.append(el('span','',title))
    book.append(caption)
    for (const item of rows) {
      const line = el('div','year-row')
      line.append(el('b','',String(item.year)),el('span','',String(item.opening)),
        el('span','',(withdraw && rate ? '取走 ' : '+') + item.interest),el('strong','',String(item.ending)))
      book.append(line)
    }
    if (!year) book.hidden = true
    const items = [
      switches('每年给的利息',[10,0],rate,value=>change({rate:value}),n=>'每年 '+n+'%'),
      el('strong','year-heading','第 '+year+' 年 · 单位元'),book
    ]
    const deciding = year===1 && rate>0 && withdraw==null
    if (deciding) {
      items.push(row(
        action('keep','10 元留在账上',()=>change({withdraw:false},'year-next')),
        action('take','10 元放进抽屉',()=>change({withdraw:true},'year-next'))))
    } else {
      if (year===1 && rate) items.push(el('p','note',withdraw ? '以后每年都取，年初从 100 元算。' : '以后每年都留，下一行从 110 元算。'))
      const controls = row()
      if (year<3) controls.append(action('year-next','过一年',()=>
        change({year:year+1},year===0 && rate && withdraw==null ? 'keep' : year===2 ? 'switch' : 'year-next'),true))
      if (year>=2 && rate) controls.append(action('switch',withdraw ? '改成每年都留' : '改成每年都取',()=>change({withdraw:!withdraw})))
      if (controls.childElementCount) items.push(controls)
    }
    const last = rows.at(-1)
    return {items,
      formula:last ? last.opening+' × '+rate+'% ＝ '+last.interest+' 元利息。\n'+
        (rate && withdraw ? '取出后，账上仍是 '+balance+' 元。' : last.opening+' ＋ '+last.interest+' ＝ '+balance+' 元。') : '',
      result:!year ? '刚存进 100 元，抽屉里还没有钱。' : '过了 '+year+' 年，账上有 '+balance+' 元，抽屉里有 '+drawer+' 元，合计 '+total+' 元。'+
        (deciding ? '选一次，以后每年照着做。' : '')}
  },s=>s.year>=2)
}

function fees(state,save) {
  const gap = amount('第一年涨到 105 元，按 0.2% 扣了 0.21 元。低费这边还剩多少？','元',104.79,
    '余额 ＝ 涨完的钱 − 费用。填到分。','105.00 − 0.21 ＝ 104.79 元，第二年从这里算起。')
  const initial = {year:0,equal:false,watchHigh:false}
  let chart
  const precision = el('details','fee-precision')
  // 第一次走到第 1 年才插入讲解，和首屏已有的回想、出处轮流展开。
  precision.setAttribute('name','lesson-note')
  precision.append(el('summary','','相减为什么可能差一分？'),el('p','note',
    '第一年高费这边，105 × 1.5% ＝ 1.575 元，扣完是 103.425 元。两边差 104.79 − 103.425 ＝ 1.365 元。余额和差额各自四舍五入到分，显示 103.43 元和 1.37 元。以后每年也都从没取整的数接着算。'))
  return experiment(state,save,initial,gap,({year,equal,watchHigh},change)=>{
    chart ??= feeChart(value=>change({year:value}))
    const series = feeTimeline(equal)
    chart.update(series,year)
    const point = series[year]
    const low = point.low.toFixed(2)
    const high = point.high.toFixed(2)
    const rate = equal ? '0.2%' : '1.5%'
    const years = switches('跳到年份',[0,1,10,20],year,value=>change({year:value}),n=>n===0 ? '起点' : '第 '+n+' 年')
    const mode = switches('费用比较',[false,true],equal,value=>change({equal:value}),v=>v?'同费率':'不同费率')
    const items = [chart.node,years,mode]
    if (!equal) items.push(switches('左上角账户条',[false,true],watchHigh,value=>change({watchHigh:value}),
      v=>'账户看 '+(v?'1.5%':'0.2%')))
    const formula = year===1 ? '100 × 1.05 ＝ 105.00 元。\n'+
      (equal ? '两边各扣 0.21 元。' : '低费扣 0.21 元，高费扣约 1.58 元。') :
      year ? '每年余额 ＝ 上年余额 × 1.05 ×（1 − 年费率）。' : ''
    if (year && !equal) items.push(precision)
    const result = !year ? '起点，两边各有 100 元。' : '第 '+year+' 年结束，'+(equal ?
      '两边都按 0.2% 收费，各有 '+low+' 元，相差 0.00 元。' :
      '年费率 0.2% 的账户有 '+low+' 元，'+rate+' 的有 '+high+' 元，两边相差 '+point.gap.toFixed(2)+' 元。')
    return {items,formula,result}
  },s=>s.year>0)
}

function lunch(state,save) {
  const gap = amount('钱包改成 132 元，价签还是 12 元。能装满几个饭盒？','份',11,
    '整份数 ＝ 钱包 ÷ 单价，舍去小数。','132 ÷ 12 ＝ 11 份。比原来 120 元按 10 元买少一份。')
  return experiment(state,save,{price:10,wallet:120},gap,({price,wallet},change)=>{
    const ticket = wholeUnits(wallet,price)
    const items = [
      el('strong','year-heading','午饭 · 每份多少钱'),
      switches('每份价格',[10,12,15,null],price,p=>change({price:p}),n=>n==null?'没标价':n+' 元'),
      mealBoxes(ticket?.count ?? null),
      switches('钱包里的钱',[120,132,8],wallet,w=>change({wallet:w}),n=>'钱包 '+n+' 元')
    ]
    if (!ticket) return {items,result:'先问清一份多少钱。没标价不能当作免费，钱包里仍有 '+wallet+' 元。'}
    const {count,change:left} = ticket
    return {items,
      formula:wallet+' ÷ '+price+'，能买 '+count+' 整份。\n'+wallet+' − '+count+' × '+price+' ＝ '+left+' 元',
      result:'手里有 '+wallet+' 元，按每份 '+price+' 元能买 '+count+' 份午饭，还剩 '+left+' 元。'}
  },s=>s.price!=null && (s.price!==10 || s.wallet!==120))
}

function receipts(state,save) {
  const gap = amount('每月到账 20 元，三次报价依次为 10、5、10 元。第二月留作现金，其他两次全买。一共买了几份？','份',4,
    '合计份数 ＝ 20 ÷ 10 ＋ 0 ＋ 20 ÷ 10。填整数。','一共 4 份，最后值 40 元。加上第二月留下的 20 元，共 60 元。')
  const initial = {path:0,held:/** @type {boolean[]} */ ([]),compare:false}
  return experiment(state,save,initial,gap,({path,held,compare},change)=>{
    const {income,receipts,shares,cash,total,upfront} = paydays({path,held})
    const last = receipts.at(-1)
    const items = [el('strong','bench-ticket','发薪 '+held.length+' / 3 次 · 已到账 '+income+' 元')]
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
      buttons.append(action('save-pay',keep ? '改为这笔买入' : '这笔留现金',
        ()=>change({held:[...held.slice(0,-1),!keep]})))
    }
    items.push(buttons)
    if (!last) return {items,result:'还没发薪，手里没有钱可买。每次只花刚领到的 20 元。'}
    if (upfront) {
      const paths = switches('每份价格（元）',[0,1,2],path,p=>change({path:p}),p=>monthlyPrices[p].join(' → '))
      paths.classList.add('pay-paths')
      items.push(el('span','note','每份价格（元）· 只换价格，保留每月的选择'),paths)
      items.push(action('compare-pay',compare?'收起对照':'如果第一天就有 60 元',()=>change({compare:!compare})))
      if (compare) {
        const pair = el('div','pay-pair')
        for (const plan of [{title:'每月才到账',shares,cash,total},{title:'第一天全买',...upfront,cash:0}]) {
          const column = el('div')
          column.append(el('span','',plan.title),el('strong','',plan.total+' 元'),
            el('span','',plan.shares+' 份 × '+last.price+' 元'),el('span','','＋ '+plan.cash+' 元现金'))
          pair.append(column)
        }
        items.push(pair)
      }
    }
    const purchase = last.bought ? '20 ÷ '+last.price+' ＝ '+last.bought+' 份。' : '这次 20 元留作现金。'
    return {items,formula:purchase+shares+' × '+last.price+' ＋ '+cash+' ＝ '+total+' 元',
      result:'这个月买了 '+last.bought+' 份，现在共 '+shares+' 份。按每份 '+last.price+' 元算，加上留下的 '+cash+' 元，一共有 '+total+' 元。'}
  },s=>s.held.length>=2)
}

function rebalance(state,save) {
  const gap = amount('基金跌到 30 元，现金有 50 元。想各放 40 元，该买多少元的基金？','元',10,
    '买入额 ＝ 基金目标 − 现有基金。填整数，不计费。','40 − 30 ＝ 10 元。买入后基金多 10 元，现金少 10 元，各为 40 元。')
  const initial = {opening:70,moved:0,added:false,warning:''}
  return experiment(state,save,initial,gap,(sample,change)=>{
    const {opening,added,warning} = sample
    const {fund,cash,plan} = splitMoney(sample)
    const items = [
      el('span','note','年末基金值多少 · 点金额换个例子'),
      switches('年末基金金额',[70,50,30,0],opening,n=>change({...initial,opening:n}),n=>n?n+' 元':'都为 0'),
      balanceRows(fund,cash)
    ]
    if (!plan) return {items,result:'现在基金 0 元，现金 0 元。没有钱可分，算不出比例。'}
    items.push(row(
      action('sell-ten','卖 10 元基金',()=>change(moveTen(sample,true))),
      action('buy-ten','买 10 元基金',()=>change(moveTen(sample,false)))))
    if (opening===70 && !added) items.push(action('add-cash','只给现金加 20 元',()=>change({added:true,warning:''},'sell-ten')))
    const trade = plan.sell ? '要各占一半，还需'+(plan.sell>0 ? '卖 ' : '买 ')+Math.abs(plan.sell)+' 元的基金。' : '已经各半，不用再调了。'
    return {items,formula:'（'+fund+' ＋ '+cash+'）÷ 2 ＝ '+plan.target+' 元。\n'+
      (added ? '已另加 20 元现金。' : '卖出转为现金，买入会扣现金。'),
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
