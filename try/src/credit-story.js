import {amount,choice} from './tasks.js'
import {money,whole} from './numbers.js'
import {creditCase,deposits} from './credit-math.js'
import {creditCollateral,creditBalance} from './credit-visuals.js'

const help=(part,label)=>({id:'A33',part,label})
const yuan=n=>money(n)+' 元'
const movement=deposits.map(n=>n?'补 '+n+' 元':'先不补')
const lines=[140,150]
const outcome=['明早仍持有','按约卖完']

/** 预测不能改写合同或真实回单。最后的两道辨认题只用本组资料。
 * @type {import('./story-end.js').StoryModel} */
export const creditStory={
  title:'把刚补进去的钱也算成赚的吗？',steps:4,chooseAtStart:true,variants:['甲组','乙组'],
  frame(group,path) {
    const [contract,deposit,prediction]=path
    const log=[]
    if(!path.length) return {log,story:'模拟合同。800 股收在 7.60 元，账户现金为零，欠本金 4,000 元。每天计息 0.40 元。账户外另有 650 元。',
      prompt:'第 1 天晚上首次检查。约定低于多少通知？',choices:['低于 140%','低于 150%'],
      highlight:'收到通知，次日收盘前补到比通知线高 10 个百分点。两组都算一次。'}
    const floor=lines[contract]
    const {closes,open,alert,assets,dueDebt,lastDebt,required,deposited,sold,price,shares,net,outside,total}=creditCase(group,floor,deposit??0)
    const target=floor+10
    log.push('低于 '+floor+'% 通知，通知后要补到 '+target+'%。')
    if (path.length===1) return {log,story:'第 1 天收 6.90 元，比例 '+money(alert.ratio)+'%，收到通知。第 2 天到期，收 '+yuan(closes[2])+'。本息又多了一天。',
      figure:()=>creditCollateral({ratio:assets/dueDebt*100,floor,target,notified:true,assets,debt:dueDebt,shortfall:required,deadline:'第 2 天收盘前'}),
      prompt:'外面只有 650 元。这次挪多少进账户？',choices:movement}
    log.push(movement[deposit]+'。截止时需要 '+yuan(required)+'。')
    if (path.length===2) return {log,story:'达到 '+target+'% 要补 '+yuan(required)+'。你选了“'+movement[deposit]+'”。没补足就按约在明天开盘全卖。',
      figure:()=>creditCollateral({ratio:(assets+deposited)/dueDebt*100,floor,target,notified:true,funding:deposited,
        shortfall:Math.max(0,Math.round(100*(required-deposited)))/100}),
      prompt:'第 3 天开盘会发生什么？',choices:outcome}
    const action=sold?'开盘 '+yuan(open)+'卖完 800 股。':'仍持有 800 股，收 '+yuan(closes[3])+'。'
    const verdict=deposited>=required?'已达到目标。':'还没补到目标。'
    log.push(action+'本息 '+yuan(lastDebt)+'。')
    const figure=()=>creditBalance({equity:net,outside,shares})
    if(path.length===3) return {log,story:'第 3 天，'+action+'扣掉三天本息 '+yuan(lastDebt)+'。',figure,
      response:{ok:prediction===Number(sold),text:verdict+'合同照常执行。'},prompt:'自己的钱还有多少，该算哪几笔？',
      choices:['只看账户','加上外面没补进去的'],
      gate:{correct:1,message:'外面还剩 '+whole(outside)+' 元。'+(outside?'只看账户就漏了这笔钱。':'这次全补进去了，外面这栏也要记 0 元。'),help:help(1,'回看自己的钱')}}
    log.push('账户净额和外面剩下的钱一起算。')
    const summary='账户里 '+yuan(net)+'，账户外 '+yuan(outside)+'，合计 '+yuan(total)+'。还持有 '+shares+' 股。'
    const distinguish=group?
      choice('乙组 150% 线，要补 641.28 元。哪条路保住了股，合计却更少？',['补 500 元','补 650 元'],1,
        '补 650 元仍持有，收在 7 元。补 500 元就按 7.50 元卖出。前者总额反而少 400 元。'):
      choice('甲组 150% 线，要补 401.28 元。哪条路没保住股票？',['补 250 元','补 500 元'],0,
        '补入 250 元还差 151.28 元。股票卖了，这笔现金仍在账户里。')
    return {log,story:action+'第 3 天本息 '+yuan(lastDebt)+'。',figure,choices:[],
      prompt:'补进账户的是原来的钱。按这份回单核算。',
      checks:[
        amount('自己的钱合计','元',total,'账户净额加上账户外剩下的钱，保留到分。',
          yuan(price)+'乘 800，减本息，再加原来的 650 元。'+summary),
        distinguish
      ],help:[help(3,'回看两条线'),help(4,'回看成交')],
      findings:[summary],passedText:'已核对这份回单。甲、乙都要走完。',alternative:{
        label:'补进去的还能随时拿走吗？',text:'沪市要超过 300% 才能提，提完也不能低于 300%。'}}
  }
}
