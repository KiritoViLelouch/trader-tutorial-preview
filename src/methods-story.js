import {accountPath,netSummary} from './method-math.js'
import {compliance,worstCase,readCount} from './readiness.js'
import {money} from './numbers.js'
import {amount,feedback} from './tasks.js'

const journals = [
  {name:'甲',old:[6,6,-2,2],fresh:[3,3,3,-5],actions:['照做','破例','破例','照做'],reserved:20},
  {name:'乙',old:[4,4,4,4],fresh:[-2,6,6,6],actions:['照做','照做','照做','照做'],reserved:0}
]

const decisions = [
  {prompt:'先核对哪份日记？',choices:['用来挑方法的旧段','没参与挑选的新段']},
  {prompt:'先看宣传数字还是把费用也扣了？',choices:['先看宣传数字','把费用也扣了']},
  {prompt:'把哪条结论写进日记？',choices:['靠旧冠军就能下结论','这四笔只说明本段结果']},
  {prompt:'接下来怎么安排？',choices:['继续模拟','暂不交易','试算第一笔']}
]
const signed = n=>money(n,0,true)

/** 每次从原始日记重算。图、日记和验算共用同一份净额。
 * @param {number} index @param {number} period */
export function journalReport(index,period) {
  const {name,old,fresh,actions,reserved} = journals[index]
  const raw = period===0 ? old : fresh
  const fee = 2
  const net = raw.map(n=>n-fee)
  const path = accountPath(100,net)
  const followed = actions.filter(a=>a==='照做').length
  const trial = worstCase(1,20,reserved,12)
  return {label:name+(period===0?'旧段':'新段'),fee,raw,net,
    before:netSummary(raw),after:netSummary(net),path,
    drop:Number((path.maxDrop*100).toFixed(2)),actions,followed,
    rate:compliance(actions.length,followed)*100,trial}
}

/** @typedef {ReturnType<typeof journalReport>} Report */
/** @param {Report} report @param {number} column */
export function meanTask(report,column,original=false) {
  const selected = column===0 ? report.before : report.after
  return amount((column===0?'宣传数字':'扣费以后')+'，平均每笔多少？','元',selected.average,
    original?'把这一列相加，除以 4。填整数，亏损填负数。':'把这一行的四笔相加，除以 4。填整数，亏损填负数。',
    (original?'这列':'这一行')+(column===0?'还没扣费。':'已经扣过费，不要再扣。')+
    '合计 '+signed(selected.net)+' 元，除以 4 得 '+signed(selected.average)+' 元。')
}

/** 甲旧段有并列的低点。单调上升时只能选“没有回撤”。
 * @param {Report} report @param {number} picked */
export function deepest({path},picked) {
  if (!path.maxDrop) return picked===0
  return picked>0 && path.drops[picked]===path.maxDrop
}

/** 起点也可能是高点。必须有更晚的一笔从这里跌出了最大回撤。
 * @param {Report} report @param {number} index */
export function rightPeak({path},index) {
  return path.maxDrop>0 && path.drops.some((drop,i)=>i>index &&
    drop===path.maxDrop && path.peaks[i]===path.balances[index])
}

/** @param {Report} report */
export function trialGaps(report) {
  const gaps = []
  if (report.after.average<0) gaps.push('扣费后平均每笔亏 '+Math.abs(report.after.average)+' 元。')
  if (report.followed*2<=report.actions.length)
    gaps.push('四次决定中照做 '+report.followed+' 次，执行率 '+report.rate+'%，没有超过一半。')
  if (!report.trial.within) gaps.push('这笔钱已预留，可用资金还缺 '+report.trial.short+' 元。')
  return gaps
}

export const chooseReason = ['要再检验什么','为什么先停','还要核对什么证据']
export const biasWarning = '旧冠军是看过一批结果才挑出来的。其他尝试也要记下，固定规则后用没参与挑选的记录再查。'

/** @param {Report} report */
export function netTask(report) {
  return amount('净平均每笔','元',report.after.average,
    '净合计 ÷ 4，亏损填负数。',
    '用扣完费的 '+signed(report.after.net)+' 元除以 4。已扣费用不再扣。')
}

/** @typedef {{mean:string,drop:string,followed:string,rate:string,budget:string,reason:string,stop:string,
 *   selfChecked?:boolean,confirmed?:boolean}} Worksheet */
