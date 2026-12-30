import {whole} from './numbers.js'
import {el} from './dom.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {sessionGaps} from './session.js'
import {times,sessionAt,buyers,sellers,matchAt,opening,receipts,cancellation,afterClose} from './session-math.js'
import {timetable,matchTiles,cancelStub,closeTicket} from './session-visuals.js'

const note = message=>el('p','note',message)
const periods = times.map(time=>sessionAt(time).name)
const schedule = [
  '9:15 至 9:25，先收一批单，最后按同一个价配，叫集合竞价。配对成交叫撮合。',
  '9:25 后到 9:30 前。券商即使存了指令，也还没送进交易所。',
  '9:30 至 11:30，13:00 至 14:57。来一笔就试着配一笔，叫连续竞价。',
  '11:30 到 13:00 暂停。13:00 恢复连续竞价。',
  '14:57 至 15:00，再集中配一次，叫收盘集合竞价。'
]

/** @type {import('./story.js').Lab} */
function dayClock(state,save) {
  return experiment(state,save,{index:0,holiday:false},sessionGaps[1],({index,holiday},change)=>{
    const time = times[index]
    const {name,accepts,continuous} = sessionAt(time,holiday)
    const previous = action('earlier','← 上一站',()=>change({index:index-1}))
    const next = action('later','下一站 →',()=>change({index:index+1}))
    previous.disabled = holiday || index===0
    next.disabled = holiday || index===times.length-1
    const items = [timetable(times,index,periods,holiday,i=>change({index:i})),
      row(previous,next,action('holiday',holiday?'回交易日':'看休市日',()=>change({holiday:!holiday}))),
      note('竞价收单 · '+(accepts?'接收':'暂停')+'　逐笔成交 · '+(continuous?'可以':'暂停'))]
    const result = holiday?'今天休市，不往下一站走。': '现在是 '+time+'，'+name+'。'+
      (!accepts?'交易所此时不接新竞价单。':continuous?'有合适的单子就能逐笔成交。':'正在集中收单。')
    return {items,result,formula:holiday?'看交易所日历。':schedule[index]}
  })
}

const prices = [9,10,11]
const orders = [...buyers,...sellers]
const allOrders = [0,1,2,3]
const noDeal = opening([{price:10,shares:300}],[{price:11,shares:300}])
const regular = opening()

/** 每个试价保留上次挑好的委托。9 元示范，10 元自己选，11 元再自己配。 */
function auctionStart() {
  /** @type {Record<number,number[]>} */
  const selected = {9:[0,1,2],10:[],11:[]}
  return {price:9,selected,paired:false,warning:'',decision:0,separate:false}
}

/** @type {import('./story.js').Lab} */
function tryPrices(state,save) {
  return experiment(state,save,auctionStart(),sessionGaps[2],(s,change)=>{
    const {price,selected,paired,warning,decision,separate} = s
    const chosen = selected[price]
    const accepted = i=>i<buyers.length ? orders[i].price>=price : orders[i].price<=price
    const ready = p=>orders.every(({price:limit},i)=>
      selected[p].includes(i)===(i<buyers.length ? limit>=p : limit<=p))
    const canChoose = ready(10) && paired
    const common = regular.winner
    /** @type {HTMLElement[]} */
    const items = []
    if (separate) {
      const {buy,sell,matched} = noDeal.trials[price-10]
      items.push(note('买家最多给 10 元，卖家都要 11 元。各有 300 股。'),
        switches('试价',[10,11],price,p=>change({price:p}),p=>'试 '+p+' 元'),
        matchTiles(buy,sell,matched),action('apart','换回原单',()=>change({price:decision,separate:false})))
      return {items,formula:'买卖双方没有一个都能接受的价。',
        result:'试价 '+price+' 元，愿买 '+buy+' 股，愿卖 '+sell+' 股，能配成 '+matched+' 股。没产生开盘价，等连续竞价第一笔成交。'}
    }
    items.push(switches('试价',prices,price,p=>change({price:p,warning:'',decision:0}),p=>'试 '+p+' 元'))
    if (decision) {
      const correct = decision===common.price
      const proposal = regular.trials.find(t=>t.price===decision)
      items.push(note(regular.trials.map(t=>t.price+' 元配 '+t.matched+' 股').join('，')),
        matchTiles(proposal.buy,proposal.sell,proposal.matched))
      if (correct) items.push(action('apart','卖家都要 11，买家最多给 10',()=>change({separate:true,price:10}),true))
      else items.push(action('retry-price','再选共同价',()=>change({decision:0})))
      return {items,judgment:judged(correct,'这一档配得最多。','还有配得更多的一档。'),formula:correct?'第一笔竞价成交价叫开盘价。'+common.price+' × '+common.matched+' ＝ '+whole(common.price*common.matched)+' 元':'你选了 '+decision+' 元。这一档只配到 '+proposal.matched+' 股。',
        result:correct?'这批成交全按 '+common.price+' 元算，出价高的也只付这个价。':'再比较三档，哪个价能多配 '+(common.matched-proposal.matched)+' 股？'}
    }
    function pick(i) {
      if (!accepted(i)) {
        change.answer({warning:i<buyers.length?'这位买家最多给 '+orders[i].price+' 元，付不到 '+price+' 元。':'卖家至少要 '+orders[i].price+' 元。'})
        return
      }
      const list = chosen.includes(i)?chosen.filter(n=>n!==i):[...chosen,i]
      const apply=chosen.includes(i)?change:change.answer
      apply({selected:{...selected,[price]:list},warning:'',paired:price===11?false:paired})
    }
    if (price===9) items.push(note('示范 · 两张买单都够价，只有要价 9 元的卖单肯卖。'))
    else {
      const grid = el('div','session-picks')
      for (const i of allOrders) {
        const {price:p,shares} = orders[i]
        const b = action('order'+i,(i<buyers.length?'买 ':'卖 ')+p+' 元 · '+shares+' 股',()=>pick(i))
        b.setAttribute('aria-pressed',String(chosen.includes(i)))
        grid.append(b)
      }
      items.push(grid)
    }
    const {buy,sell,matched} = matchAt(price,
      buyers.filter((_,i)=>chosen.includes(i)),sellers.filter((_,i)=>chosen.includes(i+buyers.length)))
    const show = ready(price) && (price!==11 || paired)
    items.push(matchTiles(buy,sell,show?matched:null))
    if (price===11 && !paired) {
      items.push(action('pair','把两排配起来',()=>change.answer(ready(11)?{paired:true,warning:''}:{warning:'还有够价的单子没选。'}),true))
    }
    if (canChoose) {
      items.push(switches('选共同价',prices,null,p=>change.answer({price:p,decision:p,warning:''}),p=>'定 '+p+' 元'))
    }
    const formula = canChoose?'三次试价都做完了。哪档成交最多？':paired && price!==10?'再试 10 元，挑出够价的单。':price===9?'买方肯出至少 9 元，卖方要价不超过 9 元。':
      (price===10?'点出所有够价的单子。':'挑好单子再配对。')+'买价 ≥ '+price+' 元，卖价 ≤ '+price+' 元。'
    let result = '试价 '+price+' 元，愿买 '+buy+' 股，愿卖 '+sell+' 股，能配成 '+matched+' 股。'
    if (price!==9 && !ready(price)) result = '已经选了 '+chosen.length+' 张，还要找出其余够价的单。'
    else if (!show) result = '买卖双方都选好了。试着把两排配起来。'
    const judgment=warning || price!==9 && chosen.length ?
      judged(!warning,paired && price===11?'配好了。':'选中的单都够价。','再核对买卖双方的限价。') : undefined
    return {items,judgment,result:warning||result,formula}
  },s=>s.decision===regular.winner.price)
}

