import {el} from './dom.js'
import {money} from './numbers.js'
import {experiment,action,row,switches} from './experiment.js'
import {balancePath} from './balance-path.js'
import {tenReceipts,accountPath} from './method-math.js'

/** @type {import('./story.js').Lab} */
export function addReceipts(state,save) {
  const start = {step:0,loss:5,apart:false}
  return experiment(state,save,start,null,({step,loss,apart},change)=>{
    const net = tenReceipts(loss,apart).slice(0,step)
    const {balances,peaks,maxDrop,high,low} = accountPath(100,net)
    const current = balances.at(-1)
    const chart = balancePath({balances,peaks,steps:10,selected:null})
    const add = action('add-one','再算一张小票',()=>change({step:step+1}),true)
    add.disabled = step>=10
    const begin = action('begin','回到第一笔之前',()=>change({step:0}))
    begin.disabled = !step
    const items = [chart,row(begin,add),
      switches('跳到第几笔？',[8,9,10],step,n=>change({step:n}),n=>'第 '+n+' 笔')]
    if (step===10) {
      items.push(switches('亏钱时每笔亏多少？',[5,4,3],loss,n=>change({loss:n}),n=>'亏 '+n+' 元'),
        switches('两笔亏钱的买卖放在哪儿？',[false,true],apart,v=>change({apart:v}),v=>v?'第 5 和第 10 笔亏钱':'最后两笔连着亏钱'))
    }
    let formula = step===0 ? '开始时账户里有 100 元，中间不存钱也不取钱。' :
      '第 '+step+' 笔，'+balances[step-1]+' '+money(net.at(-1),0,true)+' ＝ '+current+' 元。'
    if (step===10) formula = '100 ＋ 8 × 1 − 2 × '+loss+' ＝ '+current+' 元。'
    const percent = (maxDrop*100).toFixed(2)+'%'
    if (maxDrop>0) formula += '最大回撤是（'+high+' − '+low+'）÷ '+high+' ≈ '+percent+'。'
    const result = '做完 '+step+' 笔，账户还有 '+current+' 元。'+
      (maxDrop>0?'到现在为止，跌得最深的那一次，账户余额从 '+high+' 元降到 '+low+' 元，少了 '+percent+'。':'到现在为止，账户里的钱还没比之前的最高金额少过。')
    if (step===10) items.push(el('p','note',apart?'第 5 笔和第 10 笔亏了钱。这里只比较每笔买卖做完后账户里还有多少钱。':'最后两笔连着亏钱。这里只比较每笔买卖做完后账户里还有多少钱。'))
    return {items,formula,result}
  },s=>s.step===10)
}