/** @param {Report} report @param {number[]} choices @param {Worksheet} fields */
export function numberIssue(report,choices,fields) {
  if (choices[2]!==1) return biasWarning
  const mean = feedback(netTask(report),fields.mean)
  if (!mean.ok) return '净平均每笔，'+mean.text
  const drop = feedback(amount('最大回撤','%',report.drop,'',report.drop===0 ?
    '每笔都有新高，没有从高处掉下来。':'从 '+report.path.high+' 元落到 '+report.path.low+' 元，用相差的金额除以 '+report.path.high+' 元。'),fields.drop)
  if (!drop.ok) return '最大回撤，'+drop.text
  if (readCount(fields.followed)!==report.followed) return '重数日记里的“照做”，别把破例也算进去。'
  if (readCount(fields.rate)!==report.rate) return '执行率用照做次数除以全部 4 次，再乘 100%。'
  const budget = readCount(fields.budget)
  if (budget!==0) {
    if (choices[3]!==2) return '继续模拟或暂不交易，金额填 0 元。'
    if (budget!==report.trial.cost) return '试算只看 1 股，10 元加 1 元费用，也可填 0 元。'
    const gaps = trialGaps(report)
    if (gaps.length) return gaps.join('')+'这道题的试算金额填 0 元。'
  }
  return ''
}

/** 只查是否写了文字和本人是否确认，不代读者判断内容。
 * @param {Worksheet} fields @param {number[]} choices */
export function textIssue(fields,choices) {
  if (!/\p{L}/u.test(fields.reason)) return '请用文字写下'+chooseReason[choices[3]]+'。'
  if (!/\p{L}/u.test(fields.stop)) return '请写下事先必须记录的一项，例如退出条件。'
  return fields.selfChecked===true ? '' : '请对照两项检查自己的文字，再勾选确认。'
}

/** @param {Report} report @param {number[]} choices @param {Worksheet} fields */
export function sheetIssue(report,choices,fields) {
  return numberIssue(report,choices,fields) || textIssue(fields,choices)
}

/** @returns {import('./story-end.js').StoryModel} */
function previousReport(original) {
  return {
    title:'一张能不能采用的成绩单',variants:['甲','乙'],steps:4,
    frame(index,choices) {
      const log = choices.map((pick,i)=>decisions[i].choices[pick])
      const decision = decisions[choices.length]
      const {name} = journals[index]
      const [period,,claim,action] = choices
      const report = journalReport(index,period)
      const {label,after,trial} = report
      let story = name+'组。有人从多种办法里挑出旧段最好的一条，宣传时没列费用。每段从 100 元开始，中途不存取钱。'
      if (choices.length===1) story = label+'有四次独立买卖。每笔来回共付 2 元。'
      if (choices.length===2) story = label+'，每笔费用只扣一次。先把这'+(original?'一列':'一行')+'摊开，再沿净额画余额线。'
      if (choices.length>=3) {
        const fresh = journalReport(index,1)
        const comparison = period===0 ? '再揭开新段，四笔净额为 '+fresh.net.map(signed).join('、')+' 元，合计 '+signed(fresh.after.net)+' 元。' : ''
        log[2] = label+'净合计 '+signed(after.net)+' 元。'+log[2]
        story = (claim===0?biasWarning:log[2]+'。')+comparison+
          (index===1 && !period?'两段合计一样，也没有证明以后有效。':'')
      }
      if (choices.length===4 && original) {
        const test = trial.short ? '20 元全是下月要用的钱，可用资金还缺 '+trial.short+' 元。' :
          '有闲钱 20 元，能承受全失 12 元。试算 '+trial.cost+' 元在这两个数以内。'
        story = log[3]+'。'+(action===2?'先试 1 股，10 元加 1 元买入费。'+test:'第一笔设为 0 元。')+
          '没有发生交易。执行率不能替代新段证据。'
      } else if (choices.length===4) {
        const gaps = trialGaps(report)
        const test = gaps.length?gaps.join('')+'这道题填 0 元。':
          '有闲钱 20 元，能承受全失 12 元。可以试算 '+trial.cost+' 元，也可以填 0 元。'
        story = log[3]+'。'+(action===2?'用虚构例子试算 1 股，10 元加 1 元买入费。'+test:'例题金额填 0 元。')+
          '没有发生交易。执行率也要和新段记录一起看。'
      }
      return {story,prompt:decision?.prompt ?? '补完日记，再核对这条路。',choices:decision?.choices ?? [],log}
    }
  }
}

export const originalReport = previousReport(true)
export const reportStory = previousReport(false)
