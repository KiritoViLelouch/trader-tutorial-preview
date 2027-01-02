import {el} from './dom.js'
import {action,switches} from './experiment.js'
import {money,whole} from './numbers.js'
import {firstVolumeRank} from './candidate-math.js'

/** @typedef {'收盘价'|'累计涨幅'|'成交股数'} Proof */
/** @typedef {{id:number,rank:number,close:number,rate:number,volume:number}} FirstDay */
/** @typedef {{id:number,reason:string,proof:Proof,value:number,rank:number,seen:Omit<FirstDay,'id'|'rank'>}} SealedNote */

/** @type {Proof[]} */
const proofs=['收盘价','累计涨幅','成交股数']

export const emptyNote=()=>({selected:0,reason:'',preset:/** @type {number|null} */ (null),editing:false,
  proof:/** @type {Proof|null} */ (null),warning:''})

/** @param {FirstDay} day */
function reasonPresets(day) {
  const movement=day.rate===0?'没涨没跌。':(day.rate>0?'涨了 ':'跌了 ')+money(Math.abs(day.rate),2)+'%。'
  return ['今天收在 '+money(day.close)+' 元。','从起点到今天'+movement,'今天成交了 '+whole(day.volume)+' 股。']
}

/** @param {ReturnType<typeof emptyNote>} draft @param {FirstDay} day */
export function draftReason(draft,day) {
  return draft.preset==null?draft.reason:reasonPresets(day)[draft.preset]??draft.reason
}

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
  const volume=record.proof==='成交股数'?'（按成交股数排第 '+firstVolumeRank(record.value)+'） · 累计涨幅 '+money(record.seen.rate,2,true)+'%':''
  paper.append(el('strong','',label+' · '+record.id+' 号'),
    el('p','candidate-note-copy',record.reason),
    el('p','note','你当时看的数字是'+proofText(record)+volume+'（涨幅第 '+record.rank+'）'))
  return paper
}

/** @param {ReturnType<typeof emptyNote>} s @param {FirstDay} day
 * @param {(proof:Proof)=>void} pick @param {(reason:string)=>void} write
 * @param {(editing:boolean,preset?:number)=>void} choose @param {()=>void} submit @param {string} label */
export function noteEntry(s,day,pick,write,choose,submit,label) {
  const items=/** @type {HTMLElement[]} */ ([])
  if (s.editing??Boolean(s.reason)) {
    const input=el('textarea','widget-text-input candidate-note-input')
    input.name='candidate-reason'
    input.dataset.focus='candidate-reason'
    input.rows=1
    input.maxLength=160
    input.value=draftReason(s,day)
    input.placeholder='我选它，因为今天……'
    input.setAttribute('aria-label','我选它，因为今天……')
    input.oninput=()=>write(input.value)
    items.push(action('candidate-choose','换一句理由',()=>choose(false)),input,
      switches('留哪项当天的凭据',proofs,s.proof,pick),action('seal',label,submit,true))
  } else {
    const reasons=reasonPresets(day)
    const options=switches('选一句理由',[0,1,2,3],s.preset,index=>choose(true,index===3?undefined:index),
      index=>reasons[index]??'自己写')
    options.classList.add('candidate-reasons')
    items.push(options)
  }
  return items
}
