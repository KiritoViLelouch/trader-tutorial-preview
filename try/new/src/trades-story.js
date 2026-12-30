import {choice} from './tasks.js'
import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {more} from './chart-tools.js'
import {minuteLayers} from './minute-layers.js'
import {marketChart} from './market-chart.js'
import {timeNote} from './trades-math.js'

const help={id:'A11',part:2,label:'按时间拆量'}
const evidence={id:'A11',part:1,label:'回看两种解释'}
const yesterday={label:'昨天',open:49,high:51,low:48,close:50,volume:600}
const signed=x=>money(x,0,true)
const delta=record=>'量差 '+signed(record.volumeDiff)+' 股，价差 '+signed(record.change)+' 元。'

/** @param {ReturnType<typeof timeNote>} ticket @param {boolean} crossed */
function morningPaper(ticket,crossed) {
  const box=el('div','trade-note')
  box.append(el('p','','今天 10:01 已成 '+whole(ticket.morning.bar.volume)+' 股，最近成交 '+whole(ticket.morning.bar.close)+' 元。'))
  if (crossed) {
    box.append(el('del','','错比全天，量差 '+signed(ticket.wrong)+' 股。'),
      el('strong','','时段不齐。昨天 10:01 只成交了 300 股。'))
  }
  return box
}

/** @param {ReturnType<typeof timeNote>} ticket */
function completedPaper(ticket,early) {
  const box=el('div','trade-note')
  const {bar,rows,amount,average}=ticket.full
  const panel=el('div')
  panel.append(minuteLayers({rows:rows.slice(0,4),selected:-1,daily:null,label:'10:00 至 10:03'}),
    el('p','note','15:00 另成 '+whole(rows.at(-1).volume)+' 股，成交价 '+money(bar.close)+
      ' 元。全天 '+money(amount)+' 元 ÷ '+whole(bar.volume)+' 股，均价 '+money(average)+' 元。'))
  box.append(marketChart({bars:[yesterday,bar],title:'收盘 · 两日对照',reads:['close','volume']}),
    el('p','',(early?'封存的上午':'补查上午')+' · '+delta(ticket.early)),
    el('p','',(early?'收盘旁注':'封存的收盘')+' · '+delta(ticket.close)),
    more('看成交价线',panel))
  return box
}

/** 两张便签都对昨收，不能按读者先写哪张挑解释。
 * @param {ReturnType<typeof timeNote>} ticket */
function explain(ticket) {
  const morning=ticket.morning.bar.close
  const close=ticket.full.bar.close
  const possible=price=>price>yesterday.close?'可能买家愿追，也可能卖家只肯高价卖。':
    price<yesterday.close?'可能卖家愿意让价，也可能买家只肯低价接。':'可能一直没变，也可能绕了一圈又回到昨收。'
  const compare=price=>(price>yesterday.close?'涨到 ':price<yesterday.close?'跌到 ':'持平在 ')+whole(price)+' 元，'+possible(price)
  const both=morning===close?'10:01 和收盘都是 '+whole(close)+' 元。'+possible(close):
    '10:01 '+compare(morning)+'收盘'+compare(close)
  return both+'只看成交记录，原因还要查。'
}

/** @type {import('./story-end.js').StoryModel} */
export const tradesStory={
  title:'给“放量上涨”这句话加上时间',variants:['甲组','乙组'],steps:4,
  frame(group,path) {
    const [when,reference,extra,motive]=path
    const early=when===0
    const ticket=timeNote(group,extra)
    const log=[]
    const figure=crossed=>morningPaper(ticket,crossed)
    if (when==null) return {log,figure,
      story:'昨天收 50 元。今天的便签写“放量上涨”，指成交量增加，价格也涨了。',
      prompt:'你要记下哪一刻？',choices:['只记到 10:01','等到收盘']}
    log.push(early?'封存到 10:01 的数字。':'等收盘再记。')
    if (reference==null) return {log,figure,
      story:'昨天到 10:01 累计 300 股，最近成交 50 元。全天成交 600 股，收在 50 元。',
      prompt:'拿哪段成交量来比？',choices:['昨天同一时刻','一律用昨天全天'],
      gate:early?{correct:0,message:'上午和全天时段不齐，改用昨天到 10:01 的记录。',help}:undefined}
    log.push(early?'上午对上午。'+delta(ticket.early):'收盘对收盘，两种选法都取昨天全天。')
    if (extra==null) return {log,figure:()=>minuteLayers({rows:ticket.full.rows.slice(0,4),selected:2,daily:null,label:'继续到 10:03'}),
      story:(early?'上午的便签不动。':'先看完下午。')+'10:03 没有新成交。当天只剩收盘那笔，原来是 '+(group?100:200)+' 股。',
      prompt:'末笔成交量怎样记？',choices:['按原量','再加 300 股']}
    log.push((extra?'末笔加 300 股。':'末笔按原量。')+delta(ticket.close))
    const finished=()=>completedPaper(ticket,early)
    const why=explain(ticket)
    if (motive==null) return {log,figure:finished,
      story:'正式收盘了。量比昨天同一时刻，价格比昨收。'+(early?'收盘只加旁注。':'再查一次上午的记录。'),
      prompt:'便签上能写哪句话？',choices:['有人急买','只写比较结果'],
      gate:{correct:1,message:why,help:evidence}}
    log.push('只写比较，原因还要查。')
    const morningWords=['量增价涨','量缩价涨','量缩价跌']
    const closingWords=['量增价跌','量增价涨','量缩价跌']
    const checks=[
      choice('10:01 那张应写什么？',morningWords,morningWords.indexOf(ticket.early.name),
        '拿昨天到 10:01 的 300 股比。'+delta(ticket.early)),
      choice('收盘那张应写什么？',closingWords,closingWords.indexOf(ticket.close.name),
        '拿昨天全天 600 股和昨收 50 元比。'+delta(ticket.close))
    ]
    return {log,figure:finished,checks,help:[help,help],
      story:'把两张记录都留下。看成交价线，可以核对全天均价。',prompt:'两张便签上的词一样吗？',choices:[],
      findings:[why],swap:early?undefined:{label:'改从上午记起',choices:[0],note:'试着把上午的便签先封存。'},
      conclusion:'过关要在乙组先封存上午，同刻比较，再核对收盘。两份记录都要留住。'}
  }
}
