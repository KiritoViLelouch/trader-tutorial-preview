import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {amount} from './tasks.js'
import {experiment,judged,switches,action,row} from './experiment.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {more} from './chart-tools.js'
import {rotationSnapshot,rotationSnapshotPair,rotationHeat,rotationShift,rotationTrade,rotationLedger} from './rotation-visuals.js'
import {times,teams,scenes,table,timeline,rotationPage} from './rotation-math.js'
import {paths,pair,sameFills,strip} from './rotation-book.js'
import {rotationGaps} from './rotation.js'

/** @typedef {import('./rotation-math.js').Layer} Layer
 * @typedef {ReturnType<typeof pair>[number]} Entry */
const pct=n=>money(n,2,true)+'%'
const yuan=n=>whole(n)+' 元'
const note=line=>el('p','note',line)
const stamp=(time,label)=>({time,label})
const reading=(label,value)=>({label,value})
const firms=moves=>moves.map((value,i)=>({label:(i+1)+' 号',value}))
const sectors=moves=>moves.map((value,i)=>({label:teams[i],value,key:String(i)}))
const names=ids=>ids.map(i=>i+' 号').join('、')
const first=ids=>ids.map(i=>teams[i]).join('、')
const options=(name,labels,index,run)=>switches(name,labels.map((_,i)=>i),index,run,i=>labels[i])
const integer=(name,unit,answer,why)=>amount(name,unit,answer,why+'填整数。',why)

/** @type {import('./story.js').Lab} */
const snapshots=(state,save)=>experiment(state,save,
  {saved:false,time:0,group:-1,pick:-1,old:false,compared:false},rotationGaps[1],(s,change)=>{
    const time=s.old?0:s.time
    const snapshot=table(scenes[time])
    const label=times[time]
    const rowsOf=record=>s.group<0?sectors(record.moves):firms(record.groups[s.group])
    const top=snapshot.hot[0]
    const group=s.group
    const outer=group<0
    const question=time===1&&s.pick!==1
    const recent=snapshot.leaders[outer?top:group]
    const missing=question&&(outer||!group)
    const leader=outer?first(snapshot.hot)+'组':missing||!snapshot.groups[group].some(v=>v>0)?undefined:names(recent)
    const display=s.saved&&!s.old?stamp('10 点','已记下设备 1 号的名次'):undefined
    const back=()=>change({group:-1},'rotation-zero-'+group)
    const graph=rotationSnapshot({layer:outer?'market':'group',time:label+(outer?'':' · '+teams[group]),
      rows:rowsOf(snapshot),leader,saved:display,
      onBack:outer?undefined:back,onPick:outer?key=>change({group:Number(key)}):undefined})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.saved)return {items:[graph,action('pin','存下 10 点的排名',()=>change({saved:true,group:0}),true)],
      result:'每组三家，都和自己昨天的收盘价比。点组名可以看组里各家涨了多少。先存下 10 点的排名，记住设备 1 号排第几。'}
    if(s.old)return {items:[graph,action('current','回去看刚才选的时间',()=>change({old:false,group:-1}))],
      result:'10 点，设备 1 号在设备组里排第一。两组相比，食品组平均涨得更多。'}
    if(s.compared&&time>=2) {
      const prior=table(scenes[0])
      const earlier={time:times[0],rows:rowsOf(prior)}
      const later={time:label,rows:rowsOf(snapshot)}
      return {items:[rotationSnapshotPair([earlier,later]),
        action('compare-back','回去看刚才选的时间',()=>change({compared:false},'compare-snapshots'))],
        result:(outer?'两组按平均涨幅排。':teams[group]+'组内按个股涨幅排。')+
          '设备 1 号在设备组内 10 点排第 '+prior.place+'，'+label+'排第 '+snapshot.place+'。'}
    }
    if(missing&&!outer) {
      items.push(note('14 点，设备组谁在最前面？'),options('14 点领涨',['1 号','2 号','3 号'],s.pick,pick=>change.answer({pick})))
      return {items,result:'只比今天 14 点设备三家公司各自的涨幅。',
        judgment:s.pick<0?undefined:judged(false,'','你存的是 10 点的排名。再看 14 点的图，选横条最长的那一家。','14 点领涨'+s.pick)}
    }
    if(question)return {items,result:outer?'这里只看得到两组的平均。点设备，翻开三家公司看看。':'14 点食品三家都涨 2%。返回后点设备，查当时领涨的是谁。'}
    if(time===0)items.push(action('two','下午两点',()=>change({time:1,group:-1}),true))
    if(time===1)items.push(action('close','看看收盘时的排名',()=>change({time:2,group:-1}),true))
    if(time>1)items.push(action('alternate',time===2?'换一种最后一小时的走势':'换回原来的收盘价',()=>change({time:time===2?3:2,group:-1})))
    if(time>1)items.push(action('compare-snapshots','并排看 10 点和收盘',()=>
      change({compared:true},'compare-back')))
    if(time>0)items.push(action('old-snapshot','回看 10 点存下的排名',()=>change({old:true,group:-1})))
    const who=outer?top:group
    const winners=snapshot.groups[who].some(v=>v>0)?'，组内'+names(recent)+'此时领涨':'，这组三家都收平'
    return {items,formula:'只比同一时刻。名次＝同组涨得更多的家数 ＋ 1。',
      judgment:time===1&&!outer&&!group?judged(true,'下午 2 点，设备组里涨得最多的是 2 号。',''):undefined,
      result:label+'，'+(outer?teams[top]+'组平均最高':teams[group]+'组')+winners+'。你记下的设备 1 号这时排第 '+snapshot.place+'。'}
  },s=>s.time>=2)

