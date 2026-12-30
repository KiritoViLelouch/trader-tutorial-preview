import {el, keepInView} from './dom.js'
import {estate, unique} from './trial-four-math.js'
import {amount, group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const localNames = ['两张境内回单', '加一张海外持仓单', '再加同一张的副本']
const filingPapers = [['identity', '身份'], ['property', '财产'], ['total', '合计']]
const secondAmounts = [29999, 30000, 30001]
const whole = new Intl.NumberFormat('zh-CN')

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  if (ctx.market === 'U') {
    const root = panel('把两份持仓放到同一天', '先试材料缺失时怎样暂停，再核实身份、条约和财产。')
    root.append(americanCase(s, ctx.save, complete))
    return root
  }

  const root = panel('挑出待查的海外材料', '任选一份情景打开，再逐一比较三份结果。')
  const local = el('div', 't4-local-estate')
  const localPick = group('境内文件夹')
  const localSlips = el('ul', 't4-paper-list')
  const localReading = output()
  /** @type {HTMLElement|undefined} */
  let american
  const caseToggle = pick('展开美国案例', () => {
    s.showCase = !s.showCase
    showOptionalCase()
    ctx.save()
    if (s.showCase && american) keepInView(american.firstElementChild instanceof HTMLElement ? american.firstElementChild : american)
  })
  const localKeys = localNames.map((name, index) => pick(name, () => {
    s.local = index
    s.localSeen = [...new Set([...(s.localSeen ?? []), index])]
    paintLocal()
    ctx.save()
    keepInView(localReading)
  }))
  localPick.append(...localKeys)
  local.append(localPick, localSlips, localReading, caseToggle)
  root.append(local)

  function showOptionalCase() {
    pressed(caseToggle, Boolean(s.showCase))
    caseToggle.textContent = s.showCase ? '收起美国案例' : '展开美国案例'
    if (s.showCase) {
      american ??= americanCase(s, ctx.save, () => {})
      root.append(american)
    } else {
      american?.remove()
    }
  }

  function paintLocal() {
    const index = s.local
    const selected = Boolean(localNames[index])
    const remaining = localNames.filter((_, i) => !s.localSeen?.includes(i))
    localKeys.forEach((key, i) => pressed(key, selected && index === i))
    localSlips.hidden = !selected
    localSlips.replaceChildren()
    localReading.replaceChildren()
    if (selected) {
      localSlips.append(el('li', '', '境内股票回单甲'), el('li', '', '境内股票回单乙'))
      if (index > 0) localSlips.append(el('li', 't4-paper-foreign', '海外直接持股材料 · 单号甲'))
      if (index > 1) localSlips.append(el('li', 't4-paper-copy', '海外直接持股材料 · 单号甲的副本'))
      const ids = index === 0 ? [] : index === 1 ? ['overseas-a'] : ['overseas-a', 'overseas-a']
      localReading.append(el('strong', 't4-reading', '待查海外材料 ' + unique(ids) + ' 张'),
        el('p', '', index > 0 ? '查发行公司、持有方式和适用规则。币种和材料张数都不能断定纳税义务。' :
          '目前找到的两份都是境内股票回单。'))
    }
    localReading.append(el('p', 't4-caption', !selected ? '点开一份情景再开始核对。' :
      remaining.length ? '接着试「' + remaining.join('」「') + '」。' : '三份情景都已核对，可以换一组数练习。'))
    complete(remaining.length === 0)
  }

  paintLocal()
  showOptionalCase()
  return root
}

