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
 * @param {import('./trial-records.js').Market} [market]
 * @param {boolean} [graduationU] 美股第 12 章用更具体的说明。 */
export function realMoneyChecks(gate,market,graduationU=false) {
  const unit = market==='U'?'美元':'元'
  const root = el('details','chart-more')
  root.dataset.realMoneyGate = gate.ok?'open':'closed'
  root.open = !gate.ok
  const handled=gate.ok?'已通过美股三个月练习和检查':'为什么现在只能填 0 美元？'
  const standard=gate.ok?'三个月练习和自查已通过':'为什么现在填 '+(market?'0 '+unit:'0')+'？'
  const checked='你已经通过美股三个月练习和检查，仍然可以填 0 美元。准备投入前，先看手里的闲钱、最多能亏的钱，以及生活费够不够。'
  const unfinished='要填大于 0 的金额，先做完美股三个月练习并通过下面的检查。现在填 0 美元也可以完成这一章。'
  root.append(el('summary','',graduationU?handled:standard))
  root.append(el('p','note',graduationU?(gate.ok?checked:unfinished):gate.ok?
    '你仍然可以填 0。通过练习不代表建议投入真钱，还要核对闲钱、能承受的损失和生活开支。':
    '第一次学到这里时，三个月练习通常还没开始。现在填 0 也能完成本章。'))
  const list = el('ul','note')
  for (const item of gate.checks) {
    if (!gate.ok&&item.ok) continue
    const text=graduationU?usGraduationCheck(item,gate):item.text
    const row=el('li','',(item.ok?'已满足 · ':'待完成 · ')+text)
    row.dataset.check = item.id
    list.append(row)
  }
  const entry=trialEntry(market)
  if (graduationU) entry.textContent='打开美股三个月练习，查看每周记录'
  root.append(list,entry)
  return root
}

/** @param {import('./real-money.js').Check} item
 * @param {ReturnType<import('./real-money.js').realMoneyGate>} gate */
function usGraduationCheck(item,gate) {
  switch (item.id) {
    case 'ledger':
      if (item.ok) return '已找到你自己写的美股周记录。'
      return item.text.includes('需要恢复')?'请先恢复或核对原来记的美股周记录。':
        '还没有你自己写的美股周记录。至少练满三个月，包含 12 个要练的周，至少九成按计划做。'
    case 'due': return item.ok?'已经到期的周记录都查过了。':'还有到期的周记录没检查。'
    case 'months': return item.ok?'你已经检查过三个月的记录。':'已经核对 '+gate.review.months+' 个月，还要核对满 3 个月。'
    case 'weeks': return item.ok?'你练习的周数已够。':'现在有 '+gate.review.weeks+' 周可以算，还要至少 12 周。'
    case 'execution':
      return gate.review.weeks?'在 '+gate.review.weeks+' 个练习周里，有 '+gate.review.kept+' 周照着计划做。'+
        (item.ok?'已经达到九成。':'还要达到九成。'):'还没有练习记录，暂时算不出有多少周照着计划做。'
    case 'stop':
      return item.ok?'账户没有跌到你定的停手线。':gate.draw?
        '账户跌到了你定的停手线。请回去检查每周记录。':'还没有找到你定的停手线。请回去检查每周记录。'
    case 'paused':
      return item.ok?'你还在继续每周记账。':gate.ledger?.paused==='已结束'?
        '这份周记录已经结束。':'这份周记录已经暂停。'
    case 'major': return item.ok?'没有违背关键的风险规则。':'有一条关键的风险规则没照做。先查原因，再按三个月练习的要求重做。'
    case 'pending': return item.ok?'每月记录都对得上。':'还有每月记录里的差额要检查。'
    case 'recovery': return item.ok?'你已经练过从备份恢复记录。':'先练一次从备份恢复记录。'
    case 'S5':
      if (item.ok) return '三个月练习的小考和月度记录都已通过。'
      return item.text.includes('重新复核')?'请重新检查这段时间的月度记录。':'还要通过三个月练习的小考，再核对每月的记录。'
    case 'S6': return item.ok?'美股的最后一份考核已通过。':'还要通过美股的最后一份考核。'
    default: return item.text
  }
}
