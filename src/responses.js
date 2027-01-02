import {aResponses,choiceReplies} from './a-responses.js'
import {chapter as U12} from './u-overnight.js'
import {chapter as U11} from './u-delisting.js'
import {chapter as U10} from './u-options.js'
import {chapter as U9} from './u-leverage.js'
import {chapter as U8} from './u-distributions.js'
import {chapter as U7} from './u-funds.js'
import {chapter as U6} from './u-nights.js'
import {chapter as U5} from './u-trigger.js'
import {chapter as U4} from './u-settle.js'
import {chapter as U2} from './u-market.js'
import {chapter as U1} from './u-access.js'
import {moneyReplies} from './response-money.js'
import {teaReplies} from './response-tea.js'
import {priceReplies} from './response-price.js'
import {returnsReplies} from './response-returns.js'
import {ordersReplies} from './response-orders.js'
import {costsReplies} from './response-costs.js'
import {riskReplies} from './response-risk.js'
import {fallReplies} from './response-fall.js'
import {basketReplies} from './response-basket.js'
import {timingReplies} from './response-timing.js'
import {companyReplies} from './response-company.js'
import {forkReplies} from './response-fork.js'
import {pricingReplies} from './response-pricing.js'
import {economyReplies} from './response-economy.js'
import {dailyReplies} from './response-daily.js'
import {levelsReplies} from './response-levels.js'
import {habitsReplies} from './response-habits.js'
import {methodsReplies} from './response-methods.js'
import {chapter as U3} from './u-halts.js'

/** @type {Record<string,import('./response-scenes.js').ChapterReplies>} */
export const responses = {
  F1:moneyReplies,
  F2:teaReplies,
  F3:priceReplies,
  F4:returnsReplies,
  F5:ordersReplies,
  F6:costsReplies,
  F7:riskReplies,
  F8:fallReplies,
  F9:basketReplies,
  F10:timingReplies,
  F11:companyReplies,
  compare:forkReplies,
  F12:pricingReplies,
  F13:economyReplies,
  F14:dailyReplies,
  F15:levelsReplies,
  F16:habitsReplies,
  F17:methodsReplies,
  ...aResponses,
  U1:choiceReplies(U1),
  U2:choiceReplies(U2),
  U4:choiceReplies(U4),
  U5:choiceReplies(U5),
  U6:choiceReplies(U6),
  U7:choiceReplies(U7),
  U9:choiceReplies(U9),
  U10:choiceReplies(U10),
  U11:choiceReplies(U11),
  U12:choiceReplies(U12),
  U8:choiceReplies(U8),
  U3:choiceReplies(U3)
}
