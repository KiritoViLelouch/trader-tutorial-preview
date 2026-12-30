import {el,link} from './dom.js'
import {db,save} from './store.js'

/** @param {import('./trial-records.js').Market} [market] */
export function trialEntry(market) {
  const name = market==='A'?'A 股':market==='U'?'美股':''
  const entry = link('trial/S5/1','去 '+(name?name+' ':'')+'S5 查看三个月练习 →','text-link')
  entry.addEventListener('click',()=>{
    if (market) db.trialMarket=market
    else delete db.trialMarket
    save()
  })
  return entry
}

/** @param {ReturnType<import('./real-money.js').realMoneyGate>} gate
 * @param {import('./trial-records.js').Market} [market] */
export function realMoneyChecks(gate,market) {
  const unit = market==='U'?'美元':'元'
  const root = el('details','chart-more')
  root.dataset.realMoneyGate = gate.ok?'open':'closed'
  root.open = !gate.ok
  root.append(el('summary','',gate.ok?'三个月练习和自查已通过':'为什么现在填 '+(market?'0 '+unit:'0')+'？'))
  root.append(el('p','note',gate.ok?
    '你仍然可以填 0。通过练习不代表建议投入真钱，还要核对闲钱、能承受的损失和生活开支。':
    '第一次学到这里时，三个月练习通常还没开始。现在填 0 也能完成本章。'))
  const list = el('ul','note')
  for (const item of gate.checks) {
    if (!gate.ok&&item.ok) continue
    const row = el('li','',(item.ok?'已满足 · ':'待完成 · ')+item.text)
    row.dataset.check = item.id
    list.append(row)
  }
  root.append(list,trialEntry(market))
  return root
}
