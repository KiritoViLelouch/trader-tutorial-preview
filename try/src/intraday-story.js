import {amount,choice,readAmount} from './tasks.js'
import {money,whole} from './numbers.js'
import {noon} from './intraday-math.js'
import {intradayChart} from './intraday-visuals.js'

const price=n=>money(n)+' 元'
const plot=points=>intradayChart({mode:'mean',day:true,points})
const latest=(time,n)=>choice(time+'，最近成交落在哪？',['10 元','11 元'],n-10,'核对这一笔小票的每股单价，是 '+price(n)+'。')

/** 图只落下读者已经选好的点。算错时保留草稿，让读者对着小票改。 */
function mark(points,time,draft,average) {
  const placed=['0','1'].includes(draft[0])
  const input=readAmount(draft[1]??'')
  const mean=average ?? (input>=10 && input<=11?input:null)
  return plot(placed?[...points,{time,price:Number(draft[0])+10,average:mean}]:points)
}

/** @type {import('./story-end.js').StoryModel} */
export const intradayStory={
  title:'画到中午，再打开下午',
  variants:['甲 · 先成交 10 元','乙 · 先成交 11 元'],
  steps:3,
  frame(index,path) {
    const {points,previous,qty,other,latest:last,average,reference,sign}=noon(index,path)
    const log=[]
    const first='昨收 '+price(previous)+'。9:30 成交 100 股，每股 '+price(previous)+'。'
    if (!path.length) return {log,story:first+'10:00 每股 '+price(other)+'。',
      figure:()=>plot(points),prompt:'第二笔有多大？',choices:['100 股','300 股']}
    const morning=noon(index,path.slice(0,1))
    const ticket='10:00 成交 '+whole(qty)+' 股，每股 '+price(other)+'。'
    log.push(ticket)
    if (path.length===1) return {log,story:first+ticket+'把上午的两个点落好，再选下午的成交小票。',
      plot:draft=>mark(points.slice(0,1),'10:00',draft,null),
      work:[latest('10:00',other),amount('上午到这时，平均每股多少钱？','元',morning.average,
        '各笔单价乘股数，金额合计除以总股数。填到分。',
        whole(morning.total)+' 元除以 '+whole(morning.shares)+' 股，平均 '+price(morning.average)+'。')],
      checkWork:true,prompt:'下午接到哪张票？',choices:['13:10，10 元 100 股','13:10，11 元 100 股']}
    const receipt='13:10 成交 100 股，每股 '+price(last)+'。'
    const morningText='上午均价 '+price(morning.average)+'。'
    log.push(morningText+receipt)
    if (path.length===2) return {log,story:morningText+receipt+'亲手落下最后一个成交点，看看两条线的末端。',
      plot:draft=>mark(morning.points,'13:10',draft,average),
      work:[latest('13:10',last)],checkWork:true,
      prompt:'你要把最后一笔和谁比？',choices:['昨收','到目前的成交均价']}
    log.push('和'+reference+'比。')
    const result=sign>0?'更高':sign<0?'更低':'和它相同'
    const target=path[2]?average:previous
    const detail='最后一笔 '+price(last)+'，到这时每股平均 '+price(average)+'。你选的是和'+reference+'比，最后一笔'+result+'。'
    const otherRef=path[2]?'昨收':'到目前的成交均价'
    return {log,story:'昨收 '+price(previous)+'。'+receipt+'两条线的末端没有重叠。',
      figure:()=>plot(points),choices:[],prompt:'用同一张图，分别比一次。',
      swap:{both:true,label:'改和'+otherRef+'比',choices:[path[0],path[1],1-path[2]],note:'只换参照，三笔成交保留。'},
      checks:[choice('最后一笔和'+reference+'比，位置怎样？',['高','平','低'],1-sign,
        '最后一笔 '+price(last)+'。'+reference+'是 '+price(target)+'。')],
      help:[{id:'A7',part:2,label:'回看按股数算均价'}],
      findings:[detail,'均价是今天这些成交的平均价，不能当成你自己的持股成本。'],
      passedText:'换参照再比一次。两边都对，这张图就核完了。'}
  }
}
