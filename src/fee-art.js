import {el, keepInView} from './dom.js'
import {artAction, artFrame, live, yuan, whole} from './stock-art.js'
import {roundTrips} from './fee-math.js'
import {setNumber, largeNumber} from './widgets.js'

/** @param {{rounds?:number}} state @param {()=>void} save */
export function tripsArt(state, save) {
  const {node,card,side} = artFrame('按原价买进卖出，为什么钱会变少？')
  const heading = el('p','widget-label')
  const balance = largeNumber(1000)
  const report = live(el('div'))
  const history = el('p','practice-detail')
  const next = artAction('按原价再买卖一轮',() => change(count + 1))
  const undo = artAction('撤销上一轮买卖',() => change(count - 1),'secondary')
  const reset = artAction('回到第一轮买卖前',() => change(0),'text')
  report.append(heading,balance,history)
  card.append(report,next,undo,reset)
  let count = Number.isInteger(state.rounds) && state.rounds >= 0 && state.rounds <= 10 ? state.rounds : 0

  function change(value) {
    count = state.rounds = value
    render()
    save()
    keepInView(report)
  }
  function render() {
    const {trades,cost,balance:cash} = roundTrips(count)
    heading.textContent = '做完 ' + count + ' 轮，还剩'
    setNumber(balance,cash,{unit:'元',digits:0})
    history.textContent = '每轮都按原价卖出，买卖差价是 0 元。' + (count ? '这些买卖一共付了 ' + cost + ' 元佣金。' : '还没开始买卖。')
    next.setAttribute('aria-disabled',String(count >= 10))
    next.textContent = count >= 10 ? '已经买卖了 10 轮' : '按原价再买卖一轮'
    undo.setAttribute('aria-disabled',String(!count))
    reset.hidden = !count
    side.update([
      {label:count + ' 轮 × 每轮 2 笔',value:whole(trades)+' 笔'},
      {label:trades + ' 笔 × 每笔 3 元',value:yuan(cost)},
      {label:'1,000 − ' + cost,value:yuan(cash),total:true}
    ])
  }
  render()
  return node
}
