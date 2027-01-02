// 同一张行情图也用在题干、批改和旧卷里。只有装进动手区的读数才换说法。
/** @type {WeakMap<Element,string>} */
const readings = new WeakMap()

/** @template {HTMLElement} T @param {T} node @param {string} text @returns {T} */
export function labReading(node,text) {
  readings.set(node,text)
  node.classList.add('lab-reading-variant')
  return node
}

/** @param {HTMLElement} panel */
export function showLabReadings(panel) {
  for (const node of panel.querySelectorAll('.lab-reading-variant')) {
    const text = readings.get(node)
    if (text === undefined) continue
    if (node.hasAttribute('aria-label')) node.setAttribute('aria-label',text)
    else node.textContent = text
    node.classList.remove('lab-reading-variant')
    readings.delete(node)
  }
}
