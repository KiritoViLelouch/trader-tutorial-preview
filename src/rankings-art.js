import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {rankingsGaps} from './rankings.js'
import {boards,rankTest,seatRows,flowLedger,rankDays,rankTrade,rankTotal} from './rankings-math.js'
import {rankingGate,rankingSeat,rankingFlows,rankingTrade,rankingTotals,seatAmount} from './rankings-visuals.js'

/** @typedef {import('./experiment.js').Experiment} Experiment */
/** @typedef {0|1|2} Bid */
/** @typedef {{completedBids?:Partial<Record<number,Bid>>}} RankingsChoices */
/** @typedef {Parameters<typeof rankTest>[0]} RankInputs */

const groups=['甲榜','乙榜','丙榜']
const options=/** @type {Bid[]} */ ([0,1,2])
const bids=['不跟','最多出 27 元','最多出 29.70 元']
const reads=['收盘','振幅','换手']
const note=text=>el('p','note',text)
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const pct=n=>n==null?'还没查到':money(n,Number.isInteger(n)?0:2,true)+'%'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)
const shares=n=>whole(n)+' 股'
const changeText=n=>n===0?'一样多':(n>0?'多 ':'少 ')+yuan(Math.abs(n))
const againstCash=(n,other)=>n===0?'和留现金的朋友一样多':'比'+other+changeText(n)

/** @returns {RankInputs} */
function startingInputs(board,metric) {
  const ahead=metric===0?[5,3,1,1][board]:metric===1?4:5
  return {board,metric,ahead,stock:board===1?-8:8,index:board===1?-1:1,
    low:20,high:board<2?23:26,volume:board<2?2000:3000,float:10000}
}

const threeDays='普通主板看连续三个开市日以内，股票的涨跌幅和对应指数相差有没有达到 20 个百分点。向上、向下都算。科创板和创业板看的是 30 个百分点。到了这条线就算异常波动，公布的是这几天合起来的金额。要用整段的涨跌幅相减，不能把每天的差直接相加。遇到除权，还要按规则调整。主板也有别的条件。比如三天的平均换手率达到前五天平均值的 30 倍，而且这三天合计至少有 20%。新股上市第一天不设涨跌幅限制时，沪深主板和创业板有第一天的披露规则。科创板不套用沪主板这一条。'

