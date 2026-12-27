import {choice} from './tasks.js'

const repairBills = [
  {start:120,due:40,fall:20},
  {start:200,due:120,fall:40}
]

/** 从同一组数分别算出周日总额、周一现金和实际能否付款。 */
export function repairLedger(index,half,diverse,hold) {
  const {start,due,fall} = repairBills[index]
  const reserve = half ? due/2 : due
  const budget = start-reserve
  const shares = budget/10
  const price = 10 - 10*fall/100*(diverse ? .5 : 1)
  const fund = price*shares
  const sunday = reserve+fund
  const cash = hold ? reserve : sunday
  const short = Math.max(0,due-cash)
  const left = sunday-(short ? 0 : due)
  return {start,due,fall,reserve,budget,shares,price,fund,sunday,cash,short,left}
}

/** @returns {import('./story-end.js').StoryFrame} */
function repair(index,picks) {
  const [half,diverse,hold] = picks
  const {start,due,fall,reserve,budget,shares,price,fund,sunday,cash,short,left} =
    repairLedger(index,half,diverse,hold)
  const log = []
  if (!picks.length) return {
    story:'手里有 '+start+' 元，周一要付 '+due+' 元修理费。周日还能把基金卖成现金，周一早晨来不及卖。买卖不收费。',
    prompt:'周一要交修理费，现在先留多少现金？',
    choices:['留全额 '+due+' 元','只留一半 '+due/2+' 元'],log,account:{start,now:start}
  }
  log.push('留了 '+reserve+' 元现金，能用来买基金的有 '+budget+' 元。')
  if (picks.length===1) return {
    story:'你留了 '+reserve+' 元。两只指数基金都卖 10 元一份，手头另外 '+budget+' 元够买 '+shares+' 份。',
    prompt:'剩下的钱全按每份 10 元买，你选哪一种？',
    choices:['全是芯片','一半芯片，一半其他'],log,account:{start,now:start}
  }
  log.push('买了 '+shares+' 份'+(diverse?'半数投芯片':'全投芯片')+'的基金。每份从 10 元跌到 '+price+' 元，合计 '+fund+' 元。')
  if (picks.length===2) return {
    story:'周日，芯片股都跌了 '+fall+'%，其他股票不变。你这只基金每份剩 '+price+' 元。'+
      shares+' × '+price+' ＋ '+reserve+' ＝ '+sunday+' 元，其中现金 '+reserve+' 元。',
    prompt:'今天还能卖，明早卖不了。手里的份额怎么办？',
    choices:['周日按新价卖光','留到周一'],log,account:{start,now:sunday,note:'周日，含尚未卖出的基金'}
  }
  const payment = short ? '还差 '+short+' 元，先不付款。' : '付完还剩 '+left+' 元。'+
    (hold ? '其中现金 '+(cash-due)+' 元，基金值 '+fund+' 元。' : '全是现金。')
  log.push((hold ? '保留 '+shares+' 份基金' : '全部卖出，收回 '+fund+' 元')+'，手头现金 '+cash+' 元。'+payment)
  return {
    story:'周日合计 '+sunday+' 元，周一能拿来付款的现金有 '+cash+' 元。'+payment,
    prompt:'比较同一笔钱的两种走法。',choices:[],log,
    account:{start,now:left,note:short ? '钱不够，未扣款' : '已付修理费，含未卖出的基金'},
    checks:[
      choice('如果只留一半现金，其他条件相同。两条路周日总额相同，哪条路周一会缺钱？',
        ['周日卖光','留到周一','两条都不缺'],1,'卖光就能把基金换成现金。留着基金，周一只能拿出 '+due/2+' 元，还差 '+due/2+' 元。'),
      choice('投进去的钱相同，哪一只更受这次芯片下跌影响？',
        ['全是芯片','一半芯片','一样'],0,'全是芯片，每份少 '+(fall/10)+' 元。只有一半投芯片，每份少 '+(fall/20)+' 元。')
    ]
  }
}

/** @type {import('./story-end.js').StoryModel} */
export const repairStory = {title:'周一交修理费',variants:['甲组 · 120 元','乙组 · 200 元'],steps:3,frame:repair}
