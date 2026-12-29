import {overnightReplies} from './overnight-response.js'
import {delistingReplies} from './delisting-response.js'
import {optionsReplies} from './options-response.js'
import {graduationReplies} from './graduation-response.js'
import {creditReplies} from './credit-response.js'
import {conditionsReplies} from './conditions-response.js'
import {gridReplies} from './grid-response.js'
import {rulesReplies} from './rules-response.js'
import {screenReplies} from './screen-response.js'
import {leverageReplies} from './leverage-response.js'
import {distributionsReplies} from './distributions-response.js'
import {candidateReplies} from './candidate-response.js'
import {phasesReplies} from './phases-response.js'
import {tracesReplies} from './traces-response.js'
import {payoutReplies} from './payout-response.js'
import {rankingsReplies} from './rankings-response.js'
import {queueingReplies} from './queueing-response.js'
import {rotationReplies} from './rotation-response.js'
import {leadersReplies} from './leaders-response.js'
import {sentimentReplies} from './sentiment-response.js'
import {climateReplies} from './climate-response.js'
import {noticesReplies} from './notices-response.js'
import {lockedReplies} from './locked-response.js'
import {fundsReplies} from './funds-response.js'
import {nightsReplies} from './nights-response.js'
import {exitsReplies} from './exits-response.js'
import {turnsReplies} from './turns-response.js'
import {trendsReplies} from './trends-response.js'
import {indicatorsReplies} from './indicators-response.js'
import {averagesReplies} from './averages-response.js'
import {tradesReplies} from './trades-response.js'
import {patternsReplies} from './patterns-response.js'
import {weekReplies} from './week-response.js'
import {watchReplies} from './watch-response.js'
import {intradayReplies} from './intraday-response.js'
import {quotesReplies} from './quotes-response.js'
import {triggerReplies} from './trigger-response.js'
import {settleReplies} from './settle-response.js'
import {marketReplies} from './market-response.js'
import {accessReplies} from './access-response.js'
import {chargesReplies} from './response-charges.js'
import {resaleReplies} from './response-resale.js'
import {sessionReplies} from './response-session.js'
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
import {chinaReplies} from './response-china.js'
import {usReplies} from './response-us.js'
import {entryReplies} from './response-entry.js'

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
  A4:chinaReplies,
  U1:accessReplies,
  U2:marketReplies,
  U4:settleReplies,
  U5:triggerReplies,
  U6:nightsReplies,
  U7:fundsReplies,
  U9:leverageReplies,
  U10:optionsReplies,
  U11:delistingReplies,
  U12:overnightReplies,
  U8:distributionsReplies,
  U3:usReplies,
  A1:entryReplies,
  A2:sessionReplies,
  A3:resaleReplies,
  A6:quotesReplies,
  A7:intradayReplies,
  A8:watchReplies,
  A9:weekReplies,
  A10:patternsReplies,
  A11:tradesReplies,
  A12:averagesReplies,
  A13:indicatorsReplies,
  A14:trendsReplies,
  A15:turnsReplies,
  A16:exitsReplies,
  A17:lockedReplies,
  A18:noticesReplies,
  A19:climateReplies,
  A20:sentimentReplies,
  A21:leadersReplies,
  A23:candidateReplies,
  A24:phasesReplies,
  A25:tracesReplies,
  A26:payoutReplies,
  A27:rankingsReplies,
  A28:queueingReplies,
  A29:screenReplies,
  A30:rulesReplies,
  A31:gridReplies,
  A32:conditionsReplies,
  A33:creditReplies,
  A34:graduationReplies,
  A22:rotationReplies,
  A5:chargesReplies
}
