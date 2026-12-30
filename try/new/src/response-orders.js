import {chapterReplies,pair,split} from './response-scenes.js'
import {orders} from './orders.js'

export const ordersReplies = chapterReplies(orders,[
  pair('眼下的报价',{排队的买家:'300 人出 9.99 元',卖家最低要:'10.00 元'}),
  pair('立刻买入再卖出',{买入看卖一:'10.20 元',卖出看买一:'9.80 元'}),
  split('市价买入 1,000 股',[
    {label:'10.00 元',value:'200 股',amount:200},
    {label:'10.50 元',value:'800 股',amount:800}
  ]),
  pair('限价买入',{上限:'120 元',卖一:'117 元'}),
  split('限价 121 元买入 100 股',[
    {label:'120 元',value:'40 股',amount:40},
    {label:'121 元',value:'60 股',amount:60}
  ])
])
