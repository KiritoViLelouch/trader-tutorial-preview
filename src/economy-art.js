import {bookings} from './economy-calendar.js'
import {bakeryCounter} from './economy-bakery.js'
import {twoWindows} from './economy-windows.js'
import {action,experiment,switches} from './experiment.js'
import {depositChoice,breadMargin,bookingMonth} from './economy-math.js'

/** @type {Record<number,(state:import('./experiment.js').Experiment, save:()=>void)=>HTMLElement>} */
export const economyArt = {1:depositLab,2:loavesLab,3:appointmentsLab}

function depositLab(state,save) {
  return experiment(state,save,{side:-1,rate:5,opened:false,contract:/** @type {number|null} */ (110)},null,
    ({side,rate,opened,contract},change)=>{
      const {deposit,interest,gap:difference} = depositChoice(rate,contract)
      const pay = switches('这 100 元你怎么用？',[0,1],side,n=>change({side:n}),n=>n?'花 100 元买合同':'把 100 元存进银行')
      const windows = twoWindows({side,rate,deposit,contract})
      /** @type {HTMLElement[]} */
      const items = [windows,pay]
      if (side===-1) return {items,result:'同一笔钱只能用一次。先选存银行还是买合同，再把存款利率从 5% 调到 10%。这道题假设两边的风险一样大。'}
      items.push(switches('存款年利率',[0,5,10,15],rate,n=>change({rate:n,opened:opened||n===15}),n=>n+'%'))
      if (opened) {
        items.push(switches('按合同，明年能拿回多少元？',[110,121,null],contract,n=>change({contract:n}),
          n=>n===null?'试试合同没写金额':n===110?'换回 110 元的合同':'换成 121 元的合同'))
      }
      const formula = '存一年，利息是 100 × '+rate+'% ＝ '+interest+' 元。加上本金，能拿回 100 ＋ '+interest+' ＝ '+deposit+' 元。'
      const bank = '存一年能拿 '+deposit+' 元'
      if (difference===null) return {items,formula,result:bank+'。合同没写能拿回多少钱，没法比较。请换一张写了金额的合同。'}
      const changeBy = side===0 ? difference : -difference
      const detail = changeBy===0?'拿到一样多的钱':(changeBy>0?'多拿 ':'少拿 ')+Math.abs(changeBy)+' 元'
      const other = side===0 ? '你选了存款。如果改买合同，明年会' : '你选了合同。如果改存银行，明年会'
      const today = '图里先按今天花 100 元来比。想知道今天出多少钱才和存银行一样划算，用合同明年付的钱除以（1 ＋ 存款年利率）。'
      return {items,formula,result:bank+'，合同能拿 '+contract+' 元。'+other+detail+'。'+today}
    },s=>s.side!==-1 && s.rate!==5)
}

function loavesLab(state,save) {
  return experiment(state,save,{cost:3,price:5,count:10},null,({price,count,cost},change)=>{
    const base = breadMargin(5,10,cost)
    const {each,total} = breadMargin(price,count,cost)
    const counter = bakeryCounter({cost,base,price,count,each,total})
    if (cost===3) return {
      items:[counter,action('flour','两家店都按今天的面粉价算',()=>change({cost:4},'乙店一个面包卖多少钱？1'),true)],
      formula:'昨天两家店的毛利都是（5 − 3）× 10 ＝ 20 元。',
      result:'先让面粉涨价。每个面包还是卖 5 元，每家还是卖 10 个。'
    }
    /** @type {HTMLElement[]} */
    const items = [counter]
    if (count===10) items.push(switches('乙店一个面包卖多少钱？',[5,6],price,n=>change({price:n}),n=>'乙店每个卖 '+n+' 元'))
    if (price===6) {
      const orders = [10,9,7,0]
      items.push(switches('顾客在乙店买几个面包？',orders,count,n=>change({count:n},'顾客在乙店买几个面包？'+orders.indexOf(n)),
        n=>n===10?'顾客照旧买 10 个':n?'顾客只买 '+n+' 个':'没人买'))
    }
    const formula = '乙店今天的收入是 '+price+' × '+count+' ＝ '+price*count+' 元。毛利是（'+price+' − 4）× '+count+' ＝ '+total+' 元。'
    const compare = (before,now)=>now===before?'仍是 '+now+' 元':'从 '+before+' 元变成 '+now+' 元'
    const result = '和昨天比，乙店收入'+compare(50,price*count)+'，毛利'+compare(20,total)+'。'
    return {items,formula,result}
  },s=>s.cost===4)
}

function appointmentsLab(state,save) {
  const initial = {mode:/** @type {import('./economy-math.js').BookingMode} */ ('normal')}
  return experiment(state,save,initial,null,({mode},change)=>{
    const {repair,furniture} = bookingMonth(mode)
    const next = mode==='catchup'||mode==='cancel'
    const sheet = bookings({mode,repair,furniture})
    /** @type {import('./economy-math.js').BookingMode[]} */
    const thisMonth = ['normal','delay','stop']
    /** @type {import('./economy-math.js').BookingMode[]} */
    const nextMonth = ['catchup','cancel']
    /** @type {HTMLElement[]} */
    const items = [sheet,
      switches('这个月两家店的生意怎么样？',thisMonth,mode,
        n=>change({mode:n}),n=>n==='normal'?'顾客照常下单':n==='delay'?'暂缓开支，顾客推迟下单':'两家店都停工')]
    if (mode==='delay' || next) items.push(switches('到下个月，原来推迟的订单怎么办？',nextMonth,mode,
      n=>change({mode:n}),n=>n==='catchup'?'把推迟的订单全补上':'把推迟的订单全取消'))
    function line(shop) {
      return shop.count+' × 5 − 30 ＝ '+(shop.profit<0?'−':'')+Math.abs(shop.profit)+' 元。'
    }
    function describe(shop) {
      const gain = shop.profit<0?'亏了 ':'赚了 '
      return '做完 '+shop.count+' 单，'+gain+Math.abs(shop.profit)+' 元。'
    }
    const formula = '修理店每做一单能剩 5 元，还要扣房租。利润是 '+line(repair)+'家具店也是每单剩 5 元。扣掉房租，利润是 '+line(furniture)
    return {items,formula,result:(next?'下个月':'这个月')+'修理店'+describe(repair)+'家具店'+describe(furniture)}
  },s=>s.mode==='delay')
}
