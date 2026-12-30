import {el} from './dom.js'
import {format} from './trial-lab.js'

export const choices = [['buy','考虑试买'],['wait','再等等'],['skip','不纳入']]
export const labels = ['我猜','凭什么','怎样算错','肯出多少','买多少','何时再看']
export const iy = ctx => '亿' + ctx.unit
export const aSide = ctx => ctx.market === 'A'
export const words = key => choices.find(([id])=>id===key)?.[1] ?? '＿＿'
export const sim = () => el('p','tl-meta','纸盒厂 · 模拟数据')
export const val = (ctx,value) => format(value) + ' ' + ctx.unit
export const see = (body, text) => body.append(el('p','tl-note',text))
export const display = value => value ? String(value) : '＿＿'
