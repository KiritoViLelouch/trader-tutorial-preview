import {editions} from './previous-editions.js'
import {startPaper} from './tasks.js'
import {previousQuestions} from './previous-questions.js'

/** @typedef {import('./tasks.js').Variants} Variants */
/** @typedef {import('./tasks.js').Paper} Paper */
/** @typedef {import('./progress.js').SectionProgress} SectionProgress */

const edition = 2
const currentVersion = 3

/** 同一题号在三次出题时含义不同。只归档作答，读者的图、笔记、完成标记都留在原位。
 * @param {string} id @param {SectionProgress} record */
export function prepareLesson(id,record) {
  if (!editions[id] || record.exerciseEdition===currentVersion) return
  /** @type {SectionProgress} */
  const previous = {}
  // 权利判断第 3 行由转卖改为投票，不能沿用另一件事的答案。
  if (id==='F2' && record.art?.can?.[3]!=null) {
    previous.art = {can:{3:record.art.can[3]}}
    delete record.art.can[3]
  }
  for (const key of ['recall','recallDraft','guess','guessOpen','tried','draft','otherDrafts','message','ending']) {
    if (Object.hasOwn(record,key)) {
      previous[key] = record[key]
      delete record[key]
    }
  }
  if (Object.keys(previous).length) record.previousLesson = previous
  record.exerciseEdition = currentVersion
}

/** 仅在打开试卷时换掉未交的旧草稿。交过的卷及所有历史快照都保留。
 * @param {string} id @param {Paper|undefined} prior @param {number} size
 * @returns {Paper} */
export function openPaper(id,prior,size) {
  if (!editions[id]) return prior ?? startPaper(size)
  if (prior?.submitted || prior?.questionVersion===currentVersion) return prior
  const next = startPaper(size)
  next.questionVersion = currentVersion
  if (prior) {
    next.attempts = prior.attempts
    next.replacedDraft = {marks:prior.marks,reflection:prior.reflection}
    next.showChange = true
  }
  return next
}

/** @param {string} id @param {number} i @param {import('./tasks.js').Mark} mark
 * @param {Variants} current @param {number} [version] */
export function questionAt(id,i,mark,current,version=1) {
  const archive = editions[id]
  if (!archive) return current
  switch (mark.edition ?? version) {
    case 1: return previousQuestions[id][i]?.quiz ?? current
    case 2: return archive.preview[i] ?? current
    default: return current
  }
}

/** @param {string} id @param {number} i @param {import('./tasks.js').Mark} mark @param {string} current */
export function paperTopic(id,i,mark,current) {
  return editions[id] && (mark.edition ?? 1)<currentVersion ? editions[id].sections[i] : current
}

/** 整张旧卷连开放题一起回看。只换错题时，原先写的想法仍和原题配对。
 * @param {string} id @param {Paper} paper @param {import('./story.js').Unit} unit */
export function writtenQuestion(id,paper,unit) {
  return editions[id] && paper.marks.some(mark=>mark.edition<currentVersion) ? editions[id] : unit
}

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
  if (editions[id]) {
    // 无版本号的已交卷来自线上第一版。重做时只给新出的题打新版本号。
    if (!paper.submitted) paper.questionVersion = currentVersion
    return current.map((pair,i)=>{
      const mark = paper.marks[i]
      if (!paper.submitted && !mark.ok && !mark.draft) mark.edition = currentVersion
      mark.edition ??= paper.questionVersion ?? 1
      return questionAt(id,i,mark,pair)
    })
  }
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
