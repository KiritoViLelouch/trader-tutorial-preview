import {judged,action,experiment,row,switches} from './experiment.js'
import {levels,lengths,measureSpan,segmentEnds} from './candle-math.js'
import {rulerGap,samples} from './candles.js'
import {makeCandleRuler,ends,captions,summaries} from './candle-ruler.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {import('./candle-math.js').Endpoint} Endpoint */
/** @typedef {import('./candle-math.js').Segment} Segment */
/** @typedef {keyof typeof samples} Example */
/** @typedef {{part:Segment|null,picked:Endpoint[],done:Segment[]}} Reading */
/** @typedef {{example:Example, sheets:Partial<Record<Example,Reading>>}} Desk */

/** @type {Example[]} */
const examples = ['original','swapped','atHigh','flat']
const titles = {original:'原图',swapped:'开收互换',atHigh:'收在最高',flat:'开收相同'}
/** @type {Segment[]} */
const order = ['upper','body','lower']
const positions = {upper:'上面',body:'中间',lower:'下面'}
const names = {high:'高',top:'实体上沿',bottom:'实体下沿',low:'低'}
const prompts = {
  upper:'实体上方的细线叫上影线。只量这截细线。',
  body:'量中间的实体。开和收一样高时，也要点两个价签。',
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
    result:'点「上面」，再点图中两个价签，或用图下四个键。同价的两个签也能选。'
  }
  if (picked.length<2) {
    const first = picked[0]
    return {formula:prompts[part],result:first
      ? '已选'+captions[first]+' '+points[first]+' 元。再选另一端。'
      : '选两个端点，先点哪头都行。尺子会贴住你选的价位。'}
  }
  const span = measureSpan(bar,segmentEnds[part],picked[0],picked[1])
  const sum = span.high+' − '+span.low+' ＝ '+span.size+' 元'
  if (!span.ok) {
    const extra = span.extra.length ? '多量了 '+describe(span.extra)+'，看斜纹。' : ''
    const missing = span.missing.length ? '漏掉了 '+describe(span.missing)+'，看虚框。' : ''
    return {judgment:judged(false,'','两端没对齐。'),formula:'你量的是 '+sum+'。',result:extra+missing+'再选一次「'+positions[part]+'」的两端。'}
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
    result:'上影 '+upper+' 元，实体 '+body+' 元，下影 '+lower+' 元。合起来 '+total+' 元，正好是最高和最低的差。'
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
  return experiment(state,save,start,rulerGap,({example,sheets},change)=>{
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
    const cases = switches('换图再量',examples,example,key=>change({example:key}),key=>titles[key])
    const steps = row(...order.map(segment=>{
      const button = action('segment-'+segment,positions[segment],()=>{
        record({part:segment,picked:[],done:done.filter(s=>s!==segment)})
      })
      button.setAttribute('aria-pressed',String(segment===part))
      button.setAttribute('aria-disabled',String(segment!==next && !done.includes(segment)))
      return button
    }))
    steps.setAttribute('role','group')
    steps.setAttribute('aria-label','量哪一段')
    const keys = row(...ends.map(key=>{
      const button = action('point-'+key,names[key],()=>pick(key))
      button.setAttribute('aria-disabled',String(!part))
      button.setAttribute('aria-pressed',String(picked.includes(key)))
      return button
    }))
    keys.classList.add('candle-endpoints')
    keys.setAttribute('role','group')
    keys.setAttribute('aria-label','选尺子两端')
    return {items:[cases,steps,ruler.node,keys],...explain(bar,reading)}
  },s => s.sheets[s.example]?.done.length===3)
}
