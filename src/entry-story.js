import {amount} from './tasks.js'
import {trialBalance,board,eligibility,dailyMean,twoRates,monthsNeeded} from './entry-math.js'
import {codeTicket} from './entry-visuals.js'

const people = [
  {name:'甲',usual:9,last:29,months:24},
  {name:'乙',usual:51,last:31,months:30}
]
const slips = ['301','920']
const applications = slips.map(board)
const decisions = ['还要等','交给券商核验','直接标成已开通']

/** @param {number} person @param {number} ticket */
export function inspect(person,ticket) {
  const row = people[person]
  const target = applications[ticket]
  const mean = dailyMean(twoRates(19,row.usual,row.last))
  const conditions = eligibility(target,mean,row.months)
  return {...row,...conditions,mean,target,prefix:slips[ticket]}
}

/** @type {import('./story-end.js').StoryModel} */
export const entryStory = {
  title:'替两张申请单找缺项',
  variants:['查甲的申请单','查乙的申请单'],
  steps:4,
  frame(index,path) {
    const account = trialBalance()
    const log = []
    const {name,usual,last,months} = people[index]
    const summary = name+'前 19 个交易日每天 '+usual+' 万元，最后一天 '+last+' 万元，已交易 '+months+' 个月。'
    const applicationsReady = '两人都办好了实名账户和协议，都没有科创板权限，第一次申请。金额都是可计资产。'
    if (!path.length) return {account,log,story:applicationsReady+summary,
      prompt:'先核对哪张票？',choices:slips.map(prefix=>prefix+' 开头')}
    const ticket = path[0]
    const {prefix,target,mean,met,required,assetGap} = inspect(index,ticket)
    const figure = lit=>codeTicket(prefix,lit,null)
    log.push(name+'拿到 '+prefix+' 开头的票。')
    if (path.length===1) return {account,log,story:summary,figure,
      prompt:'按票上的开头，查哪一张申请单？',choices:applications,
      gate:{correct:ticket,message:'再对圈出的前三位。',help:{id:'A1',part:2,label:'回看代码示例'}}}
    log.push(prefix+' 对应'+target+'。')
    if (path.length===2) return {account,log,story:target+'申请单。'+summary,
      prompt:'该看最后一天，还是算前 20 个交易日的日均？',choices:['只看最后一天','算前 20 个交易日的日均']}
    const expression = '（19 × '+usual+' ＋ '+last+'）÷ 20'
    const correction = path[2]===0?'只看最后一天会读到 '+last+' 万元。摊开前面 19 天，再一起算。':'20 天都要算。'
    log.push(correction)
    if (path.length===3) return {account,log,
      story:correction+summary+target+'要求日均至少 '+required+' 万元，交易至少 '+monthsNeeded+' 个月。',
      work:[amount(name+'的日均资产','万元',mean,expression+'，填整数万元。','最后一天只占一格。把前 19 天和最后一天的金额加起来，再除以 20。')],
      checkWork:true,
      prompt:'下一步是还要等、交给券商核验，还是直接标成已开通？',choices:decisions}
    const correct = path[1]===ticket && path[3]===Number(met)
    const next = met?'可以申请，仍需核验':'日均还差 '+assetGap+' 万元，还要等'
    const problem = path[3]===2?'还没有确认回执，新开权限 0 项。':met?'两项都已达到，可以交给券商核验。':'看日均一行，还差 '+assetGap+' 万元。'
    log.push(expression+' ＝ '+mean+' 万元。你选了「'+decisions[path[3]]+'」。')
    return {account,log,story:'你查的是'+target+'，日均 '+mean+' 万元，交易经验 '+months+' 个月。'+next+'。这次没有开通任何新权限。',
      prompt:correct?'核对通过。票、日均和下一步都对得上。':problem+'回到上一步再选。',
      routePassed:correct,choices:[],
      table:{head:['核对项','申请单','至少要'],rows:[
        ['日均',mean+' 万元',required+' 万元'],['交易经验',months+' 个月',monthsNeeded+' 个月']
      ]}}
  }
}