const phaseWords=['冒头','扩开','维持','缩小','冷下来']
const rules='先看这组平均涨了没有。平均没涨，或者没有一家涨，就选“冷下来”。平均涨了，昨天至少两家涨，今天涨的少了，就选“缩小”。今天只有一家涨，昨天只有一家涨或者一家也没涨，才选“冒头”。至少两家涨，比昨天多，选“扩开”。其他时候选“维持”。没有昨天的记录，就先不比家数。'
/** @type {import('./story.js').Lab} */
const heat=(state,save)=>experiment(state,save,
  {opened:false,alone:false,day:1,pick:-1,shown:false,term:'',alternate:false,...emptyEntry()},rotationGaps[2],(s,change)=>{
    const {small,big,past}=timeline(s.day,s.alternate)
    const now=small.at(-1)
    const field=labEntry(state,save,s,change,'streak',[integer('小组连续几天','天',3,'从第 2 天开始，平均上涨而且至少两家上涨，才算又连续了一天。')])
    const asking=s.day===4&&!field.ok
    const ready=s.pick===now.count
    const large={label:'设备组六家，之前已连续符合条件 '+past.streak+' 天',days:big.map(r=>({day:r.day,streak:r.streak}))}
    const smallGroup={label:'检测组三家，之前还没有连续符合条件',days:small.map(r=>{
      if(r===now&&!s.shown)return {day:r.day,count:ready?r.count:null}
      if(r===now&&(asking||s.term!==now.term))return {day:r.day,count:r.count,average:r.average,streak:r.streak}
      return r
    })}
    const graph=rotationHeat({lab:true,tracks:s.opened?s.alone?[smallGroup]:[large,smallGroup]:[large],
      selected:s.day,rows:s.opened?firms(now.moves):undefined})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.opened)return {items:[graph,action('open','翻开检测小组',()=>change({opened:true}),true)],
      result:'大盘每天都没涨没跌。前三天，检测组三家都没涨没跌，另外三家每天各涨 2%。六家一起算，平均在涨，至少两家也在涨。大组已经连续三天符合条件。'}
    items.push(options('观察范围',['和设备组的六家一起看','只看检测组三家'],Number(s.alone),i=>change({alone:!!i})))
    const first='第 '+s.day+' 天，'+(now.count?'检测组里有 '+now.count+' 家上涨。':'检测组三家都没涨。')
    if(!s.shown) {
      items.push(note('涨幅高过零的有几家？'),options('今天涨几家',['0 家','1 家','2 家','3 家'],s.pick,pick=>change.answer({pick})))
      if(ready)items.push(action('mean','看看这组的平均涨跌幅',()=>change({shown:true}),true))
      return {items,result:ready?first:'大盘今天没涨没跌。收盘价没变的不算涨，先数一数检测组三家里有几家涨了。',
        judgment:s.pick<0?undefined:judged(ready,'数清了小组。','这次只看检测组。把三家里涨幅大于零的数一遍，再选家数。','今天涨几家'+s.pick)}
    }
    if(asking)return {items:[...items,field.form],formula:'只有这组平均涨了，而且至少有两家涨，才算又连续了一天。填整数。',
      judgment:field.judgment,result:field.message||first+'这里只填检测组连续符合条件的天数。'}
    const mean='第 '+s.day+' 天平均 '+pct(now.average)+'。'+(s.alone?'同一份名单，单独数。':'另外三家每天各涨 2%。')
    const right=s.term===now.term
    items.push(switches('今天用哪个词',phaseWords,s.term??'',term=>change.answer({term})))
    if (!right) {
      items.push(more('这五个词怎样用',rules))
      return {items,formula:mean,result:first+'先看平均涨没涨，再比昨天和今天各有几家涨。平均涨了，今天只有一家涨，昨天有两家或三家涨，选“缩小”。昨天只有一家涨或没有一家涨，才选“冒头”。',
        judgment:s.term?judged(false,'',s.day===5&&!s.alternate?
          '昨天有三家涨，今天只剩一家，是原来那几家里少了两家。点“缩小”再试一次。':
          '先看今天平均有没有涨，再比今天和昨天各有几家涨。点「这五个词怎样用」，看完再选一次。','今天用哪个词'+phaseWords.indexOf(s.term)):undefined}
    }
    const next=(day,alternate=false)=>change({day,alternate,pick:-1,shown:false,term:''})
    if(s.day<4)items.push(action('next','再看一天',()=>next(s.day+1),true))
    else {
      items.push(row(action('narrow','今天只有一家还在涨',()=>next(5)),action('more','让三家都继续涨',()=>next(5,true))))
      if(s.day===5&&!s.alternate)items.push(action('last','接着看原来的第 6 天',()=>next(6)))
    }
    items.push(more('这五个词怎样用',rules))
    const date=s.day>=4?'直到第 4 天，检测组才第一次连续三天符合条件。':''
    return {items,formula:mean,
      result:first+(now.streak?'检测组已经连续符合条件 '+now.streak+' 天。':'检测组今天没达到条件。')+'今天算“'+now.term+'”。'+date+(s.alternate?'试算到这里为止。':''),
      judgment:s.day===4?field.judgment:undefined}
  },s=>s.day>=5&&s.shown&&s.term===timeline(s.day,s.alternate).small.at(-1).term)

