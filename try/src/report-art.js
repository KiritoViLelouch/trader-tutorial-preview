import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {reportNumbers} from './method-math.js'
import {simulatedReply,reportGap} from './methods.js'

/** @typedef {{step:number,topic:boolean,unit:boolean,marked:string,previous:number|null,broken:boolean}} Audit */
const ask = '请列出原文的位置、年份、单位和算式，缺哪项就写缺哪项'

/** @param {Audit} s */
function original(s) {
  const table = el('table','report-original')
  table.append(el('caption','','模拟年报 · 单位千元'))
  const head = table.createTHead().insertRow()
  for (const title of ['项目','本年','上年']) head.append(el('th','',title))
  const body = table.createTBody()
  for (const [label,current,old] of [['销售','120','100'],['净利润','6','缺少']]) {
    const line = body.insertRow()
    const name = el('th','',label)
    name.scope = 'row'
    line.append(name,el('td','',current),el('td','',old))
    if (s.marked==='赚' && label==='净利润' || s.marked==='利润增长' && label==='销售') {
      line.className = 'report-match'
    }
  }
  if (s.marked==='万元') table.caption.className = 'report-match'
  return table
}

/** @type {import('./story.js').Lab} */
export function compareReport(state,save) {
  /** @type {Audit} */
  const start = {step:0,topic:false,unit:false,marked:'',previous:null,broken:false}
  return experiment(state,save,start,reportGap,(s,change)=>{
    const {step,topic,unit,marked,previous,broken} = s
    const report = reportNumbers(previous,!broken)
    const link = action('link',broken?'重新打开原文':'链接打不开',()=>change({broken:!broken}))
    if (!report) return {items:[row(link)],result:'先把这条放在待核实里。打不开原文，不能用回答补表。'}
    const table = original(s)
    if (!step) return {items:[table,row(action('request',ask,()=>change({step:1}),true)),row(link)],
      result:'模拟回答说「今年赚 120 万元，利润增长 20%」。先找原表。'}
    const messages = el('div','report-messages')
    const claim = el('div','report-claim')
    function token(label,active,apply) {
      const item = action('word-'+label,label,apply)
      item.setAttribute('aria-pressed',String(active))
      return item
    }
    claim.append(el('strong','','原回答'), '今年',token('赚',topic,()=>change({topic:true,marked:'赚'})),
      '120',token('万元',unit,()=>change({unit:true,marked:'万元'})),'，')
    if (topic && unit) claim.append(token('利润增长',step>=2,()=>change({step:Math.max(2,step),marked:'利润增长'})))
    else claim.append('利润增长')
    claim.append('20%。')
    const reply = el('div','report-reply')
    reply.append(el('strong','','追问后的模拟回答'),simulatedReply.slice(0,step).join(''))
    messages.append(claim,reply)
    const items = [table,messages]
    if (step===1) {
      const tip = marked==='赚'?'“赚”要找本年净利润 6，120 是本年销售。':
        marked==='万元'?'表头写千元。1 千元＝1,000 元，120 千元是 120,000 元。':'先点原回答里说赚了什么、用什么单位的两个词。'
      return {items:[...items,row(link)],result:tip+(topic&&unit?'再点「利润增长」。':'')}
    }
    const {profit,sales,salesGrowth,profitGrowth,margin} = report
    const salesFormula = '销售（120 − 100）÷ 100 ＝ '+salesGrowth*100+'%。'
    if (step===2) return {items:[...items,row(link,action('profits','核对净利润',()=>change({step:3,marked:'赚'}),true))],
      formula:salesFormula,result:'今年销售 '+money(sales,0)+' 元，上年 '+money(report.previousSales,0)+' 元。两列都有，算出的是销售的变化。'}
    if (previous==null) items.push(row(link,action('page','揭开附页',()=>change({previous:5}),true)))
    else items.push(el('p','note','模拟附页 · 上年净利润 '+previous+' 千元'),
      switches('替换附页',[5,8,0],previous,value=>change({previous:value}),n=>n+' 千元'),
      row(link,action('close-page','收起附页',()=>change({previous:null}))))
    const changeText = previous==null?'缺少上年利润，没法算利润增幅':
      previous===0?'利润多了 6,000 元，不能用零作分母':'按附页，利润变化为 '+money(profitGrowth*100,0,true)+'%'
    const formula = salesFormula+'净利率 6 ÷ 120 ＝ '+margin*100+'%。'+
      (previous>0?'利润变化（6 − '+previous+'）÷ '+previous+' ＝ '+money(profitGrowth*100,0,true)+'%。':'')
    return {items,formula,result:'原文支持今年销售增长 20%，今年赚了 '+money(profit,0)+' 元。'+changeText+'。'}
  },s=>s.step===3 && s.previous!=null && !s.broken)
}
