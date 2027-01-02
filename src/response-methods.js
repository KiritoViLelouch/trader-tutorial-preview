import {chapterReplies,plot,trail,pair} from './response-scenes.js'
import {methodsUnit} from './methods.js'

export const methodsReplies = chapterReplies(methodsUnit,[
  plot('起点和第 8、9、10 笔',[100,108,103,98]),
  pair('四次买卖',{两次赚两次亏:'赚 4 元',一次赚三次亏:'亏 2 元'}),
  pair('选一天',{前面三天:'看着答案挑',后面三天:'先把选择写下来'}),
  trail('一天有涨、跌两种',['2 × 2 × 2','8 种','总有一张是对的']),
  pair('年报里的数',{今年销售:'120 千元',今年净利润:'6 千元'}),
  trail('如果现在买了',['半年后要交学费','那天就得卖'],1)
])
