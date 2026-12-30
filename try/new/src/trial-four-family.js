import {clues} from './trial-four-math.js'
import {verdict} from './alert.js'
import {el, keepInView} from './dom.js'
import {group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const labels = [
  {id: 'firm', marker: '甲机构', name: '机构全称'},
  {id: 'folder', marker: '文件柜乙', name: '材料位置'},
  {id: 'statement', marker: '正式账单', name: '联络依据'},
  {id: 'date', marker: '上次复查日', name: '核对日期'}
]
const samples = [
  ['stale', '旧电话已失效'], ['ready', '联络依据仍有效'], ['renamed', '机构已经改名']
]
const grounds = [
  ['ill', '本人暂不能办'], ['death', '身故']
]

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const root = panel('拼好纸条，再拿走手机', '选几张虚构标签贴上去。试试家人能否凭纸条独立找到机构。')
  const labelsBar = group('选择虚构纸条标签')
  const pad = el('div', 't4-note')
  const measure = output()
  const channels = group('更换机构联络情景')
  const options = group('模拟家人的下一步')
  const routeReading = output()
  const reasons = group('选择办理情形')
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
  const balance = pick('余额截图', () => toggle('balance'))
  const secret = pick('登录秘密', () => toggle('secret'))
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
  const previous = pick('照旧纸条找入口', () => choose('from-note'))
  const verify = pick('从监管登记和机构官网核验', () => choose('official'))
  const unknown = pick('家人没听过这家机构',()=>choose('unknown'))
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
      row.append(el('span', '', name), el('strong', '', chosen.includes(id) ? marker : '未写'))
      return row
    }))
    if (chosen.includes('balance')) pad.append(el('p', 't4-note-extra', '余额截图 · 数字会变，找机构时用不上。'))
    if (chosen.includes('secret')) {
      const strip = el('div', 't4-redaction')
      strip.append(el('strong', '', '登录秘密 · 已遮盖'),
        pick('从纸条划掉', () => {
          toggle('secret')
          secret.focus()
        }))
      pad.append(strip)
    }
    measure.toggleAttribute('data-warn', chosen.includes('secret'))
    measure.replaceChildren(el('strong', 't4-reading', n + ' 项可用线索'),
      el('p', '', chosen.includes('secret') ? '先划掉秘密，再试纸条。' :
        n === 4 ? (s.offline ? '纸条齐了。按下面的情景找机构。' : '纸条齐了。现在拿走手机试一次。') :
          n === 3 && !chosen.includes('date') ? '还缺复查日期。家人得知道联络依据有多久没核过。' :
            '用四项线索判断家人是否能独立找到机构。'))

    pressed(disconnect, Boolean(s.offline))
    disconnect.textContent = s.offline ? '放回手机' : '拿走手机'
    rehearsal.hidden = !s.offline
    const sample = s.sample ?? 'stale'
    cases.forEach((key, i) => pressed(key, samples[i][0] === sample))
    pressed(previous, s.route === 'from-note')
    pressed(verify, s.route === 'official')
    pressed(unknown, s.route === 'unknown')
    const failed = s.route === 'unknown' || chosen.includes('secret') || n < 4 || (s.route === 'from-note' && sample !== 'ready')
    routeReading.toggleAttribute('data-warn', Boolean(s.route && failed))
    verdict(routeReading,s.route ? !failed : null,false)
    routeReading.textContent = !s.route ? '旧手机不在手边了。选一个找机构的办法。' :
      s.route === 'unknown' ? '机构身份待核。先从监管登记核实全称，再查正式受理渠道。' :
      chosen.includes('secret') ? '家人先划掉秘密。登录资料不能充当办理凭据。' :
        n < 4 ? '线索待核。找齐机构全称、材料位置、联络依据和核对日。' :
          s.route === 'from-note' && sample === 'stale' ? '旧电话已停用。请从监管登记和机构官网重新核实。' :
            s.route === 'from-note' && sample === 'renamed' ? '旧机构名在这里对不上。去监管登记核对改名记录。' :
              sample === 'renamed' ? '查到甲机构已改名，官方受理渠道可核对。更新纸条与核对日期。' :
                '已从可核实的渠道找到机构。接下来询问谁有权办理、要带什么。'
    reasons.hidden = !s.route || failed
    authority.hidden = reasons.hidden || !s.ground
    permits.forEach((key, i) => pressed(key, grounds[i][0] === s.ground))
    authority.textContent = s.ground === 'ill' ?
      '先问机构接受哪类授权、由谁核验和办理。家属无需猜密码。' :
      ctx.market === 'A' ? '先核办理资格，再查过户申请、死亡和权属证明等材料。' :
        '先核账户类型和经办资格，再向券商确认死亡证明、执行人文件等材料。'
    reached.textContent = !s.triedStale ? '先选旧电话已失效，照旧纸条找一次，再独立核验。' : s.scenarios?.length === 3 && s.grounds?.length === 2
      ? '两种办理情形都已演练。' : '试一下有效入口、失效入口和机构改名，再核对两种办理情形。'
  }

  /** @param {HTMLElement} reveal */
  function change(reveal) {
    paint()
    complete(Boolean(clues(s.labels).usable && s.triedStale &&
      s.scenarios?.length === 3 && s.grounds?.length === 2))
    ctx.save()
    if (!reveal.hidden) keepInView(reveal)
  }

  paint()
  return root
}
