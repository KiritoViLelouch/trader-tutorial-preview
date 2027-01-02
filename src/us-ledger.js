import {format} from './story.js'

/** @typedef {{start:number,cash:number,shares:number,price:number,debt?:number,value?:number,added?:number}} Position
 * @typedef {{title:string,intro:string,first:string[],news:string,second:string[][],
 *   outcomes:string[],unit?:string,position:(pick:number,action:number,group:number)=>Position,
 *   result:(pick:number,action:number,group:number)=>[string,string]}} Scenario */

/** 现金和报价按分结算。value 是题目只给出整笔市值的基金或期权。
 * added 是从情景以外补入的零钱，不算收益。
 * @param {Scenario} spec @returns {import('./story-end.js').StoryModel} */
export function scenario(spec) {
  const {title,intro,first,news,second,outcomes,unit='美元'} = spec
  const variants = ['第一组','第二组']
  return {title,variants,steps:2,frame(group,path) {
    const [pick,action] = path
    const rows = [first,second[pick]]
    const log = path.map((choice,i)=>rows[i][choice+1])
    const position = spec.position(pick,action,group)
    const {start,cash,shares,price,debt=0,value=0,added=0} = position
    const now = (Math.round(cash*100)+shares*Math.round(price*100)+Math.round((value-debt)*100))/100
    const profit = Math.round((now-start-added)*100)/100
    const account = {...position,unit,now,profit}
    if (path.length<2) {
      const [prompt,...choices] = rows[path.length]
      return {account,log,story:path.length ? news : intro,prompt,choices}
    }
    const change = profit===0 ? '不多不少' : (profit>0 ? '多了 ' : '少了 ')+format(Math.abs(profit),unit)
    const cashLine = '手里还有 '+format(cash,unit)+'现金，一共是 '+format(now,unit)+'。'
    const detail = added ? '扣掉另外拿出的 '+format(added,unit)+'，' : ''
    const total = cashLine+detail+'和开始的 '+format(start,unit)+'比，'+change+'。'
    const [trade,note] = spec.result(pick,action,group)
    const story = [outcomes[group],trade+total,note].filter(Boolean).join('\n\n')
    return {account,log,story,prompt:'换几个选择，再走一遍'+variants[1-group]+'。',choices:[],step:2,count:2}
  }}
}
