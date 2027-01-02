// 只在条件能判断时返回真假。尚未到十点的量不拿来判半小时是否达标。
export function screenChecks(previous,open,early,ten,volume) {
  return [previous==null||open==null?null:open>previous,
    early==null||ten==null?null:ten>early,volume==null?null:volume>=1000]
}

const profiles=['111','110','101','011']
// 另外四张只练边界，不能混进八只的名单。
const boundaries=[
  {open:20,early:20.10,ten:20.20,volume:1200},
  {open:20.20,early:20.10,ten:20,volume:800},
  {open:20,early:20,ten:20,volume:1200},
  {open:20.20,early:null,ten:20,volume:1200}
]
export function screenStock(id,step=3) {
  const profile=profiles[Math.floor((id-1)/2)]
  const sample=boundaries[id-9]??{
    open:profile[0]==='1'?20.20:19.80,early:profile[1]==='1'?19.90:20.10,
    ten:20,volume:profile[2]==='1'?1200:800
  }
  const open=step>=1?sample.open:null
  const early=step>=2?sample.early:null
  const ten=step>=3?sample.ten:null
  const volume=step>=3?sample.volume:[0,300,500][step]
  return {id,previous:20,open,early,ten,volume,flags:screenChecks(20,open,early,ten,step>=3?volume:null)}
}

const criteria=[[0,1],[0,2],[1,2],[0,1,2]]
export function screenList(rule) {
  return [1,2,3,4,5,6,7,8].filter(id=>criteria[rule].every(i=>screenStock(id).flags[i]))
}

// 每段十天各自算。每只买 100 股，价差一分就是整笔一元。朋友的名单事先固定。
const spread=[[40,30,-30,-20],[-20,-40,10,30],[20,-20,40,-30],[20,-30,30,0]]
const shifts=[0,10,0,-10,0,-20,10,0,-50,0]
const blind=['2573','6138','4325','7485','1867','5437','1284','3768','2586','4173']

/** @param {number|null} next 单股次日开盘价，单位元。没有这笔报价就待结算。 */
export function screenReceipt(next,fees) {
  if (next==null) return {gross:null,net:null}
  const gross=Math.round(next*100)-2010
  return {gross,net:gross-(fees?8:0)}
}
export function screenDay(group,rule,day,fees=true) {
  const block=2*group+Number(day>10)
  const index=(day-1)%10
  function settle(/** @type {number[]} */ ids) {
    const rows=ids.map(id=>{
      const cents=spread[block][Math.floor((id-1)/2)]+shifts[index]+(id%2?5:-5)
      const price=(2010+cents)/100
      return {id,price,...screenReceipt(price,fees)}
    })
    return {ids,rows,net:rows.reduce((n,row)=>n+row.net,0)}
  }
  const mine=settle(screenList(rule))
  const friend=settle(Array.from(blind[index].slice(0,mine.ids.length),Number))
  return {mine,friend,diff:mine.net-friend.net}
}

export function screenTotal(group,rule,day,fees=true) {
  let wins=0,net=0,otherWins=0,other=0
  for (let i=day>10?11:1;i<=day;i++) {
    const {mine,friend}=screenDay(group,rule,i,fees)
    net+=mine.net
    other+=friend.net
    if (mine.net>0) wins++
    if (friend.net>0) otherWins++
  }
  return {wins,net,otherWins,other,diff:net-other}
}

// first、last 是两段各十个交易日的日均合格市值。没有开户的日子算零，缺价不当零。
export function quota(first,last,permitted=true,limit=2000,sz=false,initial=2000000) {
  if (first==null||last==null) return {average:null,byValue:null,max:null,reason:'市值缺记录，先查券商额度'}
  const average=(10*first+10*last)/20
  const byValue=average<10000?0:Math.floor(average/5000)*500
  const exchange=sz?999999500:99999500
  const caps=[
    {name:'市值额度',shares:byValue},
    {name:'网上初始发行股数的千分之一',shares:initial/1000},
    {name:'交易所上限',shares:exchange},
    {name:'本次发行公告上限',shares:limit}
  ]
  const bound=Math.min(...caps.map(cap=>cap.shares))
  const max=permitted?Math.floor(bound/500)*500:0
  const reason=!permitted?'没有相应权限':average<10000?'日均市值不到 10,000 元':
    caps.filter(cap=>cap.shares===bound).map(cap=>cap.name).join('、')
  return {average,byValue,max,reason}
}

/** 在送出前报错，既不缩小申购数量，也不改变原回单。 */
export function subscriptionError(requested,personal,limit,confirmed=false) {
  if (confirmed) return '这笔申请已确认，不能撤回。重复申请不会增加股数，先查第一笔的确认消息。'
  if (!personal) return '你没有额度。先查自己在这个市场的股票市值够不够，再查有没有开通这个板块。'
  if (requested>limit) return '你申请的股数超过公告上限。这张单子没交上去，也不会自动替你减少股数。'
  if (requested>personal) return '申请的股数超过个人额度，单子没有交上去。先查券商给你的额度。'
  if (requested<=0||requested%500) return '每份要有 500 股。股数不是 500 的整数倍，单子没交上去。改好股数再申请。'
  return ''
}

