import {stageOne} from './stage-one.js'
import {stageTwo} from './stage-two.js'
import {overnightPassed} from './overnight-math.js'
import {delistingPassed} from './delisting-math.js'
import {optionsPassed} from './options-math.js'
import {graduationPassed} from './graduation-math.js'
import {creditPassed} from './credit-math.js'
import {conditionsPassed} from './conditions-math.js'
import {gridPassed} from './grid-math.js'
import {rulesPassed} from './rules-math.js'
import {screenPassed} from './screen-math.js'
import {leveragePassed} from './leverage-math.js'
import {distributionsPassed} from './distributions-math.js'
import {candidatePassed} from './candidate-math.js'
import {phasesPassed} from './phases-math.js'
import {tracesPassed} from './traces-math.js'
import {payoutPassed} from './payout-math.js'
import {rankingsPassed} from './rankings-math.js'
import {queueingPassed} from './queueing-math.js'
import {rotationPassed} from './rotation-math.js'
import {leadersPassed} from './leaders-math.js'
import {sentimentPassed} from './sentiment-math.js'
import {climatePassed} from './climate-math.js'
import {noticesPassed} from './notices-math.js'
import {lockedPassed} from './locked-math.js'
import {fundPassed} from './fund-math.js'
import {nightPassed} from './night-math.js'
import {exitsPassed} from './exit-math.js'
import {photosPassed} from './turn-math.js'
import {messagePassed} from './trend-math.js'
import {screeningPassed} from './indicator-math.js'
import {drillPassed} from './watch-drill.js'
import {isUsTrial} from './us-trial.js'
import {isTrial} from './entry-math.js'
import {readingOrder, sectionKey, studyPath, findChapter, volumeFor, volumeByKey} from './catalog.js'

/**
 * 沿用原记录的容器，新版只写 study、papers、lastRead 和设置。
 * 不把旧版试卷的及格记录换算成一组未经练习的新节。
 * @typedef {{guess?:string, guessOpen?:boolean, value?:number, draft?:string, message?:string, done?:boolean,
 *   previousMoney?:{guess?:string,recall?:string,ending?:import('./story-end.js').StoryState},
 *   exerciseEdition?:number, previousLesson?:SectionProgress, thirdLesson?:SectionProgress, previousExercise?:{draft?:string,message?:string},
 *   otherDrafts?:string[], turn?:number, recall?:string, recallDraft?:string, note?:string, art?:Record<string,any>,
 *   stageCheck?:import('./stage-check.js').StageCheckState,
 *   example?:SectionProgress, arrival?:{recall?:string}, openedLoan?:boolean, ending?:import('./story-end.js').StoryState, tried?:boolean}} SectionProgress
 * @typedef {{id:string, part:number, story?:boolean, exam?:boolean}} Place
 */

/** @returns {SectionProgress} */
export function progress(db, id, part) {
  db.study ??= {}
  return db.study[sectionKey(id, part)] ??= {}
}

export function completed(db, chapter) {
  return chapter.sections.filter((_, i) => db.study?.[sectionKey(chapter.id, i + 1)]?.done).length
}

/** 两个旧样板分别从持仓演算、限价图继续。中性示例继承相同量纲的输入，
 * 原来的两套数据保持原位，并在档案显示，不把两地的考试合并。 */
export function oldPath(route, sub) {
  if (route === 'lesson' && sub === '1') return studyPath('F6', 2)
  if (route === 'lesson' && sub === '2' || route === '4') return studyPath('F5', 4)
  return ''
}

export function restoreTools(db) {
  for (const key of ['chart', 'position', 'stop', 'replay']) {
    const saved = db[key + '-us']
    if (saved != null) db[key + '-base'] ??= structuredClone(saved)
  }
}

/** @param {Place} place */
export function validPlace(place) {
  return Number.isInteger(place?.part) && !!findChapter(place.id)?.sections[place.part - 1]
}

