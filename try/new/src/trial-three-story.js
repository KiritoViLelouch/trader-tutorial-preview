import {ask} from './dialog.js'
import {el,button,keepInView} from './dom.js'
import {verdict} from './alert.js'
import {money,ledger,largeNumber} from './widgets.js'
import {scenario} from './trial-three-math.js'

/**
 * @typedef {import('./trial-frame.js').TrialContext} TrialContext
 * @typedef {'industry'|'fx'} News
 * @typedef {{plan?:number,reserve?:number,sealed?:boolean,news?:News,industryRead?:boolean,
 * fxRead?:boolean,cashSource?:number,gapChoice?:number,industryLine?:number,fxLine?:number,
 * reviewDate?:number,firstGap?:number}} Story
 */

/** @param {TrialContext} ctx @param {(ok:boolean)=>void} complete */
export function lab(ctx,complete) {
  /** @type {Story} */
  const state = ctx.state.lab ??= {}
  const root = el('div','s3-story')
  const body = el('div')
  const live = el('p','sr-only')
  live.setAttribute('role','status')
  live.setAttribute('aria-atomic','true')
  root.append(live,body)
  const amount = value=>money(value,2)+' '+ctx.unit
  const finished = paint()
  if (Boolean(ctx.state.done) !== finished) complete(finished)
  return root

  function clearReview() {
    delete state.industryLine
    delete state.fxLine
    delete state.reviewDate
  }

  function resetAllocation() {
    state.sealed = false
    delete state.reserve
    delete state.news
    delete state.industryRead
    delete state.fxRead
    delete state.cashSource
    delete state.gapChoice
    clearReview()
  }

  /** @param {string} key @param {boolean} [fresh] */
  function change(key,fresh) {
    paint(key,fresh)
    ctx.save()
  }

  /** @param {string} [focus] @param {boolean} [fresh] */
  function paint(focus,fresh = false) {
    const mixed = state.plan === 1
    const data = scenario(mixed,state.reserve === 1)
    const readBoth = state.industryRead && state.fxRead
    const gapChecked = state.cashSource === 0 && state.gapChoice === (data.gap === 0 ? 0 : 1)
    const ready = readBoth && gapChecked && data.gap === 0
    const finished = Boolean(ready && state.industryLine === 0 && state.fxLine === 0 && state.reviewDate === 0)
    /** @type {HTMLElement|undefined} */
    let feedback
    const changed = key=>Boolean(fresh && focus?.startsWith(key+'-'))
    /** @param {string} key @param {HTMLElement} node */
    function noteAt(key,node) {
      if (changed(key)) feedback = node
      return node
    }
    const allocation = ledger(state.sealed ? '已封存的分配单' : '当前分配单')
    allocation.update([
      {label:'已留现金',value:amount(data.cash)},
      {label:'宽基基金',value:amount(data.funds)},
      {label:'汽车股',value:amount(data.stocks)},
      {label:'合计',value:amount(data.cash+data.funds+data.stocks),total:true}
    ])
    const plan = group('先分好这 10,000','s3-plan-heading')
    plan.append(el('p','note','模拟数据。先留 4,000 '+ctx.unit+'。后续调整只重算计划。'))
    body.replaceChildren(plan)

    if (!state.sealed) {
      plan.append(choices('剩下 6,000 怎么分？','plan',[
        '6,000 都放宽基','宽基 4,000，汽车股 2,000'
      ],state.plan,index=>{
        resetAllocation()
        state.plan = index
      }))
      if (state.plan !== undefined) {
        plan.append(choices('还要多留些现金吗？','reserve',[
          '按这份分法保留','从宽基多留 2,000 现金'
        ],state.reserve,index=>{state.reserve = index}))
      }
      if (state.plan !== undefined && state.reserve !== undefined) {
        plan.append(allocation.node,button('封存分法，翻开消息',()=>ask({title:'先定下分法？',text:'两条消息都会从这份计划开始算。',accept:'封存'},()=>{
          state.sealed = true
          change('s3-news-heading')
        }),'button-primary'))
      }
    } else {
      plan.append(allocation.node)
      if (state.firstGap) {
        plan.append(el('p','note','上一次这笔用款还缺 '+amount(state.firstGap)+'。这次从新分配单重算。'))
      }
      plan.append(button('重做分配',()=>{
        if (gapChecked && data.gap) state.firstGap ??= data.gap
        resetAllocation()
        delete state.plan
        change('s3-plan-heading')
      }))

      const news = group('同一份原账，分别放进两条消息','s3-news-heading')
      news.append(el('p','note','每次都从封存时的 10,000 '+ctx.unit+' 重算。'))
      const selectors = el('div','actions')
      for (const [key,label] of /** @type {const} */ ([['industry','甲 · 汽车行业跌 40%'],['fx','乙 · 外币折回少 10%']])) {
        const toggle = button(label,()=>{
          state.news = key
          if (key === 'industry') state.industryRead = true
          else state.fxRead = true
          change(key)
        })
        toggle.dataset.storyFocus = key
        toggle.setAttribute('aria-pressed',String(state.news === key))
        selectors.append(toggle)
      }
      news.append(selectors)
      const newsResult = el('div','s3-story-result')
      newsResult.setAttribute('role','status')
      newsResult.setAttribute('aria-atomic','true')
      if (state.news === 'industry') {
        newsResult.append(
          storyNumber('甲 · 事后账面总额',data.industryTotal),
          el('p','','宽基四分之一加汽车股受影响。'+amount(data.funds*0.25)+' ＋ '+amount(data.stocks)+'，这部分跌 40%，合计少 '+amount(data.industryLoss)+'。')
        )
      }
      if (state.news === 'fx') {
        newsResult.append(
          storyNumber('乙 · 事后账面总额',data.fxTotal),
          el('p','','宽基四分之一是海外非汽车资产。'+amount(data.funds*0.25)+' 折回少 10%，合计少 '+amount(data.fxLoss)+'。')
        )
      }
      news.append(newsResult)
      body.append(news)

      if (readBoth) {
        const withdrawal = group('通知到了，8 月 25 日要用 5,000','s3-withdrawal-heading')
        withdrawal.append(choices('用款账上，可以数哪部分？','cashSource',[
          '只数已留现金','把还没卖的基金也算到账'
        ],state.cashSource,index=>{
          state.cashSource = index
          delete state.gapChoice
          clearReview()
        }))
        if (state.cashSource === 1) {
          withdrawal.append(noteAt('cashSource',status(false,'先查可立即用的钱',
            '基金还在账上，卖出价、费用和钱到账的时间目前都没核实。这里先只数现金。',changed('cashSource'))))
        }
        if (state.cashSource === 0) {
          const gap = choices('已留 '+amount(data.cash)+'，要用 '+amount(5000)+'。现金够吗？','gapChoice',[
            '够用','还差 1,000 '+ctx.unit,'还差 2,000 '+ctx.unit
          ],state.gapChoice,index=>{
            state.gapChoice = index
            clearReview()
          })
          withdrawal.append(noteAt('cashSource',gap))
          if (state.gapChoice !== undefined && !gapChecked) {
            const hint = state.gapChoice === 2
              ? '2,000 是重做分配时可多留的金额。请用这份单上已留的现金和本次用款比较。'
              : '回看封存单的「已留现金」一行，和 5,000 '+ctx.unit+' 比较。两者的差额才是这里要查的数。'
            withdrawal.append(noteAt('gapChoice',status(false,'再核对现金',hint,changed('gapChoice'))))
          }
          if (gapChecked) {
            const short = data.gap > 0
            const detail = short
              ? amount(5000)+' − '+amount(data.cash)+' ＝ '+amount(data.gap)+'。先改分配，需要用的钱要补足。'
              : amount(data.cash)+' − '+amount(5000)+' ＝ '+amount(data.cash-5000)+'。用款够了，接着核对两条消息影响的账目。'
            withdrawal.append(noteAt('gapChoice',status(true,short ? '算对了，还缺 '+amount(data.gap) : '算对了，现金够用',detail,changed('gapChoice'))))
            if (short) {
              withdrawal.append(el('p','note','可以从宽基再留 2,000 '+ctx.unit+'。改完分配，要用新账重算两条消息。'))
              withdrawal.append(button('回去补留用款',()=>{
                state.firstGap ??= data.gap
                resetAllocation()
                change('s3-plan-heading')
              },'button-primary'))
            }
          }
        }
        body.append(withdrawal)
      }
      if (ready) {
        const check = group('把受影响的账目和下次复查写进安排','s3-review-heading')
        check.append(choices('甲 · 汽车行业下跌，扣哪几笔？','industryLine',[
          mixed ? '宽基里的汽车资产和直买汽车股' : '宽基里的汽车资产',
          '整份宽基和所有已留现金'
        ],state.industryLine,index=>{
          state.industryLine = index
          delete state.fxLine
          delete state.reviewDate
        }))
        if (state.industryLine === 1) {
          check.append(noteAt('industryLine',status(false,'再拆开宽基的一层',
            '宽基里只有四分之一属于汽车行业，留用现金没有这项直接损失。',changed('industryLine'))))
        }
        if (state.industryLine === 0) {
          const fx = choices('乙 · 汇率变了，扣哪几笔？','fxLine',[
            '宽基里的海外资产','宽基、汽车股和已留现金'
          ],state.fxLine,index=>{
            state.fxLine = index
            delete state.reviewDate
          })
          check.append(noteAt('industryLine',fx))
          if (state.fxLine === 1) {
            check.append(noteAt('fxLine',status(false,'先圈出外币资产',
              '题设只有宽基里的海外资产按外币记价。',changed('fxLine'))))
          }
        }
        if (state.fxLine === 0) {
          const date = choices('期限没再变时，下次哪天核对留款？','reviewDate',[
            '8 月 18 日，用款前一周','9 月 1 日，用款后一周'
          ],state.reviewDate,index=>{state.reviewDate = index})
          check.append(noteAt('fxLine',date))
          if (state.reviewDate === 1) {
            check.append(noteAt('reviewDate',status(false,'把日期提前',
              '8 月 25 日要用钱。再有变动时，当天就复查。',changed('reviewDate'))))
          }
        }
        if (finished) {
          check.append(noteAt('reviewDate',status(true,'情景通过',
            '8 月 18 日再次核对已留现金。用款有变就当天复查。甲只影响汽车资产，乙只影响外币资产。',changed('reviewDate'))))
        }
        body.append(check)
      }
    }
    if (focus) {
      const target = /** @type {HTMLElement} */ (body.querySelector('[data-story-focus="'+focus+'"]'))
      target?.focus({preventScroll:true})
      if (feedback) {
        live.textContent = feedback.innerText
        keepInView(feedback)
      } else {
        live.textContent = ''
        if (target) keepInView(target)
      }
      complete(finished)
    }
    return finished
  }

  /** @param {string} title @param {string} key */
  function group(title,key) {
    const section = el('section','s3-story-step')
    const heading = el('h3','',title)
    heading.tabIndex = -1
    heading.dataset.storyFocus = key
    section.append(heading)
    return section
  }

  /** @param {string} label @param {string} key @param {string[]} options
   * @param {number|undefined} current @param {(index:number)=>void} set */
  function choices(label,key,options,current,set) {
    const group = el('fieldset','widget-options')
    group.append(el('legend','widget-options-legend',label))
    options.forEach((option,index)=>{
      const row = el('label','widget-option')
      const input = el('input','widget-option-input')
      input.type = 'radio'
      input.name = 's3-story-'+key
      input.checked = current === index
      input.dataset.storyFocus = key+'-'+index
      input.addEventListener('change',()=>{
        if (!input.checked) return
        set(index)
        change(key+'-'+index,true)
      })
      row.append(input,el('span','widget-option-text',option))
      group.append(row)
    })
    return group
  }

  /** @param {string} label @param {number} value */
  function storyNumber(label,value) {
    const result = el('p','s3-story-total')
    result.append(el('span','',label),largeNumber(value,{unit:ctx.unit}))
    return result
  }

  /** @param {boolean} ok @param {string} label @param {string} text @param {boolean} [fresh] */
  function status(ok,label,text,fresh = false) {
    const box = el('div','trial-question-feedback')
    box.setAttribute('role','status')
    const mark = el('span','answer-mark',label)
    verdict(mark,ok,fresh)
    box.append(mark,el('p','',text))
    return box
  }
}
