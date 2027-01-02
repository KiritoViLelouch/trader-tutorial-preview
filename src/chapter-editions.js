import {previousPapers} from './previous-papers.js'

// 这些章过去没有整卷号。1 是正式站，2 是单独修订过措辞的题，3 起每节一道选择题。
export const choiceEdition = 3
export const revised = id => id==='F11' || Object.hasOwn(previousPapers,id)

/** 卷号只补充缺失的题号版本。没有卷号时，先看同一次交卷的快照。
 * @param {import('./tasks.js').Paper} paper */
export function paperVersion(paper) {
  const last = paper.submitted ? paper.attempts.at(-1) : undefined
  return paper.marks[0]?.edition ?? last?.marks[0]?.edition ??
    paper.questionVersion ?? last?.questionVersion ?? 1
}

// U6 第四题在整卷换版前单独换过题。先认题号和同一次交卷的题号，再查那次单题修订。
/** @param {Pick<import('./tasks.js').Paper,'marks'|'questionVersion'|'filingVersion'>} source
 * @param {import('./tasks.js').Attempt} [last] */
export function filingEdition(source,last) {
  return source.marks[3]?.edition ?? last?.marks[3]?.edition ?? source.filingVersion ??
    source.questionVersion ?? last?.questionVersion ?? 1
}

/** @param {string} key @param {import('./tasks.js').Paper} [paper] */
export function archivedPaper(key,paper) {
  if (paper?.submitted && paperVersion(paper)<choiceEdition) return previousPapers[key]
  return undefined
}

/** 31959f7 的短卷在补齐小节时已单独备份。原快照仍按当时的题号排列。
 * @param {string} key @param {{marks:import('./tasks.js').Mark[],questionVersion?:number}} attempt
 * @param {import('./tasks.js').Paper} [beforeSplit] */
export function archivedAttempt(key,attempt,beforeSplit) {
  const version = attempt.marks[0]?.edition ?? attempt.questionVersion ?? 1
  const old = previousPapers[key]
  if (!old || version>=choiceEdition) return undefined
  if (version===1 && beforeSplit?.marks.length===attempt.marks.length) {
    if (key==='F7' && attempt.marks.length===4) return {...old,questions:old.questions.slice(1)}
    if (key==='F8' && attempt.marks.length===2) {
      const [,,drop,stop] = old.questions
      return {...old,questions:[{...drop,topic:'再买一些会怎样',part:2},stop]}
    }
  }
  return old
}

/** 不拿上一版情景的选择序号去推算新账户。 */
export function currentEnding(id,record) {
  return !revised(id) || (record?.exerciseEdition ?? 0)>=choiceEdition ? record?.ending : undefined
}
