import {verdict} from './alert.js'
import {el, jump, keepInView} from './dom.js'
import {missing} from './trial-four-math.js'
import {group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const doors = [
  {id: 'password', name: '券商和别处用了同一个密码', risk: '别的网站要是漏了密码，拿到密码的人就能去试你的券商或邮箱。', action: '给券商和邮箱各换一个密码'},
  {id: 'caller', name: '假客服', risk: '电话里的人叫得出你的名字，他也可能是假客服。', action: '挂断电话，自己找券商号码'},
  {id: 'app', name: '假的交易软件', risk: '陌生人发来的下载链接，可能指向长得像真的交易软件。', action: '自己去券商官网找软件'},
  {id: 'code', name: '验证码和登录提醒', risk: '把验证码念给别人，或者点了陌生登录的确认，就可能让别人登进来。', action: '开双重验证，拒绝陌生登录'}
]

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const root = panel('只换密码够不够？', '先只给券商和邮箱换密码，再看看还有什么要做。')
  const intro = root.querySelector('.t4-intro')
  const preventive = el('div', 't4-prevention')
  const grid = group('选一项看看要怎么做')
  grid.classList.add('t4-doors')
  const view = el('div', 't4-door-view')
  const notice = output()
  const entered = pick('查看一笔你没有下过的买单', () => {
    s.emergency = true
    change()
    jump(heading)
  })
  const leave = pick('回去看四样防护', () => {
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
  const heading = el('h4', 't4-urgent-title', '账户上有一笔你不认得的买卖')
  const warning = output()
  const entryHelp = ctx.market === 'A'
    ? '用证监会的合法机构名录核对券商，再用正式材料自己找电话。要投诉或举报，可以查 12386 服务平台。'
    : '先在 FINRA 的 BrokerCheck 查券商登记，再自己找电话。事情没有解决，就找经理或合规部门，把异议写下来交给他们。'
  const timeline = el('ol', 't4-timeline')
  const wrong = pick('先退出交易软件', () => {
    s.closedApp = true
    s.cancelled = false
    change()
    verdict(warning,false)
    keepInView(warning)
  })
  const actions = [
    {id: 'notify', title: '马上打给券商和有关的银行', body: '用自己信得过的设备，打自己查到的电话。请他们查还没成交的委托、转账和资料改动，问能不能先限制买卖和转出。', buttonText: '记下我已请券商暂停和核查'},
    {id: 'secure', title: '接着保护账户和邮箱', body: '把可能泄露的密码都换掉，也换掉用过同一个密码的账户。退出登录，问券商能不能让别的设备也下线。', buttonText: '记下我已改密码并查登录'},
    {id: 'record', title: '保存记录，把异议写下来', body: '记下时间和单号，留好账单，还有机构收到申请的回信。机构回信说已经限制好了，才算真的限制了。在那以前，只能算你申请过。', buttonText: '记下我已保存材料并写了异议'}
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
  const cancel = pick('看券商撤掉剩下的单子后，还要查什么', () => {
    s.cancelled = !s.cancelled
    change()
    keepInView(warning)
  })
  emergency.append(heading,el('p','t4-ticket','模拟记录：今天 10:18，有一笔买入 20 股的委托。你没下过这张单。'),
    el('p', '', entryHelp), wrong, timeline, cancel, warning, leave)
  root.append(preventive, emergency)

  function selected() {
    return doors.find(item => item.id === s.openDoor)
  }

  function paint() {
    intro.textContent = s.emergency ? '从第一步开始。想重做时，再点一次已经记下的步骤，后面的标记也会一起撤回。' :
      '先只给券商和邮箱换密码，再看看还有什么要做。'
    preventive.hidden = Boolean(s.emergency)
    emergency.hidden = !s.emergency
    const item = selected()
    const guards = s.guards ?? []
    cards.forEach((key, index) => {
      const door = doors[index]
      key.textContent = guards.includes(door.id) ? '已做：' + door.name : door.name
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
    entered.hidden = count !== 0
    notice.replaceChildren(el('strong','t4-reading',count === 0 ? '四件事都做完了' : '还剩 ' + count + ' 件没做'),
      el('p', '', count === 0 ? '点下面的买单，看看发现不认识的交易时先做什么。' :
        guards.includes('password') && guards.length === 1 ? '你只换了密码，其他三件事还没做。接着点假客服、假的交易软件和验证码。' :
          '先点一项，看清该怎么做，再点下面的按钮做一次。'))
    const done = s.actions ?? []
    rows.forEach(({li, key, id}, index) => {
      li.hidden = index > 0 && !done.includes(actions[index - 1].id)
      pressed(key, done.includes(id))
      key.title = done.includes(id) ? '再点一次，就撤回这一步和后面的标记' : ''
    })
    cancel.hidden = done.length !== actions.length
    pressed(cancel, Boolean(s.cancelled))
    verdict(warning,s.closedApp && !done.length ? false : null,false)
    wrong.hidden = Boolean(done.length)
    warning.toggleAttribute('data-warn', Boolean((s.closedApp && !done.length) || s.cancelled))
    const advice = s.cancelled ? '还没成交的部分已经撤掉。接着问券商，撤掉之前已经成交了多少。' :
      s.closedApp && !done.length ? '退出软件，到券商那里的单子还是可以继续成交。点下面打给券商和银行，先请他们核查。' :
        done.length ? '你已经请券商暂停和核查。接着等机构确认做了哪些处理。' : '先选一件现在就能做的事。'
    warning.textContent = advice + (done.length === actions.length ? ' 你也已经保存了证据，把异议写了下来。' : '')
    if (!s.onlyPassword || guards.length!==4) warning.append(' 处置后回去看四样防护，先只留密码防护，再补齐四项。')
    else if (!s.cancelled) warning.append(' 最后点「看券商撤掉剩下的单子后，还要查什么」。')
  }

  function updateReady() {
    complete(Boolean(s.onlyPassword && s.guards?.length === doors.length && s.cancelled &&
      s.actions?.length === actions.length))
  }
  function change() {
    paint()
    updateReady()
    ctx.save()
  }

  paint()
  updateReady()
  return root
}
