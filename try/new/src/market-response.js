import {reply,trail,pair,ledger,notice} from './response-scenes.js'
import {localSession,sampleDays,sydney} from './market-clock.js'

const dates = (zone,index)=>{
  const at = localSession(sampleDays[index],zone).open
  return (at.next?'次日 ':'')+at.time
}
const january = dates(sydney,0)
const march = dates(sydney,1)
const july = dates(sydney,3)

/** @type {import('./response-scenes.js').ChapterReplies} */
export const marketReplies = {
  1:{
    '14 日':reply(pair('开盘时翻开两张日历',{纽约:'14 日 09:30',悉尼:'15 日 '+january.slice(-5)},1),
      '悉尼已经过了午夜。','沿用 14 日会早一整天。'),
    '15 日':reply(trail('同一瞬间',['纽约 14 日','悉尼跨午夜','15 日 '+january.slice(-5)],2),
      '闹钟设在 15 日。','这场开盘在悉尼已经是第二天。'),
    '13 日':reply(notice('日历翻反了','从 14 日向后翻','悉尼这时是 '+january),
      '要往后一天。','这一天悉尼的钟走在纽约前面。')
  },
  2:{
    '一个':reply(pair('同一只纽约时钟',{悉尼一月:january,悉尼七月:july},1),
      '光这两个月就不同。','两地的时差会随换钟改变。'),
    '两个':reply(ledger('把三月夹进来',{一月:january,三月中:march,七月:july},1),
      '漏了次日零点半。','纽约和悉尼调钟的日期不一样。'),
    '三个':reply(trail('看三张悉尼提醒',[january,march,july],1),
      '三个钟点都用得上。','纽约先换，悉尼再换，开盘从次日挪回当天。')
  },
  3:{
    '能，有行情就开着':reply(trail('电子市场的美东时间',['20:00 结束','20:30 空档','21:00 再开'],1),
      '这时它没有撮合。','看见新价还得查成交来自哪里。'),
    '不能，得查场所':reply(pair('先核对行情',{时间戳:'20:30',成交场所:'还没核对'},1),
      '先把场所找出来。','这家电子市场正好在一小时的空档里。'),
    '所有地方都关了':reply(pair('一条时刻表管多远',{这家:'空档',其他场所:'另查'},1),
      '只能确定这一家。','其他场所可能还有人成交。')
  },
  4:{
    '看不到':reply(trail('悉尼 15 日',['01:30 开盘','07:00 起床','08:00 收盘'],1),
      '起床后还有一段。','赶不上开头，也能看见尾声。'),
    '一小时':reply(ledger('从起床算到收盘',{醒来:'07:00',收盘:'08:00',重叠:'60 分钟'},2),
      '正好能看一小时。','只算开着市又醒着的这一段。'),
    '全程':reply(pair('把 390 分钟分开',{还在睡:'330 分钟',已起床:'60 分钟'},0),
      '前面大半段在睡觉。','跨过午夜，离起床还有几个小时。')
  },
  5:{
    '0 美元':reply(trail('夜里的三张卖单',['10 美元','11 美元','11 美元'],1),
      '10 美元只够第一股。','后两股每股都要多付 1 美元。'),
    '2 美元':reply(ledger('各买齐三股',{常规:'30 美元',夜里:'32 美元',多花:'2 美元'},2),
      '买齐多花 2 美元。','第一股同价，后两股各贵 1 美元。'),
    '3 美元':reply(pair('把上限和实付分开',{最多备款:'33 美元',实际付出:'32 美元'},1),
      '第一股不用付到上限。','有卖家肯收 10 美元，就先按 10 美元买到这一股。')
  }
}