/** @type {import('./story.js').Lab} */
function rankGate(state,save) {
  const initial={step:0,board:0,metric:0,changed:false,cases:/** @type {Record<string,Partial<RankInputs>>} */ ({})}
  return experiment(state,save,initial,rankingsGaps[1],(s,change)=>{
    const step=s.step??(s.metric?2:0)
    const metric=step===2?s.metric:0
    const key=s.board+'/'+metric
    const current={...startingInputs(s.board,metric),...s.cases[key]}
    const result=rankTest(current)
    const {value,threshold,rank,qualified,selected}=result
    const main=s.board<2
    const edit=patch=>change({changed:true,cases:{...s.cases,[key]:{...s.cases[key],...patch}}})
    const inputs=metric===0?(main?[{label:'个股涨跌幅',value:pct(current.stock)},
      {label:s.board===0?'上证 A 股指数':'深证 A 股指数',value:pct(current.index)}]:
      [{label:'个股涨跌幅',value:pct(current.stock)}]):metric===1?
      [{label:'最高',value:current.high==null?'还没查到':yuan(current.high)},{label:'最低',value:current.low==null?'还没查到':yuan(current.low)}]:
      [{label:'当天成交',value:current.volume==null?'还没查到':shares(current.volume)},
        {label:'无限售流通股数',value:current.float==null?'还没查到':shares(current.float)}]
    const items=[rankingGate({board:boards[s.board],metric:reads[metric],value,threshold,rank,qualified,selected,fields:inputs})]
    if (step===1) {
      items.push(switches('在哪个板块',[0,1,2,3],s.board,board=>change({board,changed:true}),i=>boards[i]),
        row(action('rank-previous','回去改排名和指数的涨跌幅',()=>change({step:0},'前面有几家')),
          action('rank-metrics','再查振幅和换手率',()=>change({step:2},'按哪一项查'+s.metric),true)))
    } else {
      if (step===2) items.push(selectOne('按哪一项查',[0,1,2],s.metric,metric=>change({metric,changed:true}),i=>'查'+reads[i]))
      items.push(selectOne('前面有几家',[0,1,2,3,4,5],current.ahead,ahead=>edit({ahead}),n=>'前面 '+n+' 家'))
      if (metric===0) items.push(main?selectOne('改变对应指数的涨跌幅',s.board===0?[1,2,null]:[-1,-2,null],current.index,
        index=>edit({index}),n=>n==null?'拿掉指数的涨跌幅':'指数 '+pct(n)):
        selectOne('改变这只股票收盘时的涨跌幅',[8,15,null],current.stock,stock=>edit({stock}),n=>n==null?'拿掉这只股票的涨跌幅':'个股 '+pct(n)))
      else if (metric===1) items.push(selectOne('当天的最低价',[20,null],current.low,low=>edit({low}),n=>n==null?'拿掉最低价':yuan(n)))
      else items.push(selectOne('能自由买卖的股数',[10000,null],current.float,float=>edit({float}),n=>n==null?'拿掉流通股数':shares(n)))
      if (step===0) {
        if (current.ahead>0) items.push(action('rank-remove','拿掉前面的一家',()=>edit({ahead:current.ahead-1})))
        items.push(action('rank-board','换个板块再查',()=>change({step:1},'在哪个板块'+s.board),true))
      } else items.push(action('rank-previous','回去选板块',()=>change({step:1},'在哪个板块'+s.board)),
        more('什么时候要把三天合起来看？',threeDays))
    }
    const units=metric===0&&main?' 个百分点':'%'
    const basis=metric===0?(main?'偏离值＝这只股票的涨跌幅 − 对应指数的涨跌幅。':'这里只看这只股票收盘时涨了或跌了多少。'):
      metric===1?'振幅＝（最高价 − 最低价）÷ 最低价 × 100%。':'换手率＝成交股数 ÷ 无限售流通股数 × 100%。'
    return {items,formula:basis+(metric===1&&s.board===3?'昨天收盘价是 22 元。这里要除以今天的最低价。':'达到条件后，还要看看有没有排进前五名。'),
      result:value==null?'还少一个数字，算不出能不能上榜。把刚才拿掉的数字选回来再试。':
        '按'+reads[metric]+'这一项算，结果是 '+(metric===0?signed(value):money(value,0))+units+'，'+(qualified?'达到':'未到')+'门槛，排第 '+rank+' 名，所以按这一项'+(selected?'上了榜。':'没能上榜。')}
  },s=>s.changed)
}

const perspectives=['榜单一行','机构专用','沪股通专用','看全市场的买卖总额','两行同名，却都没有编号']

