import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row,switches,adjusters} from './experiment.js'
import {limitSteps} from './limit-steps.js'
import {advanceLimits,waitDifference} from './habit-math.js'

const signed = n=>money(n,0,true)+' 元'

function salesComparison(today,later,totals,show) {
  const frame = el('div','sale-comparison')
  for (const entry of [{label:'今天卖',value:today,pnl:totals.sell},{label:'明天卖',value:later,pnl:totals.wait}]) {
    const side = el('div')
    side.append(el('span','',entry.label),el('strong','',entry.value+' 元'))
    if (show) {
      const result = entry.pnl===0 ? '不赚不亏' :
        (entry.pnl<0?'一共亏了 ':'一共赚了 ')+money(Math.abs(entry.pnl),0)+' 元'
      side.append(el('span','',result))
    }
    frame.append(side)
  }
  return frame
}

/** @type {import('./story.js').Lab} */
export function compareWaiting(state,save) {
  const start = {tries:70,days:0,received:false,stock:false,later:5,show:false}
  return experiment(state,save,start,null,(s,change)=>{
    if (!s.stock) {
      const advance = (times,days,early=false)=>change(advanceLimits(s,times,days,early))
      const once = action('once','只再抽一次卡',()=>advance(1,0))
      const early = action('early','假设下次就抽到',()=>advance(1,0,true))
      once.disabled = s.received
      early.disabled = s.received || s.tries>=89
      const together = [1,10,20].map(n=>action('both-'+n,'一起走 '+n+' 步',()=>advance(n,n)))
      const items = [
        limitSteps(s),
        row(once,action('tomorrow','股票再等一天',()=>advance(0,1)),early),
        adjusters('每走一步，抽一次卡，股票多等一天',...together),
        row(action('compare','收起抽卡的例子，比比今天卖和明天卖',()=>change({stock:true}),true))
      ]
      const result = (s.received?'卡已经拿到。':'这张卡最迟再试 '+(90-s.tries)+' 次就能得到。')+
        '股票什么时候能回到 10 元，甚至能不能回去，谁也说不准。'
      return {items,formula:s.received?'你在第 '+s.tries+' 次抽到了想要的卡，不用再抽。':
        '90 − '+s.tries+' ＝ '+(90-s.tries)+' 次。',result}
    }
    const {later,show} = s
    const totals = waitDifference(10,1,7,later)
    const items = [
      el('p','note',show?'买这 1 股花了 10 元，另付了 1 元手续费。即使把股票卖了，这 1 元手续费也不会退。'+
        '像这样已经花掉、以后也拿不回来的钱，叫沉没成本。股票还在手里，按你选的价格，明天卖掉可以收回 '+later+' 元。':
        '先不看当初付了多少钱。你只卖 1 股，这次卖出不收费用。'),
      salesComparison(7,later,totals,show),
      switches('假设明天一股能卖多少钱？',[5,7,10],later,n=>change({later:n}),n=>n+' 元'),
      row(action('return','回去看抽了多少次',()=>change({stock:false})),
        action('old-cost',show?'先不看买价和手续费':'把买价和手续费也算上',()=>change({show:!show}),!show))
    ]
    const extra = totals.extra
    const formula = show?'今天卖，盈亏是 7 − 10 − 1 ＝ −4 元。明天卖，盈亏是 '+later+' − 10 − 1 ＝ '+signed(totals.wait)+'。':
      '用明天的卖价减去今天的卖价，'+later+' − 7 ＝ '+signed(extra)+'。'
    const result = '多等一天，按每股 '+later+' 元卖，'+(extra===0?'拿到的钱和今天卖一样多。':
      '会比今天卖'+(extra>0?'多得':'少得')+' '+Math.abs(extra)+' 元。')
    return {items,formula,result}
  },s=>s.stock && s.show)
}
