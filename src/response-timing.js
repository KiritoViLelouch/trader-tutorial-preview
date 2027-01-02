import {chapterReplies,pair,trail} from './response-scenes.js'
import {timing} from './timing.js'

export const timingReplies = chapterReplies(timing,[
  trail('假设每年都赚 7%',['10 万元','10 年','大约 20 万元']),
  pair('20 年以后',{'每年收 0.2%':'大约 25.5 万元','每年收 1.5%':'大约 19.6 万元'}),
  pair('东西每年平均涨价 3%',{'现在':'1 元','10 年以后':'大约 1.34 元'}),
  pair('两个月各花 20 元',{第一次:'2 份',第二次:'4 份'}),
  trail('调回各一半',['基金','将近六成','各一半'])
])
