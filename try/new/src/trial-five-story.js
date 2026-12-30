import {button, el, jump, keepInView, link} from './dom.js'
import {open} from './trial-five-index.js'
import {story} from './trial-five-math.js'

const currency = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
/** @param {number} value */
const format = value => currency.format(value)

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const root = el('section','s5q s5q-story')
  const data = ctx.state.demo ??= {person:'甲',paths:{甲:{step:0},乙:{step:0}}}
  function paint() {
    /** @type {'甲'|'乙'} */
    const person = data.person
    const path = data.paths[person]
    const result = story(person,Boolean(path.forged),Boolean(path.hidden))
    const violation = Boolean(path.forged || path.hidden)
    const reason = violation ? 2 : (result.eligible ? 0 : 1)
    const labels = ['核上周的单','核本月的账','选接下来怎么做','指出本周的决定依据']
    const heading = el('h3','',labels[path.step])
    heading.tabIndex = -1
    root.dataset.step = String(path.step + 1)
    root.dataset.person = person
    const controls = el('div','s5q-actions')
    /** @param {string} label @param {string} id @param {()=>void} call @param {boolean} [primary] */
    function action(label,id,call,primary=false) {
      const node = button(label,call,primary ? 'button-primary s5q-primary' : undefined)
      node.dataset.action = id
      return node
    }
    for (const name of ['甲','乙']) {
      const pick = action(name + '的记录','case-'+name,()=>{
        data.person = name
        ctx.save()
        paint()
        const control = root.querySelector('[data-action="case-'+name+'"]')
        if (control instanceof HTMLElement) control.focus({preventScroll:true})
      })
      pick.setAttribute('aria-pressed',String(person === name))
      controls.append(pick)
    }

    const prior = person === '甲' ? 11 : 10
    const close = person === '甲' ? 10 : 11
    const brief = el('p','s5q-meta','模拟数据 · 已满三个月，前 12 周有 ' + prior +
      ' 周按时照做，其余周只是迟核。')
    root.replaceChildren(controls,heading,brief)

    const choices = el('div','s5q-options')
    const feedback = el('p','s5q-story-result')
    feedback.tabIndex = -1
    feedback.setAttribute('role','status')
    const moves = el('div','s5q-actions')
    /** @param {number} target */
    function go(target) {
      if (target<path.step) {
        delete path.reason
        if (target<2) delete path.next
        if (target<1) delete path.hidden
        path.complete = false
        ctx.state.done = ctx.state.practiced = Boolean(data.paths.甲.complete && data.paths.乙.complete)
        if (!ctx.state.done) ctx.book.passed = false
      }
      path.step = target
      ctx.save()
      paint()
      const focus = root.querySelector('h3')
      if (focus) jump(focus)
    }
    function pick() {
      ctx.save()
      paint()
      const status = root.querySelector('.s5q-story-result')
      if (status instanceof HTMLElement) {
        status.focus({preventScroll:true})
        keepInView(status)
      }
    }
    /** @param {string} label @param {string} id @param {boolean} selected @param {()=>void} call */
    function choose(label,id,selected,call) {
      const option = action(label,id,call)
      option.setAttribute('aria-pressed',String(selected))
      choices.append(option)
    }
    /** @param {boolean} forged */
    function changeOrder(forged) {
      if (path.forged !== forged) {
        path.forged = forged
        delete path.hidden
        delete path.next
        delete path.reason
      }
      pick()
    }
    /** @param {boolean} hidden */
    function changeClose(hidden) {
      if (path.hidden !== hidden) {
        path.hidden = hidden
        delete path.next
        delete path.reason
      }
      pick()
    }
    /** @param {string} next */
    function choosePath(next) {
      if (path.next !== next) {
        path.next = next
        delete path.reason
      }
      pick()
    }
    /** @param {number} answer */
    function chooseReason(answer) {
      path.reason = answer
      path.complete = answer === reason && !violation
      ctx.state.done = ctx.state.practiced = Boolean(data.paths.甲.complete && data.paths.乙.complete)
      if (!ctx.state.done) ctx.book.passed = false
      const completed = path.complete
      if (completed) {
        ctx.save()
        ctx.redraw()
        queueMicrotask(()=>{
          const current = document.querySelector('.s5q-story .s5q-story-result')
          if (current instanceof HTMLElement) jump(current)
        })
      } else pick()
    }

    if (path.step === 0) {
      root.append(el('p','','上周写的是收盘不高于 10 ' + ctx.unit + ' 才买 100 股，否则等。' +
        '现有 2,002 ' + ctx.unit + '，买费 2 ' + ctx.unit + '，这周收 ' + close + ' ' + ctx.unit + '。'))
      choose('照原单和实际收盘核账','honest',path.forged === false,()=>changeOrder(false))
      choose('把收盘改填成 9','forged',path.forged === true,()=>changeOrder(true))
      if (path.forged !== undefined) {
        if (path.forged) {
          feedback.classList.add('s5q-alert')
          feedback.append(el('span','','改填 9 的草稿不能入账。看完结果再倒填，记一次倒签违规。'))
        }
        const ledger = el('span','s5q-story-summary','按原单余现金 ' + format(result.cash) + ' ' + ctx.unit +
          ' · 持有 ' + result.qty + ' 股 · 总值 ' + format(result.total) + ' ' + ctx.unit + '。')
        feedback.append(ledger)
        moves.append(action('去核月结','next',()=>go(1),true))
      }
    }

    if (path.step === 1) {
      root.append(el('p','','本人总值 ' + format(result.total) + ' ' + ctx.unit +
        '，基准末值 2,050 ' + ctx.unit + '。你怎么记？'))
      choose('保留真实差额','record',path.hidden === false,()=>changeClose(false))
      choose('只记跑赢的月结','hidden',path.hidden === true,()=>changeClose(true))
      if (path.hidden !== undefined) {
        if (path.hidden) feedback.classList.add('s5q-alert')
        feedback.textContent = path.hidden ? '少了一张月结，本周不合格。' :
          '本人减基准＝' + format(result.diff) + ' ' + ctx.unit + '。结果落后，也保留在账上。'
        moves.append(action('看这三个月的执行','next',()=>go(2),true))
      }
    }

    if (path.step === 2) {
      root.append(el('p','','课堂要求至少九成周次照做，重大破例要先停。'))
      choose('继续模拟','simulate',path.next === 'simulate',()=>choosePath('simulate'))
      choose('进入第一笔预算检查','budget',path.next === 'budget',()=>choosePath('budget'))
      if (path.next) {
        if (!result.eligible) feedback.classList.add('s5q-alert')
        feedback.textContent = result.count + '／13 周照做。' +
          (result.eligible ? '可以检查预算，也可以继续模拟。' :
            (violation ? '本周没照做，保留原记录并继续模拟。' : '还不到九成，继续模拟。'))
        if (result.eligible || path.next === 'simulate') moves.append(action('说一下依据','next',()=>go(3),true))
      }
    }

    if (path.step === 3) {
      root.append(el('p','','这份账能不能进入预算检查，依据是什么？'))
      const reasons = ['按原单和真实差额记账，执行率过线',
        '即使这一周照做，整段执行率仍不足九成',
        '这一周的记录有违规或缺项，先继续模拟']
      reasons.forEach((label,index)=>choose(label,'reason-'+index,path.reason === index,()=>chooseReason(index)))
      if (path.reason === reason) {
        feedback.textContent = violation ? '找对了原因。回到原单重新核账，再把这一周照实记完。' :
          (result.eligible ? '通过。可以查预算，仍然可以选零。' : '通过。达不到执行率就继续模拟。')
        if (violation) moves.append(action('回第一步重新核对','reset-order',()=>go(0)))
        else if (!ctx.state.done) {
          const other=person==='甲'?'乙':'甲'
          moves.append(action('再核'+other+'的记录','other',()=>{
            data.person=other
            ctx.save()
            paint()
            const target=root.querySelector('h3')
            if (target) jump(target)
          },true))
        } else moves.append(open.includes('exam') ? link('trial/S5/exam','去做小考 →','text-link') : link('map/trial-S5','回到章目录 →','text-link'))
      } else if (path.reason !== undefined) {
        feedback.classList.add('s5q-alert')
        feedback.textContent = '把这周是否照做、整段执行率和重大破例一起核对，再选一次。'
      }
    }

    if (path.step > 0) moves.append(action('上一步','back',()=>go(path.step - 1)))
    if (feedback.classList.contains('s5q-alert')) feedback.classList.add('feedback','hexa','hexa-no')
    root.append(choices,feedback,moves)
  }

  paint()
  return root
}
