import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {creditCase,deposits} from './credit-math.js'
import {creditFacts,creditBalance} from './credit-visuals.js'

const help=(part,label)=>({id:'A33',part,label})
const yuan=n=>money(n)+' 元'
const movement=deposits.map(n=>n?'补 '+n+' 元':'先不补')
const lines=[140,150]
const outcome=['明早仍持有','按约卖完']

// 旧版选完补款就已经看过收盘价。只为这些记录补入揭价步骤，保留原核对记录。
/** @param {import('./story-end.js').StoryState & {creditStages?:boolean}} state */
export function prepareCreditStory(state) {
  if (state.creditStages) return
  state.creditStages=true
  const afterClose=key=>{
    const parts=key.split('/')
    parts.splice(3,0,'0')
    return parts.join('/')
  }
  if (Array.isArray(state.choices)&&state.choices.length>=2) {
    state.choices.splice(2,0,0)
    const originals=state.originals??={}
    originals['A33-old/'+(state.variantIndex??0)]=state.choices.slice(0,2).join('/')
  }
  if (state.correction?.key?.split('/').length===4) state.correction.key=afterClose(state.correction.key)
  for (const [key,entry] of Object.entries(state.reviews??{})) {
    if (/^[01]\/[01]\/[0-3]\/[01]\/[01]$/.test(key)) state.reviews[afterClose(key)]??=structuredClone(entry)
  }
}

/** 预测不能改写合同或真实回单。最后的两道辨认题只用本组资料。
 * @type {import('./story-end.js').StoryModel} */
