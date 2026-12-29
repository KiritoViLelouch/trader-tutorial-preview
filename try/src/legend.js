import {el} from './dom.js'

/** 样线和所指的名字一起换行，旁边的读数另排。图例不在两个数之间画一条横杠。
 * @param {HTMLElement} label @param {'solid'|'dashed'|'dotted'|'block'|'outline'|'stripe'} [style] */
export function keyed(label,style='solid') {
  const sample=el('span','series-sample')
  sample.dataset.style=style
  sample.setAttribute('aria-hidden','true')
  label.classList.add('series-name')
  label.prepend(sample)
  return label
}
