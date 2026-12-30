import {verdict,tint} from './alert.js'
import {el, keepInView} from './dom.js'
import {ceiling, compare} from './trial-four-math.js'
import {amount, gapText, group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const aSlips = [
  {id: 'price', label: '股票每股跌 2 元，正式单照列 1,000 股，交易现金 2,000.00 元。', target: 'price', shares: 1000, cash: 2000},
  {id: 'shares', label: '正式单列 900 股，交易现金 2,000.00 元。', target: 'check', shares: 900, cash: 2000},
  {id: 'cash', label: '正式单列 1,000 股，交易现金 1,200.00 元。', target: 'check', shares: 1000, cash: 1200},
  {id: 'no-notice', label: '群里说会有赔款，独立入口暂未查到本案正式公告。', target: 'unknown', shares: null, cash: null}
]
const uSlips = [
  {id: 'full', label: '正式交接单列明股票和现金全额移交，股价与旧单相同。', target: 'check', shares: 0, cash: 0},
  {id: 'price', label: '股票价格下跌，交接单列明股票和现金全额移交。', target: 'price', shares: 0, cash: 0},
  {id: 'cash', label: '本案已核定证券缺口 0、现金缺口 30 万美元。', target: 'check', shares: 0, cash: 30},
  {id: 'both', label: '本案已核定证券缺口 40、现金缺口 20 万美元。', target: 'check', shares: 40, cash: 20},
  {id: 'cash-limit', label: '本案已核定证券缺口 10、现金缺口 35 万美元。', target: 'check', shares: 10, cash: 35},
  {id: 'total-limit', label: '本案已核定证券缺口 60、现金缺口 0 万美元。', target: 'check', shares: 60, cash: 0},
  {id: 'split', label: '同一人在同一会员券商的两个个人账户，各缺合格现金 15 万美元。', target: 'check', shares: 0, cash: 30},
  {id: 'no-notice', label: '只看到转发的一张余额截图，独立入口暂未查到正式公告。', target: 'unknown', shares: null, cash: null},
  {id: 'unknown', label: '纸上写着两笔缺口，券商会员、资产种类和账户身份都还没有核实。', target: 'unknown', shares: null, cash: null}
]
const lanes = [
  ['price', '价格变化'], ['check', '按公告核对'], ['unknown', '待确认适用']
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
  row.append(line, track, el('small', '', '竖线 · 上限 ' + limit + ' 万美元'))
  return row
}

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const a = ctx.market === 'A'
  const slips = a ? aSlips : uSlips
  const root = panel(a ? '把回执放进核对格' : '先看缺口，再看两个上限',
    a ? '旧单是 1,000 股、交易现金 ' + amount(2000, ctx.unit) + '。一次分类一张回执。' :
      '同一会员券商、同一客户身份合计最多垫付 50 万美元，其中现金最多 25 万美元。题中已核定的缺口只计合格资产，已扣去能归还的部分。')
  const pager = group('切换回执')
  const indicator = el('span', 't4-caption')
  const receipt = el('p', 't4-ticket')
  receipt.setAttribute('role', 'status')
  const tags = group('回执分类')
  const feedback = output()
  const calculation = el('div', 't4-calculation')
  const buttonRow = group('核定缺口')
  const fig = el('div', 't4-cap')
  fig.setAttribute('role', 'status')
  fig.setAttribute('aria-atomic', 'true')
  const notice = el('details', 't4-notice')
  const noticeFields = group('圈出本案通知的四项')
  const noticeReading = output()
  const defaults = ['机构', '适用人', '期限', '提交入口']
  const previous = pick('上一张', () => move(-1))
  const next = pick('下一张', () => move(1))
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

  const amounts = [['shares', '放入证券缺口'], ['cash', '放入现金缺口']]
  const lines = amounts.map(([id, label]) => pick(label, () => {
    const state = chosen()
    const prior = state.lines ?? []
    state.lines = prior.includes(id) ? prior.filter(line => line !== id) : [...prior, id]
    refresh(fig)
  }))
  buttonRow.append(...lines)
  calculation.append(buttonRow, fig)

  const sample = a ? [
    '机构 · 模拟清理组甲',
    '适用人 · 收到本案核对通知的客户',
    '期限 · 模拟公告列 1 月 15 日',
    '提交入口 · 经独立核实的公告所列受理处'
  ] : [
    '机构 · 模拟受托人乙',
    '适用人 · 本案会员券商清算的合格客户',
    '期限 · 模拟通知列 1 月 15 日',
    '提交入口 · 经独立核实的受托人案件材料页'
  ]
  const fields = defaults.map((label, index) => pick(label, () => {
    const seen = s.noticeFields ?? []
    s.noticeFields = seen.includes(index) ? seen.filter(key => key !== index) : [...seen, index]
    refresh(noticeReading)
  }))
  noticeFields.append(...fields)
  notice.append(el('summary', '', '点开一张本案模拟通知'), noticeFields, noticeReading)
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
    progress.textContent = (pending.length ? '还要核对第 '+pending.join('、')+' 张。' : '回执已核完。') + (s.noticeFields?.length===4 ? '通知四项已找到。' : '点开模拟通知，找齐四项。')
    const slip = current()
    const index = slips.indexOf(slip)
    const state = chosen()
    const correct = state.lane === slip.target
    previous.disabled = index === 0
    next.disabled = index === slips.length - 1
    indicator.textContent = '回执 ' + (index + 1) + ' / ' + slips.length
    receipt.textContent = slip.label
    keys.forEach((key, i) => pressed(key, state.lane === lanes[i][0]))
    verdict(feedback,state.lane ? correct : null,false)
    keys.forEach((key,i)=>tint(key,state.lane === lanes[i][0] ? correct : null))
    feedback.toggleAttribute('data-warn', Boolean(state.lane && !correct))
    feedback.textContent = !state.lane ? '把这张回执放进一格。' :
      !correct ? (slip.target === 'unknown' ? '还缺正式公告或资格凭据。先查证，再决定这笔能否登记。' :
        slip.target === 'price' ? '核对单上股数、现金都齐。变化出在价格。' :
          '有正式移交记录。先按公告核对该还多少、核到了多少。') :
        slip.target === 'unknown' ? (slip.id === 'unknown'
          ? '待查券商会员资格、资产种类和客户身份。核实前暂停估算。'
          : '待查本案正式公告、接手机构和受理入口。') :
          slip.target === 'price' ? '股数和现金都齐，跌价自己承担。'
            : '先列核对结果，再查公告怎么登记。'
    calculation.hidden = !correct || slip.target === 'unknown'
    buttonRow.hidden = a || slip.target !== 'check'
    lines.forEach((key, i) => pressed(key, Boolean(state.lines?.includes(amounts[i][0]))))
    fig.replaceChildren()
    if (correct && slip.target !== 'unknown') {
      if (a) {
        const checked = compare(1000, 2000, slip.shares, slip.cash)
        fig.append(el('strong', '', '股票 · ' + gapText(checked.shareGap, '股')),
          el('strong', '', '现金 · ' + gapText(checked.cashGap, ctx.unit)))
        if (checked.shareGap || checked.cashGap) fig.append(el('small', '', '这是待查差额。最终能拿回多少要等认定。'))
      } else if (slip.target === 'check') {
        const hasSecurities = state.lines?.includes('shares')
        const hasCash = state.lines?.includes('cash')
        const securities = slip.shares ?? 0
        const cash = slip.cash ?? 0
        if (hasCash) fig.append(bar('现金缺口', cash, 25))
        if (hasCash && hasSecurities) {
          const cappedCash = Math.min(cash, 25)
          const sum = securities + cappedCash
          fig.append(bar('证券缺口 ' + securities + ' ＋计入现金 ' + cappedCash, sum, 50),
            el('strong', 't4-reading', '最多垫付 ' + ceiling(securities, cash) + ' 万美元'),
            el('small', '', slip.id === 'split' ? '两个个人账户合看，15 ＋ 15 ＝ 30 万美元。现金上限只用一次。' :
              slip.id === 'full' ? '已全额移交，可以归还的财产按交接清单核对。' :
                '只演示上限。按本案认定结果核实能拿回多少。'))
        } else {
          if (hasSecurities) fig.append(el('strong', '', '证券缺口 · ' + securities + ' 万美元'))
          fig.append(el('p', '', '补齐证券和现金两栏再算上限。'))
        }
      }
    }
    fields.forEach((key, i) => pressed(key, Boolean(s.noticeFields?.includes(i))))
    noticeReading.replaceChildren(...sample.filter((_, i) => s.noticeFields?.includes(i)).map(line => el('p', '', line)))
    if (!s.noticeFields?.length) noticeReading.textContent = '逐项找出机构、适用人、期限和入口。日期仅供演练。'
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
