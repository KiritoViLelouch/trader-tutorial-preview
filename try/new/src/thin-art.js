import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {delistingGaps} from './delisting.js'
import {consolidate,histories,otherLimits,sale,splitRule,spread,warningCase} from './delisting-math.js'
import {delistingQuote,delistingSlip,delistingSplit,delistingTape} from './delisting-visuals.js'

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const shares=n=>whole(n)+' 股'
const field=(label,value)=>({label,value})
const historyNames=['从没并过','半年前 2 合 1','22、16 个月前分别 10 合 1 和 20 合 1','22、16 个月前分别 10 合 1 和 25 合 1']

/** @type {import('./story.js').Lab} */
function seeConsolidation(state,save) {
  const initial={view:'split',shareCount:100,combined:false,lower:false,observe:0,record:0,
    venue:0,days:9,low:false,marketSmall:false,marketDays:29,afterStay:false,seen:false}
  return experiment(state,save,initial,delistingGaps[4],(s,change)=>{
    const {view,shareCount,combined,lower,observe,record,venue,days,low,marketSmall,marketDays}=s
    if (view==='split') {
      const split=consolidate(shareCount,.50,10)
      const items=[delistingSplit({beforeShares:shareCount,beforePrice:.50,ratio:10,
        afterShares:combined?split.shares??undefined:undefined,afterPrice:combined?split.price:undefined,
        total:combined?split.value??undefined:undefined})]
      if (!combined) items.push(action('apply-split','十股合成一股',()=>change({combined:true},'check-recent'),true))
      items.push(action('split-lot',shareCount===100?'试原有 103 股':'换回原有 100 股',()=>change({shareCount:shareCount===100?103:100})))
      if (combined) items.push(row(action('show-split-prices','看看合后两种价格',()=>change({view:'prices',observe:0},'换合后报价')),
        action('check-recent','查近两年并股记录',()=>change({view:'history'},'换过去的并股记录'),true)))
      return {items,result:!combined?'先按没有新成交的情形核账。':split.whole?
        '合后 '+shares(split.shares)+'，合计 '+usd(split.value)+'。股数和每股价格一起变。':'原股数不能整除。零股怎么处理要看公司公告。'}
    }

    if (view==='prices') {
      const price=lower?.80:5
      const items=[delistingSlip({title:'原有 100 股的合后行情',fields:[field('仍持有','10 股'),field('当前每股',usd(price)),field('持股估值',usd(price*10))]}),
        selectOne('换合后报价',[false,true],lower,lower=>change({lower,observe:0}),lower=>lower?'后来回落的一组':'维持原价的一组')]
      if (observe===0) items.push(action('observe-next','核到第 10 个营业日',()=>change({observe:1},'observe-next'),true))
      if (observe===1) items.push(action('observe-next','再核月末和近 30 日',()=>change({observe:2,seen:true},'check-recent'),true))
      items.push(action('check-recent','查近两年并股记录',()=>change({view:'history'},'换过去的并股记录')))
      return {items,result:observe===0?'这是合后另给的价格，能不能恢复还要看随后的观察。':observe===1?
        '本例给足 10 个营业日的同一收盘买价。'+(lower?'仍低于 1 美元。':'买价达到 1 美元，还要查正式通知和其他上市条件。'):
        '假定到了月末核对日，最近 30 个交易日都按本例同一价格成交。'+
        (lower?'收盘价和平均价都没到 1 美元。':'收盘价和平均价都到了 1 美元，仍须查其他上市条件。')}
    }

    if (view==='history') {
      const rule=splitRule(histories[record])
      const dates=histories[record].map(item=>item.months+' 个月前 '+item.ratio+' 合 1').join('、')
      const status=regular=>regular?'单看并股还可走普通期':'查停牌和退市通知'
      const items=[delistingSlip({title:'普通一美元条件再次失守',fields:[field('过去并股日期',dates||'没有并股'),
        field('两年累计',whole(rule.product)+' 合 1'),field('纳斯达克',status(rule.nasdaq)),field('纽交所',status(rule.nyse))]}),
      selectOne('换过去的并股记录',[0,1,2,3],record,record=>change({record,seen:true}),n=>historyNames[n]),
      action('show-split-low','另查极低价格',()=>change({view:'low'},'另查哪个市场'),true),
      action('show-split-prices','看看合后两种价格',()=>change({view:'prices',observe:0},'换合后报价')),
      action('split-other','查并股后的其他指标',()=>change({view:'other-rule'},'split-other')),
      action('split-back','回股数换算',()=>change({view:'split'},'split-lot'))]
      return {items,result:rule.recent?'过去一年有并股，两边都不给普通期。':
        '没有一年内的记录，再看两年累计。纳斯达克达到 250 合 1、纽交所达到 200 合 1，各自不走普通期。'}
    }

    if (view==='other-rule') return {items:[delistingSlip({title:'查并股后其他持续上市条件',fields:[
      field('纳斯达克','其他受损指标要先补好，再满足买价观察。'),
      field('纽交所','禁止导致其他持续上市条件失守的并股。')]}),
    action('split-other','回并股记录',()=>change({view:'history'}))],result:'每股价格达到一美元，还有其他上市条件要核。'}

    if (view==='size') {
      const value=marketSmall?4990000:5000000
      if (!s.afterStay) return {items:[delistingSlip({title:'纳斯达克 · 上市证券合计市值',fields:[
        field('500 万美元门槛','已获批，执行被暂停'),field('暂停期间','不计天数')]}),
        action('market-trial','假设暂停已解除，试算门槛',()=>change({afterStay:true},'market-quote'),true),
        action('market-back','回极低价格核对',()=>change({view:'low'},'另查哪个市场'))],
      result:'先查美国证监会（SEC）的解除令。从解除后的首个营业日起才计数。核对时尚未查到解除令。'}
      const size=otherLimits(marketDays,.50,.50,value,s.afterStay).size
      const items=[delistingSlip({title:'假设已解除暂停 · 市值试算',fields:[field('本组上市证券合计市值',usd(value)),
        field('解除后连续观察',marketDays+' 个营业日')]}),
      row(action('market-quote',marketSmall?'换成恰好 500 万美元':'换成 499 万美元',()=>change({marketSmall:!marketSmall})),
        action('market-days',marketDays===29?'补到 30 个营业日':'退回第 29 个营业日',()=>change({marketDays:marketDays===29?30:29}))),
      action('market-back','回极低价格核对',()=>change({view:'low'},'另查哪个市场'))]
      return {items,result:size?'若解除后连续 30 个营业日低于 500 万美元，单看这一条没有普通补救时间。':
        '解除后要连续 30 个营业日都低于 500 万美元。恰好 500 万不算低于。'}
    }

    const price=venue===0?(low?.11:.10):(low?.09:.10)
    const limits=otherLimits(days,venue===0?price:.50,venue===1?price:.50)
    const triggered=venue===0?limits.nasdaq:limits.nyse
    const items=[delistingSlip({title:venue===0?'纳斯达克另查极低买价':'纽交所 · 按 2026 年实务试算',
      fields:[field(venue===0?'收盘买价':'成交价',usd(price)),...(venue===0?[field('连续营业日',String(days))]:[])]}),
    selectOne('另查哪个市场',[0,1,2],venue,venue=>{
      if (venue===2) change({view:'history'},'换过去的并股记录')
      else change({venue,low:false})
    },n=>['纳斯达克','纽交所','回并股记录'][n]),
    action('price-edge',low?'回到 0.10 美元':venue===0?'换成 0.11 美元':'换成 0.09 美元',()=>change({low:!low})),
    action('other-entry','还有别的门槛吗',()=>change({view:'size',afterStay:false},'market-trial'))]
    if (venue===0) items.push(action('price-days',days===9?'补到第 10 个营业日':'退回第 9 个营业日',()=>change({days:days===9?10:9})))
    const guide=venue===0?'连续 10 个营业日的收盘买价都在 0.10 美元或以下，不用先等满 30 天。':
      '本例看成交价低于 0.10 美元，刚好相等不算。'
    const formula=venue===1?'2027 年 7 月 1 日起，任一交易日收盘价低于 0.25 美元，触发停牌和退市程序。':undefined
    return {items,formula,result:guide+(triggered?'本例查停牌和退市通知。':'本例没到这里的条件。')}
  },s=>s.seen)
}

