import {money,whole} from './numbers.js'
import {experiment,action,row,switches} from './experiment.js'
import {quotesGaps} from './quotes.js'
import {indexQuote,companyPrices,comparison,differenceText,bids,asks,depth,
  replayBook,companies,ranked,rankColumns} from './quotes-math.js'
import {quotePair,quoteBook,changedBook,quoteRanks} from './quotes-visuals.js'

const direction=n=>n===0?'和昨收一样':(n>0?'涨 ':'跌 ')+money(Math.abs(n),0)+'%'

/** @type {import('./story.js').Lab} */
function commonLine(state,save) {
  const initial={price:9.8,aligned:false,percent:false,scope:false,rebased:false}
  return experiment(state,save,initial,quotesGaps[1],(sample,change)=>{
    const {price,aligned,percent,scope,rebased=false}=sample
    const {indexRate,stockRate,gap,missing}=comparison({price,prev:10},indexQuote,aligned)
    const chart=quotePair({...sample,indexRate,stockRate},()=>change({scope:!scope}),()=>change({aligned:!aligned,percent:false,rebased:false}))
    const items=[chart]
    if (!aligned) return {items,result:'这一刻，指数用点，股价用元。先找两边各自的昨收。'}
    const scale=action('scale',percent?'换回原价':'换成涨跌幅',()=>change({percent:!percent,rebased:false}),!percent)
    const normalize=action('normalize',rebased?'看涨跌幅':'都从 100 开始',()=>change({percent:true,rebased:!rebased}))
    if (!percent) return {items:[chart,row(scale,normalize)],result:'晴禾这一家叫个股。各自跟昨收比，能把变化放在同一条线上吗？'}
    const prices=switches('只换晴禾的价格',companyPrices,price,n=>change({price:n}),n=>money(n)+' 元')
    prices.prepend(row(scale,normalize))
    items.push(prices)
    const result=missing ? '—。'+missing+'。' : '同一时刻，街区指数'+direction(indexRate)+'，晴禾纸品'+direction(stockRate)+'。晴禾比指数'+differenceText(gap)+'。'
    return {items,result}
  },s=>s.percent)
}

/** 先呈现完整盘口，放大后同一只手即可从一档数到另一档。
 * @type {import('./story.js').Lab} */
function countLevels(state,save) {
  const initial={side:/** @type {'总览'|'买'|'卖'} */ ('总览'),count:0,slip:false,sample:'五档',unit:'股'}
  return experiment(state,save,initial,quotesGaps[2],({side,count,slip,sample,unit='股'},change)=>{
    const five=sample==='五档'
    const size=five ? 5 : sample==='只见两档' ? 2 : 0
    const buy=bids.slice(0,slip?6:size)
    const sell=asks.slice(0,size)
    const levels=side==='买'?buy:sell
    const total=depth(levels,count)
    const openSide=s=>change({side:s,count:0,slip:false,sample:'五档'},'quote-count-1')
    const divisor=unit==='手'?100:1
    const display=levels=>levels.map(level=>({...level,qty:level.qty/divisor}))
    const chart=quoteBook({side,bids:display(buy),asks:display(sell),count,total:total==null?null:total/divisor,slip,unit},openSide,n=>{
      if (Number.isInteger(n) && n>0 && n<=levels.length) change({count:n})
    })
    const items=[chart]
    if (side==='总览') return {items,result:'这里叫盘口。每行把同价的数量合在一起，叫一档。两边各显示最靠前的五档。'}
    const other=side==='买'?'卖':'买'
    const buttons=row(action('all','回到总览',()=>change({...initial,unit},'quote-side-'+side)),
      action('other','看'+other+'方',()=>openSide(other)))
    if (side==='买' && five) buttons.append(action('six',slip?'只看五档':'看买六底单',()=>change({slip:!slip,count:slip?5:6})))
    items.push(buttons)
    if (side==='买') items.push(switches('试另一张画面',['五档','只见两档','无行情'],sample,
      value=>change({sample:value,count:value==='只见两档'?2:0,slip:false})))
    items.push(switches('数量单位',['股','手'],unit,unit=>change({unit}),u=>u==='手'?'手（100 股）':'股'))
    if (!size) return {items,result:'没有行情数据。能看见的股数未知，不能说没有人愿意买卖。'}
    if (total==null) return {items,result:'从'+side+'一开始，点要数到的那一行。'}
    const sum=count>1?levels.slice(0,count).map(l=>whole(l.qty/divisor)).join(' ＋ ')+' ＝ '+whole(total/divisor)+' '+unit+'。':''
    const formula=sum+(unit==='手'?whole(total/100)+' × 100 ＝ '+whole(total)+' 股。':'')
    const range=count===1?'只看'+side+'一':'从'+side+'一数到第 '+count+' 档'
    const result=(size===2?'只见两档。':'')+range+'，'+(count===6?'连底单一共 ':'屏幕上合计挂着 ')+
      whole(total)+' 股。'+(count===6?'买六不算在五档内。':'这些单子还没成交。')
    return {items,formula,result}
  },s=>s.count>0)
}

