import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row} from './experiment.js'
import {netSlips} from './net-slips.js'
import {netSummary,slipsFor} from './method-math.js'

/** @typedef {{mode:string,phase:'place'|'groups'|'all'|'table'|'inside',
 *   placed:number[],drawn:number|null,draws:number}} Bag */
const amount = value=>money(value,Number.isInteger(value)?0:2,true)+' 元'

/** @type {import('./story.js').Lab} */
export function sortReceipts(state,save) {
  /** @type {Bag} */
  const start = {mode:'base',phase:'place',placed:[],drawn:null,draws:0}
  return experiment(state,save,start,null,({mode,phase,placed,drawn,draws},change)=>{
    const values = slipsFor(mode)
    const stats = netSummary(values)
    const {count,wins,meanWin,meanLoss,ratio,net,average,rate} = stats
    const sorting = phase==='place'
    const board = netSlips(values,sorting?placed:values.map((_,i)=>i),
      sorting?i=>change({placed:[...placed,i]}):undefined)
    const items = [board]
    if (sorting) {
      if (placed.length<values.length) return {items,result:'还有 '+(values.length-placed.length)+' 张小票没分好。点一下小票，它就会放到对应的那一列。'}
      items.push(row(action('groups','分别算平均赚多少、平均亏多少',()=>change({phase:'groups'}),true)))
      return {items,result:'赚钱和亏钱的买卖各有两笔。分开算，赚钱时平均一笔赚多少，亏钱时平均一笔亏多少？'}
    }
    if (phase==='groups') {
      items.push(row(action('all','把四笔合起来算平均',()=>change({phase:'all'}),true)))
      return {items,formula:'赚钱的两笔，平均赚（6 ＋ 2）÷ 2 ＝ 4 元。亏钱的两笔，平均亏（3 ＋ 1）÷ 2 ＝ 2 元。',
        result:'平均赚 4 元，平均亏 2 元。两者相除，4 ÷ 2 ＝ 2，叫盈亏比。如果把赚的和亏的合起来，平均每一笔能赚多少？'}
    }
    if (phase==='table' || phase==='inside') {
      if (phase==='table') {
        items.push(row(action('seal','把四张纸条放进袋子',()=>change({phase:'inside'}),true)))
        return {items,formula:'（6 − 2 − 2 − 2）÷ 4 ＝ 0 元。',
          result:'四张纸条合起来是 0 元，摊到每张也是 0 元。抽一次会看到赚 6 元或亏 2 元。'}
      }
      items.push(el('p','note','四张纸条抽到的机会相同。每次看完，都放回去再抽。'),
        row(action('draw',draws?'放回再抽':'抽一张',()=>{
          change({drawn:values[Math.floor(Math.random()*count)],draws:draws+1})
        },true),action('restore','换回开头的四张小票',()=>change({...start,phase:'all'}))))
      return {items,formula:drawn==null?'袋里仍有四张，平均每张 0 元。':
        '第 '+draws+' 次抽到 '+amount(drawn)+'。袋里四张平均仍是 0 元。',
        result:'四张纸条合起来是 0 元，摊到每张也是 0 元。抽一次会看到赚 6 元或亏 2 元。'}
    }
    const restore = action('original','恢复原来的四张小票',()=>change({mode:'base'}))
    if (mode==='base') {
      items.push(row(action('flat','加一笔不赚不亏的买卖',()=>change({mode:'flat'})),
        action('charge','每笔再扣 1 元费用',()=>change({mode:'charge'}))),
        row(action('wins','只留下赚钱的两笔',()=>change({mode:'wins'})),
          action('empty','拿走所有小票',()=>change({mode:'empty'}))))
    } else if (mode==='flat') {
      items.push(row(action('remove','拿走不赚不亏的那笔',()=>change({mode:'base'}))))
    } else items.push(row(restore))
    items.push(row(action('new-bag','换个袋子',()=>change({phase:'table',mode:'bag'}),true)))
    if (!count) return {items,result:'小票都拿走了，不能算比例或平均。点「恢复原来的四张小票」再试。'}
    const ratioText = ratio==null?'这几笔都没亏钱，没法算平均亏多少，盈亏比留空。':
      '平均赚 '+meanWin+' 元，平均亏 '+meanLoss+' 元，盈亏比 '+ratio+'。'
    const formula = '赚钱笔数占总笔数的比例叫胜率。'+wins+' ÷ '+count+' ＝ '+rate*100+'%。'+ratioText+
      '\n'+amount(net)+' ÷ '+count+' ＝ '+amount(average)+'。'
    return {items,formula,result:count+' 笔里赚了 '+wins+' 笔，合计 '+amount(net)+'。把赚的和亏的合起来，平均一笔 '+amount(average)+'。'}
  },s=>s.phase==='inside')
}
