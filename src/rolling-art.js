import {el} from './dom.js'
import {action,experiment,row} from './experiment.js'
import {makeRollingChart} from './rolling-chart.js'
import {threeDayMean,rollWindow} from './lines-math.js'
import {fiveCloses} from './lines.js'

const means = fiveCloses.map((_,i)=>threeDayMean(fiveCloses,i+1))

/** @type {import('./story.js').Lab} */
export function moveWindow(state,save) {
  const start = {day:3,from:3}
  /** @type {ReturnType<typeof makeRollingChart>} */
  let chart
  return experiment(state,save,start,null,({day,from},change,preview)=>{
    function move(next,phase = 'commit') {
      const saved = state.sample ?? start
      if (phase==='cancel' || next===saved.day) return preview({})
      const patch = {day:next,from:saved.day}
      if (phase==='preview') preview(patch)
      else {
        change(patch)
        // 键盘和拖动结束都要揭晓先猜，不能依赖浏览器再补一次点击。
        chart.node.dispatchEvent(new Event('change',{bubbles:true}))
      }
    }
    chart ??= makeRollingChart(move)
    chart.update(fiveCloses,day,means)
    const {values,leaving,entering,mean} = rollWindow(fiveCloses,from,day)
    const transfer = el('p','rolling-exchange')
    const show = items => items.length ? items.join('、') + ' 元' : '—'
    transfer.append(el('span','','去掉 ' + show(leaving)),el('span','','加进来 ' + show(entering)))
    const back = action('earlier','退回前一天',()=>move(day-1))
    const next = action('later','看下一天',()=>move(day+1),true)
    back.disabled = day===1
    next.disabled = day===fiveCloses.length
    const formula = mean==null ? '只有 ' + day + ' 天的收盘价，还算不出三天的平均价。'
      : '（' + values.join(' ＋ ') + '）÷ 3 ＝ ' + mean + ' 元'
    const result = mean==null ? '还差 ' + (3-day) + ' 天。没看到的收盘价不能当成 0 元。点「看下一天」接着看。'
      : '这次用到的收盘价是 ' + values.join('、') + ' 元，三天平均 ' + mean + ' 元。'
    return {items:[chart.node,transfer,row(back,next)],formula,
      result:result+(leaving.length ? '上面比较的是从第 ' + from + ' 天移到第 ' + day + ' 天时，去掉和加进了哪些收盘价。' : '')}
  },s=>s.day>=4)
}
