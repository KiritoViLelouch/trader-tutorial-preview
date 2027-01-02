import {money} from './numbers.js'
import {legacyMoneyText,realMoneyVersion} from './real-money.js'

/** 决策单用九行原话保存。不同市场只复用适用的文字，不在两个账户之间换算或转钱。
 * @typedef {{market:'A'|'U',version:number,signedAt:string,reason:string,lines:string[]}} Sheet
 * @typedef {{total:number,followed:number,rate:number|null,drawdown:number,exceptions:string[]}} Stats
 * @typedef {{usage:string,free:number,loss:number,choice:string,budget:number,living?:boolean,impact:string,stop:string,date:string}} Closing
 * @typedef {{sheet:Sheet,stats:Stats,closing:Closing,round:number,signedAt:string,text:string,simulationText?:string,realMoneyVersion?:number}} Certificate
 */

export const purposes=['用钱期限','能承受的损失','对象与依据','准备怎么做','什么时候认错','一起下跌的影响','没买的钱','复查时间','停止新买的条件']

/** @returns {string[]} */
export const blankSheet=()=>purposes.map(()=>'')

/** 每版复制文本，后续修改草稿不影响已签的那一版。
 * @param {'A'|'U'} market @param {number} version @param {string[]} lines @param {string} reason
 * @returns {Sheet} */
export function sealSheet(market,version,lines,reason) {
  if(lines.length!==purposes.length||!reason.trim()) throw Error('请说明为什么要留这份记录。')
  return {market,version,lines:lines.slice(),reason:reason.trim(),signedAt:new Date().toISOString()}
}

/** 按每日收盘净值算，第一项是初始现金。整段结束才取两位小数。 */
export function drawdown(values) {
  let peak=0
  let worst=0
  for(const n of values){
    const cents=Math.round(n*100)
    peak=Math.max(peak,cents)
    if(peak>0) worst=Math.max(worst,(peak-cents)/peak)
  }
  return Math.round(worst*10000)/100
}

export function rateOf(followed,total) {
  if(!Number.isInteger(followed)||!Number.isInteger(total)||total<=0||followed<0||followed>total) return null
  return Math.round(10000*followed/total)/100
}

