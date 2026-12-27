import {el, link} from './dom.js'
import {db} from './store.js'
import {catalog, numberFor, sectionKey, stages, studyPath, blockName, fork} from './catalog.js'
import {completed, resume, validPlace} from './progress.js'
import {available, partsOf, units} from './units.js'

export function nextPart(id) {
  const part = resume(db,id)
  return units[id]?.parts[part] ? part : partsOf(id)[0]
}

function result(chapter) {
  const full = partsOf(chapter.id).length === chapter.count
  const passed = db.papers?.[chapter.id]?.attempts.some(attempt => attempt.score === 100)
  const n = completed(db,chapter)
  if (full && passed) return '✓ 小考通过'
  if (n) return n + ' / ' + chapter.count + ' 节'
  if (full) return '查看章节'
  return '已开 ' + partsOf(chapter.id).length + ' 节'
}

function row(chapter, current) {
  const {id,title,level,count,goal} = chapter
  const entry = el('li',current ? 'current' : '')
  const open = available(id)
  const box = open ? link('chapter/' + id,'','course-row') : el('div','course-row')
  const copy = el('div','course-copy')
  copy.append(el('strong','',title),el('span','goal',goal),
    el('small','',level + ' · ' + count + ' 节'))
  box.append(el('span','chapter-no',numberFor(id)),copy,
    el('small','status',open ? result(chapter) : '准备中'))
  entry.append(box)
  if (current && open) {
    entry.append(link(studyPath(id,nextPart(id)),db.lastRead?.id === id ? '继续学习 →' : '开始学习 →','button-primary full'))
  }
  return entry
}

function list(group, current) {
  const list = el('ol','course-list')
  for (const chapter of catalog.filter(c => c.group === group)) {
    list.append(row(chapter, chapter.id === current))
  }
  return list
}

function heading(id, title, caption) {
  const box = el('section','block-title')
  box.id = 'block-' + id
  box.append(el('h2','',title),el('p','note',caption))
  return box
}

export function mapPage(progress = false) {
  const root = el('section','narrow map')
  const focus = validPlace(db.lastRead) ? db.lastRead.id : 'F2'
  const ready = catalog.filter(c => available(c.id))
  const full = ready.filter(c => c.count === partsOf(c.id).length)
  const count = ready.reduce((n,c) => n + completed(db,c), 0)
  root.append(el('h1','',progress ? '建设进度' : '课程'),
    el('p','lead', '共 40 章，另有一页市场对照。' + (progress ?
      '已完成 ' + full.length + ' 章，部分开放 ' + (ready.length - full.length) + ' 章。' :
      '你已学完 ' + count + ' 节。')))
  const nav = el('nav','shortcuts')
  nav.setAttribute('aria-label','跳到课程板块')
  for (const [id, label] of Object.entries({F:'共同基础',compare:'分岔口',A:'A 股',U:'美股'})) {
    nav.append(link((progress ? 'progress/' : 'map/') + id,label))
  }
  root.append(nav,heading('F','共同基础','17 章 · 前两个阶段学完，就可以任选一个市场。其余阶段随时回来学。'))
  stages.forEach((stage,i) => {
    const section = el('section','stage')
    section.append(el('h3','','第 ' + (i + 1) + ' 阶段 · ' + stage.title),
      list(stage.id,focus))
    root.append(section)
  })
  const branch = heading('compare','分岔口',fork.goal)
  branch.append(available('compare') ? link('compare',fork.title + ' →','text-link') : el('p','note','准备中'))
  root.append(branch,heading('A','A 股','11 章 · 以沪深主板为起点，金额用人民币。'),
    list('A',focus),heading('U','美股','12 章 · 可独立学习，金额用美元。'),list('U',focus))
  return root
}

/** @param {import('./catalog.js').Chapter} chapter */
export function contents(chapter, current = 0) {
  const nav = el('nav','contents')
  nav.setAttribute('aria-label','小节目录')
  const {id} = chapter
  chapter.sections.forEach((title,index) => {
    const part = index + 1
    const active = !!units[id]?.parts[part]
    const done = db.study?.[sectionKey(id,part)]?.done
    const item = active ? link(studyPath(id,part),'') : el('div')
    if (part === current) item.setAttribute('aria-current','step')
    item.append(el('span','', String(part).padStart(2,'0')),el('span','',title),
      el('small','',!active ? '准备中' : done ? '已完成' : part === current ? '在读' : '→'))
    nav.append(item)
  })
  nav.append(link('exam/' + id,'直接做题 →','text-link'))
  return nav
}

export function chapterPage(chapter) {
  const page = el('section','narrow')
  const {id,title,level,count,goal} = chapter
  page.append(el('p','eyebrow',blockName(id) + ' · ' + numberFor(id) + '　' + level + ' · ' + count + ' 节'),
    el('h1','',title),el('p','lead',goal + '。'),contents(chapter),
    link(studyPath(id,nextPart(id)), '从第 ' + nextPart(id) + ' 节开始 →', 'button-primary full'))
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
  root.append(el('h1','','学习档案'),el('p','lead','练习、作答和进度保存在这台设备的浏览器里。'))
  for (const chapter of [...catalog, fork]) {
    const {id, title} = chapter
    if (!available(id)) continue
    const card = el('section')
    card.append(link(studyPath(id,nextPart(id)),title + ' →','text-link'),
      el('p','note','完成 ' + completed(db,chapter) + ' / ' + chapter.count + ' 节'))
    for (const attempt of db.papers?.[id]?.attempts ?? []) {
      card.append(el('p','note',new Date(attempt.at).toLocaleString('zh-CN') + '　小考 ' + attempt.score + ' 分'))
    }
    root.append(card)
  }
  root.append(archive())
  return root
}
