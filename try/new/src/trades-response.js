import {pair,reply,split,trail,notice} from './response-scenes.js'
import {showChoice} from './chart-tools.js'
import {marketSketch} from './market-chart.js'
import {twoDays,startDays,recent,current} from './trades-math.js'

export function tradesQuestion(part) {
  if (part===1) return marketSketch({bars:twoDays(600,52),volume:true,alt:'昨收 50 元，成交 400 股。今收 52 元，成交 600 股。'})
  if (part===4) return marketSketch({bars:[...recent,current(300)],volume:true,alt:'前三天成交 400、400、100 股，今天 300 股。'})
  if (part===5) return marketSketch({bars:startDays,volume:true,cover:1,alt:'四天，股数依次是 600、400、200、900。'})
  return null
}

const matched=(title,left,a,right,b,focus)=>split(title,[
  {label:left,value:a+' 股',amount:a},{label:right,value:b+' 股',amount:b}
],focus)

/** @type {import('./response-scenes.js').ChapterReplies} */
export const tradesReplies={
  1:{
    '300 股':reply(pair('两张单叠在一起',{'买入':'300 股','卖出':'300 股'},1),'只配出 300 股。','两边各拿一半，只够成交一半。'),
    '600 股':reply(trail('同一张成交回单',['买入','600 股','卖出'],1),'两端正好对上。','每股从卖家手里交给买家。'),
    '1,200 股':reply(trail('把重复的小票叠回去',['买 600','卖 600','只记 600 股'],2),'同一批股票被数了两遍。','买和卖共用这张回单。')
  },
  2:{
    '500 股':reply(matched('整根是到现在的累计','原有',100,'新成',400,0),'旧的 100 股也涂上了。','前一分钟已经记过这部分。'),
    '400 股':reply(matched('切掉开头的 100 股','扣掉',100,'留下',400,1),'剩下 400 股。','用后面的累计减去前面的累计。'),
    '600 股':reply(matched('把两张累计单堆起来','重复',100,'已含旧量',500,0),'第一笔又算了一次。','累计 500 股里已经有前面那 100 股。')
  },
  3:{
    '900 股':reply(matched('买单里空等的部分','配上',100,'没配上',800,1),'还有 800 股没等到卖家。','排着想买的未必都能成交。'),
    '100 股':reply(matched('只把配上的移进量柱','成交',100,'仍排队',800,0),'量柱多了 100 股。','来卖的 100 股都能找到买家。'),
    '0 股':reply(pair('第一对正好碰上',{'愿买':'55 元','愿卖':'55 元'},1),'头一张卖单有买家接。','到上限仍可按这个价成交。')
  },
  4:{
    '圈':reply(trail('只连了最后两根柱子',['昨天 100','今天 300 股'],0),'对昨天确实是三倍。','约好要比的是前三天的平均。'),
    '不圈':reply(pair('三天共 900 股',{'平均':'300 股','今天':'300 股'},1),'今天只到一倍。','没到约好的 900 股。'),
    '现在才换成和昨天比':reply(notice('临时改写标准','平均 × 3 → 昨天 × 3','参照变了'),'换成了另一个问题。','看完才改条件，容易只圈中想看的那几天。')
  },
  5:{
    '明天要涨':showChoice('第五天 ？',{bars:startDays,volume:true,cover:1},'右边还是空的。','前四根没画出明天的收盘。'),
    '比前三天平均多':showChoice('头三天共 1,200 股',{bars:startDays,volume:true,fold:{from:0,to:2},part:'volume'},
      '前三天平均 400 股。','今天 900 股多出 500 股。'),
    '有人在偷偷买':reply(pair('同一根量柱有两端',{'买到':'900 股','卖出':'900 股'},1),'买卖都发生了。','柱子上没写是谁和为什么。')
  }
}
