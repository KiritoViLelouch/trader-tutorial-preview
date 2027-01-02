import {el} from './dom.js'
import {currentFrame} from './story.js'
import {feedback,questionAnswer} from './tasks.js'
import {reviewAnswers} from './assessment.js'
import {recordedDecision} from './decision.js'
import {currentEnding} from './chapter-editions.js'
import {linesStory} from './lines-story.js'
import {operatingStory} from './economy-story.js'
import {monthlyStory,repairStory} from './investing-stories.js'
import {originalRepair} from './previous-repair.js'
import {rivalStory,closingStory} from './business-stories.js'
import {quoteStory} from './pricing-story.js'
import {bulletinStory} from './bulletin.js'
import {storyTable} from './story-end.js'
import {originalReport,reportStory} from './methods-story.js'
import {previousSheet} from './score-sheet.js'

/** @type {Record<string,import('./story-end.js').StoryModel>} */
const prior = {
  F9:originalRepair,F10:monthlyStory,'F11/1':rivalStory,'F11/2':closingStory,
  F12:quoteStory,F13:operatingStory,F14:bulletinStory,F15:linesStory
}

// 只按历史路线重放题目，不挂接新卷的提交、重试或账户更新事件。
export function previousStories(card,id,record) {
  // 有人升级后直接打开档案，此时旧路线还在原位。
  const ending = record?.previousLesson?.ending ?? (currentEnding(id,record) ? null : record?.ending)
  if (!ending) return
  if (id==='F10' && ending.plan?.saved) card.append(recordedDecision(ending.plan.saved))
  if (id!=='F17' && !prior[id]) return
  for (const [key,review] of Object.entries(ending.reviews ?? {})) {
    if (!(review?.submitted || review?.passed)) continue
    const [variantIndex,...choices] = key.split('/').map(Number)
    // 正式站没有文字自查确认位。后来的试卷在成功提交时同时保存这两项。
    const original = id==='F17' && !ending.sheets?.[key]?.confirmed
    const model = id==='F17' ? (original?originalReport:reportStory) : prior[id]
    const state = {...ending,variantIndex,choices}
    const route = currentFrame(model,state)
    if (route.index!==variantIndex || route.choices.length!==choices.length) continue
    if (id==='F17' ? choices.length!==4 || review.answers?.length!==5 : !route.frame.checks) continue
    const saved = el('details','terms old-route')
    saved.dataset.path = key
    saved.dataset.book = id
    saved.append(el('summary','','旧版 · '+model.title+' · '+model.variants[variantIndex]+(review.passed?' · 已核对通过':' · 已作答')))
    saved.ontoggle = ()=>{
      if (!saved.open || saved.children.length>1) return
      renderRecord(saved,model,state,key,route.frame)
      if (id==='F9') {
        const other = el('details','legacy-wording')
        other.append(el('summary','','核对另一版原文'),el('p','note','存档没记题面版本。上面是早版，下面是后版。'))
        renderRecord(other,repairStory,state,key,currentFrame(repairStory,state).frame)
        saved.append(other)
      }
    }
    card.append(saved)
  }
}

/** @param {HTMLElement} saved @param {import('./story-end.js').StoryModel} model
 * @param {import('./story-end.js').StoryFrame} frame */
function renderRecord(saved,model,state,key,frame) {
  const {variantIndex,choices} = state
  const review = state.reviews[key]
  for (const [i,picked] of choices.entries()) {
    const step = currentFrame(model,{...state,choices:choices.slice(0,i)}).frame
    saved.append(el('p','',step.story),el('h3','',step.prompt))
    for (const [index,option] of step.choices.entries()) {
      saved.append(el('p','note',option+(index===picked?'（你的选择）':'')))
    }
  }
  for (const line of frame.log) saved.append(el('p','note',line))
  saved.append(el('p','',frame.story),el('p','',frame.prompt))
  if (frame.table) saved.append(storyTable(frame.table))
  if (frame.readings) saved.append(el('p','note',frame.readings.hint))
  if (model===originalReport || model===reportStory) {
    previousSheet(saved,state,key,variantIndex,choices,model===originalReport)
    return
  }
  for (const [i,task] of frame.checks.entries()) {
    const draft = review.answers?.[i] ?? ''
    const score = feedback(task,draft)
    saved.append(el('h3','',task.prompt))
    if (task.hint) saved.append(el('p','note',task.hint))
    if (task.options) saved.append(...reviewAnswers(task,{draft:score.missing?'未选':draft,ok:score.ok,turn:0}))
    else saved.append(el('p','note','你的答案　'+draft+' '+task.unit+'　正确答案　'+questionAnswer(task)))
    saved.append(el('p','',score.text))
  }
  for (const line of frame.findings ?? []) saved.append(el('p','',line))
  if (review.passed && typeof frame.passedText==='string') saved.append(el('p','',frame.passedText))
  if (frame.conclusion) saved.append(el('p','',frame.conclusion))
}
