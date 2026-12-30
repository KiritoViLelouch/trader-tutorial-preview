import {verdict} from './alert.js'
import {el, jump, keepInView} from './dom.js'
import {missing} from './trial-four-math.js'
import {group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const doors = [
  {id: 'password', name: '复用密码', risk: '一个网站泄露的密码，也能试到券商或邮箱。', action: '给券商和邮箱换独立密码'},
  {id: 'caller', name: '假客服', risk: '来电知道你的名字，也可能盗用客服身份。', action: '挂断，从正式材料找入口'},
  {id: 'app', name: '假 App', risk: '陌生链接里的软件可能仿冒交易平台。', action: '从核实过的官方渠道找软件'},
  {id: 'code', name: '验证码或弹窗', risk: '念出验证码或批准弹窗，可能代别人通过核验。', action: '开多因素，拒绝陌生授权'}
]

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const root = panel('四扇门，一个个核', '先只换密码，看看还有哪些入口敞着。')
  const intro = root.querySelector('.t4-intro')
  const preventive = el('div', 't4-prevention')
  const grid = group('查看四种风险')
  grid.classList.add('t4-doors')
  const view = el('div', 't4-door-view')
  const notice = output()
  const entered = pick('已发现陌生成交', () => {
    s.emergency = true
    change()
    jump(heading)
  })
  const leave = pick('回看四扇门', () => {
    s.emergency = false
    change()
    jump(intro)
  })
  const cards = doors.map(({id, name}) => pick(name, () => {
    s.openDoor = s.openDoor === id ? '' : id
    change()
    if (s.openDoor) keepInView(view)
  }))
  grid.append(...cards)
  const label = el('strong')
  const wording = el('p')
  const protect = pick('', () => {
    const item = selected()
    if (!item) return
    const old = s.guards ?? []
    s.guards = old.includes(item.id) ? old.filter(id => id !== item.id) : [...old, item.id]
    if (s.guards.length === 1 && s.guards.includes('password')) s.onlyPassword = true
    change()
    keepInView(notice)
  })
  view.append(label, wording, protect)
  preventive.append(grid, view, notice, entered)

  const emergency = el('div', 't4-emergency')
  const heading = el('h4', 't4-urgent-title', '立即处置 · 发现 1 笔陌生成交')
  const warning = output()
  const entryHelp = ctx.market === 'A'
    ? '从证监会合法机构名录核验，再从正式材料找券商入口。需要投诉举报时可查 12386 服务平台。'
    : '从 FINRA BrokerCheck 核券商登记，再独立找券商入口。未解决时找经理或合规部门，书面提出异议。'
  const timeline = el('ol', 't4-timeline')
  const wrong = pick('只关闭交易软件', () => {
    s.closedApp = true
    s.cancelled = false
    change()
    verdict(warning,false)
    keepInView(warning)
  })
  const actions = [
    {id: 'notify', title: '立即联系券商和相关银行', body: '用可信设备从独立入口联系。请查未完成委托、转账和资料修改，并询问能否限制交易与转出。', buttonText: '标记已请求限制和核查'},
    {id: 'secure', title: '保护账户和邮箱', body: '换掉受影响及曾共用同一密码的账户密码。主动退出，请机构确认能否让其他设备下线。', buttonText: '标记已处理密码和登录'},
    {id: 'record', title: '保留记录并书面提出异议', body: '留存时间、单号、账单和受理回执。机构未确认前，限制操作仍是已请求。', buttonText: '标记已留存并提出异议'}
  ]
  const rows = actions.map(({id, title, body, buttonText}) => {
    const li = el('li')
    const key = pick(buttonText, () => {
      const completed = s.actions ?? []
      const index = completed.indexOf(id)
      if (index >= 0) {
        s.actions = completed.slice(0,index)
        s.cancelled = false
      } else {
        s.actions = [...completed,id]
        s.closedApp = false
      }
      change()
      const next = li.nextElementSibling
      keepInView(index >= 0 ? li : next instanceof HTMLElement ? next : warning)
    })
    li.append(el('strong', '', title), el('p', '', body), key)
    timeline.append(li)
    return {li, key, id}
  })
  const cancel = pick('已撤余单', () => {
    s.cancelled = !s.cancelled
    change()
    keepInView(warning)
  })
  emergency.append(heading, el('p', '', entryHelp), wrong, timeline, cancel, warning, leave)
  root.append(preventive, emergency)

  function selected() {
    return doors.find(item => item.id === s.openDoor)
  }

  function paint() {
    intro.textContent = s.emergency ? '按顺序处理已经发生的异常。再点已标记的步骤，可以撤回这一步和后续标记。' :
      '先只换密码，看看还有哪些入口敞着。'
    preventive.hidden = Boolean(s.emergency)
    emergency.hidden = !s.emergency
    const item = selected()
    const guards = s.guards ?? []
    cards.forEach((key, index) => {
      const door = doors[index]
      key.textContent = door.name + ' · ' + (guards.includes(door.id) ? '已防护' : '待防护')
      pressed(key, door === item)
    })
    view.hidden = !item
    if (item) {
      label.textContent = item.name
      wording.textContent = item.risk
      protect.textContent = item.action
      pressed(protect, guards.includes(item.id))
    }
    const count = missing(guards.length)
    notice.replaceChildren(el('strong', 't4-reading', '还缺 ' + count + ' 项'),
      el('p', '', count === 0 ? '四项都做了。出现陌生记录时，仍要立即处置。' :
        guards.includes('password') && guards.length === 1 ? '密码入口已守住。假客服、假软件和陌生授权仍要分别处理。' :
          '每一项防护只对应它自己的入口。'))
    const done = s.actions ?? []
    rows.forEach(({li, key, id}, index) => {
      li.hidden = index > 0 && !done.includes(actions[index - 1].id)
      pressed(key, done.includes(id))
      key.title = done.includes(id) ? '再按一次，撤回这一步和后续标记' : ''
    })
    pressed(cancel, Boolean(s.cancelled))
    verdict(warning,s.closedApp && !done.length ? false : null,false)
    wrong.hidden = Boolean(done.length)
    warning.toggleAttribute('data-warn', Boolean((s.closedApp && !done.length) || s.cancelled))
    const advice = s.cancelled ? '余单已撤，继续查撤单前已经成交了多少。' :
      s.closedApp && !done.length ? '关软件不能拦住陌生操作。现在从独立入口联系券商和银行。' :
        done.length ? '已请求限制并核查，等机构确认处理结果。' : '从可信设备着手。'
    warning.textContent = advice + (done.length === actions.length ? ' 已留存证据和书面异议。' : '')
    if (!s.onlyPassword || guards.length!==4) warning.append(' 处置后回看四扇门，先只留密码防护，再补齐四项。')
    else if (!s.cancelled) warning.append(' 最后点“已撤余单”，看看还需查什么。')
  }

  function change() {
    paint()
    complete(Boolean(s.onlyPassword && s.guards?.length === doors.length && s.cancelled &&
      s.actions?.length === actions.length))
    ctx.save()
  }

  paint()
  return root
}
