import {judged,action,experiment,row,switches} from './experiment.js'
import {levels,lengths,measureSpan,segmentEnds} from './candle-math.js'
import {samples} from './candles.js'
import {makeCandleRuler,ends,captions,summaries} from './candle-ruler.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {import('./candle-math.js').Endpoint} Endpoint */
/** @typedef {import('./candle-math.js').Segment} Segment */
/** @typedef {keyof typeof samples} Example */
/** @typedef {{part:Segment|null,picked:Endpoint[],done:Segment[]}} Reading */
/** @typedef {{example:Example, sheets:Partial<Record<Example,Reading>>}} Desk */

/** @type {Example[]} */
const examples = ['original','swapped','atHigh','flat']
const titles = {original:'原图',swapped:'把开盘价和收盘价对调',atHigh:'让收盘价等于最高价',flat:'让开盘价等于收盘价'}
/** @type {Segment[]} */
const order = ['upper','body','lower']
const positions = {upper:'上面',body:'中间',lower:'下面'}
const names = {high:'最高价',top:'实体上沿',bottom:'实体下沿',low:'最低价'}
const prompts = {
  upper:'实体上方的细线叫上影线。只量这截细线。',
  body:'量中间的粗块，也叫实体。开盘价和收盘价相同时，也要把两个价签各点一次。',
  lower:'实体下方的细线叫下影线。只量这截细线。'
}

/** @param {import('./candle-math.js').Interval[]} spans */
function describe(spans) {
  return spans.map(([hi,lo])=>lo+' 到 '+hi+' 元这段').join('和 ')
}

/** @param {Candle} bar @param {Reading} reading */
function explain(bar,{part,picked,done}) {
  const points = levels(bar)
  if (!part) return {
    formula:'实体的上边叫上沿，下边叫下沿。先在图上找出开盘价和收盘价。',
    result:'先点「上面」，再点上影线两头的价签。也可以用图下的按钮来选，两个价签上的价格相同也能选。'
  }
  if (picked.length<2) {
    const first = picked[0]
    return {formula:prompts[part],result:first
      ? '你选了'+captions[first]+' '+points[first]+' 元。再点另一头的价签。'
      : '点这段线两头的价签，先点哪一头都行。'}
  }
  const span = measureSpan(bar,segmentEnds[part],picked[0],picked[1])
  const sum = span.high+' − '+span.low+' ＝ '+span.size+' 元'
  if (!span.ok) {
    const extra = span.extra.length ? '多量了 '+describe(span.extra)+'，图上用斜纹标了出来。' : ''
    const missing = span.missing.length ? '漏掉了 '+describe(span.missing)+'，图上用虚线框了起来。' : ''
    return {judgment:judged(false,'','你选的两个价格没有对准这段线的两头。'),formula:'你量的是 '+sum+'。',result:extra+missing+'再点一次「'+positions[part]+'」，重新选两头的价签。'}
  }
  const next = order.find(key=>!done.includes(key))
  const judgment=judged(true,'这段量对了。','')
  if (next) return {judgment,
    formula:summaries[part]+'长 '+sum+'。',
    result:(span.size===0 ? '两端一样高，长度就是 0 元。' : '')+'接着点「'+positions[next]+'」。'
  }
  const {upper,body,lower,total} = lengths(bar)
  return {judgment,
    formula:upper+' ＋ '+body+' ＋ '+lower+' ＝ '+total+' 元，'+bar.high+' − '+bar.low+' ＝ '+(bar.high-bar.low)+' 元。',
    result:'上影线长 '+upper+' 元，实体长 '+body+' 元，下影线长 '+lower+' 元。合起来 '+total+' 元，刚好等于最高价减去最低价。'
  }
}

/** @param {import('./experiment.js').Experiment} state @param {()=>void} save */
export function measureCandle(state,save) {
  /** @type {Desk} */
  const start = {example:'original',sheets:{}}
  /** @type {Reading} */
  const blank = {part:null,picked:[],done:[]}
  /** @type {(key:Endpoint)=>void} */
  let pick
  const ruler = makeCandleRuler(key=>pick(key))
  return experiment(state,save,start,null,({example,sheets},change)=>{
    const bar = samples[example]
    const reading = sheets[example] ?? blank
    const {part,picked,done} = reading
    const target = part ? segmentEnds[part] : null
    const next = order.find(segment=>!done.includes(segment))
    /** @param {Reading} value */
    function record(value,answer=false) {
      const apply=answer?change.answer:change
      apply({sheets:{...sheets,[example]:value}})
    }
    pick = key => {
      if (!part) return
      const first = picked[0]
      const keep = done.filter(segment=>segment!==part)
      if (picked.length!==1 || first===key) {
        // 再点同一枚签取消选中，两个不同的同价签才表示一段零长度。
        record({part,picked:picked.length===1 ? [] : [key],done:keep})
        return
      }
      const span = measureSpan(bar,target,first,key)
      record({part,picked:[first,key],done:span.ok ? order.filter(s=>s===part || keep.includes(s)) : keep},true)
    }
    ruler.update(bar,{target,picked,done})
    const cases = switches('换一根 K 线再量',examples,example,key=>change({example:key}),key=>titles[key])
    const steps = row(...order.map(segment=>{
      const button = action('segment-'+segment,positions[segment],()=>{
        record({part:segment,picked:[],done:done.filter(s=>s!==segment)})
      })
      button.setAttribute('aria-pressed',String(segment===part))
      button.setAttribute('aria-disabled',String(segment!==next && !done.includes(segment)))
      return button
    }))
    steps.setAttribute('role','group')
    steps.setAttribute('aria-label','你想量哪一段？')
    const keys = row(...ends.map(key=>{
      const button = action('point-'+key,names[key],()=>pick(key))
      button.setAttribute('aria-disabled',String(!part))
      button.setAttribute('aria-pressed',String(picked.includes(key)))
      return button
    }))
    keys.classList.add('candle-endpoints')
    keys.setAttribute('role','group')
    keys.setAttribute('aria-label','点两个价格，选出这段线的两头')
    return {items:[cases,steps,ruler.node,keys],...explain(bar,reading)}
  },s => s.sheets[s.example]?.done.length===3)
}
