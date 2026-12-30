import {artSquares} from './stock-art.js'
import {el} from './dom.js'

/** @typedef {import('./response-art.js').Reply} Reply */
/** @typedef {import('./response-art.js').Scene} Scene */
/** 每节以选项原文为键。调换显示顺序不会把原因串到别的选项。
 * @typedef {Record<number,Record<string,Reply>>} ChapterReplies */

/** @param {Scene} scene @param {string} say @param {string} because @returns {Reply} */
export const reply = (scene,say,because)=>({scene,say,because})

/**
 * @param {import('./story.js').Unit} unit @param {Scene[]} scenes
 * @returns {ChapterReplies} */
export function chapterReplies(unit,scenes) {
  return Object.fromEntries(scenes.map((scene,i)=>{
    const {guess} = unit.parts[i+1]
    return [i+1,Object.fromEntries(guess.options.map((label,index)=>[
      label,reply(scene,guess.mistakes[index],index===guess.answer ? '' : guess.why)
    ]))]
  }))
}

/** @returns {Scene} */
export const notice = (title,headline,detail)=>({kind:'notice',title,headline,detail})
/** @returns {Scene} */
export const trail = (title,items,mark=undefined)=>({kind:'trail',title,items,mark})
/** @returns {Scene} */
export const steps = (title,items,mark=undefined)=>({kind:'steps',title,items,mark})
/** @returns {Scene} */
export const plot = (title,points,unit='元')=>({kind:'plot',title,points,unit})
/** @returns {Scene} */
export const split = (title,items,mark=undefined)=>({kind:'split',title,items,mark})

/** @param {Record<string,string>} fields */
const entries = fields=>Object.entries(fields).map(([label,value])=>({label,value}))
/** @returns {Scene} */
export const pair = (title,fields,mark=undefined)=>({kind:'pair',title,items:entries(fields),mark})
/** @returns {Scene} */
export const ledger = (title,fields,mark=undefined)=>({kind:'ledger',title,items:entries(fields),mark})

/** 延用课文的百格图。标签同时保留读数，无须数颜色。
 * @param {string} title @param {Record<string,number>} counts @returns {Scene} */
export function hundred(title,counts) {
  return {kind:'custom',title,render:()=>{
    const rows = el('div','reply-hundred')
    for (const [label,count] of Object.entries(counts)) {
      const grid = artSquares(100,20)
      grid.node.setAttribute('aria-hidden','true')
      grid.cells.slice(0,count).forEach(n=>n.classList.add('art-square-dark'))
      rows.append(el('strong','',label),grid.node)
    }
    return rows
  }}
}