const shiftTime=['昨天','今天','明天设备组仍然领先','明天食品组领先']
/** @type {import('./story.js').Lab} */
const shift=(state,save)=>experiment(state,save,
  {at:0,layer:/** @type {Layer} */('market'),checked:false},rotationGaps[3],(s,change)=>{
    const today=rotationPage(s.at),previous=rotationPage(s.at===1?0:1)
    const stock=s.layer==='stock',market=s.layer==='market'
    const tag=page=>market?first(page.top)+'组':stock?'设备 1 号':names(page.leaders[0])
    const before=stamp(s.at===1?'昨天':'今天',tag(previous))
    const current=stamp(shiftTime[s.at],tag(today))
    const volume=stock?[reading(before.time,yuanInTenThousands(previous.amount)),reading(current.time,yuanInTenThousands(today.amount))]:undefined
    const back=()=>change({layer:'market'})
    const graph=rotationShift({layer:s.layer,time:shiftTime[s.at]+(market?'':' · 设备'),
      rows:market?sectors(today.moves).map((r,i)=>i?{...r,key:undefined}:r):firms(stock?[today.groups[0][0]]:today.groups[0]),
      current,previous:s.at?before:undefined,volume,onBack:market?undefined:back,
      onPick:market?key=>change({layer:key==='0'?'group':'market'}):undefined})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.at) {
      if(market)items.push(action('inside','记下昨天领先的组，再看设备组三家',()=>change({layer:'group'}),true))
      else items.push(action('today','记下昨天领先的 1 号，看看今天',()=>change({at:1}),true))
      return {items,result:market?'昨天设备平均涨 3%，排在食品前面。':'昨天设备 1 号领先，涨了 6%。'}
    }
    if(!market&&!stock)return {items,result:s.at===1?'昨天设备组第一名是 1 号，今天换成了 2 号。点「返回上一层」，看看两组的名次有没有换。':
      shiftTime[s.at]+'，设备组内 '+names(today.leaders[0])+(today.groups[0].some(v=>v>0)?'领先。':'只收平，不能写领涨。')}
    if(!stock)items.push(action('trade','只看设备 1 号的成交金额',()=>change({layer:'stock',checked:true})))
    if(s.checked)items.push(options('明天',['明天设备仍领先','明天换成食品组领先'],s.at-2,i=>change({at:i+2,layer:'market'})))
    if(stock)return {items,formula:'设备 1 号成交额是前一天的 '+money(today.times)+' 倍。',
      result:s.at===1?'涨跌幅从 +6% 到 −1%，少了 7 个百分点。今天成交的钱多了，也看不出明天谁会领先。':'两种情况下，明天的成交金额都只有今天的一半，排第一的组却不一样。'}
    return {items,result:(s.at===1?'设备组第一名从 1 号换成了 2 号。两组相比，还是设备组领先。':shiftTime[s.at]+'，设备平均 '+pct(today.moves[0])+'。')+'点「设备」，看看组里三家的名次。'}
  },s=>s.at>=2)
