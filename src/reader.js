import {el, button, link, disclosure, jump} from './dom.js'
import {db, snapshot} from './store.js'
import {mapPage, historyPage} from './outline.js'
import {exam, examKey} from './exam.js'
import {mountPosition} from './position.js'
import {mountChart} from './order-chart.js'
import {depth, stopDemo} from './execution.js'
import {toolbox} from './workshop.js'

const main = document.querySelector('main')
/** @returns {import('./simulation.js').Market} */
const current = () => db.market === 'cn' ? 'cn' : 'us'
const applyPalette = () => document.body.dataset.palette = db.palette || current()

function marketSwitch() {
  const group = el('fieldset', 'market-switch')
  group.append(el('legend', 'sr-only', '选择市场'))
  for (const market of ['us','cn']) {
    const label = el('label')
    const radio = el('input')
    radio.type = 'radio'
    radio.name = 'market'
    radio.value = market
    radio.checked = market === current()
    radio.onchange = () => {
      snapshot('market',market)
      if (location.hash.startsWith('#lesson/')) {
        history.replaceState(null, '', '#lesson/' + db.lastSample)
      }
      render()
      const active = main.querySelector('input[name="market"]:checked')
      if (active instanceof HTMLInputElement) active.focus({preventScroll:true})
    }
    label.append(radio, el('span','',market === 'us' ? '美股' : 'A 股'))
    group.append(label)
  }
  return group
}

function settings() {
  const panel = el('section')
  panel.append(el('h1','','涨跌配色'))
  for (const [value, title] of Object.entries({'':'跟随市场','us':'绿涨红跌','cn':'红涨绿跌'})) {
    const label = el('label','answer-option')
    const radio = el('input')
    radio.type = 'radio'
    radio.name = 'palette'
    radio.value = value
    radio.checked = value === (db.palette || '')
    radio.onchange = () => {
      snapshot('palette', value)
      applyPalette()
    }
    label.append(radio, title)
    panel.append(label)
  }
  panel.append(link('lesson/' + (db.lastSample ?? 1), '返回课程'))
  return panel
}

function sources(cn) {
  const section = el('details', 'sources')
  section.append(el('summary','','规则依据与模拟边界'))
  const add = (title, url) => {
    const a = el('a','',title)
    a.href = url
    section.append(a)
  }
  if (cn) {
    section.append(el('p','','以沪市普通主板股票为例，不含新股上市初期等例外。买入按 100 股的整数倍，当天买入不能当天卖。常规涨跌幅限制为前收盘价的 10%。实际市价申报限连续竞价，须有保护限价。'))
    add('上交所交易规则（2026 年修订）第 3.1.4、3.3.5、3.3.6、3.3.8、3.3.13 条',
      'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml')
    add('印花税 · 新华网转述财政部、税务总局公告',
      'https://www.news.cn/2023-08/28/c_1212260850.htm')
  } else {
    section.append(el('p','','本例用整股、固定佣金和简化报价，不代表券商实际收费、支持的订单或盘前盘后规则。'))
    add('美国金融业监管局 · 委托类型',
      'https://www.finra.org/investors/investing/investment-products/stocks/order-types')
  }
  section.append(el('p','note','资料核实于 2026 年 12 月 27 日。实际费用和交易权限请核对券商说明。'))
  return section
}

function rules(cn) {
  return cn
    ? '云岸器材（虚构）· 沪市普通主板。100 股起买，按整手增加。当天买入不能当天卖。一般每日涨跌幅为 10%。假设每笔佣金 5 元，卖方另付成交额的 0.05% 印花税，不计其他费用。'
    : '山谷光学（虚构）· 按 1 股递增，假设每笔佣金 3 美元，不计税费。'
}

