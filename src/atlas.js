import {archivedAttempt,revised} from './chapter-editions.js'
import {trialMap,trialResume} from './trial-frame.js'
import {chartGuide} from './revisit.js'
import {isObservation} from './entry-math.js'
import {isUsTrial,checkedPaper} from './us-trial.js'
import {paperQuestions} from './units.js'
import {el, link} from './dom.js'
import {svg} from './widgets.js'
import {db} from './store.js'
import {catalog, companyBooks, openChapters, openSections, chaptersIn, stages, volumes, readingOrder, sectionKey, studyPath} from './catalog.js'
import {completed, validPlace, readingPath, stageReview} from './progress.js'
import {available, partsOf, units} from './units.js'
import {nextPart} from './outline.js'

const levels = ['入门','基础','进阶','高阶']

function difficulty(level) {
  const bars = el('span','difficulty')
  bars.setAttribute('role','img')
  bars.setAttribute('aria-label','难度：' + level)
  const rank = level === '综合' ? 4 : levels.indexOf(level) + 1
  for (let i = 0; i < 4; i++) bars.append(el('i',i < rank ? 'filled' : ''))
  return bars
}

function diagram() {
  const path = svg('svg',{class:'atlas-diagram', viewBox:'0 0 350 132',role:'group',
    'aria-label':'' + chaptersIn('F').length + ' 章共同基础之后，可任选 A 股或美股。点文字跳到对应板块。'})
  path.append(svg('path',{fill:'none',stroke:'currentColor','stroke-width':3,
    d:'M2 108H32V98H62V88H92V78H122V68H152V58H204Q222 58 222 42V36Q222 20 240 20H262M204 58Q222 58 222 74V80Q222 96 240 96H262'}),
  svg('text',{x:2,y:128,class:'caption'},'从零开始'))
  function label(key, x, y, title, count) {
    const item = svg('a',{href:'#map/' + key})
    item.append(svg('rect',{x:x-4,y:y-18,width:80,height:43,fill:'transparent'}),
      svg('text',{x,y,class:'name'},title),svg('text',{x,y:y+18,class:'caption'},count + ' 章'))
    path.append(item)
  }
  label('F',42,42,'共同基础',chaptersIn('F').length)
  label('A',272,20,'A 股',chaptersIn('A').length)
  label('U',272,96,'美股',chaptersIn('U').length)
  return path
}

function status(chapter) {
  const {id, count} = chapter
  if (!available(id)) return '准备中'
  const size = partsOf(id).length
  const done = completed(db,chapter)
  const task = /^[AU]/.test(id) && revised(id) ? null : stageReview(db,id)
  if ((isUsTrial(id) || isObservation(id)) && !revised(id)) {
    const paper = db.papers?.[id]
    const checked = checkedPaper(paper,units[id].reflectionPoints.length,units[id].secondReflection?.points?.length)
    if (checked) return task.passed ? '本章过关' : '小考通过，情景待核对'
    if (paper?.attempts.some(attempt=>attempt.score===100)) return '客观题全对，待自查'
    if (task.passed) return '情景通过，待做小考'
  }
  const passed = book=>db.papers?.[book.key]?.attempts.some(attempt =>
    attempt.marks.length===(archivedAttempt(book.key,attempt)?.questions ?? paperQuestions(chapter,book)).length && attempt.score===100)
  if (size === count && (volumes(chapter).every(passed) || (id==='F11' && companyBooks.every(passed)))) {
    if (task) return task.passed ? '小考和综合任务通过' : '小考通过，综合任务待核对'
    return '小考通过'
  }
  if (task?.passed) return '综合任务通过，小考待完成'
  if (done === count) return ((isUsTrial(id) || isObservation(id)) && !revised(id)) ? '已读完，待核对' : '已学完'
  if (done) return '已学 ' + done + ' 节'
  if (db.lastRead?.id === id) return '在读'
  return size === count ? '可以学' : '开放 ' + size + ' 节'
}

/** @param {import('./catalog.js').Chapter} chapter */
function entry(chapter) {
  const {id, title, level, count, sections, planned} = chapter
  const row = el('details',available(id) ? 'entry ready' : 'entry')
  row.setAttribute('name','chapter')
  row.id = 'entry-' + id
  const summary = el('summary')
  const copy = el('span','entry-copy')
  copy.append(el('span','entry-name',title), el('small','',(count ? count + ' 节，' : '') + status(chapter)))
  summary.append(el('span','entry-id',id.replace(/^F/,'')),copy,difficulty(level))
  const children = el('ol','entry-parts')
  for (const n of readingOrder(chapter)) {
    const volume = chapter.volumes?.find(v=>v.first<=n && v.last>=n)
    const text = (volume ? volume.label+' · ' : '')+(planned ?? sections)[n-1]
    const item = el('li')
    const done = db.study?.[sectionKey(id,n)]?.done
    item.append(units[id]?.parts[n] ? link(studyPath(id,n),text + (done ? ' ✓' : ' →')) :
      el('span','',text + (planned && !volume ? '' : '（准备中）')))
    children.append(item)
  }
  row.append(summary)
  if (count) row.append(children)
  else row.append(el('p','note',chapter.goal + '。'))
  if (available(id)) row.append(link('chapter/' + id,'进入这一章 →','text-link'))
  return row
}

