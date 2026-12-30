import {isUsTrial,chapterNote} from './us-trial.js'
import {el, link} from './dom.js'
import {trialNote,isTrial,isObservation} from './entry-math.js'
import {recordedDecision} from './decision.js'
import {db} from './store.js'
import {catalog, openChapters, openSections, numberFor, volumes, ordinal, sectionKey, studyPath, blockName, fork} from './catalog.js'
import {completed, resume, storyPath, readingPath, stageReview, stageChecks} from './progress.js'
import {reviewAnswers} from './assessment.js'
import {questionAt,paperTopic} from './foundation-history.js'
import {variant,gradeQuestion} from './tasks.js'
import {available, partsOf, units} from './units.js'

export function nextPart(id) {
  const part = resume(db,id)
  return units[id]?.parts[part] ? part : partsOf(id)[0]
}

/** @param {import('./catalog.js').Chapter} chapter */
export function contents(chapter, current = 0, book = volumes(chapter)[0]) {
  const nav = el('nav','contents')
  nav.setAttribute('aria-label','小节目录')
  const {id} = chapter
  book.parts.forEach(part => {
    const title = chapter.sections[part-1]
    const active = !!units[id]?.parts[part]
    const done = db.study?.[sectionKey(id,part)]?.done
    const item = active ? link(studyPath(id,part),'') : el('div')
    if (part === current) item.setAttribute('aria-current','step')
    item.append(el('span','', String(ordinal(chapter,part)).padStart(2,'0')),el('span','',title),
      el('small','',!active ? '准备中' : done ? '已完成' : part === current ? '在读' : '→'))
    nav.append(item)
  })
  if (id!=='A8' && storyPath(book.key)) nav.append(link(storyPath(book.key),chapter.task?'章末小情景 · '+chapter.task+' →':'章末小情景 →','text-link'))
  const check = stageChecks[id]
  if (check) nav.append(link(check.path,check.label+' →','text-link'))
  nav.append(link('exam/' + book.key,'直接做题 →','text-link'))
  if (id==='A8') nav.append(link(storyPath(id),'三天演练 · '+chapter.task+' →','text-link'))
  return nav
}

export function chapterPage(chapter) {
  const page = el('section','narrow')
  const {id,title,level,count,goal} = chapter
  page.append(el('p','eyebrow',blockName(id) + ' · ' + numberFor(id) + '　' + level + ' · ' + count + ' 节'),
    el('h1','',title),el('p','lead',goal + '。'))
  if (isUsTrial(id)) page.append(el('p','note',chapterNote(id)+'。机构、人物、号码和报价均为虚构。不接真实账户，不构成开户、投资或税务建议。客观题全对、开放题逐项自查、章末情景核对通过，才算过关。'))
  else if (id==='A1') page.append(el('p','note',trialNote(id)+'。境内普通个人通过境内证券公司，用本人普通账户首次申请。不涉及特殊身份、机构、信用交易或旧权限衔接。'))
  else if (id==='A8') page.append(el('p','note',trialNote(id)+'。沪市主板普通交易日，假设不停牌。每节之间不自动下单。小考客观题全对、逐项自查、完成三天演练后过关。'))
  else if (isObservation(id)) page.append(el('p','note',trialNote(id)+(Number(id.slice(1))>=23?'。单列的真实资料另标日期。':'。公司和行情均为虚构。')+'试算不改练习账户。小考全对、逐项自查并核对章末情景后过关。'))
  else if (isTrial(id)) page.append(el('p','note',trialNote(id)+' · 不改变原账户。'))
  for (const book of volumes(chapter)) {
    if (book.label) page.append(el('h2','',book.label+' · '+book.title))
    if (!book.parts.length) {
      page.append(el('p','note','准备中'))
      continue
    }
    const part = book.label ? resume(db,id,book) : nextPart(id)
    const start = readingPath(db,id,part)
    const action = start === storyPath(book.key) ? '继续章末小情景 →' :
      start.startsWith('exam/') ? '继续小考 →' : '从第 ' + ordinal(chapter,part) + ' 节开始 →'
    const cta = link(start,action,'button-primary full')
    if (book.label) cta.setAttribute('aria-label',book.label+'，'+action)
    page.append(contents(chapter,0,book),cta)
  }
  return page
}

function archive() {
  const box = el('section','archive')
  for (const market of ['us','cn']) {
    const where = market === 'us' ? '美股' : 'A 股'
    for (const [lesson,title] of Object.entries({'1':'持仓与补仓','2':'市价单、限价单和止损单'})) {
      const old = db['exam-' + lesson + '-' + market]
      if (!old) continue
      const outer = el('details')
      outer.append(el('summary','',where + ' · ' + title + (old.passed ? ' · 已通过' : ' · 练习中')))
      for (const attempt of old.attempts ?? []) {
        const n = Object.values(attempt.results).filter(m => m.ok).length
        outer.append(el('p','note',new Date(attempt.at).toLocaleString('zh-CN') + '　' + n + ' / 6 正确'))
      }
      if (old.note) outer.append(el('blockquote','',old.note))
      const drafts = Object.entries(old.values ?? {}).filter(([,value]) => String(value).trim())
      if (drafts.length) outer.append(el('p','note','上次填写的原始记录（选择题从 0 计）'),
        el('p','',drafts.map(([i,v]) => '第 ' + (Number(i)+1) + ' 题　' + v).join('、')))
      box.append(outer)
    }
  }
  if (db.history.length) box.append(el('p','note','保留更早的答题记录 ' + db.history.length + ' 条。'))
  if (box.childElementCount) box.prepend(el('h2','','旧版记录'),
    el('p','note','记录按当时的练习保留，未折算成新章节的成绩。'))
  return box
}

