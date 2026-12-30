import {action,experiment,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {feedback} from './tasks.js'
import {money,whole} from './numbers.js'
import {optionsGaps} from './options.js'
import {autoExercise,quoteAt,writer} from './options-math.js'
import {optionsCompare,optionsDelivery,optionsExercise,optionsSlip,optionsValue} from './options-visuals.js'

/** @typedef {import('./options-math.js').Side} Side */
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const shares=n=>whole(n)+' 股'
const field=(label,value)=>({label,value})
const days=[30,29,15,7,1,0]

/** @type {import('./story.js').Lab} */
function valueOfTime(state,save) {
  const initial={days:30,split:false,oneDay:false,seen:false}
  return experiment(state,save,initial,optionsGaps[4],(s,change)=>{
    const quote=quoteAt(s.days)
    const previous=s.oneDay?quoteAt(s.days+1).total:undefined
    const figure=s.split?optionsValue({days:s.days,intrinsic:quote.intrinsic,time:quote.time,total:quote.total,
      previous,maximum:172,unit:'整张'}):optionsSlip({title:'这一张看涨期权',
      fields:[field('还能等',s.days+' 天'),field('整张报价',usd(quote.total))]})
    const jump=selectOne('翻日历',days,s.days,days=>change({days,oneDay:false,seen:s.seen||days===0}),
      n=>n===0?'到期':n===15?'剩半月':n===7?'剩七天':n===1?'最后一天':'剩 '+n+' 天')
    const items=[figure,jump,action('split-quote',s.split?'合起票面':'拆开票价',()=>change({split:!s.split}))]
    if (s.days===30||s.days===1) items.push(action('advance-calendar','过一天',()=>change({days:s.days-1,
      oneDay:true,seen:true},'翻日历'),true))
    if (s.days!==30) items.push(action('restart-calendar','回到剩 30 天',()=>change({days:30,oneDay:false},'advance-calendar')))
    const dayChange=s.oneDay?'少这一天，整张少了 '+usd(previous-quote.total)+'。':''
    return {items,result:(s.days===0?'到期时股价仍是 50 美元，按约买省不下钱。':
      '股价和行权价都还是 50 美元，整张报价 '+usd(quote.total)+'。')+dayChange}
  },s=>s.seen)
}

/** @param {number} day @param {boolean} high */
function quoteCard(day,high) {
  return {title:high?'等大消息':'普通的一周',fields:[field('还剩',day+' 天'),field('整张报价',usd(quoteAt(day,50,high).total))]}
}

/** @type {import('./story.js').Lab} */
function afterNews(state,save) {
  const initial={step:0,high:false,stock:50,noBuyer:false,seen:false}
  return experiment(state,save,initial,optionsGaps[5],(s,change)=>{
    const {step,high,stock,noBuyer}=s
    const start=quoteAt(7,50,true).total
    const after=quoteAt(6,50,true).total
    const normal=quoteAt(6,50,false).total
    if (step===0) {
      const figures=high?optionsCompare({left:quoteCard(7,false),right:quoteCard(7,true)}):
        optionsSlip(quoteCard(7,false))
      const items=[figures,action('news-change',high?'回普通一周':'换成等大消息',()=>change({high:!high}))]
      if (high) items.push(action('news-night','过一夜，担心程度不变',()=>change({step:1},'news-out'),true))
      return {items,result:high?'股价都为 50 美元，都还剩七天。波动估计从年化 30% 改到 90%，整张多 '+usd(start-quoteAt(7).total)+'。':
        '先固定股价 50 美元，剩七天。普通波动估计为年化 30%。'}
    }
    const restart=action('news-reset','重回剩七天',()=>change({step:0,high:false,stock:50,noBuyer:false},'news-change'))
    if (step===1) return {items:[optionsCompare({left:quoteCard(7,true),right:quoteCard(6,true)}),
      action('news-out','只换成消息已出',()=>change({step:2,seen:true},'news-stock'),true),restart],
      result:'股价还在 50 美元，波动估计还是年化 90%。只少一天，整张少 '+usd(start-after)+'。'}
    if (step===2) return {items:[optionsCompare({left:quoteCard(6,true),right:quoteCard(6,false)}),
      action('news-stock','放开股价',()=>change({step:3},'消息后的股价'),true),restart],
      result:'都还剩六天，股价都为 50 美元。只把波动估计改回 30%，整张少 '+usd(after-normal)+'。'}
    const quote=quoteAt(6,stock,false)
    const items=[optionsSlip({title:'消息后 · 剩六天',fields:[field('股价',usd(stock)),field('现在整张报价',usd(quote.total)),
      field('之前付出',usd(start))]}),selectOne('消息后的股价',[50,49,51,53],stock,stock=>change({stock}),
      n=>n===50?'股价先留在 50 美元':usd(n)),
    action('news-liquidity',noBuyer?'恢复有买家':'现在没有买家',()=>change({noBuyer:!noBuyer})),restart]
    return {items,result:noBuyer?'只见估价，还没卖成。':stock===50?'先挑另一档股价，再按题给报价比较。':
      '如果照报价卖回，扣掉原先付的 248 美元，净额 '+signed(quote.total-start)+'。'}
  },s=>s.seen)
}

/** @type {import('./story.js').Lab} */
function sellerDelivery(state,save) {
  // 旧版把另一道题的等式存进了补空回执。保留草稿，只重算已提交的说明。
  if (state.reply) state.reply=feedback(optionsGaps[6],state.draft??'').text
  const initial={side:/** @type {Side} */ ('call'),spot:40,owned:false,stage:'before',seen:false,basisChecked:false}
  return experiment(state,save,initial,optionsGaps[6],(s,change)=>{
    const {side,spot,owned,stage}=s
    const call=side==='call'
    if (stage==='contrast') return {items:[optionsCompare({left:{title:'卖回原先买的合约',fields:[field('原先的权利','已经结束'),
      field('履约责任','没有要交的了')]},right:{title:'卖出一张新约定',fields:[field('先收到','150 美元'),field('履约责任','仍在')]}}),
    action('writer-back','回交接记录',()=>change({stage:'sum'},'writer-contrast'))],result:'卖回旧约叫平仓。卖出新约才接下交股或接股的义务。'}
    const trade=writer(side,spot,owned)
    const hasStock=call&&owned
    const basis=hasStock?'旧股 100 股，每股买入价 '+usd(trade.cost)+'，共付 '+usd(trade.basis)+'。':undefined
    const switchSide=selectOne('换卖方答应的事',/** @type {Side[]} */ (['call','put']),side,side=>change({side,
      spot:side==='call'?40:0,owned:false,stage:'before',basisChecked:false}),kind=>kind==='call'?'答应按 50 交股':'答应按 50 买入')
    /** @type {HTMLElement[]} */
    const items=[switchSide]
    if (call) items.push(action('writer-stock',owned?'换成手上没股':'换成已有百股',()=>change({
      owned:!owned,basisChecked:false
    },!owned&&stage==='sum'?'writer-basis':'writer-stock')))
    if (stage==='before') {
      items.unshift(optionsSlip({title:'到期前的义务',note:basis,fields:[field('约定每股','50 美元'),field('这张约定覆盖','100 股')]}))
      items.push(action('writer-expiry','看到期回单',()=>change({stage:'expiry'},'换到期股价'),true))
      return {items,result:'现在也可能提前被指派。若收到通知，要按约'+(call?'交出 100 股。':'买下 100 股。')}
    }
    items.push(selectOne('换到期股价',call?[40,70,80]:[0,50],spot,spot=>change({spot,stage:'expiry',basisChecked:false}),usd))
    if (stage==='expiry') {
      items.unshift(optionsSlip({title:'到期的模拟回单',note:basis,fields:[field('股票收盘',usd(spot)),field('履约通知',trade.assigned?'已被指派':'没有指派')]}))
      items.push(action('writer-next',trade.assigned?'查钱和股票怎么交':'查这笔的合计',
        ()=>change({stage:trade.assigned?'delivery':'sum',seen:s.seen||!trade.assigned,basisChecked:hasStock&&!trade.assigned},trade.assigned?'writer-next':'writer-contrast'),true))
      return {items,result:trade.assigned?'收到履约通知，现在查实际要交什么。':'本张到期没有被指派，没有交收。'}
    }
    const exchange=optionsDelivery({give:call?shares(trade.giveShares):usd(trade.giveCash),
      receive:call?usd(trade.takeCash):shares(trade.takeShares),label:'已被指派 · 卖方交接',note:stage==='delivery'?basis:undefined})
    if (stage==='delivery') {
      items.unshift(exchange)
      items.push(action('writer-next','再算两笔钱',()=>change({stage:'sum',seen:true,basisChecked:hasStock},'writer-contrast'),true))
      return {items,result:call&&!owned?'手头没股，题设按市价补齐要花 '+usd(trade.cover)+'。':'交接按原来写下的每股 50 美元。'}
    }
    if (hasStock&&!s.basisChecked) {
      items.unshift(optionsSlip({title:'先核对旧股成本',fields:[field('到期股价',usd(spot))],note:basis}))
      items.push(action('writer-basis','核对旧股合计',()=>change({basisChecked:true,seen:true},'writer-contrast'),true))
      return {items,result:'先看买股花了多少，再把股票和合约一起算。'}
    }
    if (trade.assigned) items.unshift(exchange)
    items.unshift(optionsSlip({title:'合计',fields:[field('先收到的权利金',usd(trade.paid)),field('只算合约',signed(trade.net)),
      ...(hasStock?[field('旧股成本',usd(trade.basis)),field('连原有股票一起算',signed(trade.combined)),field('余股',shares(trade.kept))]:[])]}))
    items.push(action('writer-contrast','对照卖回旧约',()=>change({stage:'contrast'},'writer-back')))
    const stockValue=trade.assigned?trade.takeCash:spot*trade.kept
    const formula=hasStock?(trade.assigned?'交股收到 ':'未卖旧股市值 ')+usd(stockValue)+
      ' ＋ 先收 '+usd(trade.paid)+' − 买股成本 '+usd(trade.basis)+' ＝ '+signed(trade.combined)+'。':undefined
    return {items,formula,result:call&&!owned&&trade.assigned?'没有旧股可交，股价再涨，补股款还会增加，损失没有固定上限。':
      hasStock?(trade.assigned?'旧股已经交出。合计里只扣一次买股成本。':'没交股，按收盘价算手里 100 股的价值。'):'实际交接和当初收的钱要一起核对。'}
  },s=>s.seen)
}

/** @type {import('./story.js').Lab} */
function checkExercise(state,save) {
  const initial={side:/** @type {Side} */ ('call'),spot:49.99,cash:600,shares:0,checked:false,
    resolution:/** @type {'hold'|'sell'|'waive'} */ ('hold'),seen:false}
  return experiment(state,save,initial,optionsGaps[7],(s,change)=>{
    const {side,spot,cash,checked,resolution}=s
    const call=side==='call'
    const exercise=autoExercise(side,spot,cash,s.shares,'hold')
    const resolved=autoExercise(side,spot,cash,s.shares,resolution)
    if (resolution==='sell') return {items:[optionsSlip({title:'题设提前卖回成交',fields:[field('每股报价','0.05 美元'),
      field('卖回收到',usd(resolved.soldFor)),field('还要行权','不需要')]}),
    action('exercise-back','回到期核对',()=>change({resolution:'hold'},'exercise-sell'))],
    formula:'卖回收到 '+usd(resolved.soldFor)+' − 买入付过 150 美元 ＝ '+signed(resolved.soldFor-150)+'。',
    result:'整张净亏 '+usd(150-resolved.soldFor)+'。卖回成交，不再交股款或股票。'}
    if (resolution==='waive') return {items:[optionsSlip({title:'选择不行权',fields:[field('放弃的整张差价',usd(exercise.value))]}),
      action('exercise-back','回到期核对',()=>change({resolution:'hold'},'exercise-waive'))],
    result:'需要在券商定的截止时间前交指示。先查权限、截止时间和缺钱或缺股时怎么处理。'}

    const status=exercise.exercise?'通常会行权':'这一档不会行权'
    const items=[optionsExercise({spot,strike:50,difference:exercise.gap,status,
      due:checked&&call?exercise.giveCash:undefined,cash:checked&&call?cash:undefined,
      shortfall:checked&&call?exercise.shortCash:undefined,shareDue:checked&&!call?exercise.giveShares:undefined,
      owned:checked&&!call?s.shares:undefined,shortShares:checked&&!call?exercise.shortShares:undefined,
      fields:checked?[field('整张有利差价',usd(exercise.value))]:[]}),
      selectOne('换交付的权利',/** @type {Side[]} */ (['call','put']),side,side=>change({side,spot:side==='call'?50.01:49.99}),
        side=>side==='call'?'看涨：按 50 买股':'看跌：按 50 卖股'),
      selectOne('换到期收盘',[49.99,50.01],spot,spot=>change({spot}),usd),
      call?action('exercise-cash',cash===600?'换成现金 5,200 美元':'换成现金 600 美元',()=>change({cash:cash===600?5200:600})):
        action('exercise-shares',s.shares?'换成手里没有股':'换成手里有 100 股',()=>change({shares:s.shares?0:100}))]
    if (!checked) {
      items.push(action('exercise-check','查交付缺口',()=>change({checked:true,seen:true},'exercise-sell'),true))
      return {items,result:'只按本例到期的有利差额，先看这张合约通常会怎样。'}
    }
    items.push(row(action('exercise-sell','先卖回去',()=>change({resolution:'sell'},'exercise-back')),
      action('exercise-waive','不想行权',()=>change({resolution:'waive'},'exercise-back'))))
    if (!exercise.exercise) return {items,result:'这一档没有交付，先前已付的 150 美元仍不退。'}
    if (exercise.shortCash) return {items,result:'还差 '+usd(exercise.shortCash)+'。券商可能提前卖掉它，也可能要你补钱。'}
    if (exercise.shortShares) return {items,result:'还缺 '+shares(exercise.shortShares)+'，不能把差价当成收到的现金。'}
    return {items,result:call?'交完股款剩 '+usd(exercise.afterCash)+'，手里多了 '+shares(exercise.afterShares)+'。':
      '交出 100 股，按原约收到 '+usd(5000)+'。'}
  },s=>s.seen)
}

export const deliveryLab={4:valueOfTime,5:afterNews,6:sellerDelivery,7:checkExercise}
