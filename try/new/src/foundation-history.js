import {previousQuestions} from './previous-questions.js'

/** @typedef {import('./tasks.js').Variants} Variants */
/** @typedef {import('./tasks.js').Paper} Paper */
/** @typedef {import('./progress.js').SectionProgress} SectionProgress */

const edition = 2

/** F1 更换了预测和章末路线。旧选项序号不能用来替读者作答。
 * @param {import('./progress.js').SectionProgress} record */
export function prepareMoney(record) {
  if (record.previousMoney) return
  record.previousMoney = {guess:record.guess,recall:record.recall,ending:record.ending}
  delete record.guess
  delete record.recall
  delete record.ending
}

/** 旧草稿和批语保留为原题记录。示范、个人设置及完成标记继续沿用。
 * @param {string} id @param {number} part @param {SectionProgress} record */
export function previousExercise(id, part, record) {
  const old = previousQuestions[id]?.[part - 1]?.exercise
  if (!old) return undefined
  if (record.exerciseEdition == null) {
    if (record.draft != null || record.message) {
      record.previousExercise = {draft:record.draft, message:record.message}
      delete record.draft
      delete record.message
    }
    record.exerciseEdition = edition
  }
  const saved = record.previousExercise
  if (!saved) return undefined
  const value = saved.draft ?? ''
  const display = old.options && value !== '' ? old.options[Number(value)] ?? value :
    value ? value + ' ' + old.unit : '尚未填写'
  return {prompt:old.prompt, display, message:saved.message}
}

/** 已交卷和已填写的格按旧题还原。补考只换错题，答对的旧题仍用原卷批语。
 * 调用时机为打开答卷、重试后，不改历次成绩快照。
 * @param {string} id @param {Paper} paper @param {Variants[]} current
 * @returns {Variants[]} */
export function paperEdition(id, paper, current) {
  const old = previousQuestions[id]
  if (!old) return current
  return current.map((pair, index) => {
    const mark = paper.marks[index]
    if (mark.edition == null) {
      mark.edition = paper.submitted || mark.ok || mark.draft ? 1 : edition
    }
    if (!paper.submitted && !mark.ok && !mark.draft) mark.edition = edition
    return mark.edition === 1 && old[index] ? old[index].quiz : pair
  })
}
