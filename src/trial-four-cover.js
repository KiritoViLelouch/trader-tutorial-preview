import {verdict,tint} from './alert.js'
import {el, keepInView} from './dom.js'
import {ceiling, compare} from './trial-four-math.js'
import {amount, gapText, group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const aSlips = [
  {id: 'price', label: '股票每股跌 2 元。新单上还是 1,000 股和 2,000.00 元现金。', target: 'price', shares: 1000, cash: 2000},
  {id: 'shares', label: '新单上有 900 股，还有 2,000.00 元现金。', target: 'check', shares: 900, cash: 2000},
  {id: 'cash', label: '新单上有 1,000 股，还有 1,200.00 元现金。', target: 'check', shares: 1000, cash: 1200},
  {id: 'no-notice', label: '群里有人说会赔钱。你去查过，暂时还没有找到正式公告。', target: 'unknown', shares: null, cash: null}
]
const uSlips = [
  {id: 'full', label: '接手的机构写明股票和现金都已经交还，股价也和旧单上一样。', target: 'check', shares: 0, cash: 0},
  {id: 'price', label: '股价跌了。接手的机构写明股票和现金都已经交还。', target: 'price', shares: 0, cash: 0},
  {id: 'cash', label: '机构已经查清：股票都在，现金少了 30 万美元。', target: 'check', shares: 0, cash: 30},
  {id: 'both', label: '机构已经查清：股票少了 40 万美元，现金少了 20 万美元。', target: 'check', shares: 40, cash: 20},
  {id: 'cash-limit', label: '机构已经查清：股票少了 10 万美元，现金少了 35 万美元。', target: 'check', shares: 10, cash: 35},
  {id: 'total-limit', label: '机构已经查清：股票少了 60 万美元，现金都在。', target: 'check', shares: 60, cash: 0},
  {id: 'split', label: '同一个人在同一家会员券商有两个个人账户。两边各少了 15 万美元现金，都符合条件。', target: 'check', shares: 0, cash: 30},
  {id: 'no-notice', label: '你只看到别人转发的余额截图，自己还没查到正式公告。', target: 'unknown', shares: null, cash: null},
  {id: 'unknown', label: '单上写着少了两笔。还没查过券商是不是会员、少的是什么、账户是谁开的。', target: 'unknown', shares: null, cash: null}
]
const lanes = [
  ['price', '跌价由自己承担'], ['check', '核对账单，有少的再申报'], ['unknown', '先查公告或资格']
]

/** @param {string} name @param {number} value @param {number} limit */
function bar(name, value, limit) {
  const row = el('div', 't4-limit')
  const line = el('div', 't4-limit-label')
  line.append(el('strong', '', name), el('span', '', value + ' 万美元'))
  const track = el('div', 't4-track')
  track.setAttribute('aria-hidden', 'true')
  const scale = Math.max(value, limit) * 1.14
  const fill = el('span', 't4-fill')
  fill.style.width = (value / scale * 100) + '%'
  const rule = el('i', 't4-limit-rule')
  rule.style.left = (limit / scale * 100) + '%'
  track.append(fill, rule)
  row.append(line, track, el('small', '', '竖线标出最多算 ' + limit + ' 万美元'))
  return row
}

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const a = ctx.market === 'A'
  const slips = a ? aSlips : uSlips
  const root = panel(a ? '看看哪一笔值得去查' : '先看少了多少，再看最多能补多少',
    a ? '旧单是 1,000 股、交易现金 ' + amount(2000, ctx.unit) + '。一张一张看，判断哪种情况该补查。' :
      '同一家会员券商、同一个客户身份，合计最多先补 50 万美元，其中现金最多补 25 万美元。题里少的钱已经扣掉了能归还的部分，只算符合条件的。')
  const pager = group('前后翻卡片')
  const indicator = el('span', 't4-caption')
  const receipt = el('p', 't4-ticket')
  receipt.setAttribute('role', 'status')
  const tags = group('看看这张卡该怎么办')
  const feedback = output()
  const calculation = el('div', 't4-calculation')
  const buttonRow = group('看看股票和现金各少了多少')
  const fig = el('div', 't4-cap')
  fig.setAttribute('role', 'status')
  fig.setAttribute('aria-atomic', 'true')
  const notice = el('details', 't4-notice')
  const noticeFields = group('查通知上的四件事')
  const noticeReading = output()
  const defaults = ['查找哪家机构', '查谁能申报', '查最后一天', '查到哪里交']
  const previous = pick('翻到上一张', () => move(-1))
  const next = pick('翻到下一张', () => move(1))
  pager.append(previous, indicator, next)
  pager.classList.add('t4-pager')

  /** @returns {typeof aSlips[number]} */
  function current() {
    return slips[s.index] ?? slips[0]
  }

  /** @returns {{lane?:string, lines?:string[]}} */
  function chosen() {
    return (s.choices ??= {})[current().id] ??= {}
  }

  /** @param {number} delta */
  function move(delta) {
    s.index = Math.min(slips.length - 1, Math.max(0, (s.index ?? 0) + delta))
    refresh(receipt)
  }

  const keys = lanes.map(([id, label]) => pick(label, () => {
    const currentChoice = chosen()
    if (currentChoice.lane !== id) delete currentChoice.lines
    currentChoice.lane = id
    refresh(feedback)
    verdict(feedback,id===current().target)
  }))
  tags.append(...keys)

  const amounts = [['shares', '算进去少掉的股票'], ['cash', '算进去少掉的现金']]
  const lines = amounts.map(([id, label]) => pick(label, () => {
    const state = chosen()
    const prior = state.lines ?? []
    state.lines = prior.includes(id) ? prior.filter(line => line !== id) : [...prior, id]
    refresh(fig)
  }))
  buttonRow.append(...lines)
  calculation.append(buttonRow, fig)

  const sample = a ? [
    '这份通知请你找模拟清理组甲。',
    '收到这次核对通知的客户可以申报。',
    '这份模拟公告写的最后一天是 1 月 15 日。',
    '先自己查到正式公告，再找上面写的受理处。'
  ] : [
    '这份通知请你找模拟受托人乙。',
    '这次处理的会员券商里，符合条件的客户可以申报。',
    '这份模拟通知写的最后一天是 1 月 15 日。',
    '先自己核实谁在办理这件事，再去对方的案件材料页面提交。'
  ]
  const fields = defaults.map((label, index) => pick(label, () => {
    const seen = s.noticeFields ?? []
    s.noticeFields = seen.includes(index) ? seen.filter(key => key !== index) : [...seen, index]
    refresh(noticeReading)
  }))
  noticeFields.append(...fields)
  notice.append(el('summary', '', '打开这次的模拟通知'), noticeFields, noticeReading)
  notice.addEventListener('toggle', () => {
    if (Boolean(s.noticeOpen) === notice.open) return
    s.noticeOpen = notice.open
    ctx.save()
  })
  notice.open = Boolean(s.noticeOpen)
  const progress = el('p','note')
  root.append(pager, receipt, tags, feedback, calculation, notice, progress)

  function paint() {
    const pending = slips.flatMap((item,i)=>{
      const done = s.choices?.[item.id]
      return done?.lane===item.target && (a || item.target!=='check' || done.lines?.length===2) ? [] : [i+1]
    })
    progress.textContent = (pending.length ? '还要看第 '+pending.join('、')+' 张。' : '每张卡都分好了。') + (s.noticeFields?.length===4 ? '通知上的四件事都找到了。' : '打开模拟通知，找一找要联系谁、谁能交、哪天前交、到哪里交。')
    const slip = current()
    const index = slips.indexOf(slip)
    const state = chosen()
    const correct = state.lane === slip.target
    previous.disabled = index === 0
    next.disabled = index === slips.length - 1
    indicator.textContent = '第 ' + (index + 1)+ ' 张，共 ' + slips.length + ' 张'
    receipt.textContent = slip.label
    keys.forEach((key, i) => pressed(key, state.lane === lanes[i][0]))
    verdict(feedback,state.lane ? correct : null,false)
    keys.forEach((key,i)=>tint(key,state.lane === lanes[i][0] ? correct : null))
    feedback.toggleAttribute('data-warn', Boolean(state.lane && !correct))
    feedback.textContent = !state.lane ? '选一项，看看这张卡该怎么处理。' :
      !correct ? (slip.target === 'unknown' ? '还没有正式公告，或者还不知道是否符合条件。点「先查公告或资格」，查清楚再办。' :
        slip.target === 'price' ? '股票和现金都在。这张卡只说了股价跌了，点「跌价由自己承担」。' :
          '有正式移交记录。先核对账单，有少的再申报该还多少、核到了多少。') :
        slip.target === 'unknown' ? (slip.id === 'unknown'
          ? '先查券商是不是会员、少了什么、账户是谁开的。没查清以前，先不算能补多少。'
          : '先找这次的正式公告，看谁来接手，到哪里交材料。') :
          slip.target === 'price' ? '股票和现金都在。股价跌了，这笔要自己承担。'
            : '先记下股票和现金各差多少，再查公告说要把材料交到哪里。'
    calculation.hidden = !correct || slip.target === 'unknown'
    buttonRow.hidden = a || slip.target !== 'check'
    lines.forEach((key, i) => pressed(key, Boolean(state.lines?.includes(amounts[i][0]))))
    fig.replaceChildren()
    if (correct && slip.target !== 'unknown') {
      if (a) {
        const checked = compare(1000, 2000, slip.shares, slip.cash)
        fig.append(el('strong', '', '股票：' + gapText(checked.shareGap, '股')),
          el('strong', '', '现金：' + gapText(checked.cashGap, ctx.unit)))
        if (checked.shareGap || checked.cashGap) fig.append(el('small', '', '这是暂时算出来的差额。能拿回多少，要等办理的机构查清。'))
      } else if (slip.target === 'check') {
        const hasSecurities = state.lines?.includes('shares')
        const hasCash = state.lines?.includes('cash')
        const securities = slip.shares ?? 0
        const cash = slip.cash ?? 0
        if (hasCash) fig.append(bar('少掉的现金', cash, 25))
        if (hasCash && hasSecurities) {
          const cappedCash = Math.min(cash, 25)
          const sum = securities + cappedCash
          fig.append(bar('少掉的股票 ' + securities + ' 加上算在内的现金 ' + cappedCash, sum, 50),
            el('strong', 't4-reading', '最多先补 ' + ceiling(securities, cash) + ' 万美元'),
            el('small', '', slip.id === 'split' ? '两个个人账户一起算，15 加 15 是 30 万美元。只用一次现金上限。' :
              slip.id === 'full' ? '股票和现金都已经交还。可以拿交接清单逐项核对。' :
                '这里算的是最多能补多少。实际拿到多少，要等这次负责的机构查清。'))
        } else {
          if (hasSecurities) fig.append(el('strong', '', '少掉的股票 · ' + securities + ' 万美元'))
          fig.append(el('p', '', '把少掉的股票和现金都选上，页面就会算最多能补多少。'))
        }
      }
    }
    fields.forEach((key, i) => pressed(key, Boolean(s.noticeFields?.includes(i))))
    noticeReading.replaceChildren(...sample.filter((_, i) => s.noticeFields?.includes(i)).map(line => el('p', '', line)))
    if (!s.noticeFields?.length) noticeReading.textContent = '点上面的四项，逐一看这份模拟通知怎么写。'
  }

  /** @param {HTMLElement} reveal */
  function refresh(reveal) {
    paint()
    complete(Boolean(s.noticeFields?.length === 4 && slips.every(slip => {
      const state = s.choices?.[slip.id]
      return state?.lane === slip.target && (a || slip.target !== 'check' || state.lines?.length === 2)
    })))
    ctx.save()
    keepInView(reveal)
  }

  paint()
  return root
}
