import {chapterReplies,pair,trail} from './response-scenes.js'
import {costs} from './holdings.js'

export const costsReplies = chapterReplies(costs,[
  pair('原价卖掉 500 元的股票',{买入佣金:'5 元',卖出佣金:'5 元'}),
  pair('1,000 股',{每股买价:'10.00 元',每股卖价:'10.01 元'}),
  pair('每笔佣金 5 元',{每月买一次:'3 笔 15 元',攒三个月买:'1 笔 5 元'}),
  trail('每轮费用占 0.2%',['1 万元','200 轮','约 6,700 元'])
])
