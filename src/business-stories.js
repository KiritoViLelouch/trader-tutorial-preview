import {choice} from './tasks.js'

const shops = [
  {price:10,cost:6,fixed:20},
  {price:12,cost:8,fixed:30}
]

export function shopOrder(index,discount,service,drop) {
  const {price,cost,fixed} = shops[index]
  const kept = price-discount-cost
  const sales = (discount ? 9 : 6)+service*2
  const fee = service*6
  const profit = sales*kept-fixed-fee
  return {kept,sales,fee,profit,nextCount:sales-drop*4,next:profit-drop*4*kept}
}

/** @type {import('./story-end.js').StoryModel} */
export const rivalStory = {
  title:'对面开了新店',variants:['甲店','乙店'],steps:3,
  frame(index,choices) {
    const {price,cost,fixed} = shops[index]
    const log = []
    const [discount,service,drop] = choices
    if (!choices.length) return {
      story:'每件卖 '+price+' 元，做一件花 '+cost+' 元。每月不管卖几件都要付 '+fixed+' 元。先假定原价卖 6 件，降价能卖 9 件。',
      prompt:'对面开店了，咱们怎么标价？',choices:['保持原价','每件便宜 1 元'],log
    }
    const kept = price-discount-cost
    log.push((discount?'降价':'原价')+'，每件先留 '+(price-discount)+' − '+cost+' ＝ '+kept+' 元。')
    if (choices.length===1) return {
      story:'照这个价格先算卖 '+(discount?9:6)+' 件。如果送上门，先假定每月能多卖 2 件，每月另花 6 元。',
      prompt:'再花 6 元做上门服务吗？',choices:['做','不做'],log
    }
    const {sales,profit,fee,nextCount,next} = shopOrder(index,discount,1-service,drop??0)
    log.push((fee?'上门服务，':'不做服务，')+sales+' × '+kept+' − '+fixed+' − '+fee+' ＝ '+profit+' 元。')
    if (choices.length===2) return {
      story:'本月卖了 '+sales+' 件，净利润 '+profit+' 元。下月照原来的选择，价格和服务都不变，费用照付。',
      prompt:'下个月接到多少订单？',choices:['件数不变','比这月少 4 件'],log
    }
    log.push((drop?'少 4 件，':'件数不变，')+nextCount+' × '+kept+' − '+fixed+' − '+fee+' ＝ '+next+' 元。')
    const rows = ['原价不服务','原价做服务','降价不服务','降价做服务'].map((label,i)=>{
      const bill = shopOrder(index,Math.floor(i/2),i%2,0)
      return [label,bill.sales+' 件',bill.profit+' 元']
    })
    return {
      story:'这个月卖了 '+sales+' 件，利润 '+profit+' 元。下月按新订单算，利润 '+next+' 元。',
      prompt:'把同一家店本月的四种做法并排看。哪次忙得多，却没多赚钱？',choices:[],log,
      table:{head:['本月做法','件数','利润'],rows},
      checks:[
        choice('哪两行能看出，卖得最多的一行没有多赚？',
          ['两行原价','两行降价','两行做服务'],1,'降价后卖 9 件和 11 件，利润相同。多卖 2 件多留 6 元，正好付服务费。'),
        choice('真要照这个例子做，哪件事还得查？',
          ['每月上门能否多卖 2 件','2 件各留 3 元合计是否为 6 元'],0,'多卖 2 件是题里的假设。要看价格一样时，有没有上门服务的实际订单差多少。')
      ],
      help:[{id:'F11',part:3,label:'回看扣开销'},{id:'F11',part:2,label:'回看顾客会不会走'}]
    }
  }
}