/** @type {import('./story.js').Lab} */
function compareSeats(state,save) {
  const initial={step:0,group:0,face:/** @type {'buy'|'sell'} */ ('buy'),seat:1,original:1,mode:0,split:false,flipped:false,
    seats:/** @type {Record<number,number>} */ ({})}
  return experiment(state,save,initial,rankingsGaps[2],(s,change)=>{
    const step=s.step??(s.mode?2:0)
    const rows=seatRows(s.group)
    const menu=selectOne('想核对什么',[0,1,2,3,4],s.mode,mode=>change({mode,step:mode?2:0},mode?'想核对什么':'看买入榜还是卖出榜'+(s.face==='buy'?0:1)),i=>perspectives[i])
    const back=action('seat-previous','回去选榜单',()=>change({step:1},'选哪张榜'+s.group))
    if (step===2&&s.mode===3) {
      const total=rows.reduce((sum,row)=>sum+row.buy,0)
      const original=rows.find(item=>item.id===s.original)
      const pick=selectOne('想看哪一笔原始记录',rows.map(item=>item.id),s.original,original=>change({original}),id=>id+' 号的记录')
      return {items:[rankingSeat({face:s.face,total,wide:true}),menu,pick,back],
        formula:original.label+'，买 '+seatAmount(original.buy)+'，卖 '+seatAmount(original.sell)+'，差额 '+seatAmount(original.net,true)+'。',
        result:'模拟记录里，整个市场买入和卖出的金额都是 '+seatAmount(total)+'。共 550 万股，每股 27 元。公开表只列其中几行。'}
    }
    if (step===2&&s.mode!==0) return {items:[menu,back],result:s.mode===1?'榜上按规定只写“机构专用”。光看这一行，查不到具体是谁在买卖。':
      s.mode===2?'“沪股通专用”把通过香港的沪股通买卖的金额合在了一起。这里看不到个人名单。':
        '两个名字相同但没有编号，先分开留着，不能把两条记录硬合成一行。'}
    const field=s.face==='buy'?'buyRank':'sellRank'
    const displayed=rows.filter(row=>row[field]<=5).sort((a,b)=>a[field]-b[field])
    const row=rows.find(item=>item.id===s.seat)
    // 首次换榜带入当前编号。只记读者主动选过的行，旧档从原编号接着看。
    const seats=s.seats??{[s.group]:s.seat}
    const changeGroup=group=>change({group,seat:seats[group]??s.seat,seats})
    const unlisted=row.buyRank>5&&row.sellRank>5
    const split=s.split&&row.id===1
    const missing=row[field]>5
    const items=[unlisted?note(groups[s.group]+' · 还在看原来那一行的 '+s.seat+' 号'):rankingSeat({row,face:s.face,split,missing,wide:true})]
    if (step===0) {
      const available=displayed.map(r=>r.id)
      if (missing) available.unshift(s.seat)
      items.push(switches('看买入榜还是卖出榜',/** @type {('buy'|'sell')[]} */ (['buy','sell']),s.face,
        face=>change({face,flipped:s.flipped||face==='sell'}),i=>i==='buy'?'买入前五':'卖出前五'),
        selectOne('想看榜上的哪一行',available,s.seat,seat=>change({seat,seats:{...seats,[s.group]:seat}}),
          i=>i+' 号'+(missing&&i===s.seat?(unlisted?'（两张榜都没有）':'（上张榜选的那一行）'):'')))
      if (row.id===1&&s.group===0) items.push(note('甲榜的卖出前五名里没有 1 号。要在两面都看到 1 号，点「换一张榜看看」，选「丙榜」。'))
      if (row.id===1) items.push(action('split',s.split?'把两个客户的钱合起来看':'把 2,700 万元分给两个客户',()=>change({split:!s.split})))
      items.push(action('seat-board','换一张榜看看',()=>change({step:1},'选哪张榜'+s.group),true))
    } else if (step===1) {
      items.push(switches('选哪张榜',[0,1,2],s.group,changeGroup,i=>groups[i]),
        action('seat-previous','回去选买入榜、卖出榜和行号',()=>change({step:0},unlisted?'想看榜上的哪一行':'看买入榜还是卖出榜'+(s.face==='buy'?0:1))),
        action('seat-details','看看榜上的名字和买卖总额',()=>change({step:2,original:unlisted?s.seat:s.original},'想核对什么'),true))
    } else items.push(menu,back)
    if (unlisted) return {items,result:groups[s.group]+'的买入前五名和卖出前五名都没有 '+s.seat+' 号。公开的榜上查不到它买入和卖出相差多少钱。'+
      (step===0?'可以另选一行。':step===1?'回去以后可以换一行看。':'')}
    const formula='买 '+seatAmount(row.buy)+' − 卖 '+seatAmount(row.sell)+' ＝ '+seatAmount(row.net,true)+'。'
    const trail=missing?'刚才选的这一行没进这张榜的前五名。这里还显示着上一张榜的记录。没上榜不等于没有买卖。':''
    const crossCheck=step===0&&s.group===0&&s.face==='sell'&&row.id===1?
      '甲榜上，卖出排第五的金额是 '+seatAmount(displayed.at(-1).sell)+'。换到丙榜，买入和卖出前五名里都有 1 号。':''
    return {items,formula,result:trail+crossCheck+(split?'两个客户分别买了 '+seatAmount(16200)+' 和 '+seatAmount(10800)+'，合起来仍是 '+seatAmount(row.buy)+'。':
      '这行买比卖'+(row.net===0?'一样多':(row.net>0?'多 ':'少 ')+seatAmount(Math.abs(row.net)))+'。光看榜单，查不到有几个客户，也不知道他们明天想怎么买卖。')}
  },s=>s.flipped)
}

const cutoffs=[2,3,0]

