import {button, el, jump} from './dom.js'
import {coins} from './trial-five-math.js'

const people = ['甲','乙','丙']
const money = new Intl.NumberFormat('zh-CN')
/** @param {number} value */
const format = value => money.format(value)

/** @param {ReturnType<typeof coins>[number]} row @param {boolean} reverse @param {string} unit */
function balancePlot(row,reverse,unit) {
  const graph = el('figure','s5q-coins-figure')
  const low = Math.min(900,row.low)
  const high = Math.max(1200,row.high)
  const first = el('figcaption','s5q-meta',
    '每周剩下的钱。从 1,000 ' + unit + ' 开始，图上从' + format(low) + ' 至 ' + format(high))
  const plot = el('div','s5q-coins-plot')
  plot.setAttribute('aria-hidden','true')
  /** @param {number} value */
  const proportion = value => (value - low) / (high - low) * 100 + '%'
  const baseline = el('div','s5q-coins-baseline')
  baseline.style.bottom = proportion(1000)
  plot.append(baseline)
  row.values.forEach((value,index)=>{
    const bar = el('i','s5q-coins-bar')
    bar.style.blockSize = proportion(value)
    bar.dataset.edge = index === 0 ? 'start' : index === row.values.length - 1 ? 'end' : 'middle'
    plot.append(bar)
  })
  const week = index=>index?'第 '+(reverse?14-index:index)+' 周':'起点'
  const axis = el('div','s5q-coins-ticks')
  axis.setAttribute('aria-hidden','true')
  for (const index of [0,4,8,13]) axis.append(el('span','',week(index)))
  const at = value=>format(value)+'（'+week(row.values.indexOf(value))+'）'
  graph.append(first,plot,axis,el('p','s5q-coins-summary',
    '最多有 ' + at(row.high) + '，最少有 ' + at(row.low) + '，最后剩 ' + format(row.end) + ' ' + unit))
  const show = el('details','s5q-coins-weeks')
  show.append(el('summary','','看每周抛到哪一面，还剩多少钱'))
  let start = 0
  for (const size of [4,4,5]) {
    const group = el('ol','s5q-coins-group')
    group.setAttribute('aria-label','第 ' + (start + 1) + ' 至 ' + (start + size) + ' 步')
    for (let index = start; index < start + size; index++) {
      const week = reverse ? 13 - index : index + 1
      const item = el('li','s5q-coins-week')
      item.append(el('span','','第 ' + week + ' 周 · ' + (row.signs[index] > 0 ? '正面 ＋20' : '反面 −20')),
        el('strong','',format(row.values[index+1]) + ' ' + unit))
      group.append(item)
    }
    show.append(group)
    start += size
  }
  graph.append(show)
  return graph
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const root = el('section','s5q s5q-coins')
  const data = ctx.state.demo ??= {phase:0,round:1,person:0,reversed:false,sawReverse:false}
  const first = coins(1)
  const second = coins(2)
  function paint() {
    root.dataset.phase = String(data.phase)
    root.dataset.round = String(data.round)
    const head = el('p','s5q-meta','模拟数据。三个人各抛一枚硬币，每周抛一次，一共抛 13 周。')
    head.tabIndex = -1
    if (data.phase === 0) {
      const ends = el('div','s5q-coins-people')
      first.forEach((row,index)=>{
        const item = el('div','s5q-coins-person')
        item.append(el('span','',people[index]), el('strong','',format(row.end) + ' ' + ctx.unit))
        ends.append(item)
      })
      const reveal = button('先看甲每周的记录',()=>change('winner'),'button-primary s5q-primary')
      reveal.dataset.action = 'winner'
      root.replaceChildren(head,ends,reveal)
      return
    }

    const rows = data.round === 3 ? data.random : data.round === 2 ? second : first
    const top = Math.max(...rows.map(row=>row.end))
    const chooser = el('div','s5q-coins-people')
    if (data.phase >= 2) {
      people.forEach((person,index)=>{
        const row = rows[index]
        const control = button(person + ' · ' + format(row.end) + ' ' + ctx.unit,()=>{
          data.person = index
          ctx.save()
          paint()
          const chosen = root.querySelector('[data-person="' + index + '"]')
          if (chosen instanceof HTMLElement) chosen.focus({preventScroll:true})
        })
        control.dataset.person = String(index)
        control.setAttribute('aria-pressed',String(data.person === index))
        chooser.append(control)
      })
    } else {
      const other = el('p','s5q-meta','甲最后剩 1,100 ' + ctx.unit + '。乙和丙的账还没看。')
      chooser.append(other)
    }
    const isReverse = data.reversed && data.round === 1 && data.person === 0
    const row = isReverse ? coins(1,true)[0] : rows[data.person]
    const reading = el('p','s5q-coins-reading',
      people[data.person] + '抛到正面 ' + row.heads + ' 次，反面 ' + (13 - row.heads) + ' 次。' +
      (isReverse ? '现在从第 13 周倒过来看。' : ''))
    const math = el('p','s5q-meta','1,000 ＋ 20 ×（' + row.heads + ' − ' + (13-row.heads) + '）＝ ' +
      format(row.end) + ' ' + ctx.unit)
    const rule = el('p','s5q-meta','抛到正面就加 20 ' + ctx.unit + '，反面就减 20 ' + ctx.unit + '。每次增减都一样多，另外没有费用。')
    const outcome = el('p','s5q-coins-outcome')
    outcome.setAttribute('role','status')
    if (data.round !== 1) {
      const winners = people.filter((_,index)=>rows[index].end === top)
      outcome.textContent = winners.join('、') + (winners.length > 1 ? '并列第一' : '排第一') +
        '。三个人的做法一样。再抛一轮，排第一的人可能会换。'
    } else if (isReverse) {
      const before = first[0]
      outcome.textContent = '原顺序和倒过来，最后都剩 '+format(row.end)+' '+ctx.unit+'。'+
        '原顺序最低剩 '+format(before.low)+' '+ctx.unit+'，倒过来最低剩 '+format(row.low)+' '+ctx.unit+'。'
    } else if (data.person === 0) {
      outcome.textContent = '甲手里的钱一度到了 ' + format(row.high) + ' ' + ctx.unit + '。最后比最高的时候少了 ' +
        format(row.high - row.end) + ' ' + ctx.unit + '。'
    }
    const actions = el('div','s5q-actions')
    /** @param {string} label @param {string} action @param {boolean} [primary] */
    function add(label,action,primary=false) {
      const control = button(label,()=>change(action),primary ? 'button-primary s5q-primary' : undefined)
      control.dataset.action = action
      actions.append(control)
    }
    if (data.phase === 1) add('也打开乙和丙的记录','all',true)
    if (data.phase >= 2 && data.round === 1) {
      add(isReverse ? '把甲的记录转回原顺序' : '把甲的记录倒过来','reverse',!data.sawReverse)
      if (data.sawReverse) add('看三个人再抛一轮','second',true)
    }
    if (data.round >= 2) {
      add('让三个人重新随机抛一轮','random',true)
      add('再看第二轮的示范记录','second')
      add('回到第一轮','reset')
    }
    root.replaceChildren(head,chooser,rule,reading,balancePlot(row,isReverse,ctx.unit),math,outcome,actions)
  }

  /** @param {string} action */
  function change(action) {
    if (action === 'winner') data.phase = 1
    if (action === 'all') data.phase = 2
    if (action === 'reverse') {
      data.reversed = !(data.reversed && data.person === 0)
      data.person = 0
      data.sawReverse = true
    }
    if (action === 'second' || action === 'random') {
      data.phase = 3
      data.reversed = false
      data.round = action === 'second' ? 2 : 3
      if (data.round === 3) data.random = coins(3)
      const rows = data.round === 3 ? data.random : second
      data.person = rows.reduce((winner,row,index)=>row.end > rows[winner].end ? index : winner,0)
    }
    if (action === 'reset') {
      data.phase = 0
      data.round = 1
      data.person = 0
      data.reversed = false
    }
    const completed = data.phase === 3 && !ctx.state.practiced
    if (completed) ctx.state.practiced = true
    ctx.save()
    if (completed) {
      ctx.redraw()
      queueMicrotask(()=>{
        const current = document.querySelector('.s5q-coins .s5q-coins-outcome')
        if (current instanceof HTMLElement) jump(current)
      })
      return
    }
    paint()
    if (action === 'reverse') {
      const result = root.querySelector('.s5q-coins-outcome')
      if (result instanceof HTMLElement) jump(result)
      return
    }
    if (root.firstElementChild instanceof HTMLElement) jump(root.firstElementChild)
  }

  paint()
  return root
}
