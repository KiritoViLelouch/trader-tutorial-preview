import {money,whole} from './numbers.js'
import {experiment,action,row,switches} from './experiment.js'
import {quotesGaps} from './quotes.js'
import {indexQuote,companyPrices,comparison,differenceText,bids,asks,depth,
  replayBook,companies,ranked,rankColumns} from './quotes-math.js'
import {quotePair,quoteBook,changedBook,quoteRanks} from './quotes-visuals.js'

const direction=n=>n===0?'和昨天收盘时一样':(n>0?'涨 ':'跌 ')+money(Math.abs(n),0)+'%'

/** @type {import('./story.js').Lab} */
function commonLine(state,save) {
  const initial={price:9.8,aligned:false,percent:false,scope:false,rebased:false}
  return experiment(state,save,initial,quotesGaps[1],(sample,change)=>{
    const {price,aligned,percent,scope,rebased=false}=sample
    const {indexRate,stockRate,gap,missing}=comparison({price,prev:10},indexQuote,aligned)
    const chart=quotePair({...sample,indexRate,stockRate},()=>change({scope:!scope}),()=>change({aligned:!aligned,percent:false,rebased:false}))
    const items=[chart]
    if (!aligned) return {items,result:'指数用点，股价用元。点「街区指数」看看晴禾在不在里面，再点「对齐昨天的收盘价」。'}
    const scale=action('scale',percent?'看原来的点数和股价':'换成涨跌幅',()=>change({percent:!percent,rebased:false}),!percent)
    const normalize=action('normalize',rebased?'看涨跌幅':'都从 100 开始',()=>change({percent:true,rebased:!rebased}))
    if (!percent) return {items:[chart,row(scale,normalize)],result:'把昨天收盘时的数都当成 100，再看今天谁涨得多。点「都从 100 开始」试试。'}
    const prices=switches('只改晴禾的股价',companyPrices,price,n=>change({price:n}),n=>money(n)+' 元')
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
    if (side==='总览') return {items,result:'这张表叫盘口。同一个价的单子加在一起，排成一行，叫一档。点买方或卖方，看看前五档一共有多少股。'}
    const other=side==='买'?'卖':'买'
    const buttons=row(action('all','回到总览',()=>change({...initial,unit},'quote-side-'+side)),
      action('other','看'+other+'方',()=>openSide(other)))
    if (side==='买' && five) buttons.append(action('six',slip?'只看五档':'再看第六档买单',()=>change({slip:!slip,count:slip?5:6})))
    items.push(buttons)
    if (side==='买') items.push(switches('换一张行情表',['五档','只见两档','无行情'],sample,
      value=>change({sample:value,count:value==='只见两档'?2:0,slip:false})))
    items.push(switches('数量单位',['股','手'],unit,unit=>change({unit}),u=>u==='手'?'手（100 股）':'股'))
    if (!size) return {items,result:'看不到行情，不知道有多少股在排队。不能说没人愿意买卖。'}
    if (total==null) return {items,result:'从'+side+'一开始，点要数到的那一行。'}
    const sum=count>1?levels.slice(0,count).map(l=>whole(l.qty/divisor)).join(' ＋ ')+' ＝ '+whole(total/divisor)+' '+unit+'。':''
    const formula=sum+(unit==='手'?whole(total/100)+' × 100 ＝ '+whole(total)+' 股。':'')
    const range=count===1?'只看'+side+'一':'从'+side+'一数到第 '+count+' 档'
    const result=(size===2?'只见两档。':'')+range+'，'+(count===6?'加上第六档一共 ':'屏幕上合计挂着 ')+
      whole(total)+' 股。'+(count===6?'平常看前五档，不包括买六。':'这些单子还没成交。')
    return {items,formula,result}
  },s=>s.count>0)
}

/** @type {import('./story.js').Lab} */
function receipts(state,save) {
  const initial={event:/** @type {import('./quotes-math.js').BookEvent} */ ('原状'),open:false,known:true}
  return experiment(state,save,initial,quotesGaps[3],({event,open,known},change)=>{
    const view=replayBook(event,known)
    const {unknown,latest,volume,bids:visible,removed,orders}=view
    const labels={全撤:'买家撤回 500 股',成交:'有人按 10 元卖给他 500 股',部分:'换成两张买单，撤掉 300 股那张'}
    const items=[
      switches('选一种情况，看看买单怎么消失的',/** @type {import('./quotes-math.js').BookEvent[]} */ (['全撤','成交','部分']),event,
        e=>change({event:e,open:false}),e=>labels[e]),
      changedBook({...view,open},()=>change({open:!open}))]
    if (event==='原状') return {items,result:'换个小一点的例子。这里只有一张 500 股的买单。先让买家撤单，再试试有人卖给他。'}
    const actions=row(action('origin','回到买单还在的时候',()=>change(initial)))
    if (event!=='部分') actions.append(action('sixth',known?'要是看不到原来的买六呢？':'再显示原来的买六',()=>change({known:!known})))
    items.push(actions)
    const formula=event==='部分'?'原有 '+orders[0]+' 股和 '+orders[1]+' 股两张买单。撤掉第一张，余 '+visible[0].qty+' 股。':
      unknown?'原来的买六现在排第五。看不到这一档，就算不出新的五档合计。':'前五档想买的股数是 1,500 − 500 ＋ 600 ＝ 1,600 股。'
    const result=open ? '买一'+(event==='成交'?'成交':'撤掉')+' '+removed+' 股。现在买一的价格是 '+money(visible[0].price)+
      ' 元，最近一笔成交价是 '+money(latest)+' 元，到现在一共成交了 '+whole(volume)+' 股。' :
      '只看报价，能确认有没有新成交吗？点“查看成交记录”查一查。'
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
    if (!included.length) return {items,result:'先勾选至少一家公司，再看谁排在前面。'}
    const top=rows.filter(r=>r.rank===1).map(r=>r.name)
    if (!top.length) return {items,result:'这一列有数字没查到。点另一个列名试试。'}
    const order=column==='volume'?'按累计成交股数从多到少排':'按'+rankColumns[column]+'从高到低排'
    const result='在这 '+included.length+' 家里，'+order+'，'+top.join('、')+(top.length>1?'并列':'现在')+'第一。'
    return {items,result}
  },s=>s.sorted)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const quotesLab={1:commonLine,2:countLevels,3:receipts,4:leaderboard}
