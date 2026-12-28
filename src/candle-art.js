import {measureCandle} from './candle-measure.js'
import {compareStarts} from './candle-compare.js'
import {collectVolume} from './volume-art.js'
import {el} from './dom.js'
import {artStepper} from './stock-art.js'
import {action,experiment,row,switches} from './experiment.js'
import {fromTrades,editPrice,bodyEdges,priceRange} from './candle-math.js'
import {tickets,ticketGap} from './candles.js'
import {makeCandleEditor,priceNames} from './candle-chart.js'

/** @typedef {import('./candle-math.js').PriceKey} PriceKey */
/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {{mode:'tape'|'folded'|'edit', source:keyof typeof tickets,
 *   bar:Candle, compared:boolean, note:string}} Day */

/** @param {Candle} bar */
function readDay(bar) {
  return '开 '+bar.open+'，最高 '+bar.high+'，最低 '+bar.low+'，收 '+bar.close+' 元。'
}

/** @param {Candle} bar */
function edges(bar) {
  const {top,bottom} = bodyEdges(bar)
  if (top===bottom) return '开、收都是 '+top+' 元，粗块压成一横。'
  return bar.close>bar.open
    ? '上边是收 '+top+'，下边是开 '+bottom+'。收高于开，空心叫阳线。'
    : '上边是开 '+top+'，下边是收 '+bottom+'。收低于开，实心叫阴线。'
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

  return experiment(state,save,start,ticketGap,(s,commit,show) => {
    change = commit
    preview = show
    const {mode,source,compared} = s
    const tape = tickets[source]
    const editing = mode==='edit'
    const bar = editing ? s.bar : fromTrades(tape)
    chart.update(bar,mode,selected(),tape)
    /** @type {(keyof typeof tickets)[]} */
    const names = ['甲','乙','无成交']
    const pick = switches('看哪串小票',names,editing ? null : source,name => {
      const folded = mode!=='tape' && name!=='无成交'
      change({source:name,mode:folded ? 'folded' : 'tape',note:'',
        compared:compared || (mode==='folded' && folded && name!==source)})
    },name => name==='无成交' ? name : name+'串')
    /** @type {HTMLElement[]} */
    const items = [pick,chart.node]
    if (!bar) return {items,result:'今天没有成交小票，四个价格都不知道。这里不画日 K 线。'}
    if (mode==='tape') {
      items.push(action('fold','收成一根',()=>change({mode:'folded'},'shape'),true))
      return {items,result:'在这组记录里，第一笔叫开盘价，最后一笔叫收盘价。再找出全天最高价和最低价。'}
    }
    if (!editing) {
      const shape = action('shape','自己捏',()=>{
        state.selected = 'close'
        change({mode:'edit',note:''},'candle-close')
      },true)
      items.push(row(action('unfold','摊开小票',()=>change({mode:'tape'},'fold')),shape))
      return {items,formula:'一天的四个价合起来，叫日 K 线。最高到最低连细线，开和收之间加粗。',
        result:readDay(bar)+(compared ? '两串小票先后不同，留下的四个价一样。' :
          '换到'+(source==='甲' ? '乙' : '甲')+'串，看看图动了没有。')}
    }
    syncButtons(bar)
    items.push(stepper.node,el('p','note','拖或按加减，把收调到 9，再到 10。'))
    return {items,formula:edges(bar),result:readDay(bar)+s.note}
  },s => s.mode==='edit' || s.compared,{resultOnChart:true})
}

/** @type {Record<number,import('./story.js').Lab>} */
export const candleArt = {1:foldTickets,2:measureCandle,3:compareStarts,4:collectVolume}
