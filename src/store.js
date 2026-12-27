const key = 'liubai-1'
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
  if (!canSave) return
  try {
    localStorage.setItem(key, JSON.stringify(db))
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
