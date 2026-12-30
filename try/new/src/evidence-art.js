import {el} from './dom.js'
import {svg} from './widgets.js'
import {money} from './numbers.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {threeDayMean,ticketNet} from './lines-math.js'
import {today,tomorrow,ticketGap} from './lines.js'

/** @typedef {{latest?:'known'|'predicted',known?:boolean,predicted?:boolean,seen:number[],active:number,fee:number}} Tickets */
const mean = threeDayMean(today,3)
const buy = today.at(-1)
const signed = value=>money(value,0,true)+' 元'

/** 同一张收盘图不随翻票改变，下一天用另一张票单独算。 */
function closeChart() {
  const chart = el('div','evidence-chart')
  chart.setAttribute('role','img')
  chart.setAttribute('aria-label','三天收盘 '+today.join('、')+' 元，三日均价 '+mean+' 元')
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
  return experiment(state,save,start,ticketGap,(s,change)=>{
    const {known,predicted,seen,active,fee} = s
    const items = [plot]
    /** @param {'known'|'predicted'} key @param {string} prompt */
    function sort(key,prompt) {
      const strip = el('div','evidence-sort')
      strip.append(el('span','',prompt),switches(prompt,[true,false],s[key],
        flag=>change.answer({latest:key,[key]:flag}),v=>v?'已知':'还要看'))
      return strip
    }
    if (known!==true || predicted!==false) {
      items.push(sort('known','收盘在线上方'),sort('predicted','明天赚钱'))
      const judgment=s.latest ? judged(s[s.latest]===(s.latest==='known'),'这句分对了。','这句再想想。') : undefined
      const result = known===false ? '今天有三笔收盘价，算一下就能核对位置。'
        : predicted===true ? '买卖价和费用还没揭晓，哪句话要等明天？' : '两句话里，哪一句现在就能核对？'
      return {items,judgment,formula:'（8 ＋ 10 ＋ 12）÷ 3 ＝ '+mean+' 元，收盘高 '+(buy-mean)+' 元。',result}
    }
    const labels = el('div','evidence-labels')
    labels.append(el('span','','已知 · 收盘在线上方'),el('span','','还要看 · 明天赚钱'))
    items.push(labels,el('p','note','明天开盘 12 元买一股，收盘卖。翻票对照。'))
    function flip(index) {
      const revealed = seen.includes(index) ? seen : [...seen,index]
      change({active:index,seen:revealed})
    }
    const receipts = row(...tomorrow.map((sell,i)=>{
      const shown = seen.includes(i)
      const ticket = action('ticket-'+i,shown?'收 '+sell+' 元':'翻第 '+(i+1)+' 张',()=>flip(i))
      ticket.classList.add('evidence-ticket')
      ticket.setAttribute('aria-pressed',String(active===i))
      if (shown) ticket.append(el('strong','',signed(ticketNet(buy,sell,fee))))
      else ticket.append(el('span','','未翻开'))
      return ticket
    }))
    items.push(receipts)
    if (!seen.length) return {items,judgment:judged(true,'两句都分对了。',''),result:'先翻一张。三张票都从同一张图出发。'}
    items.push(switches('来回费用',[0,2],fee,value=>change({fee:value}),v=>v?'买卖合计 2 元':'先不计费'))
    if (seen.length===tomorrow.length) {
      items.push(switches('另外两种情况',[3,4],active,i=>change({active:i}),i=>i===3?'改收 14 元':'没卖出去'))
    }
    const sell = active===4 ? null : active===3 ? 14 : tomorrow[active]
    const net = ticketNet(buy,sell,fee)
    if (net==null) return {items,result:'今天收在均线上方。卖单未成交，卖出价还没有，净盈亏待定，不能记成 0 元。'}
    const formula = sell+' − '+buy+' − '+fee+' ＝ '+signed(net)
    return {items,formula,result:'今天收在均线上方。明天若按 '+buy+' 元买、'+sell+' 元卖，扣完 '+
      fee+' 元，结果是 '+signed(net)+'。'+(net===0?'两笔都成交了，刚好回本。':'')}
  },s=>s.seen.length===tomorrow.length && s.fee===2)
}
