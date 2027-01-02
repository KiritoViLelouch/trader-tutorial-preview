import {tint,verdict} from './alert.js'
import {el,keepInView} from './dom.js'
import {artChoices, live} from './stock-art.js'

/** @typedef {{work:string, company:string, listed:boolean, reason:string}} ListingExample */
/** @typedef {{guess:number, revealed:boolean}} ListingGuess */

/**
 * @param {{listing?:Record<string, ListingGuess>}} state
 * @param {()=>void} save
 * @param {ListingExample[]} examples
 */
export function listingArt(state, save, examples) {
  const node = el('div', 'art-listing')
  const question = el('p', 'art-listing-question', '你能在交易所买到这家公司的股票吗？')
  const cases = el('div', 'art-listing-cards')
  for (const {work, company, listed, reason} of examples) {
    const key = company + ' | ' + work
    const card = el('section', 'widget-card art-listing-card')
    card.setAttribute('aria-label', work + '，' + company)
    const response = live(el('div', 'art-listing-answer'))
    const mark = el('strong','answer-mark')
    const explanation = el('p')
    const choices = artChoices('判断 ' + company + ' 的股票是否上市', ['能买到', '买不到'], guess => {
      state.listing = {...state.listing, [key]: {guess, revealed:true}}
      render(true)
      keepInView(response)
      save()
    })
    response.append(mark, explanation)
    card.append(el('h3', '', work), el('div', 'widget-label', company), choices.node, response)
    cases.append(card)

    function render(fresh=false) {
      const entry = state.listing?.[key]
      const selected = entry?.guess === 0 || entry?.guess === 1
      const shown = selected
      choices.sync(selected ? entry.guess : -1)
      response.hidden = !shown
      const ok = shown ? entry.guess === Number(!listed) : null
      mark.textContent = shown ? (listed ? '能买到，这家公司已经上市了。' : '买不到，这家公司还没上市。') : ''
      verdict(mark,ok,fresh)
      for (const item of choices.node.querySelectorAll('button')) tint(item,item.ariaPressed==='true'?ok:null)
      const retry = listed ? '再点“能买到”试试。' : '再点“买不到”试试。'
      explanation.textContent = shown ? reason + (ok ? '' : retry) : ''
    }
    render()
  }
  node.append(question, cases)
  return node
}