const yuanInTenThousands=n=>whole(n)+' 万元'

const nameOf=i=>i==null?'无股':teams[i]+' 1 号'
const price=n=>money(n)+' 元'
/** @param {Entry} entry @returns {import('./rotation-visuals.js').Ticket[]} */
const ticketsOf=entry=>entry.tickets.map(t=>({label:t.side+nameOf(t.stock),state:t.quantity?'filled':'missed',
  value:price(t.price)+' · '+t.quantity+' 股',detail:t.reason||undefined}))
const rankTag=(index,score)=>stamp('第 '+index+' 天收盘',score.first==null?'并列，不换':teams[score.first]+'第一')
const changes=info=>teams.map((name,i)=>name+' '+pct(info.scores[i])).join('、')
function caption(account) {
  return [reading('现金',yuan(account.cash)),reading(nameOf(account.stock),account.shares+' 股'),reading('可卖',account.available+' 股')]
}
const noteOf=entry=>entry.missed?'原来的股票卖了，排队买食品 1 号却没轮到你。':
  entry.filled?'买入'+nameOf(entry.actual.stock)+'。':'继续拿着'+nameOf(entry.actual.stock)+'。'
const guide='每组只买卖 1 号，每次 100 股。2 号和 3 号每天都不涨不跌。用 1 号和昨天收盘价相比的涨跌幅除以 3，就是这组的平均涨跌幅。排第一的也可能跌。两组并列时不换。换股先卖掉原来的股票，没卖掉就停下。手里没股票而且现金够，才买新的。两个账户分开算，最后一天用收盘价算股票值多少钱。'
const hidden='先按昨天两组的名次下单。今天还没收盘，看不到今天的排名。'
const dayButton=(d,run)=>action('go'+d,'走到第 '+d+' 天',()=>run(d))
const onEnd=entry=>entry.actual.stock??entry.target??0

