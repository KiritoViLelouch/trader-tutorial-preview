// 美股新章只记录纸面选择，不初始化或借用境内账户。U3 仍用原有的末节情景。
export const usTrials = ['U1','U2','U4','U5','U6','U7','U8']
export const isUsTrial = id=>usTrials.includes(id)
export const currencyNote = currency=>'模拟数据 · '+currency+' · 规则核实于 2026-12-28 · 试算'
export const dollarNote = currencyNote('美元')
export const chapterNote = id=>id==='U1' ? currencyNote('美元、人民币与本币') : dollarNote

/** 每次答卷保留自己的自查清单。客观题满分也不能代替这两项。
 * @param {import('./tasks.js').Paper | undefined} paper @param {number} count */
export function checkedPaper(paper,count) {
  return !!paper?.attempts.some(attempt=>attempt.score===100 &&
    attempt.selfCheck?.length===count && attempt.selfCheck.every(checked=>checked))
}
