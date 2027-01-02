import {el, keepInView} from './dom.js'
import {estate, unique} from './trial-four-math.js'
import {amount, group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const localNames = ['看两张境内股票的单子', '再放一张海外股票的单子', '放进同一张海外单子的副本']
const filingPapers = [['identity', '先查身份'], ['property', '找美国公司股票'], ['total', '把金额加起来']]
const secondAmounts = [29999, 30000, 30001]
const whole = new Intl.NumberFormat('zh-CN')

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  if (ctx.market === 'U') {
    const root = panel('把同一天的账单摆在一起', '先看找不到身份材料时怎么办，再把股票和日期对一遍。')
    root.append(americanCase(s, ctx.save, complete))
    return root
  }

  const root = panel('从每张单子找海外股票', '先打开两张境内股票的单子。再放进海外的单子，把重复的那张拿掉。')
  const local = el('div', 't4-local-estate')
  const localPick = group('把几张持有股票的单子放在一起')
  const localSlips = el('ul', 't4-paper-list')
  const localReading = output()
  s.localDuplicateCleared ??= Boolean(ctx.state.done && s.localSeen?.length === localNames.length)
  // 以前完成过这一步的读者保留标记。新练习按动手说明走到合计金额。
  s.localCombined ??= Boolean(ctx.state.done || s.totals?.length)
  function checkLocal() {
    complete(s.localSeen?.length===localNames.length && s.localDuplicateCleared && s.localCombined)
  }
  const removeLocalCopy = pick('拿掉重复的海外单子',()=>{
    s.localDuplicateCleared = true
    paintLocal()
    ctx.save()
    keepInView(localReading)
  })
  /** @type {HTMLElement|undefined} */
  let american
  const caseToggle = pick('接着把美国公司的股票加起来', () => {
    s.showCase = !s.showCase
    showCase()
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
  local.append(localPick, localSlips, removeLocalCopy, localReading, caseToggle)
  root.append(local)

  function showCase() {
    pressed(caseToggle, Boolean(s.showCase))
    caseToggle.textContent = s.showCase ? '收起美国公司的例子' : '接着把美国公司的股票加起来'
    if (s.showCase) {
      american ??= americanCase(s, ctx.save, () => {
        if (s.totals?.length) s.localCombined = true
        checkLocal()
      })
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
    removeLocalCopy.hidden = index !== 2 || s.localDuplicateCleared
    caseToggle.hidden = !s.showCase && (remaining.length > 0 || !s.localDuplicateCleared)
    localSlips.replaceChildren()
    localReading.replaceChildren()
    if (selected) {
      localSlips.append(el('li', '', '境内股票的甲单'), el('li', '', '境内股票的乙单'))
      if (index > 0) localSlips.append(el('li', 't4-paper-foreign', '海外股票的甲单，写的是直接持股'))
      if (index > 1 && !s.localDuplicateCleared) localSlips.append(el('li', 't4-paper-copy', '海外股票的甲单，这是副本'))
      const ids = index === 0 ? [] : index === 1 ? ['overseas-a'] : ['overseas-a', 'overseas-a']
      localReading.append(el('strong', 't4-reading', '有 ' + unique(ids) + ' 张海外股票的单子要查'),
        el('p', '', index > 0 ? '接着查股票是哪家公司发的，是怎么持有的。用什么钱记账、手里有几张单，都不能用来判断要不要交税。' :
          '找到的两张单子写的都是境内股票。'))
    }
    localReading.append(el('p', 't4-caption', !selected ? '先点开上面的两张境内单子。' :
      remaining.length ? '接着试「' + remaining.join('」「') + '」。' :
        !s.localDuplicateCleared ? '点「拿掉重复的海外单子」，再往下看。' : '再点「接着把美国公司的股票加起来」，看单子上的钱加起来有没有超过申报的数。'))
    checkLocal()
  }

  paintLocal()
  showCase()
  return root
}

/** @param {Record<string,any>} s @param {()=>boolean} save @param {(passed:boolean)=>void} complete */
function americanCase(s, save, complete) {
  const root = el('div', 't4-estate-case')
  const tabs = group('查身份、找股票，再把金额加起来')
  tabs.classList.add('t4-tabs')
  const paperKeys = filingPapers.map(([id, name]) => pick(name, () => {
    s.paper = id
    s.papersSeen = [...new Set([...(s.papersSeen ?? []), id])]
    change(filing)
  }))
  tabs.append(...paperKeys)

  const filing = el('div', 't4-filing')
  const identity = el('div', 't4-filing-sheet')
  const identityKeys = group('身份和条约查清楚了吗？')
  const identities = [
    ['known', '身份和条约都查清了'], ['identity', '还没找到身份材料'], ['treaty', '还没查到适用的条约']
  ]
  const idButtons = identities.map(([id, name]) => pick(name, () => {
    s.identity = id
    change(qualification.hidden ? progress : qualification)
  }))
  identityKeys.append(...idButtons)
  identity.append(el('p', '', '例子里的人去世时不是美国公民，按遗产税规定认定的住所也不在美国。判断住所要看他实际住在哪里、有没有明确的搬离打算。只数他住了多少天，还不能下结论。先查清身份和适用的条约，再往下算。'), identityKeys)

  const property = el('div', 't4-filing-sheet')
  const papers = el('ul','t4-paper-list')
  s.duplicateCleared ??= Boolean(s.property === 'known' && s.totals?.length)
  const removeCopy = pick('从这一叠拿掉乙单的副本',()=>{
    s.duplicateCleared = true
    change(property)
  })
  const propertyKeys = group('看看哪些股票要加进来')
  const properties = [['known', '只留下直接持有的美国公司股票'], ['assets', '还没查清股票是哪国公司发的']]
  const propertyButtons = properties.map(([id, name]) => pick(name, () => {
    s.property = id
    change(qualification.hidden ? progress : qualification)
  }))
  propertyKeys.append(...propertyButtons)
  property.append(el('p', '', '甲单和乙单是同一个人直接持有的美国公司股票。丙单上的公司在美国以外注册。'),
    papers,removeCopy,propertyKeys)

  const total = el('div', 't4-estate-total')
  const scenario = group('选出乙单上写的金额')
  const numbers = secondAmounts.map((n, i) => pick(amount(n, '美元'), () => {
    s.second = i
    change(accounts)
  }))
  const accountGroup = group('想看哪一张单子？')
  const accountOptions = [['first', '只看甲单'], ['second', '只看乙单'], ['combined', '把同一天的两张单加起来']]
  const focus = accountOptions.map(([id, name]) => pick(name, () => {
    s.accounts = id
    change(accounts)
  }))
  const accounts = el('div', 't4-accounts')
  const qualification = output()
  const totalReading = output()
  const progress = output()
  const gift = pick('试试加上查实的 2 美元赠与', () => {
    s.gift = !s.gift
    change(totalReading)
  })
  const gifts = el('details', 't4-notice')
  gifts.append(el('summary', '', '什么时候要把以前的赠与算进去？'),
    el('p', '', '先请专业人士确认两笔钱。第一笔是 1976 年 9 月 9 日到 12 月 31 日获准不用交赠与税的金额，叫赠与税豁免额。第二笔是 1976 年 12 月 31 日以后送出去的财产里，按规定调整过、要算赠与税的金额，叫调整后应税赠与额。'))
  scenario.append(...numbers)
  accountGroup.append(...focus)
  total.append(el('p', '', '都按去世那一天的金额算。甲单固定是 30,000.00 美元。例子里没有其他财产、例外或还没列出来的赠与。'),
    scenario, accountGroup, accounts, gift, totalReading, gifts)
  filing.append(identity, property, qualification, total)
  root.append(tabs, filing, progress)

  function known() {
    return s.identity === 'known' && s.duplicateCleared && s.property === 'known'
  }

  function remainingAmounts() {
    return secondAmounts.filter((_, i) => !s.totals?.includes(String(i)))
  }

  function progressText() {
    if (s.identity === 'identity' && !s.triedUnknown) return '点「把金额加起来」，看看没查清身份时能不能算。'
    if (s.identity !== 'known') return s.triedUnknown ?
      '回到「先查身份」，选身份和条约都查清了。' : '先在「先查身份」里选「还没找到身份材料」，再点「把金额加起来」。'
    if (!s.duplicateCleared || s.property !== 'known') return '接着点「找美国公司股票」，把副本拿掉，再选要留下的股票。'
    if (!s.triedUnknown) return '再试一下没查到身份材料的情况。回到「先查身份」换一项，再去把金额加起来。'
    if (!s.triedSeparate) return '点「把金额加起来」，先只看甲单，再把同一天的两张单加起来。'
    const remaining = remainingAmounts()
    if (remaining.length) {
      const n = secondAmounts.length - remaining.length
      const undoGift = s.gift && remaining.includes(secondAmounts[0]) ?
        '回到乙单为 29,999 美元这一组时，先把 2 美元赠与拿掉。' : ''
      return '先不算赠与，你已经加过 ' + n + ' 组。再看看乙单写 ' +
        remaining.map(value => whole.format(value)).join('、') + ' 美元时，加起来是多少。' + undoGift
    }
    if (!s.totals?.includes('gift')) return '回到乙单写 29,999 美元的这一组，把两张单加起来，再点「试试加上查实的 2 美元赠与」。'
    return '三组金额和加上赠与的情况都试过了，也看过只看一张单、身份没查清这两种情况。'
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
    papers.replaceChildren(
      el('li','t4-paper-foreign','甲单，美国公司股票'),
      el('li','t4-paper-foreign','乙单，美国公司股票'),
      ...(!s.duplicateCleared ? [el('li','t4-paper-copy','乙单的副本，编号相同')] : []),
      ...(s.property !== 'known' ? [el('li','','丙单，其他国家的公司股票')] : []))
    removeCopy.hidden = Boolean(s.duplicateCleared)
    propertyKeys.hidden = !s.duplicateCleared

    const unresolved = [
      s.identity === 'identity' ? '遗产税身份' : '',
      s.identity === 'treaty' ? '去世那天适用的条约' : '',
      s.property === 'assets' ? '股票是哪国公司发的' : ''
    ].filter(Boolean)
    qualification.hidden = active !== 'total' && !unresolved.length || known()
    qualification.toggleAttribute('data-warn', unresolved.length > 0)
    qualification.textContent = unresolved.length ? '先请专业人士确认' + unresolved.join('、') + '，查清以前先不把金额加起来。' :
      '先查身份和条约，再找出要算进去的股票。'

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
        accounts.append(el('div', 't4-paper-value', '甲单写着 ' + amount(30000, '美元')))
      }
      if ((account === 'second' || account === 'combined') && second !== undefined) {
        accounts.append(el('div', 't4-paper-value', '乙单写着 ' + amount(second, '美元')))
      }
      if (!account) {
        totalReading.textContent = '选只看一张单，或者把同一天的两张单加起来。'
      } else if (account !== 'first' && second === undefined) {
        totalReading.textContent = '先点上面一个金额，补上乙单的数字。'
      } else if (account !== 'combined') {
        totalReading.textContent = '这里只看到一张单。两张加起来，才知道要不要申报。'
      } else {
        const result = estate(30000, second, add)
        if (result) totalReading.append(el('strong', 't4-reading', amount(result.total, '美元')),
          el('p', '', '30,000 ＋ ' + whole.format(second) + ' ＋ ' + add + ' 美元'),
          el('p', '', result.file ? '超过 60,000 美元。这例一般要交 Form 706-NA 申报表。究竟要不要交税，要另外核对。' :
            result.total === 60000 ? '刚好是 60,000 美元。按这条规定，本例没有超过需要申报的数。' :
              '低于 60,000 美元。按这条规定，本例还没到需要申报的数。'))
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
