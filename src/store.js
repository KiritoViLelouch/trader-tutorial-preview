const key = 'liubai-1'
const warning = document.querySelector('#storage-warning')

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{"history":[]}')
    if (Array.isArray(data?.history)) return data
  } catch {
    // Storage may be blocked or legacy data malformed.
  }
  warning.removeAttribute('hidden')
  return {history: []}
}

export const db = read()

export function save() {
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
