/** 收盘和资金以元输入。均线比较用分的合计与天数，两条线比较时交叉相乘。 */
export const cents=value=>Math.round(value*100)
export const pricePath=[50,50,50,50,54,54,54,50]
export const turningPath=[54,52,50,48,50,52,54,54,54,54,52,50]

/** @param {readonly number[]} prices @returns {import('./chart-data.js').Day[]} */
export function closeBars(prices) {
  return prices.map((close,i)=>{
    const open=prices[i-1]??close
    return {open,close,high:Math.max(open,close),low:Math.min(open,close),volume:400,
      previous:prices[i-1]??null,label:String(i+1)}
  })
}

/** @typedef {{sum:number,period:number}} Mean
 * @param {readonly (number|null)[]} closes @param {number} period @param {number} [day] @returns {Mean|null} */
export function windowAt(closes,period,day=closes.length) {
  if (!Number.isInteger(day)||day>closes.length||!Number.isInteger(period)||period<1||day<period) return null
  let sum=0
  for (let i=day-period;i<day;i++) {
    const close=closes[i]
    if (!Number.isFinite(close)||close<=0) return null
    sum+=cents(close)
  }
  return {sum,period}
}

/** @param {Mean|null} value */
export const inYuan=value=>value?value.sum/(value.period*100):null
/** @param {Mean|null} a @param {Mean|null} b */
export const apart=(a,b)=>a&&b?(a.sum*b.period-b.sum*a.period)/(100*a.period*b.period):null

/** @param {readonly number[]} prices @param {number} [day] @param {readonly number[]} [periods] */
export function readingsAt(prices,day=prices.length,periods=[2,3,4]) {
  return periods.map(period=>({period,value:inYuan(windowAt(prices,period,day))}))
}

/** @param {readonly number[]} prices @param {number} day */
function spreadAt(prices,day) {
  const points=[2,3,4].map(n=>windowAt(prices,n,day))
  if (points.some(value=>value===null)) return null
  points.sort((a,b)=>apart(a,b))
  return apart(points[2],points[0])
}

/** 仅用选中日和它以前的收盘。昨天还凑不齐长线时，交叉与间隔变化都留空。
 * @param {readonly number[]} prices @param {number} [day] */
export function arrangement(prices,day=prices.length) {
  const [short,middle,long]=[2,3,4].map(n=>windowAt(prices,n,day))
  const last=apart(windowAt(prices,2,day-1),windowAt(prices,4,day-1))
  const delta=apart(short,long)
  const cross=last===null||delta===null?null:last<=0&&delta>0?'金叉':last>=0&&delta<0?'死叉':'无'
  const order=!short||!middle||!long?null:apart(short,middle)>0&&apart(middle,long)>0?'多头':
    apart(short,middle)<0&&apart(middle,long)<0?'空头':'未排齐'
  const spread=spreadAt(prices,day)
  const before=spreadAt(prices,day-1)
  const wider=before==null||spread==null?null:Math.sign(spread-before)
  return {order,cross,delta,last,spread,wider,closeTogether:spread==null?null:spread<=.5}
}

/** @typedef {{number:number,name:string,description:string,closes:number[],after:number,other:number}} Pattern */
/** @param {number} number @param {string} description @param {number[]} five
 * @param {number} prefix @param {number} after @param {number} other @returns {Pattern} */
function pattern(number,description,five,prefix,after,other) {
  const name='法则'+'一二三四五六七八'[number-1]
  return {number,name,description,closes:[...Array(prefix).fill(five[0]),...five],after,other}
}

export const patterns=[
  pattern(1,'均线原来往下走，今天走平或开始往上走。昨天的收盘价低于均线，今天的收盘价高于均线。',[54,52,50,49,53],0,55,51),
  pattern(2,'均线连续两天往上走。三天的收盘价先在均线上方，再到下方，今天又回到上方。',[46,49,53,50,54],2,54.1,53.9),
  pattern(3,'均线连续两天往上走，三天的收盘价都高于均线。昨天股价回落，收盘价离均线不超过 1 元，今天又涨了。',[47,49,52,51,54],1,53,55),
  pattern(4,'均线连续两天往下走。昨天收盘价还没比均线低到 3 元，今天已经比均线低了至少 3 元。',[56,55,54,52,48],3,46,50),
  pattern(5,'均线原来往上走，今天走平或开始往下走。昨天的收盘价高于均线，今天的收盘价低于均线。',[50,52,54,55,51],1,50,52),
  pattern(6,'均线连续两天往下走。前天的收盘价低于均线，昨天高于均线。要等到今天收盘价再次低于均线，才算符合条件。',[58,55,51,54,50],3,51,49),
  pattern(7,'均线连续两天往下走，三天的收盘价都低于均线。昨天股价回升，收盘价离均线不超过 1 元，今天又跌了。',[58,56,51,53,50],0,49.88,50.12),
  pattern(8,'均线连续两天往上走。昨天收盘价还没比均线高到 3 元，今天已经比均线高了至少 3 元。',[48,49,50,52,56],2,54,58)
]

