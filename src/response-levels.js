import {chapterReplies,trail,pair} from './response-scenes.js'
import {linesUnit} from './lines.js'

export const levelsReplies = chapterReplies(linesUnit,[
  trail('三天的平均价',['9 元','11 元','12 元']),
  pair('均线在 10 元',{中午:'10 元',收盘:'9 元'}),
  pair('跌到了 8 元',{前三次:'都涨了回去',第四次:'谁也不能保证'}),
  pair('过去 100 次',{赚:'60 次各赚 100 元',亏:'40 次各亏 200 元'})
])
