import {el} from './dom.js'
import {action,experiment,row,switches} from './experiment.js'
import {money} from './numbers.js'
import {today} from './candles.js'
import {compareCloses} from './candle-math.js'
import {makeDirectionChart} from './candle-direction.js'

/** @typedef {import('./candle-direction.js').Basis} Basis */
/** @typedef {ReturnType<typeof compareCloses>} Comparison */
/** @typedef {{basis:Basis,previous:number,compared:boolean,reversed:boolean}} View */

/** 仅在展示时把比例转成百分数，省略末尾的零。
 * @param {number} rate */
function percent(rate,signed=true) {
  return money(rate*100,2,signed).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1')+'%'
}

/** @param {Comparison} values */
export function describeDay({intraday,rate}) {
  const morning = intraday===0 ? '价格没变' : (intraday>0 ? '涨 ' : '跌 ')+Math.abs(intraday)+' 元'
  const first = '从今天开盘到收盘，每股'+morning+'。'
  if (rate===null) return first+'没查到昨天的收盘价，不能算日涨跌幅。'
  const day = rate===0 ? '没变' : (rate>0 ? '涨 ' : '跌 ')+percent(Math.abs(rate),false)
  return first+'与昨天收盘比，今天'+day+'。'
}

/** @param {import('./candle-math.js').Candle} bar @param {Comparison} values @param {Basis} basis */
function explain(bar,{intraday,kind,change,rate,previous},basis) {
  if (basis==='open') {
    const relation = intraday>0 ? '收盘价高于开盘价，画成空心的阳线。' :
      intraday<0 ? '收盘价低于开盘价，画成实心的阴线。' : '开盘价和收盘价一样，画一条横线。'
    return '今天收盘价 '+bar.close+' − 今天开盘价 '+bar.open+' ＝ '+money(intraday,0,true)+' 元。'+relation
  }
  if (previous===null) return '只看今天的开盘价和收盘价，也能看出是'+kind+'。'
  const changeText = money(change,0,true)
  const symbol = Number.isInteger(rate*10000) ? ' ＝ ' : ' ≈ '
  return '今天收盘价 '+bar.close+' − 昨天收盘价 '+previous+' ＝ '+changeText+' 元\n'+
    '日涨跌幅　'+changeText+' ÷ '+previous+symbol+percent(rate)
}

/** @param {Basis} key @param {Basis} current @param {string} value @param {()=>void} select */
function referenceButton(key,current,value,select) {
  const label = key==='open' ? '从今开看，和今天开盘价比' : '从昨收看，和昨天收盘价比'
  const control = action('from-'+key,label,select)
  const reading = el('strong','',value)
  reading.id = 'read-'+key
  control.setAttribute('aria-label',label)
  control.setAttribute('aria-pressed',String(key===current))
  control.setAttribute('aria-describedby',reading.id)
  control.append(reading)
  return control
}

/** 切换起点只改变箭头。改昨收时不动今天的四个价，换阴线时保持昨收 8 元。
 * @param {import('./experiment.js').Experiment} state @param {()=>void} save */
export function compareStarts(state,save) {
  /** @type {View} */
  const start = {basis:'open',previous:12,compared:false,reversed:false}
  const chart = makeDirectionChart()
  return experiment(state,save,start,null,(s,change)=>{
    const bar = s.reversed ? today.falling : today.rising
    const {basis,previous,compared} = s
    const values = compareCloses(bar,previous)
    chart.update(bar,previous,basis)
    const opening = values.kind+' '+money(values.intraday,0,true)+' 元'
    const daily = !compared ? '点这里换起点' : values.rate===null ? '无法计算' : percent(values.rate)
    const controls = row(
      referenceButton('open',basis,opening,()=>change({basis:'open'})),
      referenceButton('previous',basis,daily,()=>change({basis:'previous',compared:true})))
    controls.classList.add('candle-bases')
    controls.setAttribute('role','group')
    controls.setAttribute('aria-label','选一个起点，看看今天的收盘价比它高还是低')
    /** @type {HTMLElement[]} */
    const items = [controls,chart.node]
    if (compared) {
      if (!s.reversed) {
        items.push(switches('只改昨天的收盘价',[12,10,8],previous,
          price=>change({previous:price}),price=>'昨收 '+price+' 元'))
      }
      if (previous===8) {
        items.push(action('reverse',s.reversed ? '换回收盘价高于开盘价的例子' : '反过来，试试收盘价低于开盘价',
          ()=>change({reversed:!s.reversed}),true))
      }
    }
    return {items,formula:explain(bar,values,basis),
      result:compared ? describeDay(values) : '箭头从今天的开盘价指向今天的收盘价。点「从昨收看」，换成从昨天的收盘价出发。箭头还向上吗？'}
  },s=>s.compared)
}