export const creditStory={
  title:'把刚补进去的钱也算成赚的吗？',steps:5,chooseAtStart:true,variants:['甲组','乙组'],
  frame(group,path,_initial,originals) {
    const [contract,deposit,,prediction]=path
    const key='A33-deposit/'+group
    const first=originals?.[key]
    const old=originals?.['A33-old/'+group]===path.slice(0,2).join('/')
    const log=[]
    if (!path.length) return {log,
      story:'模拟合同。800 股收在 7.60 元，账户现金为零，欠本金 4,000 元。每天计息 0.40 元。账户外另有 650 元。忽略交易费用。',
      prompt:'第 1 天晚上首次检查。约定低于多少通知？',choices:['低于 140%','低于 150%'],
      highlight:'第 2 天收盘前补到比通知线高 10 个百分点。没补足，第 3 天开盘全卖。两组都算一次。'}
    const floor=lines[contract]
    const {closes,open,alert,dueDebt,lastDebt,estimate,estimated,estimatedAssets,required,gap,
      deposited,sold,price,shares,net,outside,total}=creditCase(group,floor,deposit??0)
    const target=floor+10
    const outsideLabel=money(outside,Number.isInteger(outside)?0:2)+' 元'
    log.push('低于 '+floor+'% 通知，通知后补到 '+target+'%。')
    if (path.length===1) return {log,
      story:(first?'复查。本组首次补款已留档。':'')+'第 1 天收 6.90 元，比例 '+money(alert.ratio)+'%，收到通知。第 2 天 14:50 估价 '+yuan(estimate)+'。',
      figure:()=>creditFacts({fields:[
        {label:'按估价能抵',value:yuan(estimatedAssets)},
        {label:'到期本息',value:yuan(dueDebt)},
        {label:'补款目标',value:target+'%'},
        {label:'按估价需补',value:yuan(estimated),kind:'requirement'}
      ]}),
      prompt:'外面有 650 元。收盘前补多少？按收盘价核对，没补足明早全卖。',
      choices:estimated>0?[...movement,'按估价补足 '+yuan(estimated)]:movement}

    const paid=deposited>0?'补 '+yuan(deposited):'不补款'
    const pin={key,line:floor+'% 通知线，'+paid+'。'}
    const reviewPin=first===undefined?undefined:pin
    const archived=old&&!first&&path.length>2
    const review=archived?'旧版回单。':first!==undefined&&first!==pin.line?'复查。':''
    const transfer=deposited>0?'已到账 '+yuan(deposited):'不补款'
    log.push(archived?'旧版看过收盘后选了'+paid+'。':'14:50 估价 '+yuan(estimate)+'。锁定'+paid+'。')
    if (path.length===2) return {log,pin,
      story:review+'补款已锁定。第 2 天收盘价还没揭开。',
      figure:()=>creditFacts({fields:[
        {label:'补款回单',value:transfer,kind:'own'},
        {label:'账户外余钱',value:outsideLabel,kind:'own'}
      ]}),
      prompt:'合同到期，该按哪一个价复核？',choices:['揭开第 2 天收盘','就按 14:50 估价结算'],
      gate:{correct:0,message:'估价只用来定补款，能否留仓要按合同看收盘价。金额已经锁定。',help:help(4,'回看合同期限')}}

    const settlement=gap>0?'还差 '+yuan(gap)+'。':'已补到目标。'
    const close='第 2 天收 '+yuan(closes[2])+'。'+settlement
    log.push(close)
    if (path.length===3) return {log,pin:reviewPin,
      story:review+close,
      figure:()=>creditFacts({fields:[
        {label:'收盘时需补',value:yuan(required),kind:'requirement'},
        {label:'补款回单',value:transfer,kind:'own'}
      ]}),
      prompt:'按合同，第 3 天开盘会怎样？',choices:outcome}

    const action=sold?'开盘 '+yuan(open)+'卖完 800 股。':'仍持有 800 股，收 '+yuan(closes[3])+'。'
    const verdict=gap>0?'还没补到目标。':'已达到目标。'
    log.push(action+'本息 '+yuan(lastDebt)+'。')
    const figure=()=>creditBalance({equity:net,outside,shares})
    if (path.length===4) return {log,pin:reviewPin,
      story:review+'第 3 天，'+action+'扣掉三天本息 '+yuan(lastDebt)+'。',figure,
      response:{ok:prediction===Number(sold),text:verdict+'合同照常执行。'},
      prompt:'自己的钱还有多少，该算哪几笔？',choices:['只看账户','加上外面没补进去的'],
      gate:{correct:1,message:'外面还剩 '+outsideLabel+'。'+(outside?'只看账户就漏了这笔钱。':'这次全补进去了，外面这栏也要记 0 元。'),help:help(1,'回看自己的钱')}}
    log.push('账户净额和外面剩下的钱一起算。')
    const summary='账户里 '+yuan(net)+'，账户外 '+yuan(outside)+'，合计 '+yuan(total)+'。还持有 '+shares+' 股。'
    const distinguish=group?
      choice('乙组 150% 线，要补 641.28 元。哪条路保住了股，合计却更少？',['补 500 元','补 650 元'],1,
        '补 650 元仍持有，收在 7 元。补 500 元就按 7.50 元卖出。前者总额反而少 400 元。'):
      choice('甲组 150% 线，要补 401.28 元。哪条路没保住股票？',['补 250 元','补 500 元'],0,
        '补入 250 元还差 151.28 元。股票卖了，这笔现金仍在账户里。')
    return {log,pin:reviewPin,story:review+action+'第 3 天本息 '+yuan(lastDebt)+'。',figure,choices:[],
      prompt:'补进账户的是原来的钱。按这份回单核算。',
      checks:[
        amount('自己的钱合计','元',total,'账户净额加上账户外剩下的钱，保留到分。',
          yuan(price)+'乘 800，减本息，再加原来的 650 元。'+summary),
        distinguish
      ],help:[help(3,'回看两条线'),help(4,'回看成交')],
      findings:[summary],passedText:'已核对这份回单。甲、乙都要走完。',alternative:{
        label:'补进去的还能随时拿走吗？',text:sold?
          '这次卖完已还清，不算担保比例。先对清偿回单，再查交收和可取余额。':
          '仍有债。沪市提取现金或可充抵保证金的证券，只用现金与信用账户证券市值之和除以债务。提取前要超过 300%，提后不能低于 300%。只能动用保证金可用余额。另查合同和交易所特别规定。'}}
  }
}
