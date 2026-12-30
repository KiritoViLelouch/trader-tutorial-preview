import {bookings} from './economy-calendar.js'
import {bakeryCounter} from './economy-bakery.js'
import {twoWindows} from './economy-windows.js'
import {amount} from './tasks.js'
import {action,experiment,switches} from './experiment.js'
import {depositChoice,breadMargin,bookingMonth} from './economy-math.js'

/** @type {Record<number,(state:import('./experiment.js').Experiment, save:()=>void)=>HTMLElement>} */
export const economyArt = {1:depositLab,2:loavesLab,3:appointmentsLab}

function depositLab(state,save) {
  const gap = amount('100 元存一年，利率 5%。另一边明年能收 121 元。另一边多拿多少？','元',16,
    '另一边金额 − 本金 ×（1 ＋ 年利率）。填整数。','121 − 100 × 1.05 ＝ 16 元。要把本金也算进去。')
  return experiment(state,save,{side:-1,rate:5,opened:false,contract:/** @type {number|null} */ (110)},gap,
    ({side,rate,opened,contract},change)=>{
      const {deposit,interest,gap:difference} = depositChoice(rate,contract)
      const pay = switches('放入百元',[0,1],side,n=>change({side:n}),n=>n?'放进右窗':'放进左窗')
      const windows = twoWindows({side,rate,deposit,contract})
      /** @type {HTMLElement[]} */
      const items = [windows,pay]
      if (side===-1) return {items,result:'只能选一边。两边风险相同是这道题的假设。'}
      items.push(switches('存款年利率',[0,5,10,15],rate,n=>change({rate:n,opened:opened||n===15}),n=>n+'%'))
      if (opened) {
        items.push(switches('合同金额',[110,121,null],contract,n=>change({contract:n}),
          n=>n===null?'空白合同':n===110?'原合同':'新合同'))
      }
      const formula = '一年利息 100 × '+rate+'% ＝ '+interest+' 元。本息 100 ＋ '+interest+' ＝ '+deposit+' 元。'
      const bank = '存一年能拿 '+deposit+' 元'
      if (difference===null) return {items,formula,result:bank+'。合同还没写金额，没法比较。'}
      const changeBy = side===0 ? difference : -difference
      const detail = changeBy===0?'拿到一样多的钱':(changeBy>0?'多拿 ':'少拿 ')+Math.abs(changeBy)+' 元'
      const other = side===0 ? '你选了存款，改选合同会' : '你选了合同，改存银行会'
      return {items,formula,result:bank+'，合同能拿 '+contract+' 元。'+other+detail+'。'}
    },s=>s.side!==-1 && s.rate!==5)
}

function loavesLab(state,save) {
  const gap = amount('每个面包卖 6 元，做一个花 4 元。按单做了 8 个，毛利是多少？','元',16,
    '（售价 − 每个成本）× 件数。填整数。','每个留下 6 − 4 ＝ 2 元。8 个共留下 16 元。')
  return experiment(state,save,{cost:3,price:5,count:10},gap,({price,count,cost},change)=>{
    const base = breadMargin(5,10,cost)
    const {each,total} = breadMargin(price,count,cost)
    const counter = bakeryCounter({cost,base,price,count,each,total})
    if (cost===3) return {
      items:[counter,action('flour','换上今天的面粉账单',()=>change({cost:4},'乙店价签1'),true)],
      formula:'昨天两店各留（5 − 3）× 10 ＝ 20 元。',
      result:'先只改面粉账单，价签和数量都不动。'
    }
    /** @type {HTMLElement[]} */
    const items = [counter]
    if (count===10) items.push(switches('乙店价签',[5,6],price,n=>change({price:n}),n=>'乙卖 '+n+' 元'))
    if (price===6) {
      const orders = [10,9,7,0]
      items.push(switches('乙店接单',orders,count,n=>change({count:n},'乙店接单'+orders.indexOf(n)),
        n=>n===10?'仍买 10 个':n?'顾客只买 '+n+' 个':'没人买'))
    }
    const formula = '乙店今天收 '+price+' × '+count+' ＝ '+price*count+' 元。毛利（'+price+' − 4）× '+count+' ＝ '+total+' 元。'
    const compare = (before,now)=>now===before?'仍是 '+now+' 元':'从 '+before+' 元变成 '+now+' 元'
    const result = '和昨天比，乙店收入'+compare(50,price*count)+'，毛利'+compare(20,total)+'。'
    return {items,formula,result}
  },s=>s.cost===4)
}

function appointmentsLab(state,save) {
  const gap = amount('每单留 5 元，月租 30 元。10 单里有 6 单推迟，本月利润多少？','元',-10,
    '（原有单数 − 推迟单数）× 每单留下的钱 − 月租。亏损填负数，填整数。','本月只做 4 单。4 × 5 − 30 ＝ −10 元。推迟的单本月不算。')
  const initial = {mode:/** @type {import('./economy-math.js').BookingMode} */ ('normal')}
  return experiment(state,save,initial,gap,({mode},change)=>{
    const {repair,furniture} = bookingMonth(mode)
    const next = mode==='catchup'||mode==='cancel'
    const sheet = bookings({mode,repair,furniture})
    /** @type {import('./economy-math.js').BookingMode[]} */
    const thisMonth = ['normal','delay','stop']
    /** @type {import('./economy-math.js').BookingMode[]} */
    const nextMonth = ['catchup','cancel']
    /** @type {HTMLElement[]} */
    const items = [sheet,
      switches('本月安排',thisMonth,mode,
        n=>change({mode:n}),n=>n==='normal'?'都照常':n==='delay'?'暂缓开支':'两店停工')]
    if (mode==='delay' || next) items.push(switches('下月的旧单',nextMonth,mode,
      n=>change({mode:n}),n=>n==='catchup'?'把上次推迟的单补上':'取消而非补回'))
    function line(shop) {
      return shop.count+' × 5 − 30 ＝ '+(shop.profit<0?'−':'')+Math.abs(shop.profit)+' 元。'
    }
    function describe(shop) {
      const gain = shop.profit<0?'亏了 ':'利润 +'
      return '做完 '+shop.count+' 单，'+gain+Math.abs(shop.profit)+' 元。'
    }
    const formula = '修理 '+line(repair)+'家具 '+line(furniture)
    return {items,formula,result:(next?'下月':'这个月')+'修理店'+describe(repair)+'家具店'+describe(furniture)}
  },s=>s.mode==='delay')
}