/** @type {import('./story.js').Lab} */
function flows(state,save) {
  const initial={count:0,min:2,other:0,filtered:false}
  return experiment(state,save,initial,rankingsGaps[3],(s,change)=>{
    const min=s.count<4?0:s.min
    const result=flowLedger(s.count,min,s.other)
    const items=[rankingFlows({result,lab:true,other:s.other,min})]
    if (s.count<4) {
      items.push(action('next','看第 '+(s.count+1)+' 笔',()=>change({count:s.count+1},s.count===3?'把多大的单子算进去0':'next'),true))
      return {items,result:s.count===0?'先点「看第 1 笔」，看看这笔买卖是谁先来成交的。':'同一笔买卖，买家付的钱和卖家收到的一样多。“主动”指谁先接受了对方的报价。'}
    }
    items.push(switches('把多大的单子算进去',cutoffs,s.min,min=>change({min,filtered:true}),i=>i?'至少 '+i+' 万':'所有单'))
    if (s.filtered) items.push(action('other',s.other?'只看第一只股票':'把同组的两只股票合起来看',()=>change({other:s.other?0:-1})))
    if (s.other) items.push(switches('另一只股票是谁先接受对方的报价',[-1,1],s.other,other=>change({other}),
      i=>i<0?'另一只股票有人主动卖了 3 万元':'另一只股票有人主动买了 3 万元'))
    return {items,formula:'这些成交里，买方和卖方的总金额都是 '+whole(result.both)+' 万元。换个金额筛选，只会改变哪些单子算进下面的差额。',
      result:(s.min?'至少 '+s.min+' 万':'所有单')+'，算进去的主动买入有 '+whole(result.bought)+' 万元，主动卖出有 '+whole(result.sold)+' 万元，差 '+signed(result.net)+' 万元。'}
  },s=>s.filtered)
}

const times=['14:50','15:00','16:30']
const emptyTrip=()=>({day:0,bid:/** @type {Bid|-1} */ (-1)})
const tooLow=receipt=>'次日最低价 '+money(receipt.low)+' 元，高于限价 '+yuan(receipt.limit)+'，未成交。'

/** 旧档只在最外层存最后三笔。按旧步骤的先后还原各步已走完的榜。
 * 没有留下第 3 天记录的榜沿用旧档，不能凭一次未走完的试算改写。
 * @param {Experiment & RankingsChoices} state */
function restoreBidHistory(state) {
  const past=state.past??[]
  if (!past.some(step=>!step.completedBids)) return
  const steps=[...past,state.sample]
  let bids={...state.completedBids}
  for (const group of options) if (steps.some(step=>step?.trips?.[group]?.day===3)) delete bids[group]
  for (const step of past) {
    if (step.completedBids) {
      bids=step.completedBids
      continue
    }
    bids={...bids}
    for (const group of options) {
      const trip=step.trips?.[group]
      if (trip?.day===3&&options.includes(trip.bid)) bids[group]=trip.bid
    }
    step.completedBids=bids
  }
}

/** @param {Experiment & RankingsChoices} state @param {()=>void} save */
function followBoard(state,save) {
  restoreBidHistory(state)
  const initial={time:0,group:0,trips:groups.map(emptyTrip),completedBids:/** @type {RankingsChoices['completedBids']} */ (undefined)}
  return experiment(state,save,initial,rankingsGaps[4],(s,change)=>{
    // 第 5 节仍读原键。新回单和试算一起入撤回栈，旧档及重新试沿用上次走完的选择。
    const archive=s.completedBids??state.completedBids??{}
    if (s!==initial) s.completedBids=archive
    state.completedBids=archive
    const open=s.time===2
    const trip=s.trips[s.group]
    const time=times[s.time]
    const bars=open?rankDays(s.group,trip.day):[]
    const receipt=open&&trip.day&&trip.bid>=0?rankTrade(s.group,trip.bid,trip.day):undefined
    const edit=(patch,focus='')=>change({
      trips:s.trips.map((part,i)=>i===s.group?{...trip,...patch}:part),
      completedBids:patch.day===3?{...archive,[s.group]:/** @type {Bid} */ (trip.bid)}:archive
    },focus)
    const items=[rankingTrade({bars,day:open?trip.day:0,time,board:open?s.group:undefined,receipt,
      bid:open&&trip.bid>=0?trip.bid:undefined}),
      switches('你什么时候看榜',[0,1,2],s.time,time=>change({time}),i=>times[i])]
    if (!open) return {items,result:time+' 还看不到当天的完整榜单。等榜单公布以后，再决定要不要下单。'}
    items.push(switches('读哪张榜',[0,1,2],s.group,group=>change({group}),i=>groups[i]))
    if (!trip.day) {
      const lead=seatRows(s.group).find(row=>row.buyRank===1)
      items.push(rankingSeat({row:lead,face:'buy'}),switches('这次最多出多少',options,trip.bid,
        bid=>edit({bid}),i=>bids[i]))
      if (trip.bid>=0) items.push(action('seal','按这个出价，看看出榜后第 1 天买到没有',()=>edit({day:1},'next'),true))
      return {items,result:'出榜那天，指数没涨没跌。这只股票比指数多涨了 8 个百分点，排第二。下午 4 点半你才看到榜单，最早要等下一个交易日才能买。这天算第 1 天，买到的话，再过两个交易日才卖。'}
    }
    if (trip.day<3) items.push(action('next','再看第 '+(trip.day+1)+' 天',()=>{
      edit({day:trip.day+1},trip.day===2?'again':'next')
    },true))
    else items.push(action('again','换个出价再试一次',()=>edit(emptyTrip(),'这次最多出多少0')))
    const description=receipt.state==='未报'?'你没有下单，钱还在手里。':
      receipt.state==='未成交'?tooLow(receipt)+'这张单子收盘就失效了。':
        receipt.state==='未排到'?'同一个价格，排在你前面的 600 股都没有撤单。全天只成交了最前面的 300 股，还没轮到你。':
          '出榜后第 1 天开盘，你按每股 '+money(receipt.buy)+' 元买了 100 股，一共花了 '+yuan(receipt.cost)+'。'+
            (trip.day===1?'当天新买的股不能当天卖。':trip.day===3?'第 3 天收盘按 '+money(receipt.sell)+' 元全卖掉了。':'')
    return {items,formula:description,result:trip.day===3?'出榜后第 3 天收盘，账上有 '+yuan(receipt.total)+'，'+againstCash(receipt.delta,'始终留现金的朋友')+'。':
      '现在是出榜后的第 '+trip.day+' 天。你有 '+shares(receipt.shares)+'，可用现金 '+yuan(receipt.cash)+'。'}
  },s=>options.every(group=>options.includes(s.completedBids?.[group])))
}

