/** @typedef {import('./trial-records.js').TrialBook} Book */

// 这五节的作答跟着证据版本走。章末的模拟情景和小考、看没看过后续属于本市场。
const progressKeys = ['lab','labDone','done','stage','inspect','practice','earlier','exercise']

/** @param {Book} book @param {number} version */
export function selectVersion(book,version) {
  if (!Number.isSafeInteger(version)||version<0) throw RangeError('纸条版本无效')
  const shelf = book.draft
  if (shelf.activeVersion===version) return
  const bookmarks = shelf.labVersions ??= {}
  const old = bookmarks[shelf.activeVersion] = {}
  const selected = bookmarks[version] ?? {}
  for (const part of ['1','2','3','4','5']) {
    const section = book.sections[part] ??= {}
    old[part] = {}
    for (const key of progressKeys) {
      old[part][key] = section[key]
      if (selected[part]?.[key]==null) delete section[key]
      else section[key] = selected[part][key]
    }
    if (section.lab) section.lab.switchOpen = false
  }
  delete bookmarks[version]
  shelf.activeVersion = version
  book.passed = false
}

// 单独存每个栏和每个空。第 7 步是回读，第 8 步只有原件。
export function resumeSite(draft, sealed) {
  const column = sealed ? 8 : draft.nextColumn ?? 1
  const part = [1,1,2,3,4,4,4,4][column-1] ?? 1
  return {column,part,field:draft.cursor[column] ?? 0}
}
