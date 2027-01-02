import {choiceEdition,revised,paperVersion,filingEdition} from './chapter-editions.js'
import {thirdEdition} from './third-edition.js'
import {earlierWording} from './archived-questions.js'
import {editions} from './previous-editions.js'
import {startPaper} from './tasks.js'
import {previousQuestions} from './previous-questions.js'

/** @typedef {import('./tasks.js').Variants} Variants */
/** @typedef {import('./tasks.js').Paper} Paper */
/** @typedef {import('./progress.js').SectionProgress} SectionProgress */

const edition = 2
// 第四版只换题，题头和开放题仍沿用第三版。
const textVersion = 3
const currentVersion = 4

/** @type {Record<string,string[]>} */
const changedLessons = {
  'U11/2':['exercise'],
  'U10/4':['guess'],
  'U8/3':['exercise'],
  'U7/5':['guess'],
  'A30/4':['exercise'],
  'A28/2':['exercise'],
  'A23/2':['exercise'],
  'A22/4':['exercise'],
  'A21/4':['guess'],
  'A12/3':['guess'],
  'A1/1':['exercise'],
  'A3/1':['exercise'],
  'F2/1':['recall'],
  'F2/6':['guess','exercise'],
  'F3/1':['guess'],
  'F3/2':['guess','exercise'],
  'F3/3':['exercise'],
  'F3/4':['exercise'],
  'F3/5':['exercise'],
  'F4/2':['guess'],
  'F4/4':['guess'],
  'F5/1':['guess'],
  'F5/2':['exercise'],
  'F6/1':['recall','exercise'],
  'F6/3':['guess'],
  'F6/4':['exercise'],
}

/** 只归档作答，读者的图、笔记、完成标记都留在原位。
 * @param {string} id @param {SectionProgress} record @param {number} [part] */
export function prepareLesson(id,record,part) {
  const changed = changedLessons[id+'/'+part] ?? []
  const version = revised(id) ? (changed.length ? choiceEdition+1 : choiceEdition)
    : editions[id] ? currentVersion : undefined
  if (!version || record.exerciseEdition===version) return
  if (version===currentVersion && record.exerciseEdition===3) {
    const fields = []
    if (changed.includes('recall')) fields.push('recall','recallDraft')
    if (changed.includes('guess')) fields.push('guess','guessOpen')
    if (changed.includes('exercise')) fields.push('draft','otherDrafts','message')
    const saved = {}
    for (const key of fields) {
      if (!Object.hasOwn(record,key)) continue
      saved[key] = record[key]
      delete record[key]
    }
    if (Object.keys(saved).length) record.thirdLesson = saved
    record.exerciseEdition = currentVersion
    return
  }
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
  record.exerciseEdition = version
}

// 第三版起 A 股和美股按小节出选择题。只有小考换过字的章才发第四版卷。
function examVersion(id) {
  return thirdEdition[id] ? currentVersion : choiceEdition
}

/** 仅在打开试卷时换掉未交的旧草稿。交过的卷及所有历史快照都保留。
 * @param {string} id @param {Paper|undefined} prior @param {number} size
 * @returns {Paper} */
export function openPaper(id,prior,size) {
  const version = revised(id) ? examVersion(id) : editions[id] ? currentVersion : undefined
  if (!version) return prior ?? startPaper(size)
  if (prior?.submitted || prior?.questionVersion===version || (revised(id) && prior && paperVersion(prior)===version)) return prior
  const next = startPaper(size)
  next.questionVersion = version
  if (revised(id)) next.reflectionEdition = version
  if (prior) {
    next.attempts = prior.attempts
    next.replacedDraft = {marks:prior.marks,reflection:prior.reflection}
    if (revised(id)) {
      next.replacedDraft.questionVersion = prior.questionVersion
      if (prior.filingVersion) next.replacedDraft.filingVersion = prior.filingVersion
      next.replacedDraft.secondNote = prior.secondNote
      next.replacedDraft.reflectionEdition = prior.reflectionEdition
      if (prior.unknownReflection) next.replacedDraft.unknownReflection = true
    }
    next.showChange = true
  }
  return next
}

/** @param {string} id @param {number} i @param {import('./tasks.js').Mark} mark
 * @param {Variants} current @param {number} [version] */
export function questionAt(id,i,mark,current,version=1) {
  const archive = editions[id]
  const selected = mark.edition ?? version
  if (selected===3) {
    const previous = thirdEdition[id]?.[i+1]
    return previous ? {...current,...previous} : current
  }
  if (!archive) return current
  switch (selected) {
    case 1: return previousQuestions[id][i]?.quiz ?? current
    case 2: return archive.preview[i] ?? current
    default: return current
  }
}

/** 旧快照有时没有版号。只有仍在查阅同一次交卷，才能从卷面补充版本信息。
 * 早先的交卷不套用补考的版号，作答和成绩一律读取快照。
 * @param {Paper} paper @param {import('./tasks.js').Attempt} attempt */
