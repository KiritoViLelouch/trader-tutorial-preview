import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {delistingGaps} from './delisting-paper.js'
import {consolidate,histories,otherLimits,sale,splitRule,spread,warningCase} from './delisting-math.js'
import {delistingQuote,delistingSlip,delistingSplit,delistingTape} from './delisting-visuals.js'

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const shares=n=>whole(n)+' 股'
const field=(label,value)=>({label,value})
const historyNames=['看没并过股的公司','看半年前把 2 股并成 1 股的公司','并过两次，最后一次把 20 股并成 1 股','并过两次，最后一次把 25 股并成 1 股']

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
      if (!combined) items.push(action('apply-split','把每 10 股并成 1 股',()=>change({combined:true},'check-recent'),true))
      items.push(action('split-lot',shareCount===100?'改成原来有 103 股':'改回原来有 100 股',()=>change({shareCount:shareCount===100?103:100})))
      if (combined) items.push(row(action('show-split-prices','看并股以后两种可能的股价',()=>change({view:'prices',observe:0},'选择并股后看到的价格')),
        action('check-recent','打开公司过去两年的并股记录',()=>change({view:'history'},'选择公司过去的并股记录'),true)))
      return {items,result:!combined?'先只把旧股换成新股。这里假设还没有新的买卖。':split.whole?
        '你手里的股票变成 '+shares(split.shares)+'，一共还值 '+usd(split.value)+'。股数变少了，每股价格也变高了。':'原来的股数除以 10 有余数。剩下一点凑不成整股，要查公司公告说怎么处理。'}
    }

    if (view==='prices') {
      const price=lower?.80:5
      const items=[delistingSlip({title:'原来有 100 股，并股以后价格怎么走',fields:[field('现在还持有多少股','10 股'),field('现在每股多少钱',usd(price)),field('手里的股票现在值多少',usd(price*10))]}),
        selectOne('选择并股后看到的价格',[false,true],lower,lower=>change({lower,observe:0}),lower=>lower?'股价后来又跌了':'股价后来没再变')]
      if (observe===0) items.push(action('observe-next','看到第 10 个营业日',()=>change({observe:1},'observe-next'),true))
      if (observe===1) items.push(action('observe-next','看这个月最后一个交易日和最近 30 天的记录',()=>change({observe:2,seen:true},'check-recent'),true))
      items.push(action('check-recent','打开公司过去两年的并股记录',()=>change({view:'history'},'选择公司过去的并股记录')))
      return {items,result:observe===0?'这是并股之后的模拟股价。接着看它能不能在接下来的交易日保持在 1 美元或以上。':observe===1?
        '这 10 个营业日，收盘时买家的报价都一样。'+(lower?'这 10 天的收盘买价都低于 1 美元。':'这 10 天的收盘买价都达到 1 美元的要求。公司是否达标，还要看交易所的正式通知和其他上市条件。'):
        '假设今天是这个月最后一个交易日，过去 30 个交易日每天都按图上的同一个价格收盘。'+
        (lower?'当天的收盘价和 30 天的平均收盘价都不到 1 美元。':'当天的收盘价和 30 天的平均收盘价都达到 1 美元的要求。还要查公司是否符合其他上市条件。')}
    }

    if (view==='history') {
      const rule=splitRule(histories[record])
      const dates=histories[record].map(item=>item.months+' 个月前把 '+item.ratio+' 股并成 1 股').join('、')
      const status=regular=>regular?'只看并股记录，交易所通常还会给公司时间改好。':'交易所不会给公司平常那段改好的时间。要查停牌和下市通知。'
      const items=[delistingSlip({title:'假设并股以后，股价又低到了交易所要发通知的程度',fields:[field('公司在哪些时候并过股',dates||'没有并股'),field('两年里并了几次',whole(histories[record].length)+' 次'),
        field('把两年里的并股一起算，多少股变成 1 股？',whole(rule.product)+' 股变成 1 股'),field('纳斯达克',status(rule.nasdaq)),field('纽交所',status(rule.nyse))]}),
      selectOne('选择公司过去的并股记录',[0,1,2,3],record,record=>change({record,seen:true}),n=>historyNames[n]),
      action('show-split-low','看股价特别低时怎么办',()=>change({view:'low'},'选择要看的交易所规则'),true),
      action('show-split-prices','看并股以后两种可能的股价',()=>change({view:'prices',observe:0},'选择并股后看到的价格')),
      action('split-other','看并股以后还要符合什么条件',()=>change({view:'other-rule'},'split-other')),
      action('split-back','回到并股前后股数的计算',()=>change({view:'split'},'split-lot'))]
      return {items,result:rule.recent?'过去一年并过股。如果股价再次低到达不到上市要求，这两家交易所都不会给公司平常那段改好的时间。':
        '过去一年没并过股，就把两年内每次并股的倍数乘起来。算到 250 股并成 1 股，纳斯达克就不给公司平常那段改好的时间。纽交所算到 200 股并成 1 股就不给了。'}
    }

    if (view==='other-rule') return {items:[delistingSlip({title:'并股后，还要符合哪些上市条件？',fields:[
      field('纳斯达克','如果并股让公司达不到其他上市条件，公司得先满足那些条件，然后收盘买价也得连着几天达到要求。'),
      field('纽交所','如果并股会让公司达不到其他上市条件，纽交所就不允许这样并股。')]}),
    action('split-other','回去看公司的并股记录',()=>change({view:'history'}))],result:'股价回到 1 美元以后，也要查公司还符合不符合其他上市条件。'}

    if (view==='size') {
      const value=marketSmall?4990000:5000000
      if (!s.afterStay) return {items:[delistingSlip({title:'纳斯达克怎样看上市证券的总市值',fields:[
        field('500 万美元的规定','这项规定已经获批，但目前暂停执行。'),field('从哪一天开始数？','从恢复执行后的第一个营业日开始数。')]}),
        action('market-trial','假设暂停已经结束，看看市值要求',()=>change({afterStay:true},'market-quote'),true),
        action('market-back','回去看股价特别低时怎么办',()=>change({view:'low'},'选择要看的交易所规则'))],
      result:'先查美国证监会（SEC）有没有宣布恢复执行。要从恢复后的第一个营业日开始数。核对时还没找到恢复执行的通知。'}
      const size=otherLimits(marketDays,.50,.50,value,s.afterStay).size
      const items=[delistingSlip({title:'假设规定恢复执行，看看怎么数',fields:[field('这组上市证券一共值多少钱',usd(value)),
        field('恢复执行后连续看了多久？',marketDays+' 个营业日')]}),
      row(action('market-quote',marketSmall?'把总市值改回 500 万美元':'把总市值改成 499 万美元',()=>change({marketSmall:!marketSmall})),
        action('market-days',marketDays===29?'把观察推进到第 30 个营业日':'回到第 29 个营业日',()=>change({marketDays:marketDays===29?30:29}))),
      action('market-back','回去看股价特别低时怎么办',()=>change({view:'low'},'选择要看的交易所规则'))]
      return {items,result:size?'规定恢复执行后，如果总市值连续 30 个营业日都低于 500 万美元，单看这一条，交易所就不会给公司平常那段改好的时间。':
        '规定恢复执行后，要连续 30 个营业日总市值都低于 500 万美元，才达到这条规则的条件。刚好 500 万美元的日子不算在内。'}
    }

    const price=venue===0?(low?.11:.10):(low?.09:.10)
    const limits=otherLimits(days,venue===0?price:.50,venue===1?price:.50)
    const triggered=venue===0?limits.nasdaq:limits.nyse
    const items=[delistingSlip({title:venue===0?'看纳斯达克怎样处理买价特别低的股票':'看纽交所 2026 年怎样处理成交价特别低的股票',
      fields:[field(venue===0?'收盘买价':'成交价',usd(price)),...(venue===0?[field('这个买价连续出现了几个营业日？',String(days))]:[])]}),
    selectOne('选择要看的交易所规则',[0,1,2],venue,venue=>{
      if (venue===2) change({view:'history'},'选择公司过去的并股记录')
      else change({venue,low:false})
    },n=>['纳斯达克','纽交所','回去看公司的并股记录'][n]),
    action('price-edge',low?'把价格改回 0.10 美元':venue===0?'把买价改成 0.11 美元':'把成交价改成 0.09 美元',()=>change({low:!low})),
    action('other-entry','看有没有其他上市要求',()=>change({view:'size',afterStay:false},'market-trial'))]
    if (venue===0) items.push(action('price-days',days===9?'把观察推进到第 10 个营业日':'回到第 9 个营业日',()=>change({days:days===9?10:9})))
    const guide=venue===0?'如果收盘买价连着 10 个营业日都在 0.10 美元或以下，纳斯达克就不用等满 30 天。':
      '纽交所在这个例子里看成交价。低于 0.10 美元才算，正好 0.10 美元不算。'
    const formula=venue===1?'2027 年 7 月 1 日起，任一交易日收盘价低于 0.25 美元，纽交所就会启动停牌和退市程序。':undefined
    return {items,formula,result:guide+(triggered?'这时要查停牌和退市通知。':'这条停牌和退市条件还没有达到。')}
  },s=>s.seen)
}

