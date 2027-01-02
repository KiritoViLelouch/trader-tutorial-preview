import * as one from './trial-one-index.js'
import * as two from './trial-two-index.js'
import * as three from './trial-three-index.js'
import * as four from './trial-four-index.js'
import * as five from './trial-five-index.js'
import * as six from './trial-six-index.js'

const practice = {css:'./trial-lab.css'}

export const trials = [
  {id:'S1', title:'喜欢它的东西，值得买它的股票吗？', ...one, practice,
    sections:[
      '我常买的那样东西，占公司几成生意？',
      '公司说又卖得更多了，这几年真的变好了吗？',
      '手里的钱，够还哪些债？',
      '顾客会不会跑到别家，年报里看得出来吗？',
      '今天这个股价，要公司赚多少才说得通？'
    ],
    load:()=>import('./trial-one.js'), css:'./trial-one.css'},
  {id:'S2', title:'只写一页纸，买、等，还是放下？', ...two, practice,
    sections:[
      '“大家都说订单很稳”，能写进理由吗？',
      '发生什么事，我才肯承认看错了？',
      '我最多肯付多少钱？',
      '“买一点试试”，一点是多少？',
      '后来赚了，就是我想对了吗？'
    ],
    load:()=>import('./trial-two.js'), css:'./trial-two.css'},
  {id:'S3', title:'每一笔都不大，怎么一起跌了这么多？', ...three,
    sections:[
      '两年后要交的学费，也拿去买股票吗？',
      '手里有六只，真的是六种生意吗？',
      '两种坏消息，哪一种更难受？',
      '基金标着{元}，里面却买了外国的公司？',
      '比例偏了一点，要马上调回来吗？'
    ],
    load:()=>import('./trial-three.js'), css:'./trial-three.css'},
  {id:'S4', title:'要是哪天登不进账户，我和家人怎么办？', ...four,
    sections:[
      '券商停业了，我的股票和钱还在吗？',
      '亏了钱，保护基金会赔吗？',
      '客服叫得出我的名字，可以相信他吗？',
      '人不在了，美国的股票要怎么处理？',
      '我不能开口的时候，家人知道先找谁吗？'
    ],
    load:()=>import('./trial-four.js'), css:'./trial-four.css'},
  {id:'S5', title:'三个月后，我真的照着做了吗？', ...five,
    sections:[
      '下个星期的单子，什么时候写？',
      '抄到一个收盘价，就算买到了吗？',
      '过了一个月，怎么知道账没有记错？',
      '换了手机，又漏了两个星期，怎么接着做？',
      '三个月第一名，就是最会挑的人吗？',
      '还是想用真的钱试一次，先查什么？'
    ],
    load:()=>import('./trial-five.js'), css:'./trial-five.css'},
  {id:'S6', title:'这次没有人提醒，我自己能处理吗？', ...six,
    sections:[
      '先把钱和账户看好',
      '看懂公司说的话',
      '下单以前，先算一算',
      '看价钱，也看卖得掉多少',
      '成绩好看，信不信得过',
      '最后，自己决定'
    ],
    load:()=>import('./trial-six.js'), css:'./trial-six.css'}
]
