// 美股新章只记录纸面选择，不初始化或借用境内账户。U3 仍用原有的末节情景。
export const usTrials = ['U1','U2','U4','U5','U6','U7','U8','U9','U10','U11','U12']
export const isUsTrial = id=>usTrials.includes(id)
export const currencyNote = (currency,day='28')=>'模拟数据 · '+currency+' · 规则核实于 2026-12-'+day+' · 试算'
export const dollarNote = currencyNote('美元')
export const chapterNote = id=>id==='U1' ? currencyNote('美元、人民币与本币') : id==='U12' ? '模拟数据 · 公司和走势是编的 · 仅供教学 · 美元 · 规则核实于 2026-12-29 · 试算' : id==='U11' ? '模拟数据 · 仅供教学 · 美元 · 规则核实于 2026-12-29 · 试算' : id==='U10' ? '模拟数据 · 仅作教学 · 美元 · 规则核实于 2026-12-29 · 试算' : id==='U9' ? currencyNote('美元','29') : dollarNote

/** 每次答卷保留自己的自查清单。客观题满分也不能代替这两项。
 * @param {import('./tasks.js').Paper | undefined} paper @param {number} count @param {number} [secondCount] */
export function checkedPaper(paper,count,secondCount) {
  return !!paper?.attempts.some(({score,marks,selfCheck})=>score===100 && selfCheck?.every(Boolean) &&
    (selfCheck.length===count || (selfCheck.length===secondCount && marks?.length && marks.every(mark=>mark.turn>0))))
}
