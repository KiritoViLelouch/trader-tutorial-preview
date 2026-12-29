/** 只看大纲列举的范围。没有被排除也须核实当日名单。 */
export const rosters=[
  {name:'标普 500',count:500,rule:'S&P 500 选美国大公司，目标 500 家。通常还看交易是否活跃、盈利和行业代表性，由委员会决定。'},
  {name:'纳斯达克 100',count:100,rule:'Nasdaq-100 选在纳斯达克上市的大型非金融公司，共 100 家。不限于科技业。'},
  {name:'道指',count:30,rule:'道琼斯工业平均指数（DJIA）选 30 只有代表性的美国大公司股票。运输和公用事业另有指数。'}
]
export const examples=[
  {name:'纳斯达克上市的银行',industry:'金融',nasdaq:true},
  {name:'只在纽交所上市的公用事业公司',industry:'公用事业',nasdaq:false},
  {name:'纳斯达克上市的普通设备公司',industry:'设备',nasdaq:true},
  {name:'只知道在纳斯达克上市',industry:null,nasdaq:true},
  {name:'只知道做普通设备',industry:'设备',nasdaq:null}
]

/** @param {{industry:string|null,nasdaq:boolean|null}} company */
export function screen(company) {
  if (!company.industry||company.nasdaq==null) return null
  const reasons=[
    '',
    !company.nasdaq?'这家只在纽约证券交易所上市。':company.industry==='金融'?'银行属于金融业。':'',
    ['公用事业','运输'].includes(company.industry)?company.industry+'另有指数。':''
  ]
  return {reasons,remaining:reasons.filter(s=>!s).length}
}
/** @type {{stage:'announcement'|'before'|'after',date:string,effective:string,before?:string,after?:string}[]} */
export const changeDates=[
  {stage:'announcement',date:'2024-11-01',effective:'2024-11-08 开盘前',before:'英特尔'},
  {stage:'before',date:'11 月 8 日调整生效前',effective:'2024-11-08 开盘前',before:'英特尔'},
  {stage:'after',date:'2024-11-08 开盘前',effective:'2024-11-08 开盘前',after:'英伟达'}
]

/** @typedef {{id:string,prior:number|null,close:number|null,shares:number}} Receipt */
const quotes=(today)=>[60,30,10].map((prior,i)=>({id:(i+1)+' 号',prior,close:today[i],shares:[1,2,18][i]}))
const tapes=[quotes([66,30,9]),quotes([54,30,11])]
export const methods=['每家一样多','按计入的市值','只按每股价格']
export function closingSlip(reversed=false,missing=false,empty=false) {
  return tapes[Number(reversed)].map((item,i)=>{
    const prior=missing&&i===2?null:item.prior
    return {...item,prior,shares:empty?0:item.shares,change:prior==null?null:(item.close-prior)*100/prior}
  })
}

/** 把涨跌幅乘以期初权重，贡献的单位为百分点。所有分项都保留原精度。
 * @param {readonly Receipt[]} slip @param {number} method */
export function contributions(slip,method) {
  if (!slip.length||slip.some(row=>!(row.prior>0)||row.close==null||row.close<0||!Number.isFinite(row.close))) return null
  const numerators=slip.map(({prior,shares})=>method===0?1:method===1?prior*shares:prior)
  const denominator=numerators.reduce((s,n)=>s+n,0)
  if (!Number.isFinite(denominator)||denominator<=0||numerators.some(x=>x<0)) return null
  const rows=slip.map(({id,prior,close},i)=>{
    const numerator=numerators[i]
    const weight=numerator*100/denominator
    const rate=(close-prior)*100/prior
    return {id,numerator,denominator,weight,rate,amount:numerator*rate/denominator}
  })
  const total=rows.reduce((s,row)=>s+row.amount,0)
  const largest=Math.max(...numerators)
  return {rows,total,heaviest:rows.filter(r=>r.numerator===largest)}
}

/** 只动一股，分母始终是昨价总和。百分比档是一成，美元档是一美元。 */
export function priceMove(which,byDollar,direction) {
  const prior=[60,10][which]
  const delta=(byDollar?1:prior/10)*direction
  return {prior,start:70,end:70+delta,delta,percent:delta*100/70}
}

