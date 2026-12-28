const numberFormats = Array.from({length: 5}, (_, digits) =>
  new Intl.NumberFormat('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits}))

/** 金额、算式和答卷共用同一个负号。取整后为零时不显示正负号。
 * @param {number} value @param {Intl.NumberFormat} format @param {boolean} [signed] */
function render(value, format, signed = false) {
  const magnitude = format.format(Math.abs(value))
  const sign = Number(magnitude.replaceAll(',', '')) === 0 ? '' :
    value < 0 ? '−' : signed ? '+' : ''
  return sign + magnitude
}

/** @param {number} value */
export function money(value, digits = 2, signed = false) {
  const format = numberFormats[digits] ?? new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  })
  return render(value, format, signed)
}

const answerFormat = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:4})
/** @param {number} value */
export const answerNumber = value => render(value, answerFormat)
/** @param {number} value */
export const whole = value => money(value, 0)
