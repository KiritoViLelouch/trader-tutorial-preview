import {overnight} from './overnight.js'
import {delisting} from './delisting.js'
import {options} from './options.js'
import {graduation} from './graduation.js'
import {credit} from './credit.js'
import {conditions} from './conditions.js'
import {grid} from './grid.js'
import {rules} from './rules.js'
import {screen} from './screen.js'
import {leverage} from './leverage.js'
import {distributions} from './distributions.js'
import {candidate} from './candidate.js'
import {phases} from './phases.js'
import {traces} from './traces.js'
import {payout} from './payout.js'
import {rankings} from './rankings.js'
import {queueing} from './queueing.js'
import {rotation} from './rotation.js'
import {leaders} from './leaders.js'
import {sentiment} from './sentiment.js'
import {climate} from './climate.js'
import {notices} from './notices.js'
import {locked} from './locked.js'
import {funds} from './funds.js'
import {nights,originalFilingQuestion} from './nights.js'
import {exits} from './exits.js'
import {turns} from './turns.js'
import {trends} from './trends.js'
import {indicators} from './indicators.js'
import {averages} from './averages.js'
import {trades} from './trades.js'
import {patterns} from './patterns.js'
import {week} from './week.js'
import {watch} from './watch.js'
import {intraday} from './intraday.js'
import {quotes} from './quotes.js'
import {trigger} from './trigger.js'
import {settle} from './settle.js'
import {market} from './market.js'
import {access} from './access.js'
import {charges} from './charges.js'
import {resale} from './resale.js'
import {session} from './session.js'
import {entry} from './entry.js'
import {methodsUnit} from './methods.js'
import {habitsUnit} from './habits.js'
import {linesUnit} from './lines.js'
import {candleUnit} from './candle-unit.js'
import {economy} from './economy.js'
import {pricing} from './pricing.js'
import {upper,lower} from './company.js'
import {timing} from './timing.js'
import {basket} from './basket.js'
import {findChapter, readingOrder} from './catalog.js'
import {basics} from './money-basics.js'
import {price} from './price.js'
import {orders} from './orders.js'
import {costs, falling} from './holdings.js'
import {returns} from './returns.js'
import {us} from './us.js'
import {china} from './china.js'
import {compare} from './compare.js'
import {tea} from './tea.js'
import {risk} from './risk.js'

/** @type {Record<string, import('./story.js').Unit>} */
export const units = {F1:basics, F2:tea, F3:price, F4:returns, F5:orders, F6:costs, F7:risk, F8:falling, F9:basket, F10:timing, F11:{...upper,parts:{...upper.parts,...lower.parts}}, F12:pricing, F13:economy, F14:candleUnit, F15:linesUnit, F16:habitsUnit, F17:methodsUnit, compare, A1:entry, A2:session, A3:resale, A4:china, A5:charges, A6:quotes, A7:intraday, A8:watch, A9:week, A10:patterns, A11:trades, A12:averages, A13:indicators, A14:trends, A15:turns, A16:exits, A17:locked, A18:notices, A19:climate, A20:sentiment, A21:leaders, A22:rotation, A23:candidate, A24:phases, A25:traces, A26:payout, A27:rankings, A28:queueing, A29:screen, A30:rules, A31:grid, A32:conditions, A33:credit, A34:graduation, U1:access, U2:market, U3:us, U4:settle, U5:trigger, U6:nights, U7:funds, U8:distributions, U9:leverage, U10:options, U11:delisting, U12:overnight}

export const available = id => Object.hasOwn(units, id)

export function partsOf(id) {
  return available(id) ? readingOrder(findChapter(id)).filter(part => units[id].parts[part]) : []
}

/** 分篇只切换这次学习的范围。小节存档仍用原来的章号和节号。 */
export function bookUnit(book) {
  if (book.key==='F11/1') return upper
  if (book.key==='F11/2') return lower
  return units[book.id]
}

/** @param {import('./catalog.js').Chapter} chapter @param {any} book
 * @param {import('./tasks.js').Paper} [paper] */
export function paperQuestions(chapter, book, paper) {
  const unit = bookUnit(book)
  // 同一节可以出两道不同的题。回看位置只决定题头和入口，不改变原卷、补考或题号。
  const questions = (unit.quizParts ?? book.parts).map((source,i)=>{
    if (book.id==='U6'&&source===4) {
      const legacy=paper&&!paper.filingVersion
      const quiz=unit.parts[source].quiz
      const part=legacy||paper?.marks[i]?.turn%2?1:4
      return {topic:chapter.sections[part-1],part,quiz:legacy?{...quiz,first:originalFilingQuestion}:quiz}
    }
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