function holdings(page, market) {
  const cn = market === 'cn'
  const key = 'position-' + market
  const lab = el('div')
  page.append(el('h1','','持仓与补仓'),
    el('p','',cn
      ? '你以每股 ¥13.05 买了 600 股，另有 ¥6,500 现金。持仓就是手里还没卖出的股票。'
      : '你以每股 $130.50 买了 6 股，另有 $650 现金。持仓就是手里还没卖出的股票。'),
    lab)
  mountPosition(lab, market, db[key] || {}, data => snapshot(key,data))
  page.append(el('p','note', rules(cn)),
    el('h2','','回本价降低了，风险呢？'),
    el('p','',cn
      ? '如果多买 500 股，股价每跌 1 元，市值就比原来多减少 500 元。不同情景代表不同日期，不能把多日的跌幅当作一天的跌幅。'
      : '从 6 股加到 11 股，股价每跌 1 美元，市值就多减少 5 美元。按最初的两笔补仓示范，回本价约为 $124.09，按这个价格卖出其实还差 1 美分。'),
    el('p','','总资产＝持仓市值＋现金。股票仓位是市值占总资产的比例。买得越多，留给意外情况的现金越少。先扣掉近期账单和应急金，再看这笔钱能承受多大的损失。'),
    el('h2','','先给损失定个上限'),
    el('p','',cn
      ? '有 400 股，股价从 12 元跌到 10 元，原持仓先亏 800 元。你最多承受 1,100 元，补一次要 5 元佣金，还能承受多少？'
      : '有 4 股，股价从 120 美元跌到 100 美元，原持仓先亏 80 美元。你最多承受 110 美元，补一次要 3 美元佣金，还能承受多少？'),
    disclosure('先算，再看过程', cn
      ? '1,100 − 800 − 5＝295 元。每股再亏 2 元，最多买 147 股，按整手向下取 100 股。还要确认有 1,205 元闲钱。'
      : '110 − 80 − 3＝27 美元。每股再亏 20 美元，最多再买 1 股。还要确认有 123 美元闲钱。'))
}

function orders(page, market) {
  const cn = market === 'cn'
  const key = 'chart-' + market
  const chart = el('div')
  page.append(el('h1','','市价单、限价单和止损单'), chart)
  mountChart(chart, market, db[key] || {}, data => snapshot(key,data))
  page.append(el('p','note', rules(cn)),
    el('p','','市价买入先找当前最低的卖价。限价买入规定你肯付的上限。报价更低时，也可能以更低的价格成交。'))
  if (cn) page.append(el('p','','前收盘价 ¥12.50，本例跌停价 ¥11.25，涨停价 ¥13.75。市价买入示范假设在连续竞价时申报，保护限价 ¥13.75。'))
  page.append(
    el('h2','','碰到限价，为什么没买够？'),
    el('p','','盘口把排队的报价按价格列出来。一档就是一个价位。买入先找要价最低的卖一，卖出先找出价最高的买一。两者的差叫价差。'),
    el('p','','把图里的第 6 个报价单独展开。先按原来的上限试一次，再提高一档，看剩下的股票能不能买到。'),
    depth(market),
    el('p','note','模拟数据 · 图里只取首次符合条件的一档。这里展示同一时刻两档的撮合，也就是把买卖双方配对。未成交部分取消，成交额未扣费用。'),
    el('h2','','到止损价，就能按这个价卖吗？'),
    el('p','',cn
      ? '假设你持有昨天买入的 100 股。价格跌到 ¥12 时，模拟提醒你尝试卖出。这里只演示条件触发，不假设交易所提供止损单。'
      : '假设你持有 6 股，设置卖出止损单，跌到 $120 或更低时触发。本例触发后转成市价卖单。换个情景看看，买家还愿意出 $120 吗？'),
    stopDemo(market),
    el('p','','止损价决定什么时候尝试卖出，买家的报价和数量决定实际能卖多少。卖出限价能守住最低价，也可能让你无法退出。'))
}

function lesson(id) {
  const market = current()
  snapshot('lastSample',id)
  const page = el('article','reading')
  const toolbar = el('div','lesson-tools')
  const status = el('small')
  const update = () => {
    status.textContent = db[examKey(id,market)]?.passed ? '✓ 已通过' : '模拟数据'
  }
  const paper = exam(id,market,update)
  update()
  toolbar.append(marketSwitch(),status,button('直接做题',() => jump(paper),'plain'))
  page.append(toolbar)
  if (id === 1) holdings(page,market)
  else orders(page,market)
  page.append(sources(market === 'cn'), paper,
    link(id === 1 ? 'lesson/2' : 'lesson/1', id === 1 ? '回顾交易实操 · 市价单、限价单和止损单' : '下一课 · 持仓与补仓 →'),
    link('map','查看课程列表'))
  return page
}

function render() {
  const [route, sub, market] = location.hash.slice(1).split('/')
  if (route === 'lesson' && ['cn','us'].includes(market)) db.market = market
  applyPalette()
  let page
  if (route === 'tools') page = toolbox(sub)
  else if (route === 'desk') page = historyPage()
  else if (route === 'settings') page = settings()
  else if (route === 'map' || route === 'progress') page = mapPage(route === 'progress')
  else page = lesson(route === '4' || sub === '2' ? 2 : 1)
  main.replaceChildren(page)
  document.title = page.querySelector('h1').textContent + ' · 留白投资课'
  scrollTo(0,0)
}

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault()
  jump(main)
})
window.addEventListener('hashchange', render)
render()
