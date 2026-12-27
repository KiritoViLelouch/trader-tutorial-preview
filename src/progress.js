import {readingOrder, sectionKey, studyPath, findChapter} from './catalog.js'

/**
 * 沿用原记录的容器，新版只写 study、papers、lastRead 和设置。
 * 不把旧版试卷的及格记录换算成一组未经练习的新节。
 * @typedef {{guess?:string, value?:number, draft?:string, message?:string, done?:boolean,
 *   otherDrafts?:string[], turn?:number, recall?:string, note?:string, art?:Record<string,any>,
 *   ending?:import('./story-end.js').StoryState, tried?:boolean}} SectionProgress
 * @typedef {{id:string, part:number, story?:boolean}} Place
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

/** 章末情景和末节共用一份存档，单独记住是否正在做情景。 */
export function storyPath(id) {
  return /^F(?:[1-9]|10)$/.test(id) ? 'story/' + id : ''
}

export function readingPath(db, id, part) {
  const saved = db.lastRead
  if (saved?.story && saved.id === id && saved.part === part && storyPath(id)) return storyPath(id)
  return studyPath(id,part)
}

export function resume(db, id) {
  if (db.lastRead?.id === id && validPlace(db.lastRead)) return db.lastRead.part
  const chapter = findChapter(id)
  const order = readingOrder(chapter)
  return order.find(part => !db.study?.[sectionKey(id, part)]?.done) ?? order[0]
}
