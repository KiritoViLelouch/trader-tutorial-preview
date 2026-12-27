import {el} from './dom.js'

// 链接和核实日期来自 docs/sources.md。这里不发请求，也不加载外部内容。
const listing = [
  {label:'米哈游 · 凤凰网科技', url:'https://tech.ifeng.com/c/8wg8zZH2CP1'},
  {label:'库洛游戏和腾讯 · DoNews', url:'https://www.donews.com/news/detail/1/4627054.html'},
  {label:'库洛游戏和腾讯 · Gematsu', url:'https://www.gematsu.com/2024/11/tencent-acquires-majority-stake-in-kuro-games'},
  {label:'小说出版 · KADOKAWA', url:'https://www.kadokawa.co.jp/topics/3116/'},
  {label:'东京上市 · ITmedia', url:'https://www.itmedia.co.jp/business/spv/2410/20/news001_4.html'},
  {label:'讲谈社 · 东洋经济', url:'https://toyokeizai.net/articles/-/771605'}
]

const mainland = [
  {label:'上交所 · 交易规则第 2.4、3.1、3.3 节',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  {label:'深交所 · 交易规则第 3.1、3.3 节',url:'https://docs.static.szse.cn/www/lawrules/rule/trade/current/W020260424690713155663.pdf'}
]
const dailyLimits = [
  ...mainland,
  {label:'上交所 · 主板 ST、*ST 新比例',url:'https://www.sse.com.cn/aboutus/mediacenter/hotandd/c/c_20260424_10816474.shtml'},
  {label:'北交所涨跌幅 · 权限对照页（转述）',url:'https://stockinsky.com/trading-rules/permissions'}
]
const volatility = [
  {label:'美国金融业监管局 · 个股暂停与全市场熔断',url:'https://www.finra.org/investors/insights/guardrails-market-volatility'}
]
const comparison = [
  ...mainland,...volatility,
  {label:'新华网 · 卖出时的印花税（转述）',url:'https://www.news.cn/2023-08/28/c_1212260850.htm'},
  {label:'纽约证券交易所 · 交易时段（转述）',url:'https://www.nyse.com/markets/hours-calendars'},
  {label:'美国金融业监管局 · 日内买卖通知（转述）',url:'https://www.finra.org/rules-guidance/notices/26-10'},
  {label:'美国证监会 · 监管费（转述）',url:'https://www.sec.gov/rules-regulations/fee-rate-advisories/2026-2'}
]

export function references(id,part = 1) {
  const items = id === 'A4' ? (part === 1 ? dailyLimits : mainland) : id === 'compare' ? comparison : id === 'F2' && part === 6 ? listing : []
  if (!items.length) return null
  const notes = el('details','sources')
  notes.append(el('summary','','资料来源 · 2026 年 12 月 27 日核实'))
  for (const {label,url} of items) {
    const target = el('a','text-link',label)
    target.href = url
    target.rel = 'noreferrer'
    target.target = '_blank'
    target.setAttribute('aria-label',label + '，在新窗口打开')
    notes.append(target,el('br'))
  }
  return notes
}