export function lottery(hits,cash,price=12,previous=2) {
  const numbers=[[],['032'],['031','033']][hits]
  const shares=hits*500
  const due=shares*price
  const paidShares=Math.min(shares,Math.floor(cash/price))
  const paid=paidShares*price
  const missingShares=shares-paidShares
  const times=previous+Number(missingShares>0)
  return {numbers,due,paidShares,paid,missingShares,missing:Math.max(0,due-cash),times,limited:times>=3}
}

export function firstListing(group,bought,step) {
  const shares=bought&&step===0?0:500
  const cost=bought?15:12
  const close=group?11:14
  const price=step===0?null:step===1?close:group?10:14.50
  const sellable=step===0||step===1&&bought?0:shares
  return {cost,shares,sellable,price,diff:price==null?null:(price-cost)*shares,below:step===0?null:close<12}
}

// 按上市年分组。2025 年只改变比较起点，分母仍为原来的 90 只。
const annual={2023:{count:35,total:235},2024:{count:1,total:77},2025:{count:0,total:90}}
export function listingRates(year,vsOpen=false) {
  const {count,total}=vsOpen&&year===2025?{count:51,total:90}:annual[year]
  return {count,total,percent:Math.round(count*10000/total)/100}
}

const minuteOf=time=>{const [h,m]=time.split(':').map(Number);return 60*h+m}
const showTime=m=>Math.floor(m/60)+':'+String(m%60).padStart(2,'0')
/** 只处理课堂片段。午间、一次跨两档等情况不据此推断复牌时间。 */
export function clockSteps(group,step,high=false) {
  /** @type {[string,number][][]} */
  const paths=[
    [['9:58',25.99],['10:00',26],['10:10',high?27:25],['10:20',26],['10:40',32]],
    [['10:00',14],['10:10',14.2],['11:00',8]],
    [['14:53',26],['14:57',26]]
  ]
  const seen=new Set()
  const open=20
  /** @type {[string,number][]} */
  const ticks=[['9:25',open],...paths[group].slice(0,step)]
  return ticks.map(([time,price])=>{
    const change=Math.round(price*100)-open*100
    // 先用分比较，不能先把 29.95% 舍入到 30%。
    const level=[60,30].find(n=>Math.abs(change)>=n*open)
    const key=level*Math.sign(change)
    const repeat=!!level&&seen.has(key)
    const minutes=level&&!repeat?Math.min(10,minuteOf('14:57')-minuteOf(time)):0
    if (level) seen.add(key)
    const resume=minutes?showTime(minuteOf(time)+minutes):null
    return {time,price,percent:change/open,minutes,resume,repeat}
  })
}
export function dayRange(previous=20,wide=false) {
  const margin=wide?20:10
  const line=ratio=>Math.floor((Math.round(previous*100)*ratio+50)/100)/100
  return {low:line(100-margin),high:line(100+margin)}
}

// 章末用另一批号。申购、交款、上市买入、实际卖出分别记现金，未成交不记费用。
export function offer(group,application) {
  const requested=[500,1000,0,1500][application]
  const allowed=requested<=quota(10000,10000).max
  const numbers=allowed?['041','042'].slice(0,requested/500):[]
  const winning=numbers.filter(n=>n===(group?'041':'042'))
  return {requested,allowed,numbers,winning,due:winning.length*500*12}
}
export function listingAccount(group,application,action,exit) {
  const ticket=offer(group,application)
  const won=ticket.due>0
  const bought=!won&&action===0
  const held=won||bought?500:0
  const opening=group?10:15
  const now=group?11:14
  const blocked=bought&&exit===0
  const cost=won?12:bought?opening:0
  const cash=12000-cost*held-(bought?4:0)
  const price=!held?0:exit===0&&!blocked?now:13
  const balance=cash+price*held-(held?4:0)
  return {won,bought,held,opening,now,blocked,cost,cash,price,balance,diff:balance-12000}
}

/** 两组都要走、至少一次中签、一次今天才买试卖被拦。两段后十天的原稿另核。
 * @param {string[]} routes
 * @param {{sealed?:Record<number,number>,finished?:Record<number,boolean>}} [art] */
export function screenPassed(routes,art) {
  const groups=new Set()
  let allotment=false,blocked=false
  for (const route of routes) {
    if (!/^[01]\/[012]\/0\/[01]\/[01](?:\/0)?$/.test(route)) continue
    const path=route.split('/').map(Number)
    const [group,application,,action,exit]=path
    const account=listingAccount(group,application,action,exit)
    if (account.won&&action!==0||account.blocked!==(path.length===6)) continue
    groups.add(group)
    allotment ||= account.won
    blocked ||= account.blocked
  }
  return groups.size===2&&allotment&&blocked&&[0,1].every(g=>
    [0,1,2,3].includes(art?.sealed?.[g])&&art?.finished?.[g]===true)
}
