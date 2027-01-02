import {el} from './dom.js'
import {format} from './trial-lab.js'

export const choices = [['buy','考虑买一点'],['wait','再等等'],['skip','先放下这家公司']]
export const labels = ['我原来怎么想','为什么这么想','什么情况算我看错','我最多肯付多少','我打算买几股','哪一天再看']
// 旧草稿和新记录共用原来的判定值，只在展示时换字。
export const claimText = value => value==='未定' ? '还不知道' : value
export const iy = ctx => '亿' + ctx.unit
export const aSide = ctx => ctx.market === 'A'
export const words = key => choices.find(([id])=>id===key)?.[1] ?? '＿＿'
export const sim = () => el('p','tl-meta','纸盒厂练习（模拟数据）')
export const val = (ctx,value) => format(value) + ' ' + ctx.unit
export const see = (body, text) => body.append(el('p','tl-note',text))
export const display = value => value ? String(value) : '＿＿'
