import {chapterReplies,trail,pair} from './response-scenes.js'
import {pricing} from './pricing.js'

export const pricingReplies = chapterReplies(pricing,[
  pair('每份',{去年:'100 元分 100 份',今年:'120 元分 150 份'}),
  pair('按平常的年份算',{甲:'12 倍',乙:'6 倍'}),
  pair('账上有多少东西',{甲:'机器都记在账上',乙:'设计师有多厉害，账上看不出来'}),
  pair('一样是 0.5 倍',{甲店:'赚了 10 元',乙店:'亏了 10 元'}),
  trail('两个数',['明年只赚 1 元','只给 6 倍','就只值 6 元']),
  pair('三年以后',{今天就拿:'大约有 11.25 万元',三年以后拿:'11 万元'})
])
