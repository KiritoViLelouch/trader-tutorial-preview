import {el} from './dom.js'

/** @typedef {{draft:Record<string,string>,saved?:Record<string,string>}} Decision */

const prompts = [
  {key:'when',label:'这笔钱要做什么，什么时候会用到？'},
  {key:'loss',label:'同一条坏消息来时，手里所有投资合起来可能少多少钱？'},
  {key:'instead',label:'这次先不买，钱还能怎么安排？'},
  {key:'pause',label:'出现什么情况就先停手？'},
  {key:'review',label:'哪一天再检查这份计划？'}
]

// 新版只在学习档案里回看旧计划。
export function recordedDecision(saved) {
  const sheet = el('details','decision-sheet')
  sheet.append(el('summary','','第 3 阶段 · 我的分散投资计划'))
  for (const {key,label} of prompts) {
    sheet.append(el('p','note',label),el('blockquote','',saved[key]))
  }
  return sheet
}
