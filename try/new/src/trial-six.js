import {button,el} from './dom.js'
import {exam} from './trial-six-lab.js'
import {newRun,paper,seal,savedReport,mark,retry} from './trial-six-state.js'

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
  book.attempts ??= {}
  book.submitted ??= 0
  const view = book.view ??= {}
  function refresh() {
    // 重画会把新答和新判分一起保存，避免中断时留下上一份过关标记。
    ctx.redraw()
  }

  // 各节的入口都续同一场。最后一次交卷才解锁自核、订正和章末情景。
  if (book.submitted<24 || book.run) {
    book.passed=false
    const run = book.run ??= newRun(book.submitted+1,book.submitted+8)
    const single = run.start===run.end
    if (!single) run.end = book.submitted+8
    title(single?'换题重做':'第 '+Math.ceil(run.start/8)+' 场')
    return exam(ctx,run,paper(run,market),()=>{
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
  }

  const score = savedReport(book,market)
  if (!score) {
    book.passed=false
    ctx.save()
    return el('p','note','这份答卷记录不完整，暂时无法核分。原有作答已保留。')
  }
  book.passed=score.passed
  for (let i=1;i<=6;i++) {
    const section = book.sections[i] ??= {}
    section.done=score.rows.slice(4*i-4,4*i).every(row=>row.status==='correct')
  }
  if (view.entry!==step) {
    Object.assign(view,{entry:step,mapView:'group',group:part})
    delete view.activity
  }
  ctx.save()
  if (view.activity==='story') {
    title('章末小情景')
    return activities.story(ctx,book.story ??= {},()=>{
      delete view.activity
      view.mapView='overview'
      refresh()
    })
  }
  if (view.activity) {
    title('错题复习')
    const group = view.activity
    const state = book.sections[group].practice ??= {}
    const order = book.attempts[10].at(-1)
    const root = el('div')
    const back = ()=>button('回到第 '+view.mapQuestion+' 题',()=>{
      delete view.activity
      refresh()
    },'text-link')
    root.append(back(),activities.practice(ctx,group,state,order.answers[1],order.version),back())
    return root
  }
  title('成绩地图')
  return reviewUI.results(ctx,view,score,{
    mark(n,i,value) { if (mark(book,market,n,i,value)) refresh() },
    lock(n) { if (mark(book,market,n,0,'lock')) refresh() },
    retry(n) { if (retry(book,market,n)) refresh() },
    practice(group) { view.activity=group; refresh() },
    story() { view.activity='story'; refresh() }
  })
}
