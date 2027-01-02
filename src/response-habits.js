import {chapterReplies,trail,pair} from './response-scenes.js'
import {habitsUnit} from './habits.js'

export const habitsReplies = chapterReplies(habitsUnit,[
  pair('早上写好的计划',{最多:'10 元买',现在:'涨到了 12 元'}),
  trail('抽卡',['90 次以内','已经抽了 70 次','最多再抽 20 次']),
  trail('十个账号',['同一张图','日期被裁掉了','可能是去年的']),
  trail('我为什么买',['周一中午','看到一张没有日期的图','买了一只股票'])
])