/** 通常章末情景和末节共用一份存档。A8 单独保存三天流水。分篇时，篇号只用在情景、试卷和续读。 */
export function storyPath(key) {
  if (key.startsWith('F11/')) return ''
  const book = volumeByKey(key)
  return book && (book.id.startsWith('F') || book.id==='A4' || book.id==='U3' || isTrial(book.id) || isUsTrial(book.id)) && findChapter(book.id)?.sections.length ? 'story/' + key : ''
}

/** @param {Place} place */
export function rememberPlace(db,place) {
  delete db.trialLast
  db.lastRead = place
  const book = volumeFor(place.id,place.part)
  if (book?.label) {
    db.volumePlaces ??= {}
    db.volumePlaces[book.key] = place
  }
}

export function readingPath(db, id, part) {
  const book = volumeFor(id,part)
  const saved = db.volumePlaces?.[book?.key] ?? db.lastRead
  if (book && saved?.id === id && saved.part === part) {
    if (saved.exam) {
      if (id==='F11' && !db.papers?.F11) {
        const prior = part<=4 ? 'F11/1' : 'F11/2'
        if (db.papers?.[prior]?.submitted) return 'exam/'+prior
      }
      return 'exam/'+book.key
    }
    if (saved.story && storyPath(book.key)) return storyPath(book.key)
  }
  return studyPath(id,part)
}

export function resume(db, id, book = null) {
  const saved = book ? db.volumePlaces?.[book.key] : db.lastRead
  if (saved?.id===id && validPlace(saved) && (!book || book.parts.includes(saved.part))) return saved.part
  const chapter = findChapter(id)
  const order = book?.parts ?? readingOrder(chapter).filter(n=>chapter.sections[n-1])
  return order.find(part => !db.study?.[sectionKey(id, part)]?.done) ?? order[0]
}

// 独立的小任务沿用末节的存档容器，不占用原来的章末选择或小考。
/** @type {Record<string,import('./stage-check.js').StageCheckSpec>} */
export const stageChecks = {F4:stageOne,F8:stageTwo}