export function validDay(text) {
  if(!/^\d{4}-\d\d-\d\d$/.test(text)) return false
  const date=new Date(text+'T00:00:00Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===text
}

/** 复查日是读者本地的日历日。签署时间仍用原来的时间戳。 */
export function localDay(now=new Date()) {
  const two=n=>String(n).padStart(2,'0')
  return now.getFullYear()+'-'+two(now.getMonth()+1)+'-'+two(now.getDate())
}

// 两地共用这句选项。旧草稿只存原句，不能把别的手写理由猜成这项。
export const sparePurposeHint='如果这笔钱确实是闲钱，请换个写法，只写它自己的用途。'
export const livingImpact='如果这笔钱全部失去，我得缩减生活开支。'

/** 生活与应急款必须预留。看用途本身，不能靠换一个开关解除。 */
export function reservePurpose(text) {
  const purpose=text.normalize('NFKC').replace(/[\s\p{Cf}]+/gu,'')
  return /(?:生活|日常)(?:[费費]|[开開][支销銷]|支出|成本|花[费費销銷]|所需|用度)/u.test(purpose)||
    /房租|伙食[费費]|水[电電][费費]|[应應]急|救急|[紧緊]急(?:[预預][备備]|[备備]用|[资資]金)/u.test(purpose)||
    /living(costs?|expenses?)|costofliving|emergency/iu.test(purpose)
}

/** 仅用于新签，已保存的记录按原日期展示。
 * @param {Closing} closing @param {boolean} [guardBudget] */
export function limitIssue(closing,guardBudget=false) {
  if(![closing.free,closing.loss,closing.budget].every(n=>Number.isFinite(n)&&n>=0&&
    Number.isSafeInteger(Math.round(n*100))&&Math.abs(n*100-Math.round(n*100))<1e-6)) return '金额请填非负数，最多到分。'
  if(![closing.usage,closing.choice,closing.impact,closing.stop].every(line=>typeof line==='string'&&line.trim())) return '用途、下一步、全部失去的影响和停手条件都要写。'
  if(closing.budget>closing.free) return '拟用金额超过了闲钱。'
  if(closing.budget>closing.loss) return '拟用金额超过能承受的损失。'
  if(closing.budget>0&&(closing.living===true||closing.impact.trim()===livingImpact)) return '全失会影响生活，请先填零。'
  if(guardBudget&&closing.budget>0&&closing.living!==false) return '请先确认全失是否影响生活。会影响就填零元。'
  if(!validDay(closing.date)) return '请写下次复查的实际日期。'
  if(guardBudget&&closing.date<localDay()) return '复查日已过，请填今天或以后的日期。'
  return ''
}

/** 实际日期与当时写的模拟复查日分别保留。没有机会时不生成执行率。
 * @param {Sheet} sheet @param {Stats} stats @param {Closing} closing @param {number} round
 * @returns {Certificate} */
export function conclude(sheet,stats,closing,round) {
  const unit=sheet.market==='U'?' 美元':' 元'
  const name=sheet.market==='U'?'美股':'A 股'
  const amount=value=>money(value)+unit
  const signedAt=new Date().toISOString()
  const simulation=[
    name+'模拟记录 · '+(round===1?'首遍':'重走，第 '+round+' 遍')+' · 决策单第 '+sheet.version+' 版',
    ...purposes.map((name,i)=>(i+1)+'．'+name+'　'+sheet.lines[i]),
    '模拟决定 '+stats.total+' 次，照做 '+stats.followed+' 次。'+(stats.rate===null?'还没有记录。':'执行率 '+money(stats.rate)+'%。'),
    ...stats.exceptions.map(line=>'破例 · '+line),
    '最深收盘回撤 '+money(stats.drawdown)+'%。'
  ]
  const decision=[
    '近期用途 · '+closing.usage,
    '闲钱 '+amount(closing.free)+'，能承受全失 '+amount(closing.loss)+'。',
    '下一步 · '+closing.choice+'，首次拟用 '+amount(closing.budget)+'。',
    ...(closing.living===undefined?[]:[closing.living?'原拟金额全失会影响生活，本次已归零。':'拟用金额全失不会影响下个月的生活。']),
    '全部失去的影响 · '+closing.impact,
    '什么时候停 · '+closing.stop,
    '下次复查 · '+closing.date,
    '只作教学自查，不构成投资建议。'
  ]
  const text=['我的首次拟用金额 · '+name,...decision].join('\n')
  const simulationText=[...simulation,'模拟数据 · 只作练习。'].join('\n')
  return structuredClone({sheet,stats,closing,round,signedAt,text,simulationText,realMoneyVersion})
}

/** @param {Certificate} record */
export function legacyMoney(record) {
  return record.closing.budget>0 && record.realMoneyVersion==null
}

/** 旧美股合单沿用原有切页方式，旧 A 股合单保留原文。
 * @param {Certificate} record */
export function certificateTexts(record) {
  let {text:decision,simulationText:simulation} = record
  if (record.sheet.market==='U'&&!simulation) {
    const split = decision.indexOf('\n近期用途 · ')
    if (split>=0) {
      simulation = decision.slice(0,split)+'\n模拟数据 · 只作练习。'
      decision = '我的首次拟用金额 · 美股'+decision.slice(split)
    }
  }
  if (legacyMoney(record)) decision=legacyMoneyText+'\n'+decision
  return {decision,simulation}
}

/** @param {Certificate} record */
export function certificateTitle(record) {
  return (record.sheet.market==='A'?'A 股':'美股')+' · 第 '+record.round+' 遍 · '+record.closing.date+' 复查'
}

/** 只分段展示原文。课内所有折叠栏互斥，模拟计划和个人决定在同一栏中切换。
 * @param {Certificate} record */
export function certificateSections(record) {
  const {decision,simulation}=certificateTexts(record)
  /** @type {{title:string,text:string}[]} */
  const sections=[]
  /** @param {string} label @param {string[]} lines */
  function add(label,lines) {
    /** @type {string[][]} */
    const groups=[]
    /** @type {string[]} */
    let group=[]
    for(const line of lines) {
      // 正常的一行保留完整。自填长文单独分页，不丢字。
      for(const part of line.match(/.{1,80}/gsu)??['']) {
        if (group.length && (group.length===3||group.join('\n').length+part.length>80)) {
          groups.push(group)
          group=[]
        }
        group.push(part)
      }
    }
    if (group.length) groups.push(group)
    groups.forEach((rows,i)=>{
      const title=label+(groups.length>1?'（'+(i+1)+'/'+groups.length+'）':'')
      sections.push({title,text:rows.join('\n')})
    })
  }
  const lines=decision.split('\n')
  const use=lines.findIndex(line=>line.startsWith('近期用途 · '))
  if (record.sheet.market==='A'&&!simulation&&use>0) add('模拟计划与执行记录',lines.splice(0,use))
  add(use<0?'十天记录':'个人决定与复查',lines)
  if (simulation) add('模拟计划与执行记录',simulation.split('\n'))
  return sections
}