/** @param {Record<string,any>} s @param {()=>boolean} save @param {(passed:boolean)=>void} complete */
function americanCase(s, save, complete) {
  const root = el('div', 't4-estate-case')
  const tabs = group('翻一张美国案例文件签')
  tabs.classList.add('t4-tabs')
  const paperKeys = filingPapers.map(([id, name]) => pick(name, () => {
    s.paper = id
    s.papersSeen = [...new Set([...(s.papersSeen ?? []), id])]
    change(filing)
  }))
  tabs.append(...paperKeys)

  const filing = el('div', 't4-filing')
  const identity = el('div', 't4-filing-sheet')
  const identityKeys = group('模拟身份与条约材料')
  const identities = [
    ['known', '身份与条约已核'], ['identity', '身份资料未查到'], ['treaty', '适用条约待核']
  ]
  const idButtons = identities.map(([id, name]) => pick(name, () => {
    s.identity = id
    change(qualification.hidden ? progress : qualification)
  }))
  identityKeys.append(...idButtons)
  identity.append(el('p', '', '示例里的逝者死亡时非美国公民，遗产税意义的住所也不在美国。确认这个身份和适用条约后再往下。'), identityKeys)

  const property = el('div', 't4-filing-sheet')
  const propertyKeys = group('模拟股票归类')
  const properties = [['known', '确认直接持有'], ['assets', '资产归类待核']]
  const propertyButtons = properties.map(([id, name]) => pick(name, () => {
    s.property = id
    change(qualification.hidden ? progress : qualification)
  }))
  propertyKeys.append(...propertyButtons)
  property.append(el('p', '', '两张持仓单列的是同一人直接持有、由依美国法律设立的公司发行的股票。'), propertyKeys)

  const total = el('div', 't4-estate-total')
  const scenario = group('选择第二份持仓的金额')
  const numbers = secondAmounts.map((n, i) => pick(amount(n, '美元'), () => {
    s.second = i
    change(accounts)
  }))
  const accountGroup = group('选择要查看的持仓单')
  const accountOptions = [['first', '只看甲账户'], ['second', '只看乙账户'], ['combined', '同日合看']]
  const focus = accountOptions.map(([id, name]) => pick(name, () => {
    s.accounts = id
    change(accounts)
  }))
  const accounts = el('div', 't4-accounts')
  const qualification = output()
  const totalReading = output()
  const progress = output()
  const gift = pick('计入已核实的 2 美元赠与加项', () => {
    s.gift = !s.gift
    change(totalReading)
  })
  const gifts = el('details', 't4-notice')
  gifts.append(el('summary', '', '哪两项要加进去？'),
    el('p', '', '1976 年 9 月 9 日至 12 月 31 日获准的赠与税豁免额、以及 1976 年 12 月 31 日后的调整后应税赠与额。由专业人士核数。'))
  scenario.append(...numbers)
  accountGroup.append(...focus)
  total.append(el('p', '', '假设无其他财产、例外或未列的赠与加项。按同一死亡日合计。甲账户固定为 30,000.00 美元。'),
    scenario, accountGroup, accounts, gift, totalReading, gifts)
  filing.append(identity, property, qualification, total)
  root.append(tabs, filing, progress)

  function known() {
    return s.identity === 'known' && s.property === 'known'
  }

  function remainingAmounts() {
    return secondAmounts.filter((_, i) => !s.totals?.includes(String(i)))
  }

  function progressText() {
    if (s.identity === 'identity' && !s.triedUnknown) return '翻到「合计」，看看身份资料未查到时怎么办。'
    if (s.identity !== 'known') return s.triedUnknown ?
      '回到「身份」，核实身份和条约。' : '先在「身份」选「身份资料未查到」，再翻「合计」。'
    if (s.property !== 'known') return '接着打开「财产」，确认股票怎么持有。'
    if (!s.triedUnknown) return '还要试一次身份资料未查到。回到「身份」切换，再去「合计」查看。'
    if (!s.triedSeparate) return '在「合计」先单看一个账户，再试「同日合看」。'
    const remaining = remainingAmounts()
    if (remaining.length) {
      const n = secondAmounts.length - remaining.length
      const undoGift = s.gift && remaining.includes(secondAmounts[0]) ?
        '看 29,999 美元这组时，先取消 2 美元赠与加项。' : ''
      return '不计赠与已合看 ' + n + ' / 3 组。再合看乙账户为 ' +
        remaining.map(value => whole.format(value)).join('、') + ' 美元时的结果。' + undoGift
    }
    if (!s.totals?.includes('gift')) return '回到乙账户 29,999 美元这一组，同日合看，再计入 2 美元赠与加项。'
    return '三组合计和赠与加项都已试过，也已核对单看账户和身份待查两种情形。'
  }

  function paint() {
    const active = s.paper
    paperKeys.forEach((key, i) => pressed(key, active === filingPapers[i][0]))
    filing.hidden = !filingPapers.some(([id]) => id === active)
    identity.hidden = active !== 'identity'
    property.hidden = active !== 'property'
    total.hidden = active !== 'total' || !known()
    idButtons.forEach((key, i) => pressed(key, s.identity === identities[i][0]))
    propertyButtons.forEach((key, i) => pressed(key, s.property === properties[i][0]))

    const unresolved = [
      s.identity === 'identity' ? '遗产税身份' : '',
      s.identity === 'treaty' ? '死亡日适用条约' : '',
      s.property === 'assets' ? '资产归类' : ''
    ].filter(Boolean)
    qualification.hidden = active !== 'total' && !unresolved.length || known()
    qualification.toggleAttribute('data-warn', unresolved.length > 0)
    qualification.textContent = unresolved.length ? '请专业人士核对' + unresolved.join('、') + '。先暂停合计。' :
      '继续前先在「身份」和「财产」文件签确认适用条件。'

    const version = s.second
    const account = s.accounts
    const second = secondAmounts[version]
    const add = version === 0 && s.gift ? 2 : 0
    numbers.forEach((key, i) => pressed(key, version === i))
    focus.forEach((key, i) => pressed(key, account === accountOptions[i][0]))
    gift.hidden = version !== 0 || account !== 'combined'
    pressed(gift, Boolean(add))
    accounts.replaceChildren()
    totalReading.replaceChildren()
    if (active === 'total' && known()) {
      if (account === 'first' || account === 'combined') {
        accounts.append(el('div', 't4-paper-value', '甲账户 · ' + amount(30000, '美元')))
      }
      if ((account === 'second' || account === 'combined') && second !== undefined) {
        accounts.append(el('div', 't4-paper-value', '乙账户 · ' + amount(second, '美元')))
      }
      if (!account) {
        totalReading.textContent = '请选择单看一个账户或同日合看。'
      } else if (account !== 'first' && second === undefined) {
        totalReading.textContent = '请先选乙账户的持仓金额。'
      } else if (account !== 'combined') {
        totalReading.textContent = '这只是该账户的一张单。合看才能核对是否过申报线。'
      } else {
        const result = estate(30000, second, add)
        if (result) totalReading.append(el('strong', 't4-reading', amount(result.total, '美元')),
          el('p', '', '30,000 ＋ ' + whole.format(second) + ' ＋ ' + add + ' 美元'),
          el('p', '', result.file ? '超过 60,000 美元。本例一般须申报 Form 706-NA，实缴税款另核。' :
            result.total === 60000 ? '刚好等于 60,000 美元，本例未触发这一条申报线。' :
              '低于 60,000 美元，本例未触发这一条申报线。'))
      }
    }
    progress.textContent = progressText()
  }

  function updateReady() {
    complete(Boolean(known() && s.papersSeen?.length === 3 && s.triedUnknown &&
      s.triedSeparate && remainingAmounts().length === 0 && s.totals?.includes('gift')))
  }

  /** @param {HTMLElement} reveal */
  function change(reveal) {
    if (s.paper === 'total') {
      if (s.identity === 'identity') {
        s.triedUnknown = true
      } else if (known()) {
        const version = s.second
        if (s.accounts === 'combined' && secondAmounts[version] !== undefined) {
          const id = version === 0 && s.gift ? 'gift' : String(version)
          s.totals = [...new Set([...(s.totals ?? []), id])]
        } else if (s.accounts === 'first' || (s.accounts === 'second' && secondAmounts[version] !== undefined)) {
          s.triedSeparate = true
        }
      }
    }
    paint()
    updateReady()
    save()
    keepInView(reveal)
  }

  paint()
  updateReady()
  return root
}