const snapshots=[
  {label:'看下市以前的市场报价',bid:.99,ask:1.01,volume:100,enabled:true},
  {label:'看下市以后，买家只接 40 股',bid:.60,ask:1.20,volume:40,enabled:true},
  {label:'看下市以后，没有人想买',bid:null,ask:1.20,volume:0,enabled:true},
  {label:'这家券商不给做这笔场外交易',bid:null,ask:null,volume:0,enabled:false},
  {label:'看下市以后，新买家愿意买 100 股',bid:.98,ask:1.02,volume:100,enabled:true}
]

/** @type {import('./story.js').Lab} */
function checkBuyer(state,save) {
  const initial={sample:0,stage:0,finished:false,documents:false,restructure:false,seen:false}
  return experiment(state,save,initial,delistingGaps[5],(s,change)=>{
    const {sample,stage,finished,documents,restructure}=s
    const quote=snapshots[sample]
    const settlement=finished?sale(100,quote.volume,quote.bid,quote.enabled):undefined
    if (documents&&settlement) return {items:[delistingSlip({title:'看公司文件里写了什么',fields:[field('公司状态',restructure?'重组中':'仍在经营'),
      field('原来的股票还有效吗？',restructure?'原来的股票可能会被取消。要查公司正式的重组文件。':'在这个例子里，原来的股票仍然有效。'),
      field('这张单子卖了以后，你还剩几股',shares(settlement.remaining))]}),
    row(action('file-business','看公司继续经营的情形',()=>change({restructure:false})),action('file-restructure','看公司重组的情形',()=>change({restructure:true}))),
    action('file-back','回到刚才的卖单',()=>change({documents:false},'company-file'))],result:restructure?'卖单写的是成交以后你还剩几股。重组以后股票还有什么权利，要看正式的重组文件。':'公司文件会告诉你原来的股票还算不算数。你还剩几股，要看自己的成交记录。'}
    const difference=stage>=2&&quote.enabled?spread(quote.bid,quote.ask):null
    const figure=delistingQuote({beforeExit:sample===0,bid:stage>=2&&quote.enabled?quote.bid:undefined,ask:stage>=2&&quote.enabled?quote.ask:undefined,
      support:stage>0?quote.enabled:undefined,capacity:stage>=3&&quote.enabled?quote.volume:undefined,
      held:settlement?.remaining??100,net:settlement?.net,spread:difference??undefined,
      fields:settlement?.filled?[field('真正卖了多少股',shares(settlement.filled)),field('这次卖出收了多少费用',usd(settlement.fee))]:[]})
    const items=[figure,selectOne('选择要试哪种下市场景',[0,1,2,3,4],sample,sample=>change({sample,stage:0,finished:false,restructure:false}),n=>snapshots[n].label)]
    if (stage===0) items.push(action('thin-next','先查券商让不让卖',()=>change({stage:1},'thin-next'),true))
    if (stage===1&&quote.enabled) items.push(action('thin-next','看看现在有没有人出价买',()=>change({stage:2},'thin-next'),true))
    if (stage===2) items.push(action('thin-next','查买家愿意买几股',()=>change({stage:3},'thin-sell'),true))
    if (stage===3&&!finished) items.push(action('thin-sell','按买家愿意接的股数提交卖单',()=>change({finished:true,seen:true},'company-file'),true))
    if (stage===1&&!quote.enabled&&!finished) items.push(action('thin-sell','看券商为什么退回这张卖单',()=>change({finished:true,seen:true},'company-file'),true))
    if (finished) {
      items.push(action('company-file','打开公司的正式文件',()=>change({documents:true},'file-business')))
      if (sample!==4) items.push(action('other-buyer','换成有买家肯买全部股票',()=>change({sample:4,stage:0,finished:false,restructure:false},'thin-next')))
    }
    if (!stage) return {items,result:sample===0?'这里是下市以前的模拟报价。下市以后在哪卖、有没有买家，都要重新查。每次模拟都从 100 股开始。':'你有 100 股，现在试着在场外卖。要看现在买家肯出多少钱。'}
    if (settlement) return {items,result:settlement.filled?
      '这张单子扣了费用，到账 '+usd(settlement.net)+'，还剩 '+shares(settlement.remaining)+'。'+(settlement.remaining?'没卖掉的部分已经撤回。':'全部成交。'):
      (quote.enabled?'现在没有买家出价。':'这家券商不支持这笔场外卖出。')+'单子没卖成，到账的钱是 0 美元。仍有 '+shares(settlement.remaining)+'。'}
    if (!quote.enabled) return {items,result:'这家券商不支持这笔场外卖出，所以没有成交。'}
    if (stage===1) return {items,result:'券商允许这笔交易。接下来查有没有买家出价。'}
    if (quote.bid==null) return {items,result:'现在没人出价买，计算价差还缺买家这一边。'}
    return {items,result:stage===2?'买家和卖家现在报的价格每股差 '+usd(difference)+'。要知道能卖几股，还得查买家愿意买多少。':
      '现在买家愿意买 '+shares(quote.volume)+'。这张单子最多能卖出这么多股。'}
  },s=>s.seen)
}

