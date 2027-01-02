import {aUnits} from './a-units.js'
import {archivedPaper,filingEdition} from './chapter-editions.js'
import {chapter as U12} from './u-overnight.js'
import {chapter as U11} from './u-delisting.js'
import {chapter as U10} from './u-options.js'
import {chapter as U9} from './u-leverage.js'
import {chapter as U8} from './u-distributions.js'
import {chapter as U7} from './u-funds.js'
import {originalFilingQuestion} from './nights.js'
import {chapter as U6} from './u-nights.js'
import {chapter as U5} from './u-trigger.js'
import {chapter as U4} from './u-settle.js'
import {chapter as U2} from './u-market.js'
import {chapter as U1} from './u-access.js'
import {methodsUnit} from './methods.js'
import {habitsUnit} from './habits.js'
import {linesUnit} from './lines.js'
import {candleUnit} from './candle-unit.js'
import {economy} from './economy.js'
import {pricing} from './pricing.js'
import {company} from './company.js'
import {timing} from './timing.js'
import {basket} from './basket.js'
import {findChapter, readingOrder} from './catalog.js'
import {basics} from './money-basics.js'
import {price} from './price.js'
import {orders} from './orders.js'
import {costs, falling} from './holdings.js'
import {returns} from './returns.js'
import {chapter as U3} from './u-halts.js'
import {compare} from './compare.js'
import {tea} from './tea.js'
import {risk} from './risk.js'

/** @type {Record<string, import('./story.js').Unit>} */
export const units = {F1:basics, F2:tea, F3:price, F4:returns, F5:orders, F6:costs, F7:risk, F8:falling, F9:basket, F10:timing, F11:company, F12:pricing, F13:economy, F14:candleUnit, F15:linesUnit, F16:habitsUnit, F17:methodsUnit, compare, ...aUnits, U1, U2, U3, U4, U5, U6, U7, U8, U9, U10, U11, U12}

export const available = id => Object.hasOwn(units, id)

export function partsOf(id) {
  return available(id) ? readingOrder(findChapter(id)).filter(part => units[id].parts[part]) : []
}

/** 分篇只切换这次学习的范围。小节存档仍用原来的章号和节号。 */
export function bookUnit(book) {
  return units[book.id]
}

/** @param {import('./catalog.js').Chapter} chapter @param {any} book
 * @param {import('./tasks.js').Paper} [paper] */
export function paperQuestions(chapter, book, paper) {
  const archived = archivedPaper(book.key,paper)
  if (archived) {
    // 正式版第三题回看波动，第 2 版改回看第 5 节。两版题头也各自还原。
    if (book.key==='A19') {
      const last = paper.attempts.at(-1)
      const edition = paper.marks[2]?.edition ?? last?.marks[2]?.edition ??
        paper.questionVersion ?? last?.questionVersion ?? 1
      if (edition===1) return archived.questions.map((q,i)=>i===2 ? {...q,part:2} : q)
    }
    if (book.key==='U6') return filingQuestions(archived.questions,paper,paper.attempts.at(-1))
    return archived.questions
  }
  const unit = bookUnit(book)
  // 同一节可以出两道不同的题。回看位置只决定题头和入口，不改变原卷、补考或题号。
  const questions = (unit.quizParts ?? book.parts).map((source,i)=>{
    const part = unit.reviewParts?.[i] ?? source
    return {topic:chapter.sections[part-1],part,quiz:unit.parts[source].quiz}
  })
  // 题号与回看小节分开。两道考利息的题可以隔开复习。
  for (const extra of unit.extraQuiz ?? []) {
    if (extra.position) questions.splice(extra.position-1,0,extra)
    else questions.push(extra)
  }
  if (book.label) questions.sort((a,b)=>a.part-b.part)
  return questions
}

/** 第四题在初版考 6-K，修订后考董事交易日。两版的补考都回第一节。
 * @param {import('./previous-papers.js').Question[]} questions
 * @param {Pick<import('./tasks.js').Paper,'marks'|'questionVersion'|'filingVersion'>} source
 * @param {import('./tasks.js').Attempt} [last] */
export function filingQuestions(questions,source,last) {
  const turn = source.marks[3]?.turn ?? last?.marks[3]?.turn ?? 0
  const original = filingEdition(source,last)===1
  if (!original && turn%2===0) return questions
  return questions.map((q,i)=>i!==3 ? q : {
    ...q,part:1,topic:questions[0].topic,
    quiz:original ? {...q.quiz,first:originalFilingQuestion} : q.quiz
  })
}
