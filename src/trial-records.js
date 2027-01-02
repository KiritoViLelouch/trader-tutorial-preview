/**
 * 金额为路线本币，账本金额例外，统一用整数分，原始报价另存字符串。
 * @typedef {'A'|'U'} Market
 * @typedef {{fact:string,source:string,period:string,unit:string,calculation:string,missing:string}} EvidenceRow
 * @typedef {{version:number,market:Market,cutoff:string,rows:EvidenceRow[],assumption:string,missing:string}} EvidenceNote
 * @typedef {{version:number,market:Market,noteVersion:number,columns:string[],choice:'buy'|'wait'|'skip',
 *   companyLimit:number,quantity:number,sealedAt:string,previewed:boolean,details:Record<string,any>}} Decision
 * @typedef {{version:number,market:Market,decisionVersion?:number,total:number,reserve:number,cash:number,
 *   funds:number,stocks:number,remaining:number,review:string,threshold:number,details?:Record<string,any>}} Allocation
 * @typedef {{version:number,id:string,market:Market,currency:'CNY'|'USD',zone:'Asia/Shanghai'|'America/New_York',
 *   start:string,asOf:string,weeks:number,months:number,exceptions:string[],paused:string,
 *   balanceCents:number,benchmarkCents:number,details:Record<string,any>}} Ledger
 * @typedef {{notes:EvidenceNote[],decisions:Decision[],allocations:Allocation[],ledgers:Ledger[]}} Papers
 * @typedef {{sections:Record<string,Record<string,any>>,passed?:boolean,last?:string} & Record<string,any>} TrialBook
 */

/** @param {any} db @param {Market} market @param {string} id
 * @returns {{book:TrialBook,papers:Papers}} */
export function records(db,market,id) {
  if (!['A','U'].includes(market) || !/^S[1-6]$/.test(id)) throw RangeError('路线或章号不对')
  const shelf = db['trial/'+id] ??= {}
  const books = shelf[market] ??= {}
  const book = books.v1 ??= {sections:{}}
  const shared = db['trial/papers'] ??= {}
  const versions = shared[market] ??= {}
  const papers = versions.v1 ??= {notes:[],decisions:[],allocations:[],ledgers:[]}
  return {book,papers}
}

/** @param {TrialBook} book @param {Papers} papers */
export function submittedDecision(book,papers) {
  const version = book.draft?.activeVersion
  const seal = book.draft?.versions?.[version]?.sealed
  return version>0 && papers.decisions.some(item=>item.noteVersion===version && item.version===seal)
}