const snapshots=[
  {label:'退市前对照 · 原市场的报价',bid:.99,ask:1.01,volume:100,enabled:true},
  {label:'场外只接四十股',bid:.60,ask:1.20,volume:40,enabled:true},
  {label:'场外无人报买',bid:null,ask:1.20,volume:0,enabled:true},
  {label:'券商不支持',bid:null,ask:null,volume:0,enabled:false},
  {label:'场外新的买家',bid:.98,ask:1.02,volume:100,enabled:true}
]

/** @type {import('./story.js').Lab} */
function checkBuyer(state,save) {
  const initial={sample:0,stage:0,finished:false,documents:false,restructure:false,seen:false}
  return experiment(state,save,initial,delistingGaps[5],(s,change)=>{
    const {sample,stage,finished,documents,restructure}=s
    const quote=snapshots[sample]
    const settlement=finished?sale(100,quote.volume,quote.bid,quote.enabled):undefined
    if (documents&&settlement) return {items:[delistingSlip({title:'公司文件另查',fields:[field('公司状态',restructure?'重组中':'仍在经营'),
      field('原股份',restructure?'旧股可能被注销，要看正式重组文件':'本例原股份仍有效'),
      field('你这张卖单后还剩',shares(settlement.remaining))]}),
    row(action('file-business','仍在经营',()=>change({restructure:false})),action('file-restructure','进入重组',()=>change({restructure:true}))),
    action('file-back','回卖单',()=>change({documents:false},'company-file'))],result:restructure?'卖单只记成交后的余股。重组后还有哪些权利，查正式文件。':'公司文件讲股份是否有效。你还持有几股，要查自己的成交记录。'}
    const difference=stage>=2&&quote.enabled?spread(quote.bid,quote.ask):null
    const figure=delistingQuote({beforeExit:sample===0,bid:stage>=2&&quote.enabled?quote.bid:undefined,ask:stage>=2&&quote.enabled?quote.ask:undefined,
      support:stage>0?quote.enabled:undefined,capacity:stage>=3&&quote.enabled?quote.volume:undefined,
      held:settlement?.remaining??100,net:settlement?.net,spread:difference??undefined,
      fields:settlement?.filled?[field('实际成交',shares(settlement.filled)),field('本笔费用',usd(settlement.fee))]:[]})
    const items=[figure,selectOne('换一张独立快照',[0,1,2,3,4],sample,sample=>change({sample,stage:0,finished:false,restructure:false}),n=>snapshots[n].label)]
    if (stage===0) items.push(action('thin-next','先查券商支持吗',()=>change({stage:1},'thin-next'),true))
    if (stage===1&&quote.enabled) items.push(action('thin-next','再查今天有人报买吗',()=>change({stage:2},'thin-next'),true))
    if (stage===2) items.push(action('thin-next','查买家够接几股',()=>change({stage:3},'thin-sell'),true))
    if (stage===3&&!finished) items.push(action('thin-sell','按可接数量报卖',()=>change({finished:true,seen:true},'company-file'),true))
    if (stage===1&&!quote.enabled&&!finished) items.push(action('thin-sell','查退回来的卖单',()=>change({finished:true,seen:true},'company-file'),true))
    if (finished) {
      items.push(action('company-file','查公司文件',()=>change({documents:true},'file-business')))
      if (sample!==4) items.push(action('other-buyer','新买家愿接全部',()=>change({sample:4,stage:0,finished:false,restructure:false},'thin-next')))
    }
    if (!stage) return {items,result:sample===0?'这是退市前的对照。退市后要另找买家。每张快照从 100 股开始。':'场外另试一张卖单，从持有 100 股开始。旧成交价不能当成今天的买价。'}
    if (settlement) return {items,result:settlement.filled?
      '这张卖单净到账 '+usd(settlement.net)+'，还剩 '+shares(settlement.remaining)+'。'+(settlement.remaining?'余单撤回。':'全部成交。'):
      (quote.enabled?'今天无人报买。':'券商不支持这一笔。')+'没有成交，够不到的报价不当到账。仍有 '+shares(settlement.remaining)+'。'}
    if (!quote.enabled) return {items,result:'券商不支持，不能假定能提交成交。'}
    if (stage===1) return {items,result:'券商支持。接下来还要看这时有没有买盘。'}
    if (quote.bid==null) return {items,result:'当前没有买价。价差缺一边，不用 0 填。'}
    return {items,result:stage===2?'当前买卖报价的差是 '+usd(difference)+'。这不是卖掉全部股份的价。':
      '此刻买家肯接 '+shares(quote.volume)+'，最多按这个量成交。'}
  },s=>s.seen)
}

