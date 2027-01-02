import {beginEdition,initialVersion} from './trial-six-edition.js'
import {manuscript} from './trial-six-text.js'
import {oldPaper} from './trial-six-archive.js'
import {outcome} from './trial-six-outcome.js'
const reading=typeof document==='undefined' ? null : await import('./trial-edition.js')
import {button,el} from './dom.js'
import {exam} from './trial-six-lab.js'
import {newRun,paper,seal,savedReport,retry} from './trial-six-state.js'

// 回看入口要用浏览器存档。离线验算题库时不初始化网站的读写模块。
const reviewUI = typeof document==='undefined' ? null : await import('./trial-six-map.js')
const activities = typeof document==='undefined' ? null : await import('./trial-six-practice.js')

// 共用框架通常用节名作为窗口标题。考试和换题时，标题栏也只能显示场次。
function title(text) {
  const page = document.querySelector('.trial-page')
  const heading = document.getElementById('window-title')
  if (!page || !heading) return
  page.setAttribute('data-title',text)
  heading.textContent = text
  document.title = text+' · Kirito投资小课堂'
  const nav = page.querySelector('.trial-nav a')
  if (nav) nav.textContent = '目录'
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function render(ctx) {
  const {book,market,part,step} = ctx
  beginEdition(book)
  const text=reading.localText(ctx,manuscript)
  book.attempts ??= {}
  book.submitted ??= 0
  const view = book.view ??= {}
  function refresh() {
    // 重画会把新答和新判分一起保存，避免中断时留下上一份过关标记。
    ctx.redraw()
  }

  // 各节的入口都续同一场。最后一次交卷才解锁成绩、订正和章末情景。
  if (book.submitted<24 || book.run) {
    book.passed=!!book.previousPaper?.passed
    const run = book.run ??= newRun(book.submitted+1,book.submitted+8,initialVersion)
    const single = run.start===run.end
    if (!single) run.end = book.submitted+8
    title(single?'换题重做':'第 '+Math.ceil(run.start/8)+' 场')
    const node=exam(ctx,run,paper(run,market),()=>{
      if (book.run!==run) return
      seal(book)
      view.entry = step
      view.mapView = single?'detail':'overview'
      if (single) {
        view.mapQuestion=run.start
        view.group=Math.ceil(run.start/4)
        delete view.mapCheck
        if (run.start===10) delete book.sections[3]?.practice
      }
      refresh()
    })
    if (!run.started && !single && book.previousPaper) {
      node.prepend(el('p','note','这一章的题目换过了，请重新做一次。'),oldPaper(ctx))
    }
    return node
  }

  const score = savedReport(book,market)
  if (!score) {
    book.passed=!!book.previousPaper?.passed
    ctx.save()
    return el('p','note','这份答卷记录不完整，暂时无法核分。原有作答已保留。')
  }
  book.passed=score.passed || !!book.previousPaper?.passed
  for (let i=1;i<=6;i++) {
    const section = book.sections[i] ??= {}
    section.done=!!book.previousPaper?.sections?.[i]?.done || score.rows.slice(4*i-4,4*i).every(row=>row.status==='correct')
  }
  if (view.entry!==step) {
    Object.assign(view,{entry:step,mapView:'group',group:part})
    delete view.activity
  }
  ctx.save()
  if (view.activity==='story') {
    title('章末小情景')
    const state=book.story ??= {}
    return reading.revisedStory({...ctx,state},text,outcome)
  }
  if (view.activity) {
    title('错题复习')
    const group = view.activity
    const state = book.sections[group].practice ??= {}
    const root = el('div')
    const back = ()=>button('回到第 '+view.mapQuestion+' 题',()=>{
      delete view.activity
      refresh()
    },'text-link')
    root.append(back(),activities.practice(ctx,group,state),back())
    return root
  }
  title('成绩地图')
  const root=reviewUI.results(ctx,view,score,{
    retry(n) { if (retry(book,market,n)) refresh() },
    practice(group) { view.activity=group; refresh() },
    story() { view.activity='story'; refresh() }
  })
  if (view.mapView==='overview') {
    root.append(reading.reflection(ctx,text,book.reflection ??= {}))
    if (book.previousPaper) root.append(oldPaper(ctx))
  }
  return root
}