function forkLink(small = false) {
  if (!available('compare')) return el('span','note','分岔口准备中')
  return link('compare',small ? '直接去分岔口' : '去分岔口',small ? 'text-link' : 'button-primary')
}

function foundation() {
  const steps = el('div','stair')
  steps.id = 'block-F'
  steps.setAttribute('role','group')
  steps.setAttribute('aria-label','共同基础')
  stages.forEach((stage,index) => {
    const step = el('section','map-stage')
    step.style.setProperty('--rise', String(stages.length - 1 - index))
    const title = el('div','stage-title')
    const rank = el('span','rank')
    rank.append(difficulty(stage.level),stage.level)
    title.append(el('h2','',stage.title),rank)
    step.append(title,...catalog.filter(c => c.group === stage.id).map(entry))
    if (index === 1) {
      const note = el('div','early-fork')
      note.append(el('strong','','学到这里，就可以往下走。'),'后面四段随时补。',el('br'),forkLink(true))
      step.append(note)
    }
    if (index === 1 || index === 5) step.append(el('div','stem'))
    steps.append(step)
  })
  return steps
}

function market(id, name, caption, guide=false) {
  const section = el('section','market-path')
  section.id = 'block-' + id
  const heading = el('div','market-name')
  heading.append(el('h2','',name),el('small','',caption))
  section.append(heading)
  if (guide) section.append(chartGuide('美股板块'))
  const chapters = catalog.filter(chapter => chapter.group === id)
  for (const level of new Set(chapters.map(chapter => chapter.level))) {
    const group = el('div','level-group')
    const rank = el('div','note',level)
    const groupList = el('div','market-list')
    rank.append(difficulty(level))
    groupList.append(...chapters.filter(c => c.level === level).map(entry))
    group.append(rank,groupList)
    section.append(group)
  }
  return section
}

function crossing() {
  const meeting = el('section','meeting')
  meeting.id = 'block-compare'
  const join = el('div','meeting-lines')
  join.append(el('strong','','学完前两段，就可以往下走'),el('span','','后面四段随时回来学'))
  const split = el('div','split-path')
  split.append(el('i'),el('i'))
  meeting.append(join,el('h2','','到这里，分成两条路'),el('p','','同一笔买卖，在两边各走一遍。'),forkLink(),split)
  return meeting
}

function opening(progress) {
  const lead = el('div','atlas-intro')
  if (progress) {
    const full=catalog.filter(c=>c.count>0&&c.count===partsOf(c.id).length)
    const summary=full.length===catalog.length?'基础与两地市场全部 '+full.length+' 章、'+openSections+' 节都已开放。':
      '已完成 '+full.length+' 章，共 '+catalog.length+' 章。'
    lead.append(el('h1','','建设进度'),el('p','lead',summary+'分岔口另列。每章下方显示你自己的学习进度。'))
  } else {
    const headline = el('h1')
    headline.append('先走一段共同的路，',el('br'),'再分成两条')
    lead.append(headline,el('p','lead','已开放 ' + openChapters.length + ' 章、' + openSections + ' 节。共同基础 ' + chaptersIn('F').length + ' 章全部可学，之后只学一边也行。'))
  }
  const resume = validPlace(db.lastRead) && units[db.lastRead.id]?.parts[db.lastRead.part]
  const id = resume ? db.lastRead.id : 'F1'
  const legend = el('div','atlas-legend')
  for (const level of levels) legend.append(difficulty(level),level)
  const trial = trialResume()
  lead.append(diagram(),link(trial?.path ?? readingPath(db,id,nextPart(id)),trial || resume ? '继续上次的学习' : '从“这个群能信吗”开始','button-primary'),legend)
  return lead
}

export function mapPage(progress = false) {
  const root = el('section','atlas')
  const branches = el('div','branches')
  branches.append(market('A','A 股',chaptersIn('A').length + ' 章，人民币'),market('U','美股',chaptersIn('U').length + ' 章，美元',!progress))
  root.append(opening(progress),foundation(),crossing(),branches,trialMap(difficulty),
    el('p','atlas-caption note','点章名可以展开目录。已开放的章节都可以直接打开。只买指数基金、不做交易，也是一种选择。'))
  return root
}