export const mixes=['全买一家','只放行业基金','基金 200 加单股 50']
export const holdings=[[25,35,40],[50,20,30]]
/** 不给未公开的份量猜一个平均数。直接持股和基金用同一时点的钱。 */
export function combinedAmount(direct,fund,weight) {
  if (fund>0&&(weight==null||!Number.isFinite(weight)||weight<0||weight>100)) return null
  return direct+(fund?fund*weight/100:0)
}
export function exposure(mix,list,direction) {
  const direct=[250,0,50][mix]
  const fund=250-direct
  const weight=holdings[list][0]
  const total=direct+fund
  const combined=combinedAmount(direct,fund,weight)
  return {direct,fund,weight,total,inside:combined-direct,combined,percent:combined*100/total,impact:combined*8*direction/100}
}

/** 模拟年报中回报已扣运作费。只减基准回报，不能再扣一次费。
 * 报告按百分数列示到两位，用百分之一百分点为单位做差。 */
const reports=[
  [{index:6,fund:5,cash:-0.8},{index:6,fund:5.6,cash:0}],
  [{index:-4,fund:-3.9,cash:null},{index:-4,fund:-4.5,cash:null}]
]
export function tracking(index,fund) {
  if (!Number.isFinite(index)||!Number.isFinite(fund)) return null
  return (fund*100-index*100)/100
}
export function annual(year,which) {
  const {index,fund,cash}=reports[year][which]
  const expense=[20,40][which]
  const assets=10000
  return {index,fund,cash,expense,assets,costRate:expense*100/assets,difference:tracking(index,fund)}
}

export const budgets=[
  {name:'甲',total:200,prices:[30,10],shares:[1,9],differences:[-0.5,0]},
  {name:'乙',total:240,prices:[10,30],shares:[9,1],differences:[0,0.5]}
]
/** 期初穿透金额不随涨跌改变。跟踪差异只作用在基金那笔钱上。 */
export function allocation(group,plan,method) {
  const {total,prices,shares}=budgets[group]
  const direct=plan===0?0:40
  const fund=total-direct
  const numerators=prices.map((price,i)=>method===0?price*shares[i]:price)
  const denominator=numerators[0]+numerators[1]
  const weight=numerators[0]*100/denominator
  const combined=combinedAmount(direct,fund,weight)
  return {total,direct,fund,numerators,denominator,weight,inside:combined-direct,combined,percent:combined*100/total}
}

export function mergedReport(group,plan,method,side) {
  const holding=allocation(group,plan,method)
  const move=side===0?10:-10
  const index=holding.weight*move/100
  const difference=budgets[group].differences[method]
  const fundReturn=index+difference
  const effect=holding.fund*difference/100
  const impact=(holding.combined*move+holding.fund*difference)/100
  return {...holding,move,index,difference,fundReturn,effect,impact,
    direction:difference>0?0:difference<0?1:2}
}

/** 两组选同一做法，至少有一次只换算法、一次只反转涨跌。只算核对通过的路线。 */
export function fundPassed(routes) {
  const done=new Set()
  for (const key of routes) {
    if (!/^[01]\/[01]\/[01]\/[01]\/[012]$/.test(key)) continue
    const [group,plan,method,side,answer]=key.split('/').map(Number)
    if (answer===mergedReport(group,plan,method,side).direction) done.add([group,plan,method,side].join('/'))
  }
  for (const plan of [0,1]) {
    const has=(group,method,side)=>done.has([group,plan,method,side].join('/'))
    for (const group of [0,1]) for (const method of [0,1]) for (const side of [0,1]) {
      if (!has(group,method,side)||!has(group,1-method,side)) continue
      const other=[0,1].some(m=>has(1-group,m,0)||has(1-group,m,1))
      const reversed=[0,1].some(g=>[0,1].some(m=>has(g,m,0)&&has(g,m,1)))
      if (other&&reversed) return true
    }
  }
  return false
}
