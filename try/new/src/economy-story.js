import {choice,amount} from './tasks.js'
import {earningsPerShare,scenarioPrice} from './pricing-math.js'

const stores = [
  {name:'甲店',resetRate:10,afterRaise:6,quote:10},
  {name:'乙店',resetRate:3,afterRaise:9,quote:12}
]

/** 只扣当年利息。借入和归还的 100 元本金都不计入利润。
 * @param {number} index @param {number} reset @param {number} raise @param {number} tier */
export function operatingCase(index,reset,raise,tier) {
  const store = stores[index]
  const rate = reset ? store.resetRate : 5
  const interest = 100*rate/100
  const unit = raise ? 12 : 10
  const sold = raise ? store.afterRaise : 10
  const gross = (unit-6)*sold
  const profit = gross-10-interest
  const {each} = earningsPerShare(profit,10)
  const times = tier ? 5 : 4
  const {price,covered} = scenarioPrice(each,times,store.quote)
  return {rate,interest,unit,sold,gross,profit,each,times,price,covered,quote:store.quote}
}

/** @param {ReturnType<typeof operatingCase>} bill */
function worksheet(bill) {
  const {gross,interest,sold,times} = bill
  return [
    amount('全年净利润','元',bill.profit,
      '毛利 '+gross+' − 固定开销 10 − 利息 '+interest+'。填整数。',
      '按实际卖出的 '+sold+' 件算毛利，减去全年固定开销和利息。本金到期归还，不再扣一次。'),
    amount('每股条件价','元',bill.price,
      '净利润 ÷ 10 股 × '+times+' 倍。最后四舍五入到分。',
      '先把一年的净利润平分给 10 股，再拿每股利润乘 '+times+'。不要直接用整家店的利润。')
  ]
}

function evidence(raise) {
  return raise
    ? choice('提价后，要查哪条记录才能核实销量？',
      ['店里挂出的新价签','提价后的实际成交件数','股票今天的报价'],1,
      '价签只写了想收多少钱。要查顾客按新价到底买了几件。')
    : choice('要查证今年到底付多少利息，得先查什么？',
      ['借款合同约定何时重定利率','今天店里的顾客人数','同行愿意付的倍数'],0,
      '要查合同写的利率和生效日。利率变动未必会立刻改掉这份合同。')
}

/** @type {import('./story-end.js').StoryModel} */
export const operatingStory = {
  title:'新报价还能用吗？',steps:4,variants:stores.map(store=>store.name),
  frame(index,choices) {
    const store = stores[index]
    const log = []
    if (!choices.length) return {
      story:store.name+'借 100 元整年。固定合同仍按 5%。今年重定，就是从年初起按新利率 '+store.resetRate+'% 算。到期还本，利润只扣利息。忽略税和其他费用。',
      prompt:'借款合同是哪一种？',choices:['固定 5%','今年重定'],log
    }
    const [reset,raise,tier,answer] = choices
    const bill = operatingCase(index,reset,raise,tier)
    const {rate,interest,unit,sold,gross,profit,each,times,price,covered,quote} = bill
    log.push((reset?'今年重定':'固定利率')+'，利息 100 × '+rate+'% ＝ '+interest+' 元。')
    if (choices.length===1) return {
      story:store.name+'原来每件卖 10 元，全年卖 10 件。现在每件成本 6 元。维持原价仍卖 10 件，提价后假设卖出 '+store.afterRaise+' 件。',
      prompt:'店里要不要把每件提到 12 元？',choices:['维持 10 元','提到 12 元'],log
    }
    log.push((raise?'提价':'维持')+'，毛利（'+unit+' − 6）× '+sold+' ＝ '+gross+' 元。')
    if (choices.length===2) return {
      story:'假设毛利是 36 元，扣掉 10 元固定开销和 5 元利息。把剩下的利润平分给 10 股，再按每股利润的 4 倍估价，每股就值（36 − 10 − 5）÷ 10 × 4 ＝ 8.40 元。这次毛利是 '+gross+' 元，固定开销是 10 元，利息是 '+interest+' 元。还是 10 股，这次按你选的倍数算。',
      prompt:'你愿意按全年每股利润的几倍试算？',choices:['4 倍','5 倍'],log
    }
    log.push('全年 10 股，选 '+times+' 倍试算。')
    const work = worksheet(bill)
    if (choices.length===3) return {
      story:store.name+'现在每股报 '+quote+' 元。先填两个数，再按这个假设判断。等于也算够。',
      work,prompt:'刚算出的价格够现在的报价吗？',choices:['够','不够'],log
    }
    const selected = answer===0 ? '够' : '不够'
    log.push('报价每股 '+quote+' 元。你选了「'+selected+'」。')
    const reminder = raise ? '提价后只卖 '+sold+' 件，少了 '+(10-sold)+' 件' :
      '固定开销 10 元，另付利息 '+interest+' 元'
    if ((answer===0)!==covered) return {
      story:store.name+'的报价是每股 '+quote+' 元。你选了「'+selected+'」，再核对一下。',
      prompt:'回到上一步，检查件数和费用，再把每股条件价和报价比。',highlight:reminder,choices:[],log
    }
    return {
      story:store.name+'每股报 '+quote+' 元。你判断「'+selected+'」。',
      prompt:'再查一条依据。两个数和依据都对，才通过第 4 阶段综合任务。',
      choices:[],log,checks:[...work,evidence(raise)],
      help:[{id:'F11',part:3,label:'回看扣开销'},{id:'F12',part:5,label:'回看假设价格'},
        raise?{id:'F13',part:2,label:'回看面包店'}:{id:'F13',part:1,label:'回看利息'}],
      passedText:gross+' − 10 − '+interest+' ＝ '+profit+' 元。每股赚 '+each+' 元，按 '+times+' 倍算得 '+price+' 元，'+
        (price===quote?'刚好等于报价。':(covered?'高于 ':'低于 ')+quote+' 元报价。')+evidence(raise).why,
      conclusion:'这道题只按选定的倍数试算。现实中利率也可能影响愿付的倍数。判断够不够不会下单。'
    }
  }
}
