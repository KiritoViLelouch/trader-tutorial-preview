import {tint,verdict} from './alert.js'
import {el,keepInView} from './dom.js'
import {artAction, artChoices, live, whole} from './stock-art.js'
import {newsComparison,newsDifference} from './price-math.js'

/** @typedef {{previous:number, published:number, estimates:number[], marketEstimate:number, name:string, before:number, after:number}} ExpectationExample */
/** @typedef {ExpectationExample & {alternate?:ExpectationExample}} ExpectationModel */
/** @typedef {{expectationVariant?:number, compareBase?:number, expectationGuesses?:Partial<Record<number,number>>, expectationRevealed?:Partial<Record<number,boolean>>}} ExpectationState */

const profit = value => whole(value) + ' 万元'

/** @param {ExpectationState} state @param {()=>void} save @param {ExpectationModel} model */
export function expectationArt(state, save, model) {
  const card = el('div','measure widget-card art-card')
  const context = el('p','art-measure-row')
  const baseline = artChoices('这次的利润和谁比',['跟去年比','跟原先猜的比'],n=>{
    state.compareBase = n
    render()
    keepInView(result)
    save()
  })
  const prompt = el('p','art-explain','这次换一家店。大家公布前猜它能赚多少？')
  const other = model.alternate
  const choices = artChoices('面包坊公布前的猜测',other.estimates.map(profit),picked=>{
    state.expectationGuesses = {...state.expectationGuesses,1:picked}
    state.expectationRevealed = {...state.expectationRevealed,1:true}
    render(true)
    keepInView(mark)
    save()
  })
  const mark = live(el('p','answer-mark'))
  const result = live(el('div'))
  const alternate = artAction('再试另一家公司',()=>{
    state.expectationVariant = state.expectationVariant===1?0:1
    render()
    keepInView(card)
    save()
  },'text')
  card.append(context,prompt,choices.node,mark,baseline.node,result,alternate)
  function render(fresh=false) {
    const second = state.expectationVariant===1
    const sample = second ? other : model
    const picked = state.expectationGuesses?.[1]
    const ready = !second || picked!=null && state.expectationRevealed?.[1]===true
    context.textContent = sample.name+' · 去年赚了 '+profit(sample.previous)
    alternate.textContent = second ? '回看前一家公司' : '再试另一家公司'
    prompt.hidden = choices.node.hidden = !second
    choices.sync(picked ?? -1)
    baseline.node.hidden = !ready
    result.replaceChildren()
    mark.hidden = !second || !ready
    if (!ready) return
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
    reading(compareEstimate?'原先猜的':'去年赚的',compareEstimate?sample.marketEstimate:sample.previous)
    reading('这次实际赚了',sample.published)
    if (second) {
      const expected = profit(sample.marketEstimate)
      const answer = sample.estimates[picked]
      const ok = answer===sample.marketEstimate
      mark.textContent = ok ? '和公布前留下的记录一样。' :
        answer===sample.previous ? '你选的是去年赚到的钱。' : '你猜的数比买家记录的高。'
      verdict(mark,ok,fresh)
      for (const item of choices.node.querySelectorAll('button')) tint(item,item.ariaPressed==='true'?ok:null)
      result.append(el('p','art-explain','面包坊公布前，买家猜 '+expected+'。'))
    }
    result.append(comparison,el('strong','', (compareEstimate?'比预想':'比去年')+(gap>0?'多 ':'少 ')+profit(Math.abs(gap))),
      el('p','art-explain',newsComparison(sample)+'消息前后，成交价从 '+sample.before+' 元变到 '+sample.after+' 元。'))
  }
  render()
  return card
}
