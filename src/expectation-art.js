import {el} from './dom.js'
import {artAction, artChoices, live, whole} from './stock-art.js'
import {newsComparison} from './price-math.js'

/** @typedef {{previous:number, published:number, estimates:number[], marketEstimate:number, name:string, before:number, after:number}} ExpectationExample */
/** @typedef {ExpectationExample & {alternate?:ExpectationExample}} ExpectationModel */
/** @typedef {{expectationVariant?:number, expectationGuesses?:Partial<Record<number,number>>, expectationRevealed?:Partial<Record<number,boolean>>}} ExpectationState */

const profit = value => whole(value) + ' 万元'

/** @param {ExpectationState} state @param {()=>void} save @param {ExpectationModel} model */
export function expectationArt(state, save, model) {
  const examples = model.alternate ? [model, model.alternate] : [model]
  const card = el('div', 'measure widget-card art-card')
  const context = el('p', 'art-measure-row')
  const guessPrompt = el('p', 'art-explain', '你猜大家原先以为这次能赚多少？')
  guessPrompt.tabIndex = -1
  const choices = examples.map(({estimates}, index) =>
    artChoices('猜大家预想的金额', estimates.map(profit), picked => {
      state.expectationGuesses = {...state.expectationGuesses, [index]: picked}
      render()
      save()
    }))
  const reveal = artAction('看这次公布的数字', () => {
    const index = currentIndex()
    if (selected(index) < 0) return
    state.expectationRevealed = {...state.expectationRevealed, [index]: true}
    render()
    save()
    result.focus({preventScroll: true})
  })
  const result = live(el('div'))
  result.tabIndex = -1
  const alternate = artAction('再试另一家公司', () => {
    state.expectationVariant = 1 - currentIndex()
    render()
    save()
    if (state.expectationRevealed?.[currentIndex()]) result.focus({preventScroll: true})
    else guessPrompt.focus({preventScroll: true})
  }, 'text')
  card.append(context, guessPrompt, ...choices.map(choice => choice.node), reveal, result, alternate)

  function currentIndex() {
    return examples.length > 1 && state.expectationVariant === 1 ? 1 : 0
  }

  /** @param {number} index */
  function selected(index) {
    const picked = state.expectationGuesses?.[index]
    return Number.isInteger(picked) && picked >= 0 && picked < examples[index].estimates.length ? picked : -1
  }

  function render() {
    const index = currentIndex()
    const sample = examples[index]
    const {previous, published, estimates, marketEstimate, name, before, after} = sample
    const picked = selected(index)
    const revealed = picked >= 0 && state.expectationRevealed?.[index] === true
    context.textContent = name + ' · 去年赚了 ' + profit(previous)
    for (const [choiceIndex, choice] of choices.entries()) {
      choice.node.hidden = revealed || choiceIndex !== index
      if (choiceIndex === index) choice.sync(picked)
    }
    guessPrompt.hidden = revealed
    reveal.setAttribute('aria-disabled', String(picked < 0))
    reveal.hidden = revealed
    alternate.hidden = !revealed || examples.length < 2
    alternate.textContent = index === 0 ? '再试另一家公司' : '回看前一家公司'
    result.hidden = !revealed
    if (!revealed) return
    const comparison = el('div', 'art-two-readings')
    for (const [label, value] of [['这次实际赚了', profit(published)], ['大家原先以为能赚', profit(marketEstimate)]]) {
      const reading = el('div')
      reading.append(el('span', 'widget-label', label), el('strong', 'art-subnumber', value))
      comparison.append(reading)
    }
    result.replaceChildren(comparison,
      el('p','art-explain','消息前后，成交价从 ' + before + ' 元变到 ' + after + ' 元。' + newsComparison(sample)),
      el('p','widget-note','你刚才猜大家预想的是 ' + profit(estimates[picked]) + '。'))
  }

  render()
  return card
}
