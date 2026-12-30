import {chapterReplies,pair,trail} from './response-scenes.js'
import {tea} from './tea.js'

export const teaReplies = chapterReplies(tea,[
  pair('同样花 2,000 元',{晴天:'2 股 / 100 股',星空:'20 股 / 1,000 股'}),
  pair('还差 4 万元',{借钱:'年利息 4,000 元',卖股份:'分出 40%'}),
  trail('茶铺今年赚了 50 万元',['开会投票','不分红','开两家新店']),
  pair('你买了 1 股',{买时:'1,000 元',现在:'急着用钱'}),
  pair('公司破产',{你花了:'5,000 元',公司还欠:'10 亿元'}),
  trail('从游戏查到股票',['游戏','开发公司','上市情况'])
])
