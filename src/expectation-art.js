import {el,keepInView} from './dom.js'
import {artAction, artChoices, live, whole} from './stock-art.js'
import {newsDifference} from './price-math.js'

/** @typedef {{previous:number, published:number, estimates:number[], marketEstimate:number, name:string, before:number, after:number}} ExpectationExample */
/** @typedef {ExpectationExample & {alternate?:ExpectationExample}} ExpectationModel */
/** @typedef {{expectationVariant?:number, compareBase?:number}} ExpectationState */

const profit = value => whole(value) + ' 万元'

/** @param {ExpectationState} state @param {()=>void} save @param {ExpectationModel} model */
export function expectationArt(state, save, model) {
  const card = el('div','measure widget-card art-card')
  const context = el('p','art-measure-row')
  const baseline = artChoices('这次的利润和谁比',['跟去年比','跟大家的估计比'],n=>{
    state.compareBase = n
    render()
    keepInView(result)
    save()
  })
  const other = model.alternate
  const result = live(el('div'))
  const alternate = artAction('再试另一家公司',()=>{
    state.expectationVariant = state.expectationVariant===1?0:1
    render()
    keepInView(card)
    save()
  },'text')
  alternate.hidden = !other
  card.append(context,baseline.node,result,alternate)
  function render() {
    const sample = state.expectationVariant===1 && other ? other : model
    context.textContent = sample.name+' · 去年赚了 '+profit(sample.previous)
    alternate.textContent = sample === model ? '再试另一家公司' : '回看前一家公司'
    result.replaceChildren()
    const compareEstimate = state.compareBase===1
    baseline.sync(compareEstimate?1:0)
    const diff = newsDifference(sample)
    const gap = compareEstimate ? diff.expectation : diff.year
    const comparison = el('div','art-two-readings')
    function reading(label,n) {
      const box = el('div')
      box.append(el('span','widget-label',label),el('strong','art-subnumber',profit(n)))
      comparison.append(box)
    }
    reading(compareEstimate?'大家估计的':'去年赚的',compareEstimate?sample.marketEstimate:sample.previous)
    reading('这次实际赚了',sample.published)
    result.append(comparison,el('strong','', (compareEstimate?'比大家预想的':'比去年')+(gap>0?'多 ':'少 ')+profit(Math.abs(gap))),
      el('p','art-explain','公布前后，成交价从 '+sample.before+' 元变到 '+sample.after+' 元。'))
  }
  render()
  return card
}