/** 每个综合任务按路线保存。小考满分或只做完最后一节，都不能替代验算。 */
export function stageReview(db,id) {
  const chapter = findChapter(id)
  if (chapter && stageChecks[id]) {
    const key = sectionKey(id,readingOrder(chapter).at(-1))
    return {label:stageChecks[id].label,passed:db.study?.[key]?.stageCheck?.passed===true}
  }
  if (!chapter?.task || !storyPath(id)) return null
  if (id==='A8') return {label:chapter.task,passed:drillPassed(db.watchDrill)}
  const part = readingOrder(chapter).at(-1)
  if (!part || !chapter.sections[part-1]) return null
  const record = db.study?.[sectionKey(id,part)]
  const previous = record?.previousLesson?.ending?.reviews
  // A 股的旧情景有的要走齐几条路。归档后继续用原核对条件，不把一条算成全部。
  if (!id.startsWith('A') && previous && Object.values(previous).some(review=>review?.passed===true)) {
    return {label:chapter.task,passed:true}
  }
  /** @type {Record<string,import('./story-end.js').Review>} */
  const reviews = (id.startsWith('A') ? previous : null) ?? record?.ending?.reviews ?? {}
  const routes=Object.keys(reviews).filter(route=>reviews[route]?.passed===true)
  if (id==='A15') return {label:chapter.task,passed:photosPassed(routes)}
  if (id==='A17') return {label:chapter.task,passed:lockedPassed(routes)}
  if (id==='A18') return {label:chapter.task,passed:noticesPassed(routes)}
  if (id==='A19') return {label:chapter.task,passed:climatePassed(routes)}
  if (id==='A20') return {label:chapter.task,passed:sentimentPassed(routes)}
  if (id==='A21') return {label:chapter.task,passed:leadersPassed(routes)}
  if (id==='A23') return {label:chapter.task,passed:candidatePassed(routes,record?.previousLesson?.ending?.originals ?? record?.ending?.originals ?? {})}
  if (id==='A24') return {label:chapter.task,passed:phasesPassed(routes,db.study?.['A24/3']?.art?.diaries)}
  if (id==='A25') return {label:chapter.task,passed:tracesPassed(routes)}
  if (id==='A26') return {label:chapter.task,passed:payoutPassed(routes)}
  if (id==='A27') return {label:chapter.task,passed:rankingsPassed(routes)}
  if (id==='A28') return {label:chapter.task,passed:queueingPassed(routes)}
  if (id==='A29') return {label:chapter.task,passed:screenPassed(routes,db.study?.['A29/2']?.art)}
  if (id==='A30') return {label:chapter.task,passed:rulesPassed(routes)}
  if (id==='A31') return {label:chapter.task,passed:gridPassed(routes)}
  if (id==='A32') return {label:chapter.task,passed:conditionsPassed(routes)}
  if (id==='A33') return {label:chapter.task,passed:creditPassed(routes)}
  if (id==='A34') return {label:chapter.task,passed:graduationPassed(routes,db.graduation?.A)}
  if (id==='U10') return {label:chapter.task,passed:optionsPassed(routes)}
  if (id==='U11') return {label:chapter.task,passed:delistingPassed(routes)}
  if (id==='U12') return {label:chapter.task,passed:overnightPassed(routes,db.graduation?.U)}
  if (id==='U9') return {label:chapter.task,passed:leveragePassed(routes)}
  if (id==='A22') return {label:chapter.task,passed:rotationPassed(routes)}
  if (id==='U8') return {label:chapter.task,passed:distributionsPassed(routes)}
  if (id==='A16') return {label:chapter.task,passed:exitsPassed(routes)}
  if (id==='U6') return {label:chapter.task,passed:nightPassed(routes)}
  if (id==='U7') return {label:chapter.task,passed:fundPassed(routes)}
  if (id==='A14') return {label:chapter.task,passed:messagePassed(routes)}
  if (id==='A13') return {label:chapter.task,passed:screeningPassed(routes)}
  if (id==='A12') {
    // 甲组给足户的小亏与打平，再加两张分别缺股、缺钱的余额单。
    const required=['0/0/1/0/0/1','0/1/1/0/0/1','0/1/1/1/0/1','1/0/1/1/0/1']
    return {label:chapter.task,passed:required.every(key=>routes.includes(key))}
  }
  if (id==='A11') {
    // 乙组要保留上午便签，同刻比较，再核收盘。先错比全天的可在原处改正。
    return {label:chapter.task,passed:routes.some(route=>/^1\/0\/0\/[01]\/1$/.test(route))}
  }
  if (id==='A10') {
    // 合并过就得拆回。乙组可以单独选择保留两根，核到第三天。
    const split=routes.some(route=>/^[01]\/0\/0\/1\/[01]\/[01]$/.test(route))
    const third=routes.some(route=>/^1\/(?:0\/0|1)\/1\/[01]\/1$/.test(route))
    return {label:chapter.task,passed:split && third}
  }
  if (id==='A9') {
    // 乙组，周收低于周开，月末周一却是长下影阳线。只核标题和比较起点。
    const tickets=routes.filter(route=>/^[01]\/[01]\/[01]\/[01]\/[01]$/.test(route))
    const passed=['1/0/1/','1/1/0/'].every(prefix=>tickets.some(key=>key.startsWith(prefix))) &&
      ['0','1'].every(mode=>tickets.some(key=>key.split('/')[3]===mode))
    return {label:chapter.task,passed}
  }
  return {
    label:chapter.task,
    passed:Object.entries(reviews).some(([route,review])=>{
      if (review?.passed!==true) return false
      if (id!=='A7') return true
      // 组别、第二笔和下午小票都相同，只有最后的比较对象不同。
      return /^[01]\/[01]\/[01]\/0$/.test(route) && reviews[route.slice(0,-1)+'1']?.passed===true
    })
  }
}
