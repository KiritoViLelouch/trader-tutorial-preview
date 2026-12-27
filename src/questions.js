import {config, riskBudget} from './simulation.js'

/**
 * @typedef {{title:string, prompt:string, rule:string, answer:number, unit:string,
 *   explanation:string, options?:string[], pitfall?:string}} Question
 * @typedef {import('./simulation.js').Market} Market
 */

const fmt = n => n.toLocaleString('zh-CN', {maximumFractionDigits:2})

/** @returns {Question} */
function number(title, prompt, rule, answer, unit, explanation, pitfall = '') {
  return {title, prompt, rule, answer, unit, explanation, pitfall}
}

/** @returns {Question} */
function choice(title, prompt, options, answer, explanation, rule = '') {
  return {title, prompt, options, answer, rule, unit:'', explanation}
}

/** @param {Market} market @param {number} round @returns {Question[]} */
function holdings(market, round) {
  const cn = market === 'cn'
  const {fee, lot, symbol:s} = config(market)
  const factor = cn ? 10 : 1
  const shareValue = (750 + 50 * round) * factor
  const balance = 1400 * factor
  const allocation = Math.round(1000 * shareValue / balance) / 10
  const shares = (6 + round) * lot
  const price = cn ? 12 : 120
  const value = shares * price
  const stress = cn ? 10 : 100
  const cash = 650 * factor
  const held = 6 * lot
  const budget = (180 + round * 20) * factor
  const cap = riskBudget({current:price, stress, held, cash, budget, fee, lot})
  const candidates = [1,2,3,5].map(n => n * lot)
  if (!candidates.includes(cap)) candidates[3] = cap
  const gross = (1000 + 200 * round) * factor
  const tax = cn ? gross * 0.0005 : 0
  const originalLoss = held * (price - stress)
  return [
    number('仓位计算',
      '账户总资产为 ' + s + fmt(balance) + '，其中股票市值为 ' + s + fmt(shareValue) + '。股票仓位是多少？',
      '仓位＝股票市值 ÷ 总资产 × 100%。填百分数，四舍五入到一位小数。',
      allocation, '%', fmt(shareValue) + ' ÷ ' + fmt(balance) + ' × 100% ≈ ' + allocation + '%。分母包括现金。'),
    number('持仓市值',
      '持有 ' + shares + ' 股，现价每股 ' + s + price + '。持仓市值是多少？',
      '市值＝股数 × 现价。填整数，不加现金，也不扣费用。', value, s,
      shares + ' × ' + price + '＝' + fmt(value) + '。持仓市值只算股票。'),
    choice('交易成本',
      round ? '第一笔补仓买了股票，第二笔股数设为零。两笔补仓共付几次佣金？' : '买入一次，又补仓两次，最后一次全部卖出。共付几次佣金？',
      ['一次','两次','三次','四次'], round ? 0 : 3,
      round ? '没有买入就不收佣金，只计一次。' : '三笔买入加一笔卖出，共四次。'),
    number('卖出到手',
      '一笔卖出成交额为 ' + s + fmt(gross) + '，佣金 ' + s + fee +
        (cn ? '，卖方另付成交额的 0.05% 作为印花税。' : '，不计税费。') + '实际到手多少？',
      '到手金额＝成交额 − 佣金 − 卖出税。四舍五入到分。',
      Number((gross - fee - tax).toFixed(2)), s,
      fmt(gross) + ' − ' + fee + ' − ' + fmt(tax) + '＝' + fmt(gross-fee-tax) + '。这里不减历史买价。'),
    choice('风险预算',
      '现有 ' + held + ' 股和 ' + s + fmt(cash) + ' 现金。若股价从 ' + s + price + ' 跌到 ' + s + stress +
        '，从现在算，总资产损失不能超过 ' + s + fmt(budget) + '。按现价补一次，佣金 ' + s + fee + '，不卖出。最多补多少股？',
      candidates.map(n => n + ' 股'), candidates.indexOf(cap),
      '原持仓已承担 ' + s + fmt(originalLoss) + '。扣一次佣金，剩下 ' + s + fmt(budget-originalLoss-fee) +
        ' 的损失空间。每股再亏 ' + s + (price-stress) + '，按 ' + lot + ' 股向下取整，最多 ' + cap + ' 股。再核对现金也够。',
      '总损失＝（原股数＋补仓股数）× 每股跌额＋佣金。买价 × 补仓股数＋佣金不能超过现金。按 ' + lot + ' 股向下取整。'),
    choice('补仓判断', round ? '可动用现金已用完，但股价又跌了。下一步呢？' : '回本价降低，就说明风险降低了吗？',
      round ? ['挪用学费','暂缓，重新核算预算','借钱补足'] : ['一定降低','股数增加，继续跌时可能亏更多','已经没有风险'],
      1, round ? '学费有明确用途，不能用回本愿望替代现金预算。' : '跌同样的金额，持股越多，市值减少得越多。')
  ]
}