/** @type {import('./story.js').Lab} */
function receipts(state,save) {
  const initial={event:/** @type {import('./quotes-math.js').BookEvent} */ ('原状'),open:false,known:true}
  return experiment(state,save,initial,quotesGaps[3],({event,open,known},change)=>{
    const view=replayBook(event,known)
    const {unknown,latest,volume,bids:visible,removed,orders}=view
    const labels={全撤:'买家撤回 500 股',成交:'有人按 10 元卖给他 500 股',部分:'另例，撤掉两单中的 300 股'}
    const items=[
      switches('选一张回执重播',/** @type {import('./quotes-math.js').BookEvent[]} */ (['全撤','成交','部分']),event,
        e=>change({event:e,open:false}),e=>labels[e]),
      changedBook({...view,open},()=>change({open:!open}))]
    if (event==='原状') return {items,result:'原例只挂一张 500 股的买单。先试全撤，再试成交。'}
    const actions=row(action('origin','回到原状',()=>change(initial)))
    if (event!=='部分') actions.append(action('sixth',known?'试缺少买六':'补回买六',()=>change({known:!known})))
    items.push(actions)
    const formula=event==='部分'?'原有 '+orders[0]+' 股和 '+orders[1]+' 股两张买单。撤掉第一张，余 '+visible[0].qty+' 股。':
      unknown?'缺原买六，新第五档未知，合计也未知。':'五档买量 1,500 − 500 ＋ 600 ＝ 1,600 股。'
    const result=open ? '买一'+(event==='成交'?'成交':'撤掉')+' '+removed+' 股。现买一 '+money(visible[0].price)+
      ' 元，最新成交 '+money(latest)+' 元，累计 '+whole(volume)+' 股。' :
      '只看报价，能确认有没有新成交吗？点“对成交记录”查一查。'
    return {items,formula,result}
  },s=>s.event!=='原状' && s.open)
}

const names=companies.map(c=>c.name)

/** @type {import('./story.js').Lab} */
function leaderboard(state,save) {
  const initial={column:/** @type {import('./quotes-math.js').RankColumn} */ ('rise'),
    selected:'青松',included:names,previous:/** @type {number|null} */ (null),sorted:false}
  return experiment(state,save,initial,quotesGaps[4],({column,selected,included,previous},change)=>{
    const rows=ranked(column,included)
    const old=rows.find(r=>r.name===selected)?.rank ?? null
    const view=quoteRanks({rows,column,selected,previous},
      key=>change({column:key,previous:old,sorted:true}),
      name=>change({selected:name,previous:null}),
      name=>change({included:included.includes(name)?included.filter(n=>n!==name):[...included,name],previous:old,sorted:true}))
    const items=[view]
    if (!included.length) return {items,result:'先选范围。至少勾选一家公司，再看谁排在前面。'}
    const top=rows.filter(r=>r.rank===1).map(r=>r.name)
    if (!top.length) return {items,result:'本列数据不齐，暂时排不了名。'}
    const order=column==='volume'?'按累计成交股数从多到少排':'按'+rankColumns[column]+'从高到低排'
    const result='在这 '+included.length+' 家里，'+order+'，'+top.join('、')+(top.length>1?'并列':'现在')+'第一。'
    return {items,result}
  },s=>s.sorted)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const quotesLab={1:commonLine,2:countLevels,3:receipts,4:leaderboard}
