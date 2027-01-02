import {activeLedger,schedule} from './trial-five-ledger.js'
import {audit,drawdown,monthReview} from './trial-five-math.js'
import {savedReport} from './trial-six-state.js'

/** @typedef {import('./trial-records.js').Market} Market */
/** @typedef {{id:string,ok:boolean,text:string}} Check */

export const realMoneyVersion = 1
export const realMoneyZero = '通过本路线的三个月练习和自查前，首次拟用金额只能填 0。'
export const usClosingZero = '美股三个月练习和检查还没通过。这次连手续费只能填 0 美元。'
export const legacyMoneyText = '这笔金额是在旧规则下签的。保留原记录，今天能不能用真钱要重新核对。'

/** @param {import('./trial-records.js').Ledger} [ledger] */
function currentDrawdown(ledger) {
  if (!ledger || !Array.isArray(ledger.details?.rows)) return null
  const capital = Number(ledger.details.config?.capital)
  const stop = Number(ledger.details.config?.stop)
  const latest = ledger.balanceCents/100
  if (!Number.isFinite(capital)||!Number.isFinite(stop)||!Number.isFinite(latest)||
      capital<=0||stop<=0||stop>100||latest<0) return null
  const high = ledger.details.rows.reduce((max,row)=>{
    const total = row?.own?.totalCents
    return Number.isFinite(total)?Math.max(max,total/100):max
  },Math.max(capital,latest))
  return {high,latest,...drawdown(high,latest,stop)}
}

/** 用于 S5 本人的预算试算与各路线的金额自查。只从所选路线读取原记录。
 * @param {any} db @param {Market} [market] @param {string} [at] 市场时间记录用的 ISO 时间戳 */
export function realMoneyGate(db,market,at) {
  const route = market==='A'||market==='U'
  const papers = route?db?.['trial/papers']?.[market]?.v1:undefined
  const book = route?db?.['trial/S5']?.[market]?.v1:undefined
  const exam = route?db?.['trial/S6']?.[market]?.v1:undefined
  const ledger = Array.isArray(papers?.ledgers)?activeLedger(papers,market):undefined
  const review = audit(ledger)
  const draw = currentDrawdown(ledger)
  const due = ledger?schedule(ledger,undefined,at).due:false
  const recovered = book?.recovered===true
  const {period} = monthReview(ledger)
  const currentReview = book?.sections?.exam
  const reviewed = book?.passed===true&&currentReview?.closingPassed===true&&!!period&&currentReview.period===period
  const examPassed = exam?.edition===2 && exam.passed===true && savedReport(exam,market)?.passed===true
  /** @type {Check[]} */
  const checks = []
  /** @param {string} id @param {boolean} ok @param {string} yes @param {string} no */
  function check(id,ok,yes,no) {
    checks.push({id,ok,text:ok?yes:no})
  }
  if (!route) {
    check('route',false,'','先选 A 股或美股路线。')
  } else {
    check('ledger',!!ledger,'已找到本路线的本人周账。',papers?.ledgers?.length?
      '本路线的周账需要恢复或核对。':'还没记本路线的周账。要结满三个月，至少有 12 个应练周，按计划照做至少九成。')
    if (ledger) {
      check('due',!due,'到期的周账已核完。','还有到期的周账没核。')
      check('months',review.enoughMonths,'三个月的月账已结。','已结 '+review.months+'／3 个月。')
      check('weeks',review.enoughWeeks,'可练周数达到要求。','有 '+review.weeks+'／12 个可练周。')
      const count = '按事前计划照做 '+review.kept+'／'+review.weeks+' 周'
      check('execution',review.weeks>0&&review.enoughExecution,count+'，达到九成。',
        review.weeks?count+'，还没达到九成。':'还没有应练周，暂时算不出照做比例。')
      check('major',!review.major.length,'没有重大破例。','有重大破例，先查原因并按 S5 重练。')
      check('pending',!review.pending.length,'没有待核差异。','还有月账差异要核对。')
      check('stop',!!draw&&!draw.stopped&&!review.stopped.length,'没有触及停手线。',draw?
        '周账触及过停手线。':'还没有可核的停手线。')
      check('paused',!ledger.paused,'周账在继续。',ledger.paused==='已结束'?
        '这本周账已结束。':'周账暂停中。')
    }
    check('recovery',recovered,'已练过用副本恢复。','还要练一次用副本恢复。')
    check('S5',reviewed,'S5 的小考和月账复核已通过。',book?.passed?
      '本期的月账还要重新复核。':'还要通过 S5 的小考和月账复核。')
    check('S6',examPassed,'本路线的 S6 已过关。','还要通过本路线的 S6 总考。')
  }
  return {ok:review.ok&&checks.every(item=>item.ok),checks,ledger,review,draw,examPassed,reviewed,recovered}
}