/** @type {import('./story.js').Lab} */
function tryCancel(state,save) {
  const start = {index:0,flipped:false,pending:false}
  return experiment(state,save,start,sessionGaps[3],({index,flipped,pending},change)=>{
    const {time,filled} = receipts[index]
    const {cancelled,reply} = cancellation(time,filled,pending)
    const items = [switches('交易所时刻',receipts.map((_,i)=>i),index,i=>change({...start,index:i}),i=>receipts[i].time),
      cancelStub(time,filled,flipped,time+' · '+reply)]
    const flip = action('revoke',flipped?'看正面':'试撤',()=>change({flipped:!flipped}),true)
    if (flipped && (pending || cancelled>0)) {
      items.push(row(flip,action('pending',pending?'收到确认':'仍待确认',()=>change({pending:!pending}))))
    } else items.push(flip)
    if (!flipped) return {items,result:'试着收回还没成交的部分，翻面看交易所回执。'}
    const formula = pending?'先保留原单记录，等回执。':cancelled>0?'期间没有新成交。300 − '+filled+' ＝ '+cancelled+' 股':
      filled===300?'300 − 300 ＝ 0 股。':'9:20 至 9:25、14:57 至 15:00 不接撤单，这次撤掉 0 股。'
    return {items,formula,result:'原单 300 股，已经成交 '+filled+' 股，'+reply+'。'}
  },s=>s.flipped)
}

/** @type {import('./story.js').Lab} */
function closePrice(state,save) {
  const start = {limit:990,supply:100,short:false}
  return experiment(state,save,start,sessionGaps[4],(s,change)=>{
    const {short} = s
    const {limit,supply,quantity,cash} = short ? {limit:1000,supply:100,quantity:100,cash:90000} :
      {limit:s.limit,supply:s.supply,quantity:200,cash:300000}
    const {valid,shortage,filled,cost} = afterClose({limit,supply,quantity,cash})
    /** @type {HTMLElement[]} */
    const items = []
    if (!short) items.push(switches('盘后买入限价',[990,1000,1020],limit,n=>change({limit:n}),
      n=>(n===1000?'10':(n/100).toFixed(2))+' 元'))
    items.push(closeTicket(limit,supply,quantity,filled))
    if (!short) items.push(switches('合适的卖单',[100,200,0],supply,n=>change({supply:n}),
      n=>n?'卖 '+n+' 股':'拿走卖票'))
    items.push(action('short',short?'换回原来的买票':'换成 900 元买 100 股',()=>change({short:!short})))
    const formula = short?'按已知收盘价验算，不模拟券商预留。10 × 100 − 900 ＝ 100 元。':
      '买限低于收盘价或卖限高于收盘价，那张单无效。报得高也不能插队。'
    const result = shortage?'现金只有 900 元，还差 '+whole(shortage/100)+' 元，进不了队。':
      '收盘价是 10 元。'+(!valid?'这张限价单无效。':!filled?'有效但还没等到卖家。':
        '按收盘价成交 '+filled+' 股，花了 '+whole(cost/100)+' 元。')
    return {items,formula,result}
  })
}

/** @type {Record<number,import('./story.js').Lab>} */
export const sessionLab = {1:dayClock,2:tryPrices,3:tryCancel,4:closePrice}
