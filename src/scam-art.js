import {button, el, keepInView} from './dom.js'
import {artChoices, live} from './stock-art.js'

/** @typedef {{label:string, text:string, warning:boolean, explanation:string}} Clue */
/** @typedef {{title:string, clues:Clue[]}} ScamPanel */
/** @typedef {{scamPanel?:number, scamSeen?:Partial<Record<number,number[]>>, scamLast?:Partial<Record<number,number>>}} ScamState */

/** @param {ScamState} state @param {()=>void} save @param {ScamPanel[]} panels */
export function scamArt(state, save, panels) {
  const card = el('div', 'measure widget-card art-card')
  const feedback = live(el('p', 'art-explain'))
  feedback.id = 'scam-clue-feedback'
  const layout = panels.map(({title, clues}, panelIndex) => {
    const rows = el('div', 'art-claims')
    rows.setAttribute('role', 'group')
    rows.setAttribute('aria-label', '模拟' + title)
    const entries = clues.map(({label, text}, clueIndex) => {
      const row = button('', () => examine(panelIndex, clueIndex), 'art-reveal-row')
      row.setAttribute('aria-controls', feedback.id)
      const name = el('span', '', label)
      const flag = el('small', 'widget-note')
      name.append(flag)
      row.append(name, el('span', '', text))
      rows.append(row)
      return {row, flag}
    })
    return {rows, entries}
  })
  const tabs = artChoices('选一页，看看对方说了什么', panels.map(panel => panel.title), index => {
    state.scamPanel = index
    render()
    save()
  }, true)
  card.append(tabs.node, ...layout.map(panel => panel.rows), feedback)

  /** @param {number} panelIndex */
  function seen(panelIndex) {
    const entries = state.scamSeen?.[panelIndex]
    return Array.isArray(entries) ? entries : []
  }

  /** @param {number} panelIndex @param {number} clueIndex */
  function examine(panelIndex, clueIndex) {
    state.scamSeen = {...state.scamSeen, [panelIndex]: [...new Set([...seen(panelIndex), clueIndex])]}
    state.scamLast = {...state.scamLast, [panelIndex]: clueIndex}
    render()
    keepInView(feedback)
    save()
  }

  function render() {
    const saved = state.scamPanel
    const active = Number.isInteger(saved) && saved >= 0 && saved < panels.length ? saved : 0
    tabs.sync(active)
    for (const [panelIndex, {rows, entries}] of layout.entries()) {
      rows.hidden = panelIndex !== active
      for (const [clueIndex, {row, flag}] of entries.entries()) {
        const visited = seen(panelIndex).includes(clueIndex)
        row.setAttribute('aria-expanded', String(clueIndex === state.scamLast?.[panelIndex]))
        flag.textContent = visited ? panels[panelIndex].clues[clueIndex].warning ? ' · 这句话有问题' : ' · 只看这句还判断不了' : ''
      }
    }
    const last = state.scamLast?.[active]
    const clue = Number.isInteger(last) ? panels[active].clues[last] : null
    // 反馈跟着刚才点的那句话走，长段解释也不用到列表底找。
    if (clue) layout[active].entries[last].row.after(feedback)
    else card.append(feedback)
    const tip = active === 0 ? '已经换到另一个群了。直接点上面的消息，一条条查。' : '点开上面的一行，看看对方在哪一步要你付钱。'
    feedback.textContent = clue ? clue.label + ' · ' + clue.explanation : tip
  }

  render()
  return card
}
