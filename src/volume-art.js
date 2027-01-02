import {action,experiment,switches} from './experiment.js'
import {money} from './numbers.js'
import {compareVolume,previousDays,volumeView,wholeDays} from './volume-math.js'
import {makeVolumeChart} from './volume-chart.js'

/** @type {import('./volume-math.js').Reference[]} */
const scales = ['yesterday','average','equal']

/** @param {number} total @param {boolean} noon
 * @param {{label:string,shares:number|null}} reference */
export function describeVolume(total,noon,{label,shares}) {
  const time = noon ? '到中午' : '全天'
  const today = '今天'+time+'成交 '+total+' 股'
  const {difference,multiple} = compareVolume(total,shares)
  if (difference===null) {
    return {result:today+'。'+label+'缺少记录，所以没法比较成交量。',formula:''}
  }
  const change = difference===0 ? '一样多' :
    (difference>0 ? '多 ' : '少 ')+Math.abs(difference)+' 股'
  const direction = difference===0 || multiple===null ? '' : difference>0 ? '今天成交得更多，叫放量。' : '今天成交得更少，叫缩量。'
  const result = today+'，和'+label+'的 '+shares+' 股比，'+change+'。'+direction
  const delta = total+' − '+shares+' ＝ '+money(difference,0,true)+' 股'
  const ratio = multiple===null ? '' : '，'+total+' ÷ '+shares+' ＝ '+multiple+' 倍'
  return {result,formula:delta+ratio}
}

/** 一笔成交只收一张票。切换全天参照时，保留原来的票和今天的柱子。
 * @param {import('./experiment.js').Experiment} state @param {()=>void} save */
export function collectVolume(state,save) {
  /** @type {import('./volume-math.js').Selection} */
  const start = {collected:0,day:'yesterday',noon:false}
  const chart = makeVolumeChart()
  return experiment(state,save,start,null,(s,change)=>{
    const view = volumeView(s)
    chart.update(view)
    const {tickets,count,pending,total,noon,reference} = view
    /** @type {HTMLElement[]} */
    const items = [chart.node]
    const sum = tickets.slice(0,count).join(' ＋ ')+' ＝ '+total+' 股'
    if (!reference) {
      const next = count+1
      items.push(action('collect','成交',()=>change({collected:next},
        next===tickets.length ? '今天的成交量和谁比？0' : 'collect'),true))
      const formula = count>1 ? sum : count===1 ? '第一笔成交 '+total+' 股' : ''
      const result = count ? '你已经记下 '+count+' 笔成交，共 '+total+' 股。再点「成交」，还有 '+(tickets.length-count)+' 笔。' :
        '每点一次「成交」，就记下一笔买卖。挂出来卖的 '+pending+' 股还没人买，不能算进成交量。'
      return {items,formula,result}
    }
    if (!noon) {
      items.push(switches('今天的成交量和谁比？',scales,s.day,day=>change({day}),day=>wholeDays[day].label))
    }
    items.push(action('period',noon ? '换回全天的成交量' : '只到中午',()=>change({noon:!noon})))
    const {result,formula} = describeVolume(total,noon,reference)
    const calculation = !noon && s.day==='average' ?
      '（'+previousDays.join(' ＋ ')+'）÷ '+previousDays.length+' ＝ '+reference.shares+' 股' : sum
    return {items,result,formula:calculation+'\n'+formula}
  },s=>volumeView(s).reference!==null)
}
