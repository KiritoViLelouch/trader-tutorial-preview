import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {budgets,allocation,mergedReport} from './fund-math.js'
import {fundExposure,fundTracking} from './fund-visuals.js'

const usd=n=>money(n)+' 美元'
const signed=n=>money(n,2,true)
const percent=n=>signed(n)+'%'
const methods=['按市值分','按价格分']
const days=['只有 1 号涨 10%','只有 1 号跌 10%']
const directions=['比自己的指数高','比自己的指数低','正好一样']
const splitHelp={id:'U7',part:2,label:'回看同一张回单'}
const feeHelp={id:'U7',part:5,label:'回看差异方向'}
const overlapHelp={id:'U7',part:4,label:'回看两处合计'}

/** @type {import('./story-end.js').StoryModel} */
export const fundsStory={
  title:'把两张持仓单并成一张',variants:['甲 · 200 美元','乙 · 240 美元'],chooseAtStart:true,steps:5,
  frame(group,path) {
    const [plan,method,side,direction]=path
    const {name,total,prices,shares}=budgets[group]
    const log=[]
    const brief=name+'有 '+usd(total)+'。'
    const receipt='1、2 号昨价 '+prices.join('、')+' 美元，各计入 '+shares.join('、')+' 股。'
    if (plan==null) return {log,story:'试算 · '+brief+'可以按金额买，不足一股也行。只算题里的费用，钱还没分。',
      prompt:'先决定有没有直接持股。',choices:['全放基金','直接持有 1 号 40 美元，余下放基金']}
    const direct=plan===0?0:40
    const fund=total-direct
    const initial='直接持有 '+usd(direct)+'，基金 '+usd(fund)+'。'
    log.push(initial)
    if (method==null) return {log,story:initial+receipt,prompt:'模拟基金用哪种办法分？',choices:methods}
    const holding=allocation(group,plan,method)
    const {weight,numerators,denominator,combined}=holding
    const split=methods[method]+'，1 号占 '+numerators[0]+' ÷ '+denominator+' ＝ '+money(weight)+'%。'
    log.push(split)
    if (side==null) {
      const rule=method===0?'昨价各乘股数':'只取昨价'
      const task=amount('两处合起来，1 号占了多少钱？','美元',combined,
        rule+'，算 1 号占两家合计的份量。再用基金金额乘份量，加直接持有的金额。保留到分。',
        split+'基金中有 '+usd(holding.inside)+'，再加直接持有的 '+usd(direct)+'。')
      return {log:[initial,methods[method]+'。'],story:initial+receipt+methods[method]+'。',
        work:[task],checkWork:true,prompt:'先填期初合计。核对后再翻当天的涨跌。',choices:days}
    }
    const day=mergedReport(group,plan,method,side)
    const change=days[side]+'，2 号没动。'
    log.push('期初 1 号合计 '+usd(combined)+'。'+change)
    const result='指数 '+percent(day.index)+'，基金扣费后 '+percent(day.fundReturn)+'。'
    const detail='基金减指数，差 '+signed(day.difference)+' 个百分点。'
    const onSheet=()=>fundExposure({...holding,extracted:true})
    if (direction==null) return {log,story:change+'指数用 '+money(weight)+'% 乘这家涨跌幅。基金当天扣费后回报 '+percent(day.fundReturn)+'。',
      figure:compared=>compared?fundTracking({index:day.index,fund:day.fundReturn,difference:day.difference,
        note:'从指数指向基金。持仓单不变。'}):onSheet(),
      prompt:'只比这只基金和它自己的指数。',choices:directions,
      gate:{correct:day.direction,message:result+detail+'沿着指数到基金的方向再选。',help:feeHelp}}
    log.push(result+detail)
    const move='1 号合计 '+usd(combined)+' ×（'+percent(day.move)+'），再加基金 '+usd(fund)+' ×（'+percent(day.difference)+'）。'
    return {log,step:5,story:change+initial+'期初 1 号合计 '+usd(combined)+'。'+detail,
      figure:()=>fundTracking({index:day.index,fund:day.fundReturn,difference:day.difference}),
      prompt:'先核对账户变化，再用两组昨价和计入股数比权重。',choices:[],
      table:{head:['组别','1 号','2 号'],rows:budgets.map(b=>[b.name,
        ...b.prices.map((price,i)=>price+' 美元，'+b.shares[i]+' 股')])},
      checks:[
        amount('整个账户一天变了多少钱？','美元',day.impact,
          '1 号合计 × 涨跌幅 ＋ 基金金额 × 差异的数字 ÷ 100。减少填负数，保留到分。',move),
        choice('直接持股做法相同。两组各按市值和价格算，为什么让 1 号占比更大的算法会换？',
          ['谁今天涨得多，开头就占得多','1 号在甲每股贵，在乙计入的总价值大'],1,
          '甲按价格，乙按市值，1 号都占基金的 75%。看期初的分法。')
      ],help:[overlapHelp,splitHelp],
      passedText:'期初份量和差异都对上了。',findings:[
        '1 号带来 '+signed(combined*day.move/100)+' 美元，基金跟踪差异另带来 '+signed(day.effect)+' 美元。全账户变化 '+signed(day.impact)+' 美元。',
        '甲按价格看 30 ÷ 40，乙按市值看 90 ÷ 120。两边都是 75%。'
      ],
      swap:{label:'反转涨跌',choices:[plan,method,1-side],note:'保留同一张持仓单，只换今天的方向。'},
      conclusion:'两组选同一种直接持股做法。再选一组，只换算法，涨跌不变。最后反转一次涨跌。每条都要核对。'}
  }
}