const warnings=/** @type {{time:string,text:string,price?:number,shares?:number,identity?:string,kind:'message'|'trade'|'quote'}[]} */ ([
  {time:'09:35',text:'有人买入',price:.50,shares:200,identity:'买家就是后来发消息的人',kind:'trade'},
  {time:'10:00',text:'群里传“大订单”，没有出处',identity:'发话人同 09:35 的买家',kind:'message'},
  {time:'10:02',text:'另一些人成交',price:.80,shares:50,kind:'trade'},
  {time:'10:04',text:'群里仍喊涨，后来者买入',price:1,shares:200,identity:'卖家就是群里发话的人',kind:'trade'},
  {time:'10:06',text:'后来给出的买价，仅为报价',price:.40,kind:'quote'}
])

/** @type {import('./story.js').Lab} */
function followWarning(state,save) {
  const initial={through:0,stop:'',view:'first',answer:'',price:/** @type {number|null} */ (.40),seen:false}
  return experiment(state,save,initial,delistingGaps[6],(s,change)=>{
    const {through,stop,view,answer,price}=s
    if (view==='compare') {
      const data=warningCase(price)
      const terms=price==null?'没有买家，未成交。':
        '本例买家能接 200 股。后来者按每股 '+money(price)+' 美元卖完 200 股，不计费。'
      const fields=[field('模拟调查中卖方差额',signed(data.speaker)),field('后来者到账',usd(data.received)),
        ...(data.net==null?[field('后来者仍有',shares(data.held))]:[field('后来者净差',signed(data.net))])]
      return {items:[delistingSlip({title:'后来者的账',note:terms,fields}),selectOne('换后来给的买价',[.40,1.10,null],price,
        price=>change({price}),n=>n==null?'后来没有买家':money(n)+' 美元'),
      action('warning-back','回模拟调查',()=>change({view:'investigate'},'warning-outcome'))],
      result:data.net==null?'没有到账，股份仍在。':'后来涨跌会改这本账，但并不能证明订单消息真。'}
    }

    if (view==='investigate') {
      const right=answer==='10:04'
      const picker=selectOne('哪笔接走了发话者的股',['',...warnings.map(event=>event.time)],answer,
        answer=>change.answer({answer},'哪笔接走了发话者的股'),n=>n||'挑出那笔实际成交')
      const items=[delistingTape({events:warnings,investigated:true,stop,selected:answer}),picker]
      if (right) items.push(action('warning-outcome','换后来报价，看两本账',()=>change({view:'compare',seen:true},'换后来给的买价'),true))
      items.push(action('warning-back','回第一遍记录',()=>change({view:'first',answer:''},'标记最迟停下的时刻')))
      const hint=answer==='10:06'?'等到后续报价才查已经晚了，回到 10:04 的成交对手。':
        '这一刻可以先停下来，不过尚未发生后来者接手那笔。'
      return {items,result:'这份身份来自事后模拟调查。请找后来者已经接手的那笔成交。',
        judgment:answer?judged(right,'10:04 的模拟记录显示，后来者从发消息的人手上接走了股票。',hint):undefined}
    }

    const events=warnings.slice(0,through).map(({identity,...event})=>event)
    const items=[delistingTape({events,stop:stop||undefined})]
    if (through) items.push(selectOne('标记最迟停下的时刻',['',...events.map(event=>event.time)],stop,
      stop=>change({stop}),time=>time||'选最迟停下的时刻'))
    if (through<warnings.length) items.push(action('warning-next','揭下一条记录',()=>change({through:through+1},
      through+1===warnings.length?'标记最迟停下的时刻':'warning-next'),true))
    else if (stop) items.push(action('warning-investigate','第二遍：翻模拟调查',()=>change({view:'investigate'},'哪笔接走了发话者的股'),true))
    return {items,result:stop?(stop==='09:35'?'你在第一笔就停下来。公开记录只告诉你有人成交。':
      '已标记 '+stop+'。第一遍只有消息和成交；10:00 的消息已经没有可查的出处。'):
      '只读这时公开看见的记录，先标下自己最迟愿意停的时刻。'}
  },s=>s.seen)
}

export const thinLab={4:seeConsolidation,5:checkBuyer,6:followWarning}