/** @param {Experiment} state @param {()=>void} save @param {RankingsChoices} [source] */
function allAccounts(state,save,source) {
  const learned=options.map(group=>source?.completedBids?.[group])
  const hasChoices=learned.every(n=>options.includes(n))
  const initial={count:1,selected:0,fee:false,mine:false,restored:false}
  return experiment(state,save,initial,rankingsGaps[5],(s,change)=>{
    const selected=s.selected
    const example=(s.mine&&hasChoices?learned:[2,2,2]).slice(0,s.count)
    const result=rankTotal(example,s.fee?5:0)
    const record=result.rows[selected]
    const items=[rankingTotals({result,chosen:selected,fees:s.fee,onPick:selected=>change({selected})})]
    if (s.restored) items.push(switches('每笔成交收多少费用',[false,true],s.fee,fee=>change({fee}),i=>i?'每次成交扣 5 元':'先不扣费'))
    if (s.count<3) items.push(action('restore',s.count===1?'把乙这次选择也算进来':s.mine&&hasChoices&&learned[2]===0?'把丙这次没下单的也算进来':'把丙这次没买到的也算进来',()=>
      change({count:s.count+1,selected:s.count,restored:s.restored||s.count===2},'restore'),true))
    else items.push(action('restore','只看甲这一次',()=>change({count:1,selected:0})))
    if (hasChoices&&s.restored) items.push(switches('想核对哪三次选择',[false,true],s.mine,mine=>change({mine,count:3,selected:0,restored:true}),
      i=>i?'我的选择':'看三次都出最高价的示范'))
    if (s.restored&&!hasChoices) items.push(link('learn/A27/4','现在看的是示范。回第 4 节，把三张榜都做完，就能看自己的账','review-link'))
    const detail=record.state==='成交'?'买入 '+money(record.buy)+' 元，卖出 '+money(record.sell)+' 元，本次共扣 '+yuan(record.fees)+'。':
      record.state==='未报'?'你没有下单，所以没有成交编号，也不收费用。':record.state==='未成交'?tooLow(record)+'不扣费。':'同一个价格还没轮到你。没有成交编号，也不收费用。'
    return {items,formula:groups[selected]+'。'+detail,
      result:'现在算了 '+s.count+' 次选择，交了 '+result.sent+' 张买单，买到了 '+result.filled+' 笔。账上合计 '+yuan(result.total)+'，'+againstCash(result.delta,'不交易')+'。'+
        (result.filled===0?'这几次都没买到，算不出胜率。':'')}
  },s=>s.restored)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const rankingsLab={1:rankGate,2:compareSeats,3:flows,4:followBoard,5:allAccounts}
