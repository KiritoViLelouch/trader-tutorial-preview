import {startPaper} from './tasks.js'

// 旧卷只有已经开放的节。第 8 章原第一道题测的是再跌时会少多少钱，
// 两节分开后留在原卷供查阅，不替读者签收新节或新题。
const oldParts = {F6:[1,2], F7:[2,3,4,5], F8:[2,3]}

/** @param {import('./tasks.js').Paper} paper
 * @param {string} id @param {number[]} order */
export function alignPaper(paper, id, order) {
  const prior = oldParts[id]
  if (!prior || paper.marks.length !== prior.length || prior.length >= order.length) return paper
  const current = startPaper(order.length)
  current.reflection = paper.reflection
  current.attempts = structuredClone(paper.attempts)
  for (const [i, part] of prior.entries()) {
    if (id === 'F8' && part === 2) continue
    const target = order.indexOf(part)
    if (target < 0) continue
    const mark = {...paper.marks[i]}
    if (paper.submitted && !mark.ok) {
      mark.draft = ''
      mark.turn++
    }
    current.marks[target] = mark
  }
  return current
}

/** 已打开过 F8/2 的人保留原进度键、旧答案和所有互动设置。
 * 旧题和新题不同，只有答新题才在原键下写入新版答案。 */
export function upgradeFoundation(db, partsOf) {
  // U3 的小考只补足触线的条件，原题的选项、正确序号和历次答卷均不变。
  // 旧的买家报价演示不能折算成卖单张数。单独保存旧练习，不抹去完成标记。
  if (!db.sellQueueVersion) {
    const section = db.study?.['U3/2']
    if (section) {
      db.beforeSellQueue = section
      db.study['U3/2'] = {done:!!section.done,art:{band:section.art?.band}}
    }
    db.sellQueueVersion = 1
  }
  if (db.splitVersion === 1) return
  const old = db.study?.['F8/2']
  if (old && (old.guess != null || old.draft != null || old.message)) {
    db.beforeSplit = {section:structuredClone(old)}
  }
  for (const id of Object.keys(oldParts)) {
    const paper = db.papers?.[id]
    if (!paper) continue
    const current = alignPaper(paper,id,partsOf(id))
    if (current === paper) continue
    db.beforeSplit ??= {}
    db.beforeSplit[id] = paper
    db.papers[id] = current
  }
  db.splitVersion = 1
}

/** @returns {import('./progress.js').SectionProgress} */
export function answerRecord(db, id, part, record) {
  if (id !== 'F8' || part !== 2 || !db.beforeSplit?.section) return record
  return record.recovery ??= {done:!!record.done}
}