const warnings=/** @type {{time:string,text:string,price?:number,shares?:number,identity?:string,kind:'message'|'trade'|'quote'}[]} */ ([
  {time:'09:35',text:'有人在市场上买进',price:.50,shares:200,identity:'这笔的买家就是后来在群里发消息的人',kind:'trade'},
  {time:'10:00',text:'群里有人说有“大订单”，可是没有出处',identity:'这条话是 09:35 买进股票的人发的',kind:'message'},
  {time:'10:02',text:'另一些人买卖成交',price:.80,shares:50,kind:'trade'},
  {time:'10:04',text:'群里还在说会涨，后来进群的人买进',price:1,shares:200,identity:'卖家就是群里说有“大订单”的人',kind:'trade'},
  {time:'10:06',text:'这是后来买家愿意出的价，还没成交',price:.40,kind:'quote'}
])

/** @type {import('./story.js').Lab} */
function followWarning(state,save) {
  const initial={through:0,stop:'',view:'first',answer:'',price:/** @type {number|null} */ (.40),seen:false}
  return experiment(state,save,initial,delistingGaps[6],(s,change)=>{
    const {through,stop,view,answer,price}=s
    if (view==='compare') {
      const data=warningCase(price)
      const terms=price==null?'没人出价买，股票还没卖出去。':
        '在这个例子里，买家愿意买 200 股。后来买进的人按每股 '+money(price)+' 美元卖完 200 股，不算手续费。'
      const fields=[field('模拟调查里，发消息的人卖出赚了多少',signed(data.speaker)),field('后来买进的人卖出时收到了多少钱',usd(data.received)),
        ...(data.net==null?[field('后来买进的人还剩多少股',shares(data.held))]:[field('后来买进的人卖出时赚亏了多少',signed(data.net))])]
      return {items:[delistingSlip({title:'后来买进的人赚了还是亏了',note:terms,fields}),selectOne('选择后来买家肯出的价格',[.40,1.10,null],price,
        price=>change({price}),n=>n==null?'看后来没人出价买的结果':money(n)+' 美元'),
      action('warning-back','回到事后的模拟调查',()=>change({view:'investigate'},'warning-outcome'))],
      result:data.net==null?'股票没卖掉，一分钱也没到账。股票还在手里。':'后来的股价会改变你最后赚了还是亏了。单凭涨跌不能确认那条“大订单”消息是真的。'}
    }

    if (view==='investigate') {
      const right=answer==='10:04'
      const picker=selectOne('选择后来的人哪一笔买走了发消息者的股票',['',...warnings.map(event=>event.time)],answer,
        answer=>change.answer({answer},'选择后来的人哪一笔买走了发消息者的股票'),n=>n||'选出两边真的成交的那一笔')
      const items=[delistingTape({events:warnings,investigated:true,stop,selected:answer}),picker]
      if (right) items.push(action('warning-outcome','改后来的股价，再比两边赚亏了多少',()=>change({view:'compare',seen:true},'选择后来买家肯出的价格'),true))
      items.push(action('warning-back','回到当时能看到的消息和成交',()=>change({view:'first',answer:''},'选择你会在哪一条停下来')))
      const hint=answer==='10:06'?'10:06 只有报价。回到 10:04，看那笔真实成交是谁买、谁卖。':
        '你可以在这条先停下来。后来的人是在更晚的一笔买到股票的，再往后找。'
      return {items,result:'事后模拟调查认出了谁在买、谁在卖。请选出后来的人已经买到股票的那笔。',
        judgment:answer?judged(right,'对了。模拟调查显示，后来的人在 10:04 从发消息的人手上买了股票。',hint):undefined}
    }

    const events=warnings.slice(0,through).map(({identity,...event})=>event)
    const items=[delistingTape({events,stop:stop||undefined})]
    if (through) items.push(selectOne('选择你会在哪一条停下来',['',...events.map(event=>event.time)],stop,
      stop=>change({stop}),time=>time||'选一个你会停下来的时间'))
    if (events.length) {
      const latest=events.at(-1)
      items.push(action('warning-stop','在 '+latest.time+' 这条停下来',()=>change({stop:latest.time})))
    }
    if (through<warnings.length) items.push(action('warning-next','看下一条消息或成交',()=>change({through:through+1},
      through+1===warnings.length?'选择你会在哪一条停下来':'warning-next'),true))
    else if (stop) items.push(action('warning-investigate','打开事后调查，看那时候是谁在卖',()=>change({view:'investigate'},'选择后来的人哪一笔买走了发消息者的股票'),true))
    return {items,result:stop?(stop==='09:35'?'你选了在第一笔交易时停下来。公开记录只告诉你有人买卖成交。':
      '你选了在 '+stop+' 停下来。那时公开能看到的是消息和成交。10:00 的消息没有能查到的出处。'):
      '一条一条看当时能看到的消息和成交。看到想停的地方，就记下来。'}
  },s=>s.seen||s.view==='investigate'&&!!s.stop)
}

export const thinLab={4:seeConsolidation,5:checkBuyer,6:followWarning}
