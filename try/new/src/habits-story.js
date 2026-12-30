import {el} from './dom.js'
import {money} from './numbers.js'

const cases = [
  {name:'甲',cash:40,price:10,proof:false,news:'签收',end:14},
  {name:'乙',cash:50,price:12,proof:true,news:'退款',end:9}
]
const choices = [['查出处','只看转发'],['照计划处理','直接买两股'],
  ['按当时的证据','把收盘后公布的真相也写进中午'],['是','否']]

/** 同样的成交按决定时的证据核对。把晚间资料写错栏不会改变中午的成交。 */
export function noonRecord(index,check,direct) {
  const {cash,price,proof,end} = cases[index]
  const verified = check && proof
  const shares = direct || verified ? 2 : 0
  const left = cash-shares*price
  const total = left+shares*end
  return {verified,shares,left,total,net:total-cash,followed:shares===(verified?2:0)}
}

/** @type {import('./story-end.js').StoryModel} */
export const noonStory = {
  title:'周一中午那张图',variants:['甲的记录','乙的记录'],steps:4,
  frame(index,path) {
    const {name,cash,price,news,end} = cases[index]
    const plan = '有可核实的签收记录才按不超过 '+price+' 元买 2 股。条件满足又有卖家就照做。'
    const initial = name+'有 '+cash+' 元，现价 '+price+' 元。计划写着，'+plan+'只有这一次机会，有人愿卖，不计费。'
    const log = []
    if (!path.length) return {story:initial,prompt:'先查出处还是只看转发？',choices:choices[0],log}
    const checked = path[0]===0
    const result = noonRecord(index,checked,path[1]===1)
    const proof = !checked?'8 条转发同源，未核实':result.verified?'查到真实签收记录':'查到公告说谈过，没查到签收记录'
    log.push(choices[0][path[0]]+'。'+proof+'。')
    if (path.length===1) return {story:'中午，'+proof+'。'+plan+'现在有人按 '+price+' 元卖。',
      prompt:'要按计划处理，还是不管证据都先买两股？',choices:choices[1],log}
    const {shares,left,total,net,followed} = result
    const action = shares?'按 '+price+' 元买了 2 股，余现 '+left+' 元':'没有买，保留现金 '+left+' 元'
    log.push(choices[1][path[1]]+'。'+action+'。')
    const noon = '中午，'+proof+'。'+action+'。'
    if (path.length===2) return {story:noon+'收盘后还有一条新消息。',prompt:'这笔决定怎么记？',choices:choices[2],log}
    const placed = path[2]===0
    const record = placed?'晚间消息只放在复盘栏。':'你想补进中午的资料来得更晚，已移到复盘栏。'
    log.push(choices[2][path[2]]+'。'+record)
    if (path.length===3) return {story:noon+record+'只对照中午的计划，'+plan,
      prompt:'这次照做了吗？',choices:choices[3],log}
    const correct = (path[3]===0)===followed
    const reason = result.verified?'有签收证据，现价在上限内，按要求买了 2 股。':
      shares?'没有核实签收就买了，偏离计划。':'没核实签收就不买，照做了。'
    log.push('你选「'+choices[3][path[3]]+'」。'+reason)
    const late = '收盘后看到'+news+'消息。末价 '+end+' 元，'+left+' ＋ '+shares+' × '+end+
      ' ＝ '+total+' 元，账面盈亏 '+money(net,0,true)+' 元。'
    const summary = placed && correct?'记录和执行判断都对上了。':
      (!placed?'晚间资料要另放。':'')+(!correct?'把执行判断改成「'+(followed?'是':'否')+'」。':'')
    return {
      story:noon+reason,
      figure:()=>{
        const newsPanel = el('details','noon-later')
        newsPanel.open = correct
        newsPanel.append(el('summary','','再看晚间复盘'),el('p','',late))
        return newsPanel
      },
      prompt:summary+'涨跌不参与评分。',choices:[],log,
      swap:{label:'只改第一步',choices:[1-path[0],...path.slice(1)],
        note:'保留后面三次选择，换成「'+choices[0][1-path[0]]+'」，再看中午的证据。'}
    }
  }
}
