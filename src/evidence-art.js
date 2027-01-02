import {el} from './dom.js'
import {svg} from './widgets.js'
import {money} from './numbers.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {threeDayMean,ticketNet} from './lines-math.js'
import {today,tomorrow} from './lines.js'

/** @typedef {{latest?:'known'|'predicted',known?:boolean,predicted?:boolean,seen:number[],active:number,fee:number}} Tickets */
const mean = threeDayMean(today,3)
const buy = today.at(-1)
const signed = value=>money(value,0,true)+' 元'

/** 同一张收盘图不随翻票改变，下一天用另一张票单独算。 */
function closeChart() {
  const chart = el('div','evidence-chart')
  chart.setAttribute('role','img')
  chart.setAttribute('aria-label','三天的收盘价是 '+today.join('、')+' 元，三日均价 '+mean+' 元')
  const plot = svg('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'})
  const y = price=>50-(price-mean)*14
  const points = today.map((price,i)=>(10+25*i)+','+y(price))
  plot.append(svg('line',{x1:0,x2:100,y1:y(mean),y2:y(mean),'vector-effect':'non-scaling-stroke'}),
    svg('polyline',{points:points.join(' '),'vector-effect':'non-scaling-stroke'}))
  chart.append(plot)
  today.forEach((value,i)=>{
    const label = el('span','evidence-close',value+' 元')
    label.style.insetInlineStart = (10+25*i)+'%'
    label.style.insetBlockStart = y(value)+'%'
    chart.append(label)
  })
  chart.append(el('strong','','均价 '+mean+' 元'))
  return chart
}

/** @type {import('./story.js').Lab} */
export function testEvidence(state,save) {
  /** @type {Tickets} */
  const start = {known:null,predicted:null,seen:[],active:-1,fee:0}
  const plot = closeChart()
  return experiment(state,save,start,null,(s,change)=>{
    const {known,predicted,seen,active,fee} = s
    const items = [plot]
    /** @param {'known'|'predicted'} key @param {string} prompt */
    function sort(key,prompt) {
      const strip = el('div','evidence-sort')
      strip.append(el('span','',prompt),switches(prompt,[true,false],s[key],
        flag=>change.answer({latest:key,[key]:flag}),v=>v?'现在就能算':'等明天才知道'))
      return strip
    }
    if (known!==true || predicted!==false) {
      items.push(sort('known','今天的收盘价高于均线'),sort('predicted','明天买卖能赚钱'))
      const judgment=s.latest ? judged(s[s.latest]===(s.latest==='known'),'这句分对了。','这句话分错了。') : undefined
      const result = known===false ? '最近三天的收盘价都有了。第一句只要拿今天的收盘价和三天的平均价比，选「现在就能算」。'
        : predicted===true ? '明天的卖价和费用都还没揭开。第二句请选「等明天才知道」。' : '两句话里，哪一句现在就能核对？'
      return {items,judgment,formula:'（8 ＋ 10 ＋ 12）÷ 3 ＝ '+mean+' 元。今天的收盘价比均价高 '+(buy-mean)+' 元。',result}
    }
    const labels = el('div','evidence-labels')
    labels.append(el('span','','现在就能算 · 今天的收盘价高于均线'),el('span','','等明天才知道 · 明天买卖能赚钱'))
    items.push(labels,el('p','note','假设明天开盘时花 12 元买一股，收盘时卖掉。点开小票，看看卖了多少钱。'))
    function flip(index) {
      const revealed = seen.includes(index) ? seen : [...seen,index]
      change({active:index,seen:revealed})
    }
    const receipts = row(...tomorrow.map((sell,i)=>{
      const shown = seen.includes(i)
      const ticket = action('ticket-'+i,shown?'收盘价是 '+sell+' 元':'翻第 '+(i+1)+' 张',()=>flip(i))
      ticket.classList.add('evidence-ticket')
      ticket.setAttribute('aria-pressed',String(active===i))
      if (shown) ticket.append(el('strong','',signed(ticketNet(buy,sell,fee))))
      else ticket.append(el('span','','未翻开'))
      return ticket
    }))
    items.push(receipts)
    if (!seen.length) return {items,judgment:judged(true,'两句都分对了。',''),result:'三张小票的买价一样，卖价不同。请把三张都翻开，再把费用算进去。'}
    items.push(switches('买和卖一共花多少费用？',[0,2],fee,value=>change({fee:value}),v=>v?'买卖合计 2 元':'先不扣费用'))
    if (seen.length===tomorrow.length) {
      items.push(switches('换个结果试试',[3,4],active,i=>change({active:i}),i=>i===3?'把收盘价改成 14 元':'没卖出去'))
    }
    const sell = active===4 ? null : active===3 ? 14 : tomorrow[active]
    const net = ticketNet(buy,sell,fee)
    if (net==null) return {items,result:'今天的收盘价高于均线。明天要是没卖出去，就不知道最后赚了还是亏了，不能记成 0 元。'}
    const formula = sell+' − '+buy+' − '+fee+' ＝ '+signed(net)
    return {items,formula,result:'今天的收盘价高于均线。假设明天用 '+buy+' 元买、'+sell+' 元卖，再扣掉费用 '+
      fee+' 元，结果是 '+signed(net)+'。'+(net===0?'买和卖都成交了，刚好不赚也不亏。':'')}
  },s=>s.seen.length===tomorrow.length && s.fee===2)
}
