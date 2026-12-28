/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function el(tag, className = '', text = '') {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

export function link(route, text, style = '') {
  const anchor = el('a', style)
  // 链接可以换行，但收尾的两个字和箭头总在一起。外层 span 让 flex 链接也能正常折行。
  const end = text.match(/\S{2}\s→$/u)
  if (end) {
    const label = el('span', '', text.slice(0, end.index))
    label.append(el('span', 'link-tail', end[0]))
    anchor.append(label)
  } else anchor.textContent = text
  anchor.href = '#' + route
  return anchor
}

export function button(label, onClick, style = 'button-secondary') {
  const control = el('button', style, label)
  control.type = 'button'
  control.addEventListener('click', onClick)
  return control
}

export function disclosure(title, body) {
  const box = el('details', 'prose')
  box.append(el('summary', '', title), el('p', '', body))
  return box
}

export function jump(node) {
  node.tabIndex = -1
  node.focus({preventScroll: true})
  const page = node.closest('#page')
  if (page && page !== node) {
    const offset = node.getBoundingClientRect().top - page.getBoundingClientRect().top
    page.scrollTop += offset - (parseFloat(getComputedStyle(page).scrollPaddingTop) || 0)
  }
}
