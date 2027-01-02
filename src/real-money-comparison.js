import {el} from './dom.js'
import {money} from './numbers.js'

/** 两本账都取当前路线的周账余额，不在签单中另存一份。
 * @param {ReturnType<import('./real-money.js').realMoneyGate>|null} gate */
export function realMoneyComparison(gate) {
  const ledger = gate?.ledger
  if (!gate?.ok || !ledger) return null
  const unit = ledger.currency === 'USD' ? ' 美元' : ' 元'
  const root = el('figure','real-money-comparison')
  root.dataset.realMoneyComparison = ledger.market
  const totals = el('dl')
  /** @type {[string,number][]} */
  const rows = [
    ['我的周账',ledger.balanceCents],
    ['同样的钱买宽基',ledger.benchmarkCents]
  ]
  for (const [label,cents] of rows) {
    const row = el('div')
    row.append(el('dt','note',label),el('dd','',money(cents/100)+unit))
    totals.append(row)
  }
  root.append(el('figcaption','note','截至 '+ledger.asOf+'，两本账都已扣费。'),
    totals,el('p','note','通过只说明你能照计划做，不说明这套做法能赚钱。三个月太短，赚了亏了都证明不了什么。'))
  return root
}
