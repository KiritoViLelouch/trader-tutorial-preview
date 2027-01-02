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
const days=[30,29,15,7,6,1,0]

/** @type {import('./story.js').Lab} */
function valueOfTime(state,save) {
  const initial={days:30,split:false,oneDay:false,seen:false,previous:null}
  return experiment(state,save,initial,optionsGaps[4],(s,change)=>{
    const quote=quoteAt(s.days)
    const previous=s.oneDay?quoteAt(s.previous??s.days+1).total:undefined
    const next=days[days.indexOf(s.days)+1]
    const figure=s.split?optionsValue({days:s.days,intrinsic:quote.intrinsic,time:quote.time,total:quote.total,
      previous,maximum:172,unit:'整张'}):optionsSlip({title:'模拟的看涨期权',
      fields:[field('离到期还有多久',s.days+' 天'),field('整张期权现在卖多少钱',usd(quote.total))]})
    const jump=selectOne('选择离到期还有几天',days,s.days,days=>change({days,oneDay:false,seen:s.seen||days===0}),
      n=>n===0?'到期那天':n===15?'还剩 15 天':n===7?'还剩 7 天':n===1?'还剩 1 天':'剩 '+n+' 天')
    const items=[figure,jump,action('split-quote',s.split?'收起价格的两部分':'看期权的价格分成哪两部分',()=>change({split:!s.split}))]
    if (next!=null) items.push(action('advance-calendar',next===s.days-1?'往后翻一天':'看下一天有报价的记录',()=>change({days:next,previous:s.days,
      oneDay:true,seen:true},'选择离到期还有几天'),true))
    if (s.days!==30) items.push(action('restart-calendar','回到离到期还有 30 天',()=>change({days:30,oneDay:false},'advance-calendar')))
    const dayChange=s.oneDay?'少了 '+((s.previous??s.days+1)-s.days)+' 天，整张期权少值 '+usd(previous-quote.total)+'。':''
    return {items,result:(s.days===0?'期权到期了。股价还是 50 美元，按说好的 50 美元去买，省不了钱。':
      '股价和说好的买价都是 50 美元。整张期权现在卖 '+usd(quote.total)+'。')+dayChange}
  },s=>s.seen)
}

/** @param {number} day @param {boolean} high */
function quoteCard(day,high) {
  return {title:high?'大家预计股价会跳得更远':'大家预计股价像平时一样变',fields:[field('离到期还有多久',day+' 天'),field('整张期权现在卖多少钱',usd(quoteAt(day,50,high).total))]}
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
      const items=[figures,action('news-change',high?'改回平时的涨跌预期':'让大家觉得股价会跳得更远',()=>change({high:!high}))]
      if (high) items.push(action('news-night','过一个晚上，先不改大家的预期',()=>change({step:1},'news-out'),true))
      return {items,result:high?'股价还是 50 美元，都还剩七天。大家预计股价会跳得更远，把年化的估计从 30% 改到 90%。整张期权多值 '+usd(start-quoteAt(7).total)+'。':
        '股价是 50 美元，还有七天到期。大家一开始估计，换算成一年的波动是 30%。'}
    }
    const restart=action('news-reset','回到还剩七天的时候',()=>change({step:0,high:false,stock:50,noBuyer:false},'news-change'))
    if (step===1) return {items:[optionsCompare({left:quoteCard(7,true),right:quoteCard(6,true)}),
      action('news-out','放出消息，先不改股价',()=>change({step:2,seen:true},'news-stock'),true),restart],
      result:'股价还是 50 美元。大家估计的波动还是年化 90%。只少了一个晚上，整张期权少值 '+usd(start-after)+'。'}
    if (step===2) return {items:[optionsCompare({left:quoteCard(6,true),right:quoteCard(6,false)}),
      action('news-stock','接下来改股票的价格',()=>change({step:3},'选择消息出来后的股价'),true),restart],
      result:'股价还是 50 美元，离到期还有六天。只把大家估计的年化波动降回 30%，整张期权少值 '+usd(after-normal)+'。'}
    const quote=quoteAt(6,stock,false)
    const net=quote.total-start
    const result=net===0?'正好回本':(net<0?'会亏 ':'会赚 ')+usd(Math.abs(net))
    const items=[optionsSlip({title:'消息已经出来，离到期还有六天',fields:[field('股价',usd(stock)),field('现在整张期权卖多少钱',usd(quote.total)),
      field('买期权时付了多少钱',usd(start))]}),selectOne('选择消息出来后的股价',[50,49,51,53],stock,stock=>change({stock}),
      n=>n===50?'股价先留在 50 美元':usd(n)),
    action('news-liquidity',noBuyer?'改回有人肯买':'试试现在没人肯买',()=>change({noBuyer:!noBuyer})),restart]
    return {items,result:noBuyer?'现在只知道估价。没有人买，所以还没卖出去。':stock===50?'先选另一个股价，再比现在的价格和先前买入的价格。':
      '如果照这个价格卖掉，减去原先付的 248 美元，'+result+'。'}
  },s=>s.seen)
}

