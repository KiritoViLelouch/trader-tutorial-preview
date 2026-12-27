import {el} from './dom.js'
import {artAction, artChoices, live} from './stock-art.js'

/** @typedef {{work:string, company:string, listed:boolean, reason:string}} ListingExample */
/** @typedef {{guess:number, revealed:boolean}} ListingGuess */

/**
 * @param {{listing?:Record<string, ListingGuess>}} state
 * @param {()=>void} save
 * @param {ListingExample[]} examples
 */
export function listingArt(state, save, examples) {
  const node = el('div', 'art-listing')
  const question = el('p', 'art-listing-question', '负责这部作品的公司，能在交易所买到它自己的股票吗？')
  const cases = el('div', 'art-listing-cards')
  for (const {work, company, listed, reason} of examples) {
    const key = company + ' | ' + work
    const card = el('section', 'widget-card art-listing-card')
    card.setAttribute('aria-label', work + '，' + company)
    const response = live(el('div', 'art-listing-answer'))
    const verdict = el('strong')
    const explanation = el('p')
    const choices = artChoices('判断 ' + company + ' 的股票是否上市', ['能买到', '买不到'], guess => {
      state.listing = {...state.listing, [key]: {guess, revealed: false}}
      render()
      save()
    })
    const reveal = artAction('翻面看答案', () => {
      const entry = state.listing?.[key]
      if (!entry) return
      state.listing = {...state.listing, [key]: {...entry, revealed: !entry.revealed}}
      render()
      save()
    }, 'text')
    response.append(verdict, explanation)
    card.append(el('h3', '', work), el('div', 'widget-label', company), choices.node, response, reveal)
    cases.append(card)

    function render() {
      const entry = state.listing?.[key]
      const selected = entry?.guess === 0 || entry?.guess === 1
      const shown = selected && entry.revealed === true
      choices.sync(selected ? entry.guess : -1)
      reveal.textContent = shown ? '收起答案' : '翻面看答案'
      reveal.setAttribute('aria-disabled', String(!selected))
      reveal.setAttribute('aria-expanded', String(shown))
      response.hidden = !shown
      verdict.textContent = shown ? (entry.guess === Number(!listed) ? '猜对了。' : '这次没猜中。') +
        (listed ? '能买到这家公司的股票。' : '买不到这家公司的股票。') : ''
      explanation.textContent = shown ? reason : ''
    }
    render()
  }
  node.append(question, cases)
  return node
}