export function reviewAttempt(paper, attempt) {
  const replaced = paper.replacedDraft
  const source = paper.submitted && attempt===paper.attempts.at(-1) ? paper :
    replaced?.lastAttempt!=null && attempt===paper.attempts[replaced.lastAttempt] ? replaced : null
  if (!source) return attempt
  const marks = attempt.marks.map((mark,i)=>{
    const current = source.marks[i]
    if (mark.edition != null || current?.edition == null || current.turn !== mark.turn) return mark
    return {...mark,edition:current.edition,unknownWording:current.unknownWording}
  })
  return {marks,questionVersion:attempt.questionVersion ?? source.questionVersion}
}

/** 整张旧卷连开放题一起回看。只换错题时，原先写的想法仍和原题配对。
 * @param {string} id @param {Paper} paper @param {import('./story.js').Unit} unit */
export function writtenQuestion(id,paper,unit) {
  if (id==='F1') return previousReflection(id,paper) ?? unit
  return editions[id] && paper.marks.some(mark=>mark.edition<textVersion) ? editions[id] : unit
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
  if (revised(id)) {
    const last = paper.submitted ? paper.attempts.at(-1) : undefined
    const version = paper.submitted ? paperVersion(paper) : examVersion(id)
    const sheet = paper.questionVersion ?? last?.questionVersion
    // 正式站与早期预览都未写版号。补记原题时保留这个事实，直到开启新卷。
    if (paper.submitted && (id==='F11' || id==='F17') && paper.reflectionEdition==null && sheet==null) {
      paper.unknownReflection = true
    }
    paper.reflectionEdition ??= sheet ?? 1
    const filing = id==='U6' && version<choiceEdition ? filingEdition(paper,last) : undefined
    paper.marks.forEach((mark,i)=>{
      const known = mark.edition ?? (i===3 ? filing : undefined) ?? last?.marks[i]?.edition ?? sheet
      // 换选择题的章节中，只有入门课按双题面回看。两地旧卷缺号时按原卷补号。
      if (paper.submitted && known==null && id.startsWith('F') &&
          earlierWording(id,i,mark,current[i]?.first)) mark.unknownWording = true
      // 补考时只给要重答的空格换版，保留答对的旧题和它的批语。
      mark.edition = !paper.submitted && !mark.ok && !mark.draft
        ? version : known ?? (paper.submitted ? 1 : version)
    })
    if (!paper.submitted) paper.questionVersion = version
    paper.questionVersion ??= version
    return current.map((pair,i)=>questionAt(id,i,paper.marks[i],pair,version))
  }
  if (editions[id]) {
    // 逐题版号优先。试卷和交卷快照还可能只记了整卷版号。
    const last = paper.submitted ? paper.attempts.at(-1) : undefined
    if (!paper.submitted) paper.questionVersion = currentVersion
    return current.map((pair,i)=>{
      const mark = paper.marks[i]
      if (!paper.submitted && !mark.ok && !mark.draft) {
        mark.edition = currentVersion
        delete mark.unknownWording
      }
      mark.edition ??= last?.marks[i]?.edition ?? paper.questionVersion ?? last?.questionVersion
      if (mark.edition == null) {
        // 正式版和同一套题的另一版都没记 F6 首题的措辞。补记题库版号时保留这点。
        if (id==='F6' && i===0) mark.unknownWording = true
        mark.edition = 1
      }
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

// 旧卷的开放题问的是房租。作答单独保存，补考换题不能把原笔记移到年终奖题下。
const firstTopics = [
  '这个群能信吗',
  '存款里哪些钱要留出来',
  '没有收入能撑几个月',
  '欠的钱先还还是先投',
  '同一辆车，钱往哪边走',
  '亏多少会睡不着'
]
const rent = {
  reflection:'朋友准备把下周交房租的钱转进群里发来的软件。你会请他先停在哪一步，想清哪两件事？',
  check:'先别转钱。独立核对机构和软件的来历，再问这笔钱什么时候要用，拿不回来会影响什么。'
}

/** @param {string} id @param {{marks:import('./tasks.js').Mark[], questionVersion?:number}} paper @param {number} i @param {string} current */
export function paperTopic(id, paper, i, current) {
  const version = paper.marks[i].edition ?? paper.questionVersion ?? 1
  if (id==='F1' && version===1) return firstTopics[i] ?? current
  return editions[id] && version<textVersion ? editions[id].sections[i] : current
}

/** 在读题版号之前识别只写了开放题、还没有填其他格的旧草稿。
 * @param {string} id @param {Paper} paper */
export function noteEdition(id, paper) {
  if (id !== 'F1' || paper.reflectionEdition != null || !paper.reflection?.trim()) return
  if (paper.marks.every(mark => mark.edition !== edition)) paper.reflectionEdition = 1
}

/** @param {string} id @param {Paper} paper */
export function previousReflection(id, paper) {
  if (id !== 'F1') return undefined
  if (paper.reflectionEdition === 1 || paper.marks.every(mark => mark.edition === 1)) return rent
  return undefined
}