/** @type {import('./story.js').Lab} */
const trade=(state,save)=>experiment(state,save,{pace:0,step:0,day:0,last:[0,0],tried:false,inspect:false,which:-1,
    bridgeDone:false,...emptyEntry()},rotationGaps[4],(s,change)=>{
    // 老存档没有 bridgeDone，留在原来的日子和揭单步骤。只有新开和重新试才从两格开始。
    if(s.bridgeDone===false) {
      const {before,tickets,actual}=pair(0,0)[3]
      const [sale,buy]=tickets
      const receipt=el('div','rotation-panel')
      const slip=el('div','rotation-slot')
      slip.dataset.slot='session'
      slip.append(el('strong','rotation-slot-title','先单独试一天，看看名次常换时第 4 天的买卖'),
        el('p','','原有现金 '+yuan(before.cash)+'，持有'+nameOf(before.stock)+' '+sale.quantity+' 股。'),
        el('p','',nameOf(sale.stock)+'卖出成交，每股 '+price(sale.price)+'，共 '+sale.quantity+' 股。'),
        el('p','',nameOf(buy.stock)+'的买单还没排到就收盘了，没有买到。'))
      receipt.append(slip)
      const field=labEntry(state,save,s,change,'rotation-cash-bridge',[
        integer('剩余现金','元',actual.cash,'把卖到的钱加回原来的现金。新的股票没有买到，不用扣买入的钱。'),
        integer('持有股数','股',actual.shares,'设备已经卖出，食品没买到。按成交股数记账。')
      ],'核对这笔账')
      const next='rotation-cash-next'
      if(field.ok)return {items:[receipt,action(next,'从第 0 天开始',()=>change({bridgeDone:true},'decide'),true)],
        judgment:field.judgment,result:'现金 '+whole(before.cash)+' ＋ '+whole(sale.price)+' × '+sale.quantity+' ＝ '+yuan(actual.cash)+'。持股 '+actual.shares+' 股。'}
      const hint=note('先不算费用。剩余现金＝原来的现金＋每股卖价 × 卖出的股数。只有真的成交了，股数才会变。两格都填整数。')
      hint.id='rotation-cash-bridge-hint'
      for(const input of field.form.querySelectorAll('input'))input.setAttribute('aria-describedby',hint.id)
      field.form.querySelector('button').dataset.focus=next
      return {items:[receipt,hint,field.form],judgment:field.judgment,result:field.message||'算好后核对两格。'}
    }
    const log=pair(s.pace,0)
    const end=s.last[s.pace]
    const paused=s.step!==0
    const receipts=s.step===2
    const day=s.day+Number(paused)
    const entry=log[Math.max(day-1,0)]
    const lastRank=day?entry.yesterday:log[0].yesterday
    const pick=day=>{
      const last=s.last.slice()
      last[s.pace]=Math.max(day,end)
      change({day,last,step:0,tried:false,inspect:false,which:-1})
    }
    /** @type {HTMLElement[]} */
    const items=[]
    if(s.last[0]>=5&&!paused)items.push(options('换走势',paths,s.pace,pace=>change({pace,day:s.last[pace],step:0,inspect:false,which:-1,tried:false})))
    if(!day){
      items.push(rotationSnapshot({layer:'market',time:'第 0 天收盘',rows:sectors(lastRank.scores),leader:'设备组'}),
        more('两本账怎么记',guide),action('decide','记下收盘时的第一名',()=>change({step:1}),true))
      if(s.pace)items.push(dayButton(7,pick))
      return {items,result:'第 0 天设备第一。两本账各有 5,000 元。第一天开盘都试买设备 1 号。',formula:'先不计费。'+changes(lastRank)+'。'}
    }
    const stock=s.which>=0?s.which:onEnd(entry)
    const chart=paused?[]:strip(s.pace,stock,day)
    const tickets=receipts||!paused?ticketsOf(entry):undefined
    if(tickets&&!tickets.length)tickets.push({label:'继续持有',value:'无需下单',detail:'原有的 100 股还在',state:undefined})
    const graph=rotationTrade({day,previousRank:rankTag(day-1,lastRank),currentRank:paused?undefined:rankTag(day,entry.today),
      tickets,holdings:receipts||!paused?caption(entry.actual):undefined,bars:chart,stock:nameOf(stock),selectedBar:chart.length-1})
    items.push(graph)
    if(s.step===1) {
      items.push(action('orders','看第 '+day+' 天两个账户的成交记录',()=>change({step:2}),true))
      return {items,formula:'昨天收盘 · '+changes(lastRank)+'。',result:hidden}
    }
    if(receipts) {
      if(entry.actual.bought===day)items.push(action('sell-now','试试当天买了又卖',()=>change({tried:true})))
      if(entry.missed)items.push(note('食品昨天收在 21 元，今天涨停价是 23.10 元。同一个价格，排在你前面的 300 股一直没人撤单。全天只成交了 200 股，还没轮到你就收盘了，你的单子也就失效了。'))
      items.push(action('mark','看第 '+day+' 天收盘时的排名',()=>pick(day),true))
      return {items,result:s.tried?'今天刚买的 100 股还在手里。今天不能卖这 100 股。':noteOf(entry)+hidden}
    }
    if(s.inspect) {
      const page=day>10?2:1
      items.push(switches('只看一只',[0,1],stock,which=>change({which}),nameOf),
        rotationLedger({page,days:log.slice(page===1?0:10,Math.min(end,10*page)).map(({day})=>({day})),
          selected:day,onDay:d=>change({day:d,which:-1},'rotation-ledger-day-'+d)}))
      if(end>10)items.push(action('other-days',page===1?'后十天':'前十天',()=>change({day:page===1?11:1,which:-1})))
      items.push(action('return-day','回到已走完的那天',()=>pick(end)))
    } else {
      if(day<20)items.push(action('decide','记下收盘时的第一名',()=>change({step:1,tried:false}),true))
      if(!s.pace) {
        if(day>=5&&day<10)items.push(dayButton(10,pick))
        if(day>=10&&day<20)items.push(dayButton(20,pick))
      } else {
        const stops=[7,8,14,20].filter(d=>d>day)
        if(stops.length)items.push(dayButton(stops[0],pick))
      }
      items.push(action('dates','一天一天对照排名和成交记录',()=>change({inspect:true})),more('两本账怎么记',guide))
    }
    const carry=day>=11?'第 10 天收盘 '+price(chart[0].previous)+'。':''
    const today=entry.actual
    const first=entry.today.first
    const cold=first!=null&&entry.today.scores[first]<=0?
      teams[first]+'组排第一，但两组的平均涨跌幅都不大于零。按排名换股的人只看名次。':''
    return {items,formula:carry+'第 '+day+' 天组平均 · '+changes(entry.today)+'。'+yuan(today.cash)+' ＋ 市值 '+yuan(today.value)+' ＝ '+yuan(today.total)+'。',
      result:'昨天'+(entry.yesterday.first==null?'并列':teams[entry.yesterday.first]+'第一')+'。今天'+noteOf(entry)+'收盘 '+yuan(today.total)+'，对照 '+yuan(entry.ref.total)+'。'+cold}
  },s=>s.last[0]>=5)