export function historyPage() {
  const root = el('section','narrow history')
  root.append(el('h1','','学习档案'),el('p','lead','已开放 ' + openChapters.length + ' 章、' + openSections + ' 节，另有分岔口。练习、作答和进度保存在这台设备的浏览器里。'))
  for (const chapter of [...catalog, fork]) {
    const {id, title} = chapter
    if (!available(id)) continue
    const card = el('section')
    card.append(link(readingPath(db,id,nextPart(id)),title + ' →','text-link'),
      el('p','note','完成 ' + completed(db,chapter) + ' / ' + chapter.count + ' 节'))
    for (const book of volumes(chapter)) {
      if (!book.parts.length) continue
      const key = book.key
      if (book.label) card.append(link(readingPath(db,id,resume(db,id,book)),book.label+' · '+book.title+' →','text-link'))
      for (const attempt of db.papers?.[key]?.attempts ?? []) {
        const title = new Date(attempt.at).toLocaleString('zh-CN') + '　'+book.label+'小考 ' + attempt.score + ' 分'
        if (!units[id].recall.verbatim) {
          card.append(el('p','note',title))
          continue
        }
        // 补考后也可以逐题展开当时的题目和批语。只在展开时创建长卷。
        const saved = el('details','terms')
        saved.append(el('summary','',title))
        saved.ontoggle = ()=>{
          if (!saved.open || saved.children.length>1) return
          for (const [i,mark] of attempt.marks.entries()) {
            const lesson = units[id].parts[i+1]
            if (!lesson) continue
            const pair = questionAt(id,i,mark,lesson.quiz,attempt.questionVersion)
            const task = variant(pair,mark.turn)
            saved.append(el('h3','',paperTopic(id,i,mark,lesson.question)),el('p','',task.prompt),
              ...reviewAnswers(task,mark),el('p','',gradeQuestion(task,mark).text))
          }
        }
        card.append(saved)
      }
      const check = stageChecks[id]
      if (check) {
        const passed = stageReview(db,id).passed
        card.append(link(check.path,check.label+(passed?' · 已核对通过':' · 可以核对')+' →','text-link'))
      }
      const ending = db.study?.[id + '/' + book.parts.at(-1)]?.ending
      if (id==='F10' && ending?.plan?.saved) card.append(recordedDecision(ending.plan.saved))
      if (ending?.reviews || (id==='A8' && db.watchDrill)) {
        const passed = stageReview(db,key)?.passed ?? Object.values(ending.reviews).some(review=>review.passed)
        card.append(link(storyPath(key),(chapter.task ?? book.label+'章末情景')+' · '+(passed?'已核对通过':'接着核对')+' →','text-link'))
      }
    }
    root.append(card)
  }
  const plan = db.study?.['F8/4']?.art?.plan
  if (plan) {
    root.append(el('h2','','我的模拟计划'),
      el('p','','晴天茶铺，每股 100 元买 5 股。跌到 ' + plan.trigger + ' 元或更低时尝试卖出。'),
      el('blockquote','',plan.reason),
      link(studyPath('F8',4),'打开计划和四种走势 →','text-link'))
  }
  if (db.beforeSellQueue) {
    const old = db.beforeSellQueue
    const saved = el('details')
    saved.append(el('summary','','美股第 3 章 · 更新卖单演示前的作答'),
      el('p','note','第 2 节已改为看全国最低卖价和线上的卖单。小考题的选项与原来的得分都保留了。'))
    if (old.guess != null) saved.append(el('p','','原先猜的是「' +
      ['一直卖到收盘','这只股票暂停 5 分钟','全市场停一天'][Number(old.guess)] + '」。'))
    if (old.draft != null) saved.append(el('p','','原练习选了「' +
      ['会，今天跌得多','不会，及时回来了'][Number(old.draft)] + '」。'))
    root.append(saved)
  }
  if (db.beforeSplit) {
    const saved = el('details')
    saved.append(el('summary','','补齐章节前的作答'))
    const old = db.beforeSplit.section
    if (old?.guess != null) {
      saved.append(el('p','','补仓前的 6 股再加 5 股，股价每跌 1 元少多少？当时猜了 ' +
        ['5','6','11'][Number(old.guess)] + ' 元。'))
    }
    if (old?.draft != null) saved.append(el('p','','原有 4 股再加 3 股，每股跌 2 元。上次填写「' + old.draft + '」。' + (old.message ?? '')))
    for (const id of ['F6','F7','F8']) {
      const paper = db.beforeSplit[id]
      if (!paper) continue
      saved.append(el('p','','第 ' + id.slice(1) + ' 章原卷（按当时顺序）'))
      paper.marks.forEach((mark,index) => {
        if (mark.draft !== '') saved.append(el('p','note','第 ' + (index+1) + ' 题　' + mark.draft + (mark.ok ? '　已答对' : '')))
      })
      if (paper.reflection) saved.append(el('blockquote','',paper.reflection))
    }
    root.append(saved)
  }
  root.append(archive())
  return root
}
