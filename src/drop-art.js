import {el} from './dom.js'
import {money} from './numbers.js'
import {experiment,action,row,switches} from './experiment.js'
import {balancePath} from './balance-path.js'
import {tenReceipts,accountPath} from './method-math.js'
import {dropGap} from './methods.js'

/** @type {import('./story.js').Lab} */
export function addReceipts(state,save) {
  const start = {step:0,loss:5,apart:false}
  return experiment(state,save,start,dropGap,({step,loss,apart},change)=>{
    const net = tenReceipts(loss,apart).slice(0,step)
    const {balances,peaks,maxDrop,high,low} = accountPath(100,net)
    const current = balances.at(-1)
    const chart = balancePath({balances,peaks,steps:10,selected:null})
    const add = action('add-one','接一张收据',()=>change({step:step+1}),true)
    add.disabled = step>=10
    const begin = action('begin','回到起点',()=>change({step:0}))
    begin.disabled = !step
    const items = [chart,row(begin,add),
      switches('直达一笔',[8,9,10],step,n=>change({step:n}),n=>'第 '+n+' 笔')]
    if (step===10) {
      items.push(switches('每笔亏多少',[5,4,3],loss,n=>change({loss:n}),n=>'亏 '+n+' 元'),
        switches('亏损顺序',[false,true],apart,v=>change({apart:v}),v=>'两笔亏损'+(v?'分开':'相邻')))
    }
    let formula = step===0 ? '起点 100 元。每张收据已扣费。' :
      '第 '+step+' 笔，'+balances[step-1]+' '+money(net.at(-1),0,true)+' ＝ '+current+' 元。'
    if (step===10) formula = '100 ＋ 8 × 1 − 2 × '+loss+' ＝ '+current+' 元。'
    const percent = (maxDrop*100).toFixed(2)+'%'
    if (maxDrop>0) formula += '最深（'+high+' − '+low+'）÷ '+high+' ≈ '+percent+'。'
    const result = '做完 '+step+' 笔，账户还有 '+current+' 元。'+
      (maxDrop>0?'到现在，最深一次从 '+high+' 元降到 '+low+' 元，少了 '+percent+'。':'到现在，还没有从高处往下掉过。')
    if (step===10) items.push(el('p','note',apart?'两笔亏损在第 5 和 10 笔。只量每笔结束的余额。':'两笔亏损在第 9 和 10 笔。只量每笔结束的余额。'))
    return {items,formula,result}
  },s=>s.step===10)
}
