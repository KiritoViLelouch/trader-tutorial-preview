import {el} from './dom.js'
import {artAction, artChoices, artFrame, live} from './stock-art.js'

/** @typedef {{story:string, prompt:string, choices:string[], log:string[]}} StoryFrame */
/** @typedef {{title:string, variants:string[], steps:number, frame:(variantIndex:number, choices:number[])=>StoryFrame}} StoryModel */
/** @typedef {{variantIndex?:number, choices?:number[]}} StoryState */

/** @param {StoryState} state @param {()=>void} save @param {StoryModel} model */
export function vignette(state, save, model) {
  const {node, card, side} = artFrame('这一路发生了什么')
  const title = el('h3', '', model.title)
  const focus = el('div', 'art-vignette-content')
  focus.tabIndex = -1
  const status = live(el('p', 'widget-note'))
  const narrative = el('p', 'art-vignette-story')
  const prompt = el('strong', 'art-vignette-prompt')
  const steps = el('div', 'art-vignette-actions')
  const back = artAction('回到上一步', () => {
    state.choices = current().choices.slice(0, -1)
    render(true)
    save()
  }, 'text')
  const restart = artAction('从头再试', () => {
    state.choices = []
    render(true)
    save()
  }, 'secondary')
  const variants = artChoices('选择另一组情况', model.variants, index => {
    state.variantIndex = index
    state.choices = []
    render(true)
    save()
  })
  focus.append(status, narrative, prompt)
  card.append(title, focus, steps, back, restart, variants.node)

  function current() {
    const index = Number.isInteger(state.variantIndex) && state.variantIndex >= 0 &&
      state.variantIndex < model.variants.length ? state.variantIndex : 0
    const choices = []
    let frame = model.frame(index, choices)
    if (Array.isArray(state.choices)) {
      for (const decision of state.choices.slice(0, model.steps)) {
        if (!Number.isInteger(decision) || decision < 0 || decision >= frame.choices.length) break
        choices.push(decision)
        frame = model.frame(index, choices)
      }
    }
    return {index, choices, frame}
  }

  function render(moveFocus = false) {
    const {index, choices, frame} = current()
    const ended = !frame.choices.length
    status.textContent = ended ? '已走完这个情境' : '第 ' + (choices.length + 1) + ' 步，共 ' + model.steps + ' 步'
    narrative.textContent = frame.story
    prompt.textContent = frame.prompt
    steps.replaceChildren(...frame.choices.map((text, picked) => artAction(text, () => {
      state.choices = [...choices, picked]
      render(true)
      save()
    }, 'secondary')))
    side.update(frame.log.length
      ? frame.log.map((text, step) => ({label: '第 ' + (step + 1) + ' 步', value: '', detail: text}))
      : [{label: '还没做选择', value: '–'}])
    back.hidden = choices.length === 0
    restart.hidden = !ended
    variants.node.hidden = !ended || model.variants.length < 2
    variants.sync(index)
    if (moveFocus) focus.focus({preventScroll: true})
  }

  render()
  return node
}
