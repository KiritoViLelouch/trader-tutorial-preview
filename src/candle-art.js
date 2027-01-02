import {measureCandle} from './candle-measure.js'
import {compareStarts} from './candle-compare.js'
import {collectVolume} from './volume-art.js'
import {el} from './dom.js'
import {artStepper} from './stock-art.js'
import {action,experiment,row,switches} from './experiment.js'
import {fromTrades,editPrice,bodyEdges,priceRange} from './candle-math.js'
import {tickets} from './candles.js'
import {makeCandleEditor,priceNames} from './candle-chart.js'

/** @typedef {import('./candle-math.js').PriceKey} PriceKey */
/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {{mode:'tape'|'folded'|'edit', source:keyof typeof tickets,
 *   bar:Candle, compared:boolean, note:string}} Day */

/** @param {Candle} bar */
function readDay(bar) {
  return '开盘价是 '+bar.open+' 元，最高价是 '+bar.high+' 元，最低价是 '+bar.low+' 元，收盘价是 '+bar.close+' 元。'
}

/** @param {Candle} bar */
function edges(bar) {
  const {top,bottom} = bodyEdges(bar)
  if (top===bottom) return '开盘价和收盘价都是 '+top+' 元，所以中间的粗块变成了一条横线。'
  return bar.close>bar.open
    ? '粗块的上边是收盘价 '+top+' 元，下边是开盘价 '+bottom+' 元。收盘价比开盘价高，画成空心的阳线。'
    : '粗块的上边是开盘价 '+top+' 元，下边是收盘价 '+bottom+' 元。收盘价比开盘价低，画成实心的阴线。'
}

/** @param {import('./experiment.js').Experiment & {selected?:PriceKey}} state @param {()=>void} save */
export function foldTickets(state,save) {
  /** @type {Day} */
  const start = {mode:'tape',source:'甲',bar:fromTrades(tickets.甲),compared:false,note:''}
  const current = () => /** @type {Day} */ (state.sample ?? start)
  const selected = () => state.selected ?? 'close'
  /** @type {(patch:Partial<Day>,focus?:string)=>void} */
  let change
  /** @type {(patch:Partial<Day>)=>void} */
  let preview

  // 从手指按下时的价重算。拖高又拖回来，不会凭空留下一笔最高价。
  /** @param {PriceKey} key @param {number} value @param {'commit'|'preview'|'cancel'} [phase] */
  function edit(key,value,phase='commit') {
    if (phase==='cancel') return preview({})
    const next = editPrice(current().bar,key,value)
    if (phase==='preview') return preview(next)
    change(next)
    chart.node.dispatchEvent(new Event('change',{bubbles:true}))
  }

  const chart = makeCandleEditor(edit,key => {
    if (selected()===key) return
    state.selected = key
    preview({})
    save()
  })
  const stepper = artStepper(priceNames[selected()],delta => {
    const key = selected()
    edit(key,current().bar[key]+delta*priceRange.step)
  })
  const label = stepper.node.querySelector('strong')
  const [minus,plus] = stepper.node.querySelectorAll('button')
  minus.dataset.focus = 'nudge'
  plus.dataset.focus = 'raise'
  function syncButtons(bar) {
    const key = selected()
    label.textContent = priceNames[key]
    stepper.node.setAttribute('aria-label','调整'+priceNames[key])
    minus.setAttribute('aria-label','减少'+priceNames[key])
    plus.setAttribute('aria-label','增加'+priceNames[key])
    stepper.sync(bar[key]+' 元',bar[key]===priceRange.min,bar[key]===priceRange.max)
  }

  return experiment(state,save,start,null,(s,commit,show) => {
    change = commit
    preview = show
    const {mode,source,compared} = s
    const tape = tickets[source]
    const editing = mode==='edit'
    const bar = editing ? s.bar : fromTrades(tape)
    chart.update(bar,mode,selected(),tape)
    /** @type {(keyof typeof tickets)[]} */
    const names = ['甲','乙','无成交']
    const pick = switches('看哪一组成交记录？',names,editing ? null : source,name => {
      const folded = mode!=='tape' && name!=='无成交'
      change({source:name,mode:folded ? 'folded' : 'tape',note:'',
        compared:compared || (mode==='folded' && folded && name!==source)})
    },name => name==='无成交' ? '试试一笔都没成交' : '看'+name+'的成交记录')
    /** @type {HTMLElement[]} */
    const items = [pick,chart.node]
    if (!bar) return {items,result:'今天一笔都没成交，没法从成交记录里找出四个价格。这里不画日 K 线。点「看甲的成交记录」再试。'}
    if (mode==='tape') {
      items.push(action('fold','把这些成交画成一根日 K 线',()=>change({mode:'folded'},'shape'),true))
      return {items,result:'这里把第一笔的价格当作开盘价，把最后一笔的价格当作收盘价。实际开盘价和收盘价要看交易所公布的数字。'}
    }
    if (!editing) {
      const shape = action('shape','自己捏，试着改价格',()=>{
        state.selected = 'close'
        change({mode:'edit',note:''},'candle-close')
      },true)
      items.push(row(action('unfold','回去看每笔成交',()=>change({mode:'tape'},'fold')),shape))
      return {items,formula:'把一天的四个价格画在一起，就得到日 K 线。从最高价到最低价画一条细线，再把开盘价和收盘价之间的部分加粗。',
        result:readDay(bar)+(compared ? '甲和乙的成交顺序不同，四个价格却一样，所以画出来的线也一样。' :
          '点「看'+(source==='甲' ? '乙' : '甲')+'的成交记录」，看看画出来的线变了吗？')}
    }
    syncButtons(bar)
    items.push(stepper.node,el('p','note','拖动图上的收盘价，或按加减号，先把收盘价调到 9 元，再调到 10 元。'))
    return {items,formula:edges(bar),result:readDay(bar)+s.note}
  },s => s.mode==='edit' || s.compared,{resultOnChart:true})
}

/** @type {Record<number,import('./story.js').Lab>} */
export const candleArt = {1:foldTickets,2:measureCandle,3:compareStarts,4:collectVolume}
