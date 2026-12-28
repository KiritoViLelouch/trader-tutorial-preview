import {pair,reply} from './response-scenes.js'
import {showChoice} from './chart-tools.js'
import {marketSketch} from './market-chart.js'
import {mergeDays} from './chart-data.js'
import {weekDays,months,company,pin,fromLow} from './week-math.js'

const week=mergeDays(weekDays,'周')
const {old,full}=months()
const today=company[1]

/** @param {number} part */
export function weekQuestion(part) {
  if (part===1 || part===2) return marketSketch({bars:weekDays,selected:null,
    divider:part===2?{after:1,label:'周二月末'}:undefined,alt:'五天日线，周三的上影最高，价格单位元'})
  if (part===4 || part===5) return marketSketch({bars:[pin],selected:null,
    alt:'开 50 元，收和最高都是 51 元，最低 47 元'})
  return null
}

/** @type {import('./response-scenes.js').ChapterReplies} */
export const weekReplies={
  1:{
    '51 元':showChoice('周五最高 51 元',{bars:weekDays,selected:4,part:'high'},'只看了周五。','还漏了周三的高点。'),
    '55 元':showChoice('周三的顶端留在周线',{bars:weekDays,selected:2,part:'upper',merged:week,
      connector:{from:2,price:55}},'最高 55 元。','这周哪一天到过都算。'),
    '50 元':showChoice('周一开盘 50 元',{bars:weekDays,selected:0,part:'open'},'这是起点。','要找最高，得看五根的顶。')
  },
  2:{
    '上月':showChoice('前两天最高 54 元',{bars:weekDays,selected:1,part:'high',divider:{after:1},fold:{from:0,to:1}},
      '周三在框外。','上月到周二为止。'),
    '新月':showChoice('周三和新月最高都是 55 元',{bars:[old,weekDays[2],full],selected:1,part:'high',
      divider:{after:0},connector:{from:1,to:2,price:55}},'归在新月。','月线按每天的日期来分。'),
    '两边都算':reply(pair('这样就有两个周三',{'上月':'周三 55 元','新月':'周三 55 元'}),'多算了一天。','这个周三只在新月。')
  },
  3:{
    '涨 2 元':showChoice('今开 49 → 今收 51 元',{bars:company,selected:1,measure:{from:49,to:51,index:1}},
      '从今开算高 2 元。','日涨跌要从昨收算。'),
    '跌 1 元':showChoice('昨收 52 → 今收 51 元',{bars:company,selected:1,baseline:{price:today.previous},
      measure:{from:today.previous,to:today.close,index:1}},'今天跌 1 元。','空心也可能低于昨收。'),
    '跌 1 点':reply(pair('把单位放回自己的图',{'指数':'点','纸品店':'元'},1),'方向对了。','这只股票的价差用元。')
  },
  4:{
    '只有光头阳线':showChoice('上端停在 51 元',{bars:[pin],selected:0,part:'high'},'上面确实没伸出。','下面还伸了 3 元。'),
    '只有下影阳线':showChoice('下面从 50 伸到 47 元',{bars:[pin],selected:0,part:'lower'},'看到了下影。','收和最高一样，也能叫光头。'),
    '两项都能找到':showChoice('光头阳线 ↘　↙ 下影阳线',{bars:[pin],selected:0,part:'lower'},'两个名字指同一根。','上面没影，只有下影。')
  },
  5:{
    '一定接着跌':showChoice('下一天还盖着',{bars:[pin],cover:1},'还看不到明天。','连前面怎么走来也不知道。'),
    '一定转涨':showChoice('47 → 51 元都在今天',{bars:[pin],part:'lower',measure:{from:47,to:51,index:0}},
      '今天收了回来。','这不能保证明天涨。'),
    '先看左边':showChoice('前四天从 41 涨到 50 元',{bars:[...fromLow,pin],selected:4,part:'lower'},
      '这次在一段上涨之后。','换段前情，叫法也能变。')
  }
}
