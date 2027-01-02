import {clues} from './trial-four-math.js'
import {verdict} from './alert.js'
import {el, keepInView} from './dom.js'
import {group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const labels = [
  {id: 'firm', marker: '券商甲', name: '券商叫什么'},
  {id: 'folder', marker: '客厅文件柜第二格', name: '文件放在哪里'},
  {id: 'statement', marker: '正式账单上的电话', name: '在哪儿查联系电话'},
  {id: 'date', marker: '今年 1 月 15 日', name: '上一次什么时候查过'}
]
const samples = [
  ['stale', '试试旧电话已经停用'], ['ready', '试试账单上的电话还在用'], ['renamed', '试试券商已经改名']
]
const grounds = [
  ['ill', '我现在不能自己办'], ['death', '我去世了']
]

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const doneBefore = Boolean(ctx.state.done && s.scenarios?.length === 3 && s.grounds?.length === 2)
  const root = panel('写好给家人的纸条', '点下面的几条话，写在模拟纸条上。拿走手机以后，看看家人只用这张纸能不能找到券商和文件。')
  const labelsBar = group('哪些话应该留在纸条上？')
  const pad = el('div', 't4-note')
  const measure = output()
  const channels = group('试试出现了什么情况')
  const options = group('家人接下来怎么找？')
  const routeReading = output()
  const reasons = group('家人这次为什么来办？')
  const authority = output()
  const rehearsal = el('div', 't4-rehearsal')
  const reached = el('p', 't4-caption')

  /** @param {string} id */
  function toggle(id) {
    const items = s.labels ?? []
    s.labels = items.includes(id) ? items.filter(item => item !== id) : [...items, id]
    s.route = ''
    delete s.ground
    change(measure)
  }

  const chips = labels.map(({id, marker}) => pick(marker, () => toggle(id)))
  const balance = pick('账户里有多少钱', () => toggle('balance'))
  const secret = pick('密码和验证码', () => toggle('secret'))
  labelsBar.append(...chips, balance, secret)
  const disconnect = pick('拿走手机', () => {
    s.offline = !s.offline
    s.route = ''
    delete s.ground
    change(rehearsal)
  })
  const cases = samples.map(([id, label]) => pick(label, () => {
    s.sample = id
    s.route = ''
    delete s.ground
    change(routeReading)
  }))
  channels.append(...cases)
  const previous = pick('打纸条上写的电话', () => choose('from-note'))
  const verify = pick('自己查券商登记和官网', () => choose('official'))
  const unknown = pick('只知道名字，先猜一家',()=>choose('unknown'))
  options.append(previous, verify, unknown)
  const permits = grounds.map(([id, label]) => pick(label, () => {
    s.ground = id
    s.grounds = [...new Set([...(s.grounds ?? []), id])]
    change(authority)
  }))
  reasons.append(...permits)
  rehearsal.append(channels, options, routeReading, reasons, authority)
  root.append(labelsBar, pad, measure, disconnect, rehearsal, reached)

  /** @param {string} id */
  function choose(id) {
    if (s.route !== id) delete s.ground
    s.route = id
    const scenario = s.sample ?? 'stale'
    const seen = s.scenarios ?? []
    if (id !== 'unknown' && s.offline && clues(s.labels).usable && (scenario === 'ready' || id === 'official')) {
      s.scenarios = [...new Set([...seen, scenario])]
    } else {
      s.scenarios = seen.filter(saved => saved !== scenario)
    }
    if (s.offline && clues(s.labels).usable && scenario === 'stale' && id === 'from-note') s.triedStale = true
    change(routeReading)
    if (s.route) verdict(routeReading,!routeReading.hasAttribute('data-warn'))
  }

  function paint() {
    const chosen = s.labels ?? []
    const n = clues(chosen).count
    chips.forEach((key, index) => pressed(key, chosen.includes(labels[index].id)))
    pressed(balance, chosen.includes('balance'))
    pressed(secret, chosen.includes('secret'))
    pad.replaceChildren(...labels.map(({id, name, marker}) => {
      const row = el('div', 't4-note-row')
      row.append(el('span', '', name), el('strong', '', chosen.includes(id) ? marker : '还没写'))
      return row
    }))
    if (chosen.includes('balance')) {
      const row = el('div','t4-redaction')
      row.append(el('span','','余额会变，家人找券商和文件时用不上。'),
        pick('从纸条拿掉账户余额',()=>{
          toggle('balance')
          balance.focus()
        }))
      pad.append(row)
    }
    if (chosen.includes('secret')) {
      const strip = el('div', 't4-redaction')
      strip.append(el('strong', '', '纸条上的密码和验证码（已经遮住）'),
        pick('从纸条划掉密码和验证码', () => {
          toggle('secret')
          secret.focus()
        }))
      pad.append(strip)
    }
    measure.toggleAttribute('data-warn', chosen.includes('secret'))
    measure.replaceChildren(el('strong', 't4-reading', n + ' 件事写清楚了'),
      el('p', '', chosen.includes('secret') ? '先划掉密码和验证码，再拿走手机试试。' :
        chosen.includes('balance') ? '账户余额找不了券商。先把它从纸条拿掉。' : n === 4 ? (s.offline ? '纸条写好了。选一个情况，试试家人能不能找到券商。' : '纸条写好了。点「拿走手机」，试试家人能不能找到券商。') :
          n === 3 && !chosen.includes('date') ? '还没写上一次查电话是哪天。写上以后，家人就知道这张纸是什么时候核对的。' :
            '先写全券商、文件在哪儿、电话去哪儿查、上次什么时候查过。'))

    disconnect.disabled = !s.offline && (n < 4 || chosen.includes('balance') || chosen.includes('secret'))
    pressed(disconnect, Boolean(s.offline))
    disconnect.textContent = s.offline ? '把手机放回来' : '拿走手机'
    rehearsal.hidden = !s.offline
    const sample = s.sample ?? 'stale'
    cases.forEach((key, i) => pressed(key, samples[i][0] === sample))
    pressed(previous, s.route === 'from-note')
    pressed(verify, s.route === 'official')
    pressed(unknown, s.route === 'unknown')
    const failed = s.route === 'unknown' || chosen.includes('secret') || chosen.includes('balance') || n < 4 || (s.route === 'from-note' && sample !== 'ready')
    routeReading.toggleAttribute('data-warn', Boolean(s.route && failed))
    verdict(routeReading,s.route ? !failed : null,false)
    routeReading.textContent = !s.route ? '现在手边没有手机。选一个办法，看看能不能找到券商。' :
      s.route === 'unknown' ? '只看名字可能找错券商。点「自己查券商登记和官网」，核对它现在的全名和电话。' :
      chosen.includes('secret') ? '先把密码和验证码从纸上划掉。家人可以直接问券商需要什么材料。' :
        chosen.includes('balance') ? '先把账户余额拿掉，再让家人照这张纸试一次。' : n < 4 ? '纸条上的线索还不全。回去补上券商名、文件位置、查电话的地方和上次检查的日期。' :
          s.route === 'from-note' && sample === 'stale' ? '这个电话已经停用了。点「自己查券商登记和官网」，再找现在的电话。' :
            s.route === 'from-note' && sample === 'renamed' ? '纸条上的旧名字找不到了。点「自己查券商登记和官网」，看看这家券商后来改成了什么名字。' :
              sample === 'renamed' ? '查到券商甲已经改名，也查到了官网。把新名字和这次查的日期写到纸条上。文件还能在客厅文件柜第二格找到。' :
                '你找到了券商，材料也在客厅文件柜第二格。接下来问券商谁可以办、要带什么材料。'
    reasons.hidden = !s.route || failed
    authority.hidden = reasons.hidden || !s.ground
    permits.forEach((key, i) => pressed(key, grounds[i][0] === s.ground))
    authority.textContent = s.ground === 'ill' ?
      '先问券商接受什么授权、由谁核对以及谁能办理。家人不用猜密码。' :
      ctx.market === 'A' ? '先问券商或中国结算谁能办，再确认过户申请、死亡证明和证明股票该给谁的文件。' :
        '先问券商这是什么账户、谁能办，再确认要不要死亡证明和法院写给经办人的文件。'
    reached.textContent = !s.triedStale ? '先选「试试旧电话已经停用」，打一次纸条上的电话，再自己查登记和官网。' : s.scenarios?.length === 3 && s.grounds?.length === 2
      ? '你试过三种找法，也查过两种办事需要的材料。' : '把三种情况都试一遍。找到券商后，再看看两种情况各要问什么。'
  }

  /** @param {HTMLElement} reveal */
  function change(reveal) {
    paint()
    complete(Boolean(clues(s.labels).usable && (doneBefore || !s.labels?.includes('balance')) && s.triedStale &&
      s.scenarios?.length === 3 && s.grounds?.length === 2))
    ctx.save()
    if (!reveal.hidden) keepInView(reveal)
  }

  paint()
  return root
}
