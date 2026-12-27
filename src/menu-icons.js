import {el, button} from './dom.js'
import {svg} from './widgets.js'
import {dayPrices} from './art-math.js'
import {db} from './store.js'

const paths = [
  "M12 2.600L1.800 11.400l1.500 1.700L5 11.600V21h5.200v-6h3.600v6H19v-9.400l1.700 1.500 1.500-1.700z",
  "M12 3.300a4.300 4.300 0 1 0 .01 0zM2.6 20.5c.5-5 4-7.2 9.4-7.2s8.900 2.200 9.400 7.200z",
  "M2 5.200c3.400-1 6.600-.7 9.200 1.300v13.300C8.600 18 5.400 17.700 2 18.500zM22 5.200c-3.400-1-6.600-.7-9.200 1.300v13.300c2.600-1.800 5.800-2.100 9.200-1.300z",
  "M3 20.500h18v-1.800H3zM4 17V11h3.400v6zM10.300 17V4h3.400v13zM16.600 17V8h3.400v9z",
  "M5 2.500h14v19H5zM7.300 5v4h9.400V5zM7.300 11.600v2.200h2.300v-2.200zm3.600 0v2.200h2.300v-2.200zm3.600 0v2.200h2.300v-2.200zm-7.200 4.200V18h2.300v-2.200zm3.600 0V18h2.300v-2.200zm3.600 0V18h2.300v-2.200z",
  "M10.200 2h3.600l.6 2.700 1.700.7 2.400-1.500 2.500 2.500-1.500 2.400.7 1.700 2.700.6v3.600l-2.700.6-.7 1.700 1.500 2.400-2.500 2.500-2.400-1.500-1.700.7-.6 2.700h-3.600l-.6-2.700-1.700-.7-2.400 1.500L3 19.400 4.500 17l-.7-1.700L1.100 14.700v-3.600l2.700-.6.7-1.700L3 6.400l2.500-2.500 2.400 1.500 1.700-.7zM12 8.800a4 4 0 1 0 .01 0z"
]

const labels = ['回到首页','我','课程','模拟账户','工具','设置']

export function iconRail(rail,select,quick = false) {
  labels.forEach((label,i) => {
    if (quick && i === 0) return
    const item = button('',() => select(i),'ic')
    item.setAttribute('aria-label',label)
    item.title = label
    if (i) item.setAttribute(quick ? 'aria-haspopup' : 'aria-pressed',quick ? 'dialog' : 'false')
    item.style.animationDelay = (5-i)*32 + 'ms'
    const symbol = svg('svg',{'aria-hidden':'true',viewBox:'0 0 24 24',width:30,height:30,fill:'currentColor'})
    symbol.append(svg('path',{d:paths[i],'fill-rule':'evenodd'}))
    const caption = el('em','',label)
    caption.setAttribute('aria-hidden','true')
    item.append(el('b'),symbol,caption)
    rail.append(item)
  })
}

// 尚未跨过一天时，沿用定稿的虚构日内曲线，不预告第四章的走势。
const sampleLine = '0 34 22 30 44 36 66 24 88 27 110 14 132 20 154 12 176 26 198 22 226 28'
export function marketWindow() {
  const panel = document.querySelector('.ticker')
  const saved = db.study?.['F4/3']?.art?.day
  const last = Number.isInteger(saved) && dayPrices[saved] != null ? saved : 0
  const head = el('div')
  head.append(el('span','u',dayPrices[last].toFixed(2)),el('span','','晴天茶铺 · 模拟数据'))
  const chart = svg('svg',{viewBox:'0 0 226 56','aria-hidden':'true'})
  const line = last ? dayPrices.slice(0,last+1).map((p,i) => (4+i*43)+' '+(46-6*(p-9))).join(' ') : sampleLine
  chart.append(svg('path',{d:'M0 2H226M0 28H226M0 54H226',stroke:'var(--rule)'}),
    svg('polyline',{points:line,fill:'none',stroke:'currentColor','stroke-width':2}))
  if (last) chart.append(svg('circle',{cx:last*43+4,cy:46-6*(dayPrices[last]-9),r:3,fill:'var(--quote)'}))
  panel.replaceChildren(head,chart)
}
