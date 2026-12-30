import {pair,reply,trail,notice} from './response-scenes.js'
import {showChoice} from './chart-tools.js'
import {marketSketch} from './market-chart.js'
import {cloud,returnPair,upGap,rising} from './patterns-math.js'

const today=[upGap[0],{...upGap[1],low:50}]
const line={price:50}
const preview=[...rising,...upGap]
/** @param {number} part */
export function patternsQuestion(part) {
  if (part===1) return marketSketch({bars:cloud,alt:'先从 50 收到 54 元，再从 55 收到 51 元'})
  if (part===2) return marketSketch({bars:returnPair,hideWicks:[0,1],alt:'两根实体，收盘在同一高度'})
  if (part===3) return marketSketch({bars:today,alt:'昨日最高 51 元，今日最低 50 元'})
  return null
}

/** @type {import('./response-scenes.js').ChapterReplies} */
export const patternsReplies={
  1:{
    '阴线':showChoice('第二天开 55，收 51 元',{bars:cloud,selected:1,part:'body'},'只量了第二天。','第一天是从 50 元开出来的。'),
    '阳线':showChoice('两天从 50 到 51 元',{bars:cloud,fold:{from:0,to:1},measure:{from:50,to:51,index:1}},
      '合起来收得更高。','比较第一天开盘和最后一天收盘。'),
    '开收相等':showChoice('两道横杠错开 1 元',{bars:cloud,baselines:[line,{price:51}]},
      '两端没对齐。','51 元比 50 元高 1 元。')
  },
  2:{
    '进了':showChoice('第二天从 49 回到 50 元',{bars:returnPair,part:'body',baseline:line},'收得比开得高。','回到边上还没进到里面。'),
    '正好在边上':showChoice('两次都收在 50 元',{bars:returnPair,part:'close',baseline:line},
      '最后一天收盘贴着前一根的下沿。','往上再多一点才进得去。'),
    '还差 1 元':showChoice('49 元是今开',{bars:returnPair,part:'open',baseline:line},
      '认错了价。','今天收盘已经到 50 元。')
  },
  3:{
    '有 3 元':showChoice('昨收 50 → 今开 53 元',{bars:today,measure:{index:1,from:50,to:53}},
      '量出开盘差了。','还要看昨天最高和今天最低。'),
    '有 2 元':showChoice('昨高 51 → 今开 53 元',{bars:today,measure:{index:1,from:51,to:53}},
      '量到开盘就停了。','今天向下走到过 50 元。'),
    '没有':showChoice('50 至 51 元重叠',{bars:today,band:{from:0,to:1,low:50,high:51},part:'lower'},
      '两段已经碰上。','实体之间有空也得看影线。')
  },
  4:{
    '肯定持续':reply(trail('等下一张记录',['今天','明天 ？'],1),'明天这一格还空着。','要等后面接着走才有依据。'),
    '暂记持续候选':reply(notice('今天的铅笔便签','持续？','等新记录再改'),'保留问号。','左边已经涨过，右边还未知。'),
    '肯定竭尽':showChoice('今天的量柱和右边没揭开的记录',{bars:preview.slice(1),cover:1,volume:true,part:'volume'},
      '只有今天的量。','还没看到后来是否退回。')
  },
  5:{
    '55 元':reply(pair('第一天的尺',{'昨收':'50 元','当天上限':'55 元'},1),'上限 55 元。','从 50 元往上量 10%。'),
    '60.50 元':reply(trail('这里已经翻了两天',['昨收 50','今天 55','明天才可能到 60.50'],2),
      '多翻了一张日历。','第二次要等新的收盘价。'),
    '56.10 元':reply(pair('起点选成了昨天的高点',{'昨高':'51 元','昨收':'50 元'},0),
      '起点用错了。','上限要从昨收算。')
  }
}
