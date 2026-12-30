const key = 'liubai-try-3515ca9'
const warning = document.querySelector('#storage-warning')

let canSave = true

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{"history":[]}')
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      data.history ??= []
      if (Array.isArray(data.history)) return data
    }
  } catch {
    // Storage may be blocked or legacy data malformed.
  }
  // 读不懂旧档案时，页面可以练习，但不能把原始记录覆盖成空档。
  canSave = false
  warning.removeAttribute('hidden')
  return {history: []}
}

export const db = read()

export function save() {
  document.dispatchEvent(new Event('balancechange'))
  if (!canSave) return false
  try {
    localStorage.setItem(key, JSON.stringify(db))
    return true
  } catch {
    warning.removeAttribute('hidden')
    return false
  }
}

// 后台标签页也会收到滚动和隐藏事件。只更新这一页的位置，避免覆盖另一页刚交的试卷。
export function saveWindow(path,position) {
  if (!canSave) return
  if (JSON.stringify(db.windows?.[path]) === JSON.stringify(position)) return
  db.windows = {...db.windows,[path]:position}
  const latest = read()
  if (!canSave) return
  latest.windows = {...latest.windows,[path]:position}
  try {
    localStorage.setItem(key, JSON.stringify(latest))
  } catch {
    warning.removeAttribute('hidden')
  }
}

export function record(id) {
  const row = db[id] ??= {}
  row.done ??= []
  row.retry ??= []
  row.draft ??= {}
  row.review ??= {}
  row.correct ??= {}
  return row
}

export function passed(id) {
  return [1, 2, 3].every(part => record(id).done.includes(part))
}

export function snapshot(key, value) {
  db[key] = value
  save()
}
