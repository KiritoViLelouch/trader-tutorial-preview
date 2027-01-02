// 三场合为一份卷，章末小情景从成绩地图进入。
/** @type {Array<number|'story'|'exam'>} */
export const open = [1,2,3,4,5,6]
/** @type {Record<string,string[]>} */
export const sources = {}

// 框架先填节名，再异步取脚本和样式。只在本卷载入期间遮住这行提示，
// 避免慢网时把小节的提问提前显示或读出来。正式场次由 render 填入。
const heading = globalThis.document?.getElementById('window-title')
if (heading) {
  new MutationObserver(()=>{
    if (!location.hash.startsWith('#trial/S6/') || heading.textContent==='正在打开…') return
    const page = document.querySelector('.trial-page:not([data-ready])')
    const nav = page?.querySelector('.trial-nav a[href="#map/trial-S6"]')
    if (!nav) return
    nav.textContent='目录'
    page.removeAttribute('data-title')
    heading.textContent='正在打开…'
    document.title='Kirito投资小课堂'
  }).observe(heading,{childList:true})
}