/** 收盘与三日线的差，用三倍的分表示。只在显示时才换回元。
 * @param {readonly number[]} prices @param {number} day */
export function distance(prices,day) {
  const line=windowAt(prices,3,day)
  return line===null?null:3*cents(prices[day-1])-line.sum
}

/** 两边互为镜像。先指出哪一步还没发生，不用后面的价补今天。
 * @param {readonly number[]} prices @param {number} day @param {number} number
 * @returns {string} 返回空串才表示满足全部条件。 */
export function missing(prices,day,number) {
  if (number<1||number>8||!Number.isInteger(number)) throw RangeError('按法则一到八选择')
  const dates=[day-2,day-1,day]
  const lines=dates.map(n=>windowAt(prices,3,n))
  if (lines.some(v=>v==null)) return '还没有连续三天的平均数。第 3 天才能算出第一个三日平均价，到第 5 天才有三个。'
  const buy=number<=4
  const sign=buy?1:-1
  const [before,prior,today]=lines.map(v=>sign*v.sum)
  const [first,last,now]=dates.map(n=>sign*distance(prices,n))
  const [a,b,c]=dates.map(n=>sign*cents(prices[n-1]))
  const same=buy?'上':'下'
  const back=buy?'下':'上'
  if (number===1||number===5) {
    if (before<=prior) return '昨天的线还没有向'+back+'走。'
    if (prior>today) return '今天的线仍在向'+back+'走。'
    if (last>=0) return '昨天没收在线'+back+'。'
    return now<=0?'今天还没收在线'+same+'。':''
  }
  if (number===4||number===8) {
    if (!(before>prior&&prior>today)) return '三日线还没连续向'+back+'走两步。'
    if (last<=-900) return '昨天就已离线至少 3 元。'
    return now>-900?'今天还没收到线'+back+'方至少 3 元。':''
  }
  if (!(before<prior&&prior<today)) return '三日线还没连续向'+same+'走两步。'
  if (first<=0) return '前天没收在线'+same+'。'
  if (number===2||number===6) {
    if (last>=0) return '昨天没有换到线'+back+'。'
    return now<=0?'今天还没回到线'+same+'。':''
  }
  if (last<=0||now<=0) return '三天里有一天没收在线'+same+'。'
  if (last>300) return '昨天离线超过了 1 元。'
  return a>b&&c>b?'':'还缺一次先向'+back+'再向'+same+'的转折。'
}

/** @param {readonly number[]} prices @param {number} number */
export const firstMatch=(prices,number)=>prices.findIndex((_,i)=>missing(prices,i+1,number)==='')+1

/** @param {number} number @param {number} day @param {number} [route]
 * @param {number} [revealed] */
export function ruleTrace(number,day,route=0,revealed=0) {
  const pattern=patterns[number-1]
  const prices=pattern.closes.slice(0,day)
  const reason=missing(prices,prices.length,number)
  const known=prices.length
  if (!reason && revealed>0) {
    const price=route?pattern.other:pattern.after
    prices.push(...[price,price].slice(0,revealed))
  }
  return {prices,reason,known,previous:distance(prices,known-1),now:distance(prices,known)}
}

export const candidates=[
  {name:'甲',prices:[48,50,52,54],next:53,other:55},
  {name:'乙',prices:[54,52,49,53],next:55,other:51},
  {name:'丙',prices:[48,50,54,52],next:50,other:54},
  {name:'丁',prices:[54,53,52,51],next:52,other:50}
]

/** @param {readonly number[]} prices */
export function conditions(prices) {
  const [short,middle,long]=[2,3,4].map(n=>windowAt(prices,n))
  const yesterday=windowAt(prices,3,prices.length-1)
  const single=middle?distance(prices,prices.length)>0:null
  const ordered=short&&middle&&long?apart(short,middle)>0&&apart(middle,long)>0:null
  return {single,ordered,values:readingsAt(prices),prior:inYuan(yesterday),tilt:apart(middle,yesterday)}
}

/** @param {'single'|'ordered'|'both'} method @param {boolean} gap @param {number} outcome
 * 只传出已经翻开的结果。-1 代表名单尚未锁定。 */
export function screen(method,gap,outcome) {
  const rows=candidates.map(({name,prices,next,other},i)=>{
    const known=prices.slice(i===0&&gap?1:0)
    const test=conditions(known)
    const pass=method==='both'?(test.ordered==null?null:test.single&&test.ordered):test[method]
    const after=outcome===0?next:outcome===1?other:null
    return {name,known,test,pass,after,change:after==null?null:after-known.at(-1)}
  })
  const names=items=>items.map(row=>row.name).join('')
  const kept=rows.filter(r=>r.pass)
  const skipped=rows.filter(r=>r.pass===false)
  const unknown=rows.filter(r=>r.pass===null)
  return {rows,kept:names(kept),skipped:names(skipped),unknown:names(unknown),
    missed:outcome<0?null:names(skipped.filter(r=>r.change>0)),
    gains:outcome<0?null:kept.filter(r=>r.change>0).length}
}
