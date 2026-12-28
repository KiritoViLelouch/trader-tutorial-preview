import {el} from './dom.js'
import {action,switches} from './experiment.js'
import {money,whole} from './numbers.js'

/** @typedef {'收盘价'|'累计涨幅'|'成交股数'} Proof */
/** @typedef {{id:number,rank:number,close:number,rate:number,volume:number}} FirstDay */
/** @typedef {{id:number,reason:string,proof:Proof,value:number,rank:number,seen:Omit<FirstDay,'id'|'rank'>}} SealedNote */

/** @type {Proof[]} */
const proofs=['收盘价','累计涨幅','成交股数']

export const emptyNote=()=>({selected:0,reason:'',proof:/** @type {Proof|null} */ (null),warning:''})

/** @param {FirstDay} row @param {string} reason @param {Proof} proof */
export function sealNote(row,reason,proof) {
  const {id,rank,close,rate,volume}=row
  const value=proof==='收盘价'?close:proof==='累计涨幅'?rate:volume
  return {id,reason,proof,value,rank,seen:{close,rate,volume}}
}

/** @param {SealedNote} record */
export function proofText(record) {
  return record.proof+' '+(record.proof==='收盘价'?money(record.value)+' 元':
    record.proof==='累计涨幅'?money(record.value,2,true)+'%':whole(record.value)+' 股')
}

/** @param {string} label @param {SealedNote} record */
export function noteSlip(label,record) {
  const paper=el('div','candidate-note-slip')
  paper.append(el('strong','',label+' · '+record.id+' 号'),
    el('p','candidate-note-copy',record.reason),
    el('p','note','原凭据 '+proofText(record)+' · 当日第 '+record.rank+' 名'))
  return paper
}

/** @param {ReturnType<typeof emptyNote>} s @param {(proof:Proof)=>void} pick
 * @param {(reason:string)=>void} write @param {()=>void} submit @param {string} label */
export function noteEntry(s,pick,write,submit,label) {
  const field=el('label','widget-text-field')
  const input=el('textarea','widget-text-input candidate-note-input')
  input.name='candidate-reason'
  input.dataset.focus='candidate-reason'
  input.rows=2
  input.maxLength=160
  input.value=s.reason
  input.setAttribute('aria-label','我选它，因为今天……')
  input.oninput=()=>write(input.value)
  field.append(el('span','widget-field-label','我选它，因为今天……'),input)
  return [field,switches('留哪项当天的凭据',proofs,s.proof,pick),action('seal',label,submit,true)]
}
