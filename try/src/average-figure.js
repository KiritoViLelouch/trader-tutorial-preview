import {money} from './numbers.js'
import {closeBars,windowAt,inYuan} from './averages-math.js'
import {marketChart} from './market-chart.js'

/** @typedef {import('./market-chart.js').ChartView} ChartView */
/** 先截掉还没走到的日期，再进这里算图。两天不够时从空白开始。
 * @param {readonly number[]} prices @param {readonly number[]} periods
 * @param {Partial<ChartView>} [view] @returns {ChartView} */
export function averageView(prices,periods,view={}) {
  const index=view.selected??prices.length-1
  const lines=periods.map(period=>{
    const values=prices.map((_,i)=>inYuan(windowAt(prices,period,i+1)))
    const last=values[index]
    const reading=last==null?'还差 '+(period-index-1)+' 天':money(last)+' 元'
    return {label:period+' 日'+(periods.length>2||view.selected===null?'':' · '+reading),values,style:period-2}
  })
  return {bars:closeBars(prices),volume:false,selected:index,reads:['close'],lines,...view}
}

/** @param {readonly number[]} prices @param {readonly number[]} periods
 * @param {Partial<ChartView>} view @param {(day:number)=>void} [pick] */
export function averageFigure(prices,periods,view,pick) {
  const show=averageView(prices,periods,view)
  return marketChart(show,pick?i=>pick(i+1):undefined)
}
