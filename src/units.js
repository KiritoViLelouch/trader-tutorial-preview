import {findChapter, readingOrder} from './catalog.js'
import {orders} from './orders.js'
import {costs, falling} from './holdings.js'
import {returns} from './returns.js'
import {us} from './us.js'
import {china} from './china.js'
import {compare} from './compare.js'
import {tea} from './tea.js'
import {risk} from './risk.js'

/** @type {Record<string, import('./story.js').Unit>} */
export const units = {F2:tea, F4:returns, F5:orders, F6:costs, F7:risk, F8:falling, compare, A4:china, U3:us}

export const available = id => Object.hasOwn(units, id)

export function partsOf(id) {
  return available(id) ? readingOrder(findChapter(id)).filter(part => units[id].parts[part]) : []
}
