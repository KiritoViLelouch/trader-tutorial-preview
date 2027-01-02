import {chapterReplies,pair,trail,steps} from './response-scenes.js'
import {basket} from './basket.js'

export const basketReplies = chapterReplies(basket,[
  pair('茶铺关门了',{小王:'最多亏 10 元',小李:'亏了 50 元'}),
  pair('乙店在两个指数里都有',{东街指数:'涨了 5%',面包店指数:'跌了 5%'}),
  trail('整个股市',['指数的名单','基金','每家都买了一点']),
  steps('四家做电脑零件的公司',['25 元','25 元','25 元','25 元']),
  pair('明天要付的 40 元',{债券:'到期还钱',提前卖:'得有人肯买'})
])
