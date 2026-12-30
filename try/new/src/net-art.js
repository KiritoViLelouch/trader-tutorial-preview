import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row} from './experiment.js'
import {netSlips} from './net-slips.js'
import {netSummary,slipsFor} from './method-math.js'
import {netGap} from './methods.js'

/** @typedef {{mode:string,phase:'place'|'groups'|'all'|'table'|'inside',
 *   placed:number[],drawn:number|null,draws:number}} Bag */
const amount = value=>money(value,Number.isInteger(value)?0:2,true)+' 元'

/** @type {import('./story.js').Lab} */
export function sortReceipts(state,save) {
  /** @type {Bag} */
  const start = {mode:'base',phase:'place',placed:[],drawn:null,draws:0}
  return experiment(state,save,start,netGap,({mode,phase,placed,drawn,draws},change)=>{
    const values = slipsFor(mode)
    const stats = netSummary(values)
    const {count,wins,meanWin,meanLoss,ratio,net,average,rate} = stats
    const sorting = phase==='place'
    const board = netSlips(values,sorting?placed:values.map((_,i)=>i),
      sorting?i=>change({placed:[...placed,i]}):undefined)
    const items = [board]
    if (sorting) {
      if (placed.length<values.length) return {items,result:'还有 '+(values.length-placed.length)+' 张待放。先把每张放到对应的一列。'}
      items.push(row(action('groups','平分两列',()=>change({phase:'groups'}),true)))
      return {items,result:'赚的和亏的各有两笔。只在各自那一列里平分，每笔各有多少？'}
    }
    if (phase==='groups') {
      items.push(row(action('all','摊给全部',()=>change({phase:'all'}),true)))
      return {items,formula:'赚（6 ＋ 2）÷ 2 ＝ 4 元。亏（3 ＋ 1）÷ 2 ＝ 2 元。',
        result:'平均赚 4 元，平均亏 2 元。两者相除，4 ÷ 2 ＝ 2，叫盈亏比。现在把赚和亏放在一起，分给几笔？'}
    }
    if (phase==='table' || phase==='inside') {
      if (phase==='table') {
        items.push(row(action('seal','放进袋子',()=>change({phase:'inside'}),true)))
        return {items,formula:'（6 − 2 − 2 − 2）÷ 4 ＝ 0 元。',
          result:'四张纸条合起来是 0 元，摊到每张也是 0 元。抽一次会看到赚 6 元或亏 2 元。'}
      }
      items.push(el('p','note','四张纸条抽到的机会相同。每次看完，都放回去再抽。'),
        row(action('draw',draws?'放回再抽':'抽一张',()=>{
          change({drawn:values[Math.floor(Math.random()*count)],draws:draws+1})
        },true),action('restore','回到原组',()=>change({...start,phase:'all'}))))
      return {items,formula:drawn==null?'袋里仍有四张，平均每张 0 元。':
        '第 '+draws+' 次抽到 '+amount(drawn)+'。袋里四张平均仍是 0 元。',
        result:'四张纸条合起来是 0 元，摊到每张也是 0 元。抽一次会看到赚 6 元或亏 2 元。'}
    }
    const restore = action('original','还原四张',()=>change({mode:'base'}))
    if (mode==='base') {
      items.push(row(action('flat','加一笔 0 元',()=>change({mode:'flat'})),
        action('charge','每笔另扣 1 元',()=>change({mode:'charge'}))),
        row(action('wins','只留赚钱两笔',()=>change({mode:'wins'})),
          action('empty','拿走全部',()=>change({mode:'empty'}))))
    } else if (mode==='flat') {
      items.push(row(action('remove','拿走 0 元',()=>change({mode:'base'}))))
    } else items.push(row(restore))
    items.push(row(action('new-bag','换个袋子',()=>change({phase:'table',mode:'bag'}),true)))
    if (!count) return {items,result:'没有纸条，不能算比例或平均。'}
    const ratioText = ratio==null?'没有亏损样本，盈亏比留空。':
      '平均赚 '+meanWin+' 元，平均亏 '+meanLoss+' 元，盈亏比 '+ratio+'。'
    const formula = '赚钱笔数占总笔数的比例叫胜率。'+wins+' ÷ '+count+' ＝ '+rate*100+'%。'+ratioText+
      '\n'+amount(net)+' ÷ '+count+' ＝ '+amount(average)+'。'
    return {items,formula,result:count+' 笔里赚了 '+wins+' 笔，合计 '+amount(net)+'。把所有结果摊开，平均一笔 '+amount(average)+'。'}
  },s=>s.phase==='inside')
}
