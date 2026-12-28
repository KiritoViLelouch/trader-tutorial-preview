import {moneyReplies} from './response-money.js'
import {teaReplies} from './response-tea.js'
import {priceReplies} from './response-price.js'
import {returnsReplies} from './response-returns.js'

/** @type {Record<string,import('./response-scenes.js').ChapterReplies>} */
export const responses = {
  F1:moneyReplies,
  F2:teaReplies,
  F3:priceReplies,
  F4:returnsReplies
}
