import {pair,reply,trail,notice} from './response-scenes.js'
import {showChoice} from './chart-tools.js'
import {patterns,turningPath} from './averages-math.js'
import {averageView} from './average-figure.js'

const moved=[50,50,50,50,54]
const short=[2,4]
const tip=patterns[1].closes.slice(-5)
/** 前四日供计算，第六日才换位。小图保留末五天。 */
function crossing() {
  const view=averageView(turningPath.slice(0,6),short,{selected:null})
  return {...view,bars:view.bars.slice(-5),lines:view.lines.map(line=>({...line,values:line.values.slice(-5)}))}
}

/** @type {import('./response-scenes.js').ChapterReplies} */
export const averagesReplies={
  1:{
    '只有 2 日线':showChoice('4 日线也多了一个点',averageView(moved,[4],{selected:null,points:[3,4]}),
      '长线从 50 移到 51 元。','它也把今天算了进去。'),
    '都动，2 日线动得多':showChoice('2 日抬高 2 元，4 日抬高 1 元',
      averageView(moved,short,{selected:null,points:[3,4]}),'两条一起抬头。','同样的 4 元，分两份比四份多。'),
    '都涨 4 元':showChoice('4 元标在股价边上',averageView(moved,short,{selected:null,measure:{index:4,from:50,to:54}}),
      '抬高 4 元的是股价。','均线里还留着旧价。')
  },
  2:{
    '已排成短、中、长':reply(pair('中线和长线还挤在一起',{'3 日线':'50 元','4 日线':'50 元'},1),
      '两个点重合了。','排齐要三条线依次错开。'),
    '短线上穿长线':showChoice('短线由下到上',{...crossing(),points:[3,4]},'这次两条线换了边。','昨天短线低，今天短线高。'),
    '三条都在涨':reply(trail('看长线的两个点',['昨天 50 元','今天 50 元'],1),
      '长线可以不动。','短线超过它，不要求它也向上。')
  },
  3:{
    '昨天':showChoice('昨天收在线下',averageView(tip.slice(0,4),[3],{selected:null,points:[3],part:'close',pins:[{index:3,price:50}]}),
      '50 元还没到 50.67 元。','当时只看见跌穿。'),
    '今天':showChoice('50 元在线下，54 元在线上',averageView(tip,[3],{selected:null,points:[3,4],pins:[{index:4,price:54}]}),
      '今天才换回上方。','54 元已经高过约 52.33 元。'),
    '再等一天才算':reply(pair('题目问的是哪件事',{'重新收上':'今天','连续两天':'还要等'},0),
      '今天已经收回去了。','没要求连续两天。')
  },
  4:{
    '能':reply(pair('先看可卖的数量',{'可卖':'0 股','想卖':'100 股'},0),'持股栏是空的。','没有这 100 股可卖。'),
    '不能':reply(trail('卖单停在账户外',['想卖 100 股','可卖 0 股','未执行'],2),
      '没有第一张成交回单。','手里得先有能卖的股票。'),
    '可以记成赚 0 元':reply(pair('账本两格',{'没做':'未执行','做完打平':'0 元'},0),
      '这一格没有金额。','做完一轮才有资格比输赢。')
  },
  5:{
    '赢 4 元':reply(trail('还有第二张收费票',['多 10 元','买扣 6 元','卖扣 6 元'],2),
      '4 元只扣了买的那次。','卖的时候又付了 6 元。'),
    '输 2 元':reply(pair('两次收费贴回账上',{'未扣费':'+10 元','来回扣':'12 元'},1),'差额变成 −2 元。','10 元不够付完两张票。'),
    '打平':reply(notice('零线还差一小段','−2 元 → 0 元','相差 2 元'),'差一点也还在零以下。','正好为零才叫打平。')
  },
  6:{
    '收盘高于中线':reply(pair('两个 52 叠在一起',{'收盘':'52 元','中线':'52 元'},0),'只到一样高。','要高过这条线，压线不算。'),
    '短高于中、中高于长':reply(trail('三个点依次错开',['短 53','中 52','长 51 元'],1),
      '三条线确实排好了。','53 比 52 高，52 又比 51 高。'),
    '两条都留':reply(notice('第一道门停在等号上','52 ＝ 52','只有组合通过'),
      '收盘没高过中线。','排列规则只比三条线的高低。')
  }
}
