import {moneyReplies} from './response-money.js'
import {teaReplies} from './response-tea.js'
import {priceReplies} from './response-price.js'
import {returnsReplies} from './response-returns.js'
import {ordersReplies} from './response-orders.js'
import {costsReplies} from './response-costs.js'
import {riskReplies} from './response-risk.js'
import {fallReplies} from './response-fall.js'

/** @type {Record<string,import('./response-scenes.js').ChapterReplies>} */
export const responses = {
  F1:moneyReplies,
  F2:teaReplies,
  F3:priceReplies,
  F4:returnsReplies,
  F5:ordersReplies,
  F6:costsReplies,
  F7:riskReplies,
  F8:fallReplies
}