/** @param {Entry[]} rows @param {boolean} filled */
function pile(rows,filled) {
  return rows.filter(r=>filled?r.filled:r.missed).map(r=>({
    day:r.day,label:filled?r.filled+' 笔':'排不到',value:'扣 '+yuan(filled?r.actual.fees-r.before.fees:0)}))
}
const detailOf=entry=>[reading('现金',yuan(entry.actual.cash)),reading(nameOf(entry.actual.stock),entry.actual.shares+' 股'),reading('追榜总值',yuan(entry.actual.total))]
const ticketNote=entry=>entry.tickets.map(t=>t.side+nameOf(t.stock)+'，'+price(t.price)+' × '+t.quantity+' 股，扣 '+yuan(t.fee)+(t.reason?'（'+t.reason+'）':'')+'。').join('')||'手里还是同一只股票，今天没有新的成交记录。'
const difference=n=>n?(n>0?'多 ':'少 ')+yuan(Math.abs(n)):'一样多'
const signed=n=>money(n,0,true)
/** @type {import('./story.js').Lab} */
const ledger=(state,save)=>experiment(state,save,
  {pace:0,step:0,fee:0,day:1,detail:false,chart:false,...emptyEntry()},rotationGaps[5],(s,change)=>{
    const book=pair(s.pace,s.fee)
    const free=pair(s.pace,0)
    const page=s.day>10?2:1
    const complete=s.step===3
    const limit=complete?10*page:s.step?2:1
    const view=book.slice(page===2?10:0,limit)
    const entry=book[s.day-1]
    const {actual,ref}=entry
    const count=labEntry(state,save,s,change,'tickets',[integer('前两天共成交','笔',3,'先数第一天买入的那笔成交，再数第二天的一卖一买。')])
    const pick=day=>change({day,detail:true,chart:false},'rotation-ledger-day-'+day)
    const days=view.map(r=>({day:r.day,label:r.missed?'有单子没成交':r.filled?r.filled+' 笔':'没换'}))
    const stock=onEnd(entry)
    const bars=s.chart?strip(s.pace,stock,s.day):undefined
    const graph=rotationLedger({days,selected:s.day,onDay:pick,detail:detailOf(entry),
      bars,selectedBar:bars?.length-1,stock:nameOf(stock),filled:s.detail?pile([entry],true):undefined,missed:s.detail?pile([entry],false):undefined})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.step)return {items:[graph,action('second','再看第 2 天',()=>change({step:1,day:2,detail:true}),true)],result:'第 1 天先买设备 100 股，只有一笔成交。卖单和买单要分开数。'}
    if(!count.ok)return {items:[graph,note(ticketNote(entry)),count.form],judgment:count.judgment,formula:'第一天成交一笔，再加上第二天成交的笔数，填整数。',result:count.message||'委托没成交，不算进笔数。'}
    items.push(switches('每笔成交收多少费用',[0,5],s.fee,fee=>change({fee,step:Math.max(s.step,fee?2:1)}),n=>n?'每笔合计 5 元':'先不计费'))
    if(s.step===2)items.push(action('all-days','看看二十天的成交记录',()=>change({step:3,day:20,detail:false}),true))
    if(complete){
      items.unshift(options('换走势',paths,s.pace,pace=>change({pace})),
        switches('翻账',[1,2],page,n=>pick(n===1?1:20),n=>n===1?'前十天':'后十天'))
      items.push(switches('核对哪一项',[0,1,2],s.chart?2:s.detail?1:0,
        n=>change({detail:n===1,chart:n===2}),n=>['只看总值','把成交和没成交的分开看','看看每组 1 号的走势'][n]))
    }
    const paid=actual.fees-entry.before.fees
    const only=paid?'今天扣了 '+yuan(paid)+'。':'今天没有扣费用。'
    if(s.detail)items.push(note(ticketNote(entry)))
    const gross=free[s.day-1].delta
    const safe=sameFills(free.slice(0,s.day),book.slice(0,s.day))
    const net=entry.delta?'按排名换股比一直拿着'+difference(entry.delta)+'。':'按排名换股和一直拿着，两边的钱一样多。'
    const comparison=!safe?net+'算费用和不算费用时，实际成交的单子不一样。':entry.extra?
      '先不算费用，按排名换股比一直拿着'+difference(gross)+'。多付 '+yuan(entry.extra)+'后，'+(entry.delta>0?'还':'')+difference(entry.delta)+'。':
      net+'两种做法花的费用一样。'
    if(complete) {
      const all=el('div','')
      all.append(rotationLedger({days:[],selected:s.day,filled:pile(view,true),missed:pile(view,false)}),note('第 '+s.day+' 天，追榜市值 '+yuan(actual.value)+'，对照现金 '+yuan(ref.cash)+'，市值 '+yuan(ref.value)+'。'+
      (safe?'算费用和不算费用时，成交的单子一样。按排名换股的总值减去一直拿着的总值，按元算就是'+signed(gross)+' − '+whole(entry.extra)+' ＝ '+signed(entry.delta)+'。':'两边实际买卖的股票不同，不能只减去手续费来比较。')))
      items.push(more('展开这十天的记录，逐笔核对',all))
    }
    return {items,judgment:s.step===1?count.judgment:undefined,
      formula:'截至第 '+s.day+' 天，追榜成交 '+actual.trades+' 笔，扣 '+yuan(actual.fees)+'。对照 '+ref.trades+' 笔，扣 '+yuan(ref.fees)+'，总值 '+yuan(ref.total)+'。',
      result:only+comparison}
  },s=>s.step===3)

/** @type {Record<number,import('./story.js').Lab>} */
export const rotationLab={1:snapshots,2:heat,3:shift,4:trade,5:ledger}