/** @param {Market} market @param {number} round @returns {Question[]} */
function orders(market, round) {
  const cn = market === 'cn'
  const {symbol:s} = config(market)
  const price = (cn ? 12 : 120) + round
  const size = cn ? 100 : 40 + 10 * round
  const qty = cn ? 200 + 100 * round : 100
  const rest = qty - size
  const next = price + (cn ? 0.1 : 1)
  const amount = Math.round((size * price + rest * next) * 100) / 100
  return [
    number('成交股数', '买 ' + qty + ' 股，最高买价 ' + s + price + '。卖一 ' + s + price + ' 有 ' + size +
      ' 股，卖二 ' + s + next + ' 有 ' + qty + ' 股。能成交几股？',
      '只取不高于限价的卖单，成交量不超过委托量。填整数股。', size, '股',
      '卖一满足条件，卖二超出限价，还剩 ' + rest + ' 股没有成交。'),
    number('逐档支出', '卖一 ' + s + price + ' 有 ' + size + ' 股，卖二 ' + s + next + ' 有 ' + qty +
      ' 股。限价 ' + s + next + ' 买 ' + qty + ' 股。共花多少？',
      '支出＝各档成交价 × 本档成交股数后相加。不含费用，精确到分。', amount, s,
      size + ' × ' + price + ' ＋ ' + rest + ' × ' + next + '＝' + fmt(amount) + '。不能用最后一档的价格乘全部股数。'),
    choice('价格边界', round ? '最低只能接受每股 12 的卖价，怎样表达？' : '买入绝不能超过每股 12，怎样表达？',
      ['限价 12 买入','限价 12 卖出','不设价格边界'], round ? 1 : 0,
      '买入限价是上限，卖出限价是下限。两者都有可能买卖不成。'),
    choice('触发与成交', round ? '价格直接跳过止损线，哪项说法正确？' : '模拟卖出止损单触发后转市价，能锁住触发价吗？',
      round ? ['一定按线成交','按能找到的买价撮合，可能更低','保证能全部卖出'] : ['能锁住','不能，成交要看对手报价','触发时自动取消'],
      1, '触发只启动委托。若买家愿付的价格更低，实际损失可能更大。'),
    choice('市场规则', cn
      ? (round ? '普通沪市主板股票跌停且没有买家，能立刻卖掉吗？' : '没持有旧股，今天刚买的沪市普通股票今天能卖吗？')
      : (round ? '模拟盘有 1 股可卖，你想买 5 股，这一刻能拿到几股？' : '本例的美股模拟账户按整股买入，最少能买几股？'),
      cn ? ['能','不能','只要改成市价就能'] : ['1 股','5 股','100 股'], cn ? 1 : 0,
      cn ? (round ? '没有对手买单就不能成交。' : '当天买入的普通 A 股不能当天卖。') :
        (round ? '这一档只有 1 股。' : '本例每次可以增加 1 股。')),
    choice('看盘方向', round ? '你要卖出时，先找哪一边？' : '你想买入时，先找哪一边？',
      ['最高买价','最低卖价','最近成交价'], round ? 0 : 1,
      '买入找最低卖价，卖出找最高买价。历史成交价没有承诺下一笔也按它成交。')
  ]
}

/** @param {number} lesson @param {Market} market @param {number} round */
export function questions(lesson, market, round) {
  return (lesson === 1 ? holdings : orders)(market, round % 2)
}

export function grade(item, value) {
  if (item.options) return String(item.answer) === value
  const clean = value.trim().replaceAll('−','-').replace(/^[¥$]/, '')
    .replace(/(?<=\d),(?=\d{3}(?:\D|$))/, '')
  const digits = item.unit === '%' ? clean.replace(/[%％]$/, '') : clean
  return /^-?\d+(\.\d+)?$/.test(digits) && Number(digits) === item.answer
}
