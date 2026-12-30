import * as one from './trial-one-index.js'
import * as two from './trial-two-index.js'
import * as three from './trial-three-index.js'
import * as four from './trial-four-index.js'
import * as five from './trial-five-index.js'
import * as six from './trial-six-index.js'

const practice = {css:'./trial-lab.css'}

export const trials = [
  {id:'S1', title:'喜欢它的产品，值得买它的股票吗？', ...one, practice,
    sections:[
      '我常买的那样东西，撑起了几成生意？',
      '公司说又卖得更多了，这几年真在变好吗？',
      '如果明天收不到新钱，手里这笔够付哪几张账？',
      '顾客会换哪一家，年报里看得出来吗？',
      '按当时的股价，这家公司得赚到多少才说得通？'
    ],
    load:()=>import('./trial-one.js'), css:'./trial-one.css'},
  {id:'S2', title:'只给自己一页纸，我会买、会等，还是放下？', ...two, practice,
    sections:[
      '「大家都说订单稳」，能写进理由吗？',
      '什么事真发生了，我才肯承认看错了？',
      '我肯给多少钱，低过下限又怎么办？',
      '这一页写完了，能照着做吗？',
      '后来赚了，我当时就想对了吗？'
    ],
    load:()=>import('./trial-two.js'), css:'./trial-two.css'},
  {id:'S3', title:'每一笔都不大，怎么一起跌了这么多？', ...three,
    sections:[
      '两年后就要交的学费，今天也一起分吗？',
      '明细上有六行，真有六种不同的生意吗？',
      '市场一起跌，和只有这行出事，哪次我更难受？',
      '基金用本地钱标价，汇率还会影响我吗？',
      '偏了一点就调回去，钱会花在哪儿？'
    ],
    load:()=>import('./trial-three.js'), css:'./trial-three.css'},
  {id:'S4', title:'要是哪天登不进账户，我和家人怎么办？', ...four,
    sections:[
      '券商停业了，我的股票和没花的钱去哪儿找？',
      '听说有保护基金，哪一种损失能去问？',
      '客服能说出我的名字，我该点他发的更新吗？',
      '美股放在境外券商，家人还要查美国遗产税吗？',
      '我不能开口时，家人知道先找谁吗？'
    ],
    load:()=>import('./trial-four.js'), css:'./trial-four.css'},
  {id:'S5', title:'三个月后，我有证据说自己照做了吗？', ...five,
    sections:[
      '下周看见价钱以前，我得先写哪几行？',
      '我抄到一个收盘价，就算真的买到了吗？',
      '每月核账，光看最后多了多少钱够吗？',
      '换手机又漏了两周，我从哪一行接？',
      '三个月第一名，一定更会挑吗？',
      '如果我还是想试一笔，什么情况先停？'
    ],
    load:()=>import('./trial-five.js'), css:'./trial-five.css'},
  {id:'S6', title:'这次没人提醒，我能自己处理吗？', ...six,
    sections:[
      '手机连响几次，哪一条值得我动手？',
      '这份公告够我改主意吗？',
      '按下确认以前，这张单能留下吗？',
      '价格碰过那条线，我就可以关掉软件了吗？',
      '这段好成绩，换一批记录还剩多少？',
      '现在轮到我自己决定，哪一步还做不到？'
    ],
    load:()=>import('./trial-six.js'), css:'./trial-six.css'}
]
