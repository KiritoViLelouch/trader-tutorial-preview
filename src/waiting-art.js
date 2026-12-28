import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row,switches,adjusters} from './experiment.js'
import {limitSteps} from './limit-steps.js'
import {advanceLimits,waitDifference} from './habit-math.js'
import {waitingGap} from './habits.js'

const signed = n=>money(n,0,true)+' 元'

function salesComparison(today,later,totals,show) {
  const frame = el('div','sale-comparison')
  for (const entry of [{label:'今天卖',value:today,pnl:totals.sell},{label:'明天卖',value:later,pnl:totals.wait}]) {
    const side = el('div')
    side.append(el('span','',entry.label),el('strong','',entry.value+' 元'))
    if (show) side.append(el('span','','总盈亏 '+signed(entry.pnl)))
    frame.append(side)
  }
  return frame
}

/** @type {import('./story.js').Lab} */
export function compareWaiting(state,save) {
  const start = {tries:70,days:0,received:false,stock:false,later:5,show:false}
  return experiment(state,save,start,waitingGap,(s,change)=>{
    if (!s.stock) {
      const advance = (times,days,early=false)=>change(advanceLimits(s,times,days,early))
      const once = action('once','再过一次',()=>advance(1,0))
      const early = action('early','提前得到',()=>advance(1,0,true))
      once.disabled = s.received
      early.disabled = s.received || s.tries>=89
      const together = [1,10,20].map(n=>action('both-'+n,'一起走 '+n+' 步',()=>advance(n,n)))
      const items = [
        limitSteps(s),
        row(once,action('tomorrow','再过一天',()=>advance(0,1)),early),
        adjusters('两边一起走几步',...together),
        row(action('compare','收起卡池，比较卖价',()=>change({stock:true}),true))
      ]
      const result = (s.received?'卡已经拿到。':'这张卡最迟再试 '+(90-s.tries)+' 次就能得到。')+
        '股票回到 10 元没有约定日期。'
      return {items,formula:s.received?'指定卡已在第 '+s.tries+' 次得到，不再计次。':
        '90 − '+s.tries+' ＝ '+(90-s.tries)+' 次。',result}
    }
    const {later,show} = s
    const totals = waitDifference(10,1,7,later)
    const items = [
      el('p','note',show?'原价 10 元，旧手续费 1 元。已经付掉、现在做什么都拿不回的花费，叫沉没成本。':
        '先遮住旧买价和手续费。只卖 1 股，此后不收费用。'),
      salesComparison(7,later,totals,show),
      switches('明天卖价',[5,7,10],later,n=>change({later:n}),n=>n+' 元'),
      row(action('return','回看次数',()=>change({stock:false})),
        action('old-cost',show?'遮住旧账':'打开旧账',()=>change({show:!show}),!show))
    ]
    const extra = totals.extra
    const formula = show?'今天 7 − 10 − 1 ＝ −4 元。明天 '+later+' − 10 − 1 ＝ '+signed(totals.wait)+'。':
      '明天减今天，'+later+' − 7 ＝ '+signed(extra)+'。'
    const result = '从现在起多等一天，按 '+later+' 元卖，'+(extra===0?'拿到的钱一样多。':
      '会比今天卖'+(extra>0?'多得':'少得')+' '+Math.abs(extra)+' 元。')
    return {items,formula,result}
  },s=>s.stock && s.show)
}
