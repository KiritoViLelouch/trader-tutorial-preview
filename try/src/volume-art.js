import {action,experiment,switches} from './experiment.js'
import {money} from './numbers.js'
import {volumeGap} from './candles.js'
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
    return {result:today+'。'+label+'缺少记录，无法比较。',formula:''}
  }
  const change = difference===0 ? '一样多' :
    (difference>0 ? '多 ' : '少 ')+Math.abs(difference)+' 股'
  const direction = difference===0 || multiple===null ? '' : difference>0 ? '今天放量。' : '今天缩量。'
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
  return experiment(state,save,start,volumeGap,(s,change)=>{
    const view = volumeView(s)
    chart.update(view)
    const {tickets,count,pending,total,noon,reference} = view
    /** @type {HTMLElement[]} */
    const items = [chart.node]
    const sum = tickets.slice(0,count).join(' ＋ ')+' ＝ '+total+' 股'
    if (!reference) {
      const next = count+1
      items.push(action('collect','成交',()=>change({collected:next},
        next===tickets.length ? '换标尺0' : 'collect'),true))
      const formula = count>1 ? sum : count===1 ? '第一笔成交 '+total+' 股' : ''
      const result = count ? '已收 '+count+' 张，共 '+total+' 股。还剩 '+(tickets.length-count)+' 张。' :
        '买卖双方成交一次，收一张小票。没人接的 '+pending+' 股先放在旁边。'
      return {items,formula,result}
    }
    if (!noon) {
      items.push(switches('换标尺',scales,s.day,day=>change({day}),day=>wholeDays[day].label))
    }
    items.push(action('period',noon ? '回到全天' : '只到中午',()=>change({noon:!noon})))
    const {result,formula} = describeVolume(total,noon,reference)
    const calculation = !noon && s.day==='average' ?
      '（'+previousDays.join(' ＋ ')+'）÷ '+previousDays.length+' ＝ '+reference.shares+' 股' : sum
    return {items,result,formula:calculation+'\n'+formula}
  },s=>volumeView(s).reference!==null)
}
