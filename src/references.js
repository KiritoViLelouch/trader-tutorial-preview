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

export function references(id,part = 1) {
  const items = id === 'F2' && part === 6 ? listing : []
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
