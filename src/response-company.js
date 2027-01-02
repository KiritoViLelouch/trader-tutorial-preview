import {chapterReplies,trail,pair,ledger} from './response-scenes.js'
import {company} from './company.js'

export const companyReplies = chapterReplies(company,[
  pair('英伟达的收入',{游戏:'7% 左右',大型机房:'接近九成'}),
  pair('去对面',{第一次:'多花 3 元量尺寸',每次:'省下 1 元'}),
  pair('都卖了 100 万元',{首饰:'进货花了 40 万元',蔬菜:'进货花了 80 万元'}),
  trail('纸厂',['亏 2,000 万元','赚 1,000 万元','赚 1 亿元']),
  trail('一家小店',['赚了 10 万元','顾客还没有付钱','发不出工资']),
  pair('房子只值 240 万元了',{甲:'还欠 250 万元',乙:'还欠 50 万元'}),
  ledger('一年赚 5 亿元',{利润表:'赚了多少',资产负债表:'欠多少钱'}),
  pair('每 100 元',{第一家:'赚 10 元',第二家:'赚 15 元'}),
  trail('快到年底了',['货还没有交','先算成今年卖的','明年就会少一块'])
])