/** @type {import('./story.js').Lab} */
function sellerDelivery(state,save) {
  // 旧版把另一道题的等式存进了补空回执。保留草稿，只重算已提交的说明。
  if (state.reply) state.reply=feedback(optionsGaps[6],state.draft??'').text
  const initial={side:/** @type {Side} */ ('call'),spot:40,owned:false,stage:'before',seen:false,basisChecked:false,
    deliveries:/** @type {string[]} */ ([])}
  return experiment(state,save,initial,optionsGaps[6],(s,change)=>{
    const {side,spot,owned,stage}=s
    const call=side==='call'
    const viewedDelivery=(stock=owned)=>[...new Set([...(s.deliveries??[]),call?(stock?'covered':'uncovered'):'put'])]
    if (stage==='contrast') return {items:[optionsCompare({left:{title:'把原先买的期权卖掉',fields:[field('原来手里的期权','已经结束'),
      field('还要按约买卖股票吗？','不用交钱或股票')]},right:{title:'卖出一张新的期权',fields:[field('刚卖出期权时收到的钱','150 美元'),field('还要按约买卖股票吗？','可能要交钱或股票')]}}),
    action('writer-back','回到刚才的计算结果',()=>change({stage:'sum'},'writer-contrast'))],result:'把手里这张期权卖掉叫平仓。如果你另外卖出一张新期权，就要答应在别人用掉它时买入或卖出股票。'}
    const trade=writer(side,spot,owned)
    const hasStock=call&&owned
    const basis=hasStock?'你已经有 100 股。当初每股买入价是 '+usd(trade.cost)+'，共付 '+usd(trade.basis)+'。':undefined
    const switchSide=selectOne('选择卖看涨还是卖看跌',/** @type {Side[]} */ (['call','put']),side,side=>change({side,
      spot:side==='call'?40:0,owned:false,stage:'before',basisChecked:false}),kind=>kind==='call'?'卖看涨：答应按 50 美元一股交股票':'卖看跌：答应按 50 美元一股买股票')
    /** @type {HTMLElement[]} */
    const items=[switchSide]
    if (call) items.push(action('writer-stock',owned?'改成手里一股也没有':'改成手里已经有 100 股',()=>change({
      owned:!owned,basisChecked:false,
      ...(trade.assigned&&(stage==='delivery'||stage==='sum'&&owned)?{deliveries:viewedDelivery(!owned)}:{})
    },!owned&&stage==='sum'?'writer-basis':'writer-stock')))
    if (stage==='before') {
      items.unshift(optionsSlip({title:'你卖出期权时答应的事',note:basis,fields:[field('说好每股多少钱','50 美元'),field('一张期权管几股','100 股')]}))
      items.push(action('writer-expiry','看到期时有没有人用掉期权',()=>change({stage:'expiry'},'选择到期那天的股价'),true))
      return {items,result:'期权也可能提前被人用掉。收到券商通知，就要按说好的价格'+(call?'交出 100 股。':'买下 100 股。')}
    }
    items.push(selectOne('选择到期那天的股价',call?[40,70,80]:[0,50],spot,spot=>change({spot,stage:'expiry',basisChecked:false}),usd))
    if (stage==='expiry') {
      items.unshift(optionsSlip({title:'到期时券商发出的模拟通知',note:basis,fields:[field('股票收盘',usd(spot)),field('有人用掉期权了吗？',trade.assigned?'有人用了，你要按约做':'没有人用')]}))
      items.push(action('writer-next',trade.assigned?'看要付多少钱，或交多少股':'算卖这张期权赚了还是亏了',
        ()=>change({stage:trade.assigned?'delivery':'sum',seen:s.seen||!trade.assigned,basisChecked:hasStock&&!trade.assigned,
          ...(trade.assigned?{deliveries:viewedDelivery()}:{})},trade.assigned?'writer-next':'writer-contrast'),true))
      return {items,result:trade.assigned?'有人用掉了期权。看看你实际要交什么。':'到期时没人用这张期权。你不用交钱或股票。'}
    }
    const exchange=optionsDelivery({give:call?shares(trade.giveShares):usd(trade.giveCash),
      receive:call?usd(trade.takeCash):shares(trade.takeShares),label:'有人用了期权，你现在要按约买卖股票',note:stage==='delivery'?basis:undefined})
    if (stage==='delivery') {
      items.unshift(exchange)
      items.push(action('writer-next','再算上卖期权已经收到的钱',()=>change({stage:'sum',seen:true,basisChecked:hasStock},'writer-contrast'),true))
      return {items,result:call&&!owned?'你手里没有股票。照这个例子按市价买齐，要花 '+usd(trade.cover)+'。':'买卖股票用的还是说好的每股 50 美元。'}
    }
    if (hasStock&&!s.basisChecked) {
      items.unshift(optionsSlip({title:'先看原来那 100 股买时花了多少钱',fields:[field('到期股价',usd(spot))],note:basis}))
      items.push(action('writer-basis','算进原来买股票花的钱',()=>change({basisChecked:true,seen:true,...(trade.assigned?{deliveries:viewedDelivery()}:{})},'writer-contrast'),true))
      return {items,result:'先看买股花了多少，再把股票和合约一起算。'}
    }
    if (trade.assigned) items.unshift(exchange)
    items.unshift(optionsSlip({title:'合计',fields:[field('卖出期权时先收到的钱',usd(trade.paid)),field('只算期权的盈亏',signed(trade.net)),
      ...(hasStock?[field('当初买股票花的钱',usd(trade.basis)),field('股票和期权放在一起算的盈亏',signed(trade.combined)),field('还剩多少股',shares(trade.kept))]:[])]}))
    items.push(action('writer-contrast','比较卖掉旧期权和卖出新期权',()=>change({stage:'contrast'},'writer-back')))
    const stockValue=trade.assigned?trade.takeCash:spot*trade.kept
    const stockText=trade.assigned?'你交出原来买的股票，收到 '+usd(stockValue)+'。':
      '股票还在你手里，按收盘价算值 '+usd(stockValue)+'。'
    const combinedText=trade.combined===0?'正好回本':
      (trade.combined<0?'亏了 ':'赚了 ')+usd(Math.abs(trade.combined))
    const formula=hasStock?stockText+'加上你卖出期权时收到的 '+usd(trade.paid)+
      '，再减去当初买股票花的 '+usd(trade.basis)+'。股票和期权合起来，'+combinedText+'。':undefined
    return {items,formula,result:call&&!owned&&trade.assigned?'你得先买股票才能交。股价继续涨，就要花更多钱买股票。这笔亏损没有固定上限。':
      hasStock?(trade.assigned?'手里的股票已经交出。算总盈亏时，当初买股票花的钱扣一次。':'没人用期权，所以你留着 100 股。用收盘价算它们现在值多少。'):'把买卖股票的钱和卖期权先收到的钱一起算。'}
  },s=>s.deliveries?.length===3)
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
    if (resolution==='sell') return {items:[optionsSlip({title:'在这次模拟里，期权提前卖掉了',fields:[field('每股报价','0.05 美元'),
      field('卖掉期权收到多少钱',usd(resolved.soldFor)),field('还需要用掉这张期权吗？','不需要')]}),
    action('exercise-back','回到到期那天的情形',()=>change({resolution:'hold'},'exercise-sell'))],
    formula:'卖掉期权收到多少钱 '+usd(resolved.soldFor)+' − 买入付过 150 美元 ＝ '+signed(resolved.soldFor-150)+'。',
    result:'这一张一共亏了 '+usd(150-resolved.soldFor)+'。你已经把期权卖掉了，不用再交买股的钱或股票。'}
    if (resolution==='waive') return {items:[optionsSlip({title:'你决定不用掉期权',fields:[field('放弃了这张期权值的钱',usd(exercise.value))]}),
      action('exercise-back','回到到期那天的情形',()=>change({resolution:'hold'},'exercise-waive'))],
    result:'要在券商定的截止时间前告诉它你不用这张期权。先查你账户能做什么、几点前要告诉券商，以及缺钱或缺股时它会怎么做。'}

    const status=exercise.exercise?'这种价格下，券商通常会按约买卖股票':'按这个价格，到期时用不上期权'
    const items=[optionsExercise({spot,strike:50,difference:exercise.gap,status,
      due:checked&&call?exercise.giveCash:undefined,cash:checked&&call?cash:undefined,
      shortfall:checked&&call?exercise.shortCash:undefined,shareDue:checked&&!call?exercise.giveShares:undefined,
      owned:checked&&!call?s.shares:undefined,shortShares:checked&&!call?exercise.shortShares:undefined,
      fields:checked?[field('比按市价买卖，整张期权划算了多少',usd(exercise.value))]:[]}),
      selectOne('选择看涨或看跌期权',/** @type {Side[]} */ (['call','put']),side,side=>change({side,spot:side==='call'?50.01:49.99}),
        side=>side==='call'?'看涨：可以按 50 美元一股买股票':'看跌：可以按 50 美元一股卖股票'),
      selectOne('选择到期时的收盘价',[49.99,50.01],spot,spot=>change({spot}),usd),
      call?action('exercise-cash',cash===600?'改成账户里有 5,200 美元':'改成账户里有 600 美元',()=>change({cash:cash===600?5200:600})):
        action('exercise-shares',s.shares?'改成手里一股也没有':'改成手里有 100 股',()=>change({shares:s.shares?0:100}))]
    if (!checked) {
      items.push(action('exercise-check','检查钱或股票还差多少',()=>change({checked:true,seen:true},'exercise-sell'),true))
      return {items,result:'先看到期股价和说好的价格差多少，再看券商通常会怎么做。'}
    }
    items.push(row(action('exercise-sell','试在到期前先把期权卖掉',()=>change({resolution:'sell'},'exercise-back')),
      action('exercise-waive','告诉券商不用这张期权',()=>change({resolution:'waive'},'exercise-back'))))
    if (!exercise.exercise) return {items,result:'这个价格下，你不用交钱或股票。先付的 150 美元也不会退。'}
    if (exercise.shortCash) return {items,result:'还差 '+usd(exercise.shortCash)+'。券商可能提前卖掉期权，也可能请你把钱补足。'}
    if (exercise.shortShares) return {items,result:'还缺 '+shares(exercise.shortShares)+'，算出的差价还没有变成到账的钱。'}
    return {items,result:call?'付完买股票的钱，账户还剩 '+usd(exercise.afterCash)+'，手里多了 '+shares(exercise.afterShares)+'。':
      '交出 100 股，按原约收到 '+usd(5000)+'。'}
  },s=>s.seen)
}

export const deliveryLab={4:valueOfTime,5:afterNews,6:sellerDelivery,7:checkExercise}
