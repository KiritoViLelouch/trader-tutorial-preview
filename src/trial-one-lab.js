import {button, el} from './dom.js'
import {trialReview,updatePass} from './trial-lesson.js'
import {ask} from './dialog.js'
import {amount, cashGaps, evidence, movement, percent, requiredEps, round} from './trial-one-math.js'
import {
  external, field, footer, format, group, heading, hint, labView, live, respond, result, signed, toggle
} from './trial-lab.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context */
/** @typedef {{fact:string,source:string,period:string,unit:string,calculation:string,missing:string}} Row */

const bn = ctx => '亿' + ctx.unit
const isA = ctx => ctx.market === 'A'
const simLabel = '用纸盒厂练习（模拟数据）'
const pageLabel = page => /^(第|封面)/.test(page) ? page : '第 ' + page + ' 页'
const one = data => value => format(amount(value,data.divisor))
function tone(node,value) {
  node.classList.toggle('tl-gain',value>0)
  node.classList.toggle('tl-loss',value<0)
  return node
}
const money = (ctx,value) => format(value) + ' ' + bn(ctx)
const reportTitle = d => d.company + ' ' + d.period + ' · 年度报告'
const meta = d => el('p','tl-meta',d.company + ' · ' + d.period + ' · ' + d.published + '公开。核实于 2026-12-29。这是当时的资料，不是今天的建议。')

function original(d, page, text, url = d.report) {
  return hint('看出处：' + pageLabel(page),text,external(url,'打开年报原件 ↗'))
}

function bar(label, value, capacity, caption, style = '') {
  const line = el('div','tl-bar' + (style ? ' ' + style : ''))
  const meter = el('progress')
  meter.max = capacity > 0 ? capacity : 1
  meter.value = Math.max(0,Math.min(value,meter.max))
  meter.setAttribute('aria-label',label)
  line.append(el('span','',label),el('strong','u',caption),meter)
  return line
}

function table(model, label, options, select, onChoose) {
  const box = el('div','tl-rowset')
  box.setAttribute('role','group')
  box.setAttribute('aria-label', label)
  for (const option of options) {
    const row = toggle('', select === option.id, event => onChoose(option.id,event))
    row.append(el('span','',option.label),el('strong','u',option.reading ?? ''))
    if (option.sub) row.append(el('small','',option.sub))
    box.append(row)
  }
  return box
}

function feed(model, message, ok = null) {
  const line = live()
  respond(line,message,ok,false)
  model.body.append(line)
  return line
}

function toMain(model) {
  model.change({phase:1})
}

function next(model, label = '下一步') {
  model.body.append(footer(button(label,() => model.change({phase:(model.state.phase ?? 0)+1}),'button-primary')))
}

function demo(model, ctx, content) {
  if (!(model.state.phase > 0)) {
    model.body.append(heading(simLabel))
    content(model.body)
    model.body.append(footer(button('用真实年报试一次',() => toMain(model),'button-primary')))
    return true
  }
  const reopened = el('div','tl-demo')
  content(reopened)
  model.body.append(hint('回看纸盒厂的例子',reopened))
  return false
}

function noteRow(ctx, model, index, row) {
  const rows = ctx.book.rows ??= []
  const question = model.state.unknown?.trim()
  rows[index] = question ? {...row,missing:row.missing+' 我还想查「'+question+'」。'} : row
  model.state.finished = true
  model.done()
}

function publishedRow(ctx, model, index, row) {
  if (model.state.finished) {
    const saved = ctx.book.rows[index]
    model.body.append(result('你已经把这一行记在草稿里',saved.fact,saved.calculation),
      hint('看这一行从哪来，还有什么要查',saved.source,saved.missing),
      button('修改这一行还想查的事',()=>model.change({finished:false})))
  } else {
    model.body.append(result('看看草稿会记下什么',row.fact,row.calculation.replace(/。$/,'') + '。' + row.missing))
    const note = field('还有什么想查？（选填）',model.state.unknown,value=>{
      model.state.unknown = value
      model.save()
    },{maxLength:180})
    model.body.append(note.frame)
    model.body.append(footer(button('记下这一行',() => noteRow(ctx,model,index,row),'button-primary')))
  }
}

function businessDemo(owner, model, ctx) {
  const total = 80
  const items = [
    {label:'包装盒',value:30}, {label:'纸袋',value:40},
    {label:'其余',value:10}, {label:'其中本地包装盒',value:20}
  ]
  const local = items[3]
  const receipt = el('figure','tl-demo-receipt')
  const track = el('div','tl-demo-receipt-track')
  track.setAttribute('aria-hidden','true')
  const caption = el('figcaption','tl-label','整张收据一共是 ' + money(ctx,total))
  const summary = live()
  const overlapSummary = live()
  receipt.append(caption,track,summary,overlapSummary)
  const actions = group('模拟收据',items.map(({label},index) => toggle(label,false,() => {
    const picks = model.state.businessDemo ??= []
    if (picks.includes(index)) picks.splice(picks.indexOf(index),1)
    else picks.push(index)
    model.save()
    paint()
  })))

  function paint() {
    const picks = model.state.businessDemo ?? []
    const localSelected = picks.includes(3)
    const sections = []
    let included = 0
    for (const [index,item] of items.slice(0,3).entries()) {
      if (picks.includes(index)) {
        included += item.value
        sections.push({...item,selected:true})
      } else {
        const previous = sections.at(-1)
        if (previous && !previous.selected) previous.value += item.value
        else sections.push({label:'未选',value:item.value,selected:false})
      }
    }
    track.style.gridTemplateColumns = sections.map(({value}) => 'minmax(0,' + value + 'fr)').join(' ')
    track.replaceChildren(...sections.map(({label,value,selected})=>{
      const area = el('div','tl-demo-receipt-segment' + (selected ? ' is-selected' : ''))
      area.append(el('span','',label),el('strong','u',format(value)))
      return area
    }))
    if (localSelected) {
      const stripe = el('i','tl-demo-receipt-overlap')
      stripe.style.inlineSize = percent(local.value,total) + '%'
      track.append(stripe)
    }
    const chosen = sections.filter(section=>section.selected)
    summary.textContent = chosen.length
      ? chosen.map(({label,value})=>label+' '+format(value)).join('、')+'，共 '+money(ctx,included)+
        '，占 '+format(percent(included,total))+'%。未选 '+money(ctx,total-included)+'。'
      : '还没选产品。未选的收入一共是 '+money(ctx,total)+'。'
    overlapSummary.textContent = localSelected
      ? '斜线是本地包装盒。'+format(local.value)+' ÷ '+format(total)+' ＝ '+format(percent(local.value,total))+
        '%。本地这 '+money(ctx,local.value)+'已经包含在包装盒里，合计保持原样。'
      : ''
    for (const [index,control] of [...actions.children].entries()) control.setAttribute('aria-pressed',String(picks.includes(index)))
  }

  owner.append(el('p','','先点包装盒和纸袋，再点本地包装盒，看看哪笔收入已经算过了。'),actions,receipt,
    hint('合计对不上时怎么查',
      '如果加起来不到 80 亿，先查剩下的收入是哪项生意赚的。',
      '如果加起来超过 80 亿，先查有没有哪笔收入算了两次，再查有没有算进同一家公司内部的买卖。',
      '如果总收入是零，就算不出每项占多少。'))
  paint()
}

function business(ctx, model, d) {
  if (demo(model,ctx,owner=>businessDemo(owner,model,ctx))) return
  const a = isA(ctx)
  const all = d.series[0].values[2]
  const [first,second,third,fourth] = d.business
  const sum = d.business.reduce((total,row)=>total+row.raw,0)
  const phase = model.state.phase
  const convert = one(d)
  const rowCaption = ({label,raw}) => label + ' ' + convert(raw) + ' ' + bn(ctx)
  const companyRow = {fact:first.label + '占公司营业收入 ' + format(percent(first.raw,all)) + '%',
    source:reportTitle(d) + ' · ' + pageLabel(first.page) + ' ' + first.label + ' · ' + pageLabel(d.series[0].page) + ' ' + (a ? '营业收入' : 'Net revenue · Total'),
    period:d.period,unit:bn(ctx),calculation:convert(first.raw) + ' ÷ ' + convert(all) + ' ≈ ' + format(percent(first.raw,all)) + '%（按原数计算）',
    missing:a ? '消费时认识的产品，并不代表其余业务的盈利。' : '客户机是一组业务。没有单列某一款处理器卖了多少。'}
  if (phase >= 5) {
    model.body.append(heading('这几行加起来和年报对得上吗？'),meta(d))
    publishedRow(ctx,model,0,companyRow)
    model.body.append(hint('再看年报那几行',
      ...d.business.map(rowCaption),
      a ? '先加主要生意的收入，再加其他业务的收入。' : '四个业务合计等于全年净营收。'))
    model.body.append(footer(button('回到年报重新找收入行',() => model.change({phase:1}))))
    return
  }
  if (!a && phase === 1 && !model.state.category) {
    model.body.append(heading('台式机处理器算在哪一项生意里？'),meta(d),
      original(d,'5','AMD Ryzen™ and AMD Athlon™ series processors 是台式机处理器的例子。'))
    const line = feed(model,model.state.businessError ?? '',model.state.businessError ? false : null)
    const options = [['client','客户机'],['servers','数据中心'],['games','游戏']]
    model.body.insertBefore(group('处理器所在业务',options.map(([id,title]) => toggle(title,model.state.businessChoice === id,() => {
      model.state.businessChoice = id
      if (id === 'client') model.change({category:true,businessError:''})
      else {
        model.state.businessError = '这一项管的是别的生意。回到产品说明，找个人电脑的处理器，再点对应的那一项。'
        model.save()
        for (const control of model.body.querySelectorAll('.tl-choice')) control.setAttribute('aria-pressed',String(control.textContent === title))
        respond(line,model.state.businessError,false)
      }
    }))),line)
    return
  }
  const selected = model.state.businessRows ??= {}
  if (phase <= 2) {
    const target = phase === 1 ? first : second
    const key = 'business-' + phase
    const asked = selected[key]
    const hit = asked === target.id
    model.body.append(heading(phase === 1 ? '找到和你用过的产品有关那一行' : '再找同一张收入表里的另一样生意'),meta(d),
      el('p','',a ? (phase === 1 ? '在按产品分的表里点“液体乳”。页面会拿它和全公司的营业收入相比。' : '在同一张表里点“奶粉及奶制品”。页面还是用全公司的营业收入来比。') :
        (phase === 1 ? '在标着 Net revenue（营业收入）的表里点 Client（客户机）。' : '在同一张收入表里点 Data Center（数据中心）。')))
    const opts = [
      ...[first,second].map(row=>({id:row.id,label:row.label,reading:row.id === asked ? convert(row.raw) : '',sub:a ? '主营业务分产品' : 'Net revenue'})),
      {id:'profit',label:a ? '归母净利润' : 'Operating income',sub:a ? '归属于上市公司股东的利润' : '营业利润'},
      {id:'total',label:a ? '营业收入合计' : 'Total',reading:convert(all),sub:bn(ctx)}
    ]
    const show = table(model,'原表行名',opts,asked,id=>{
      selected[key] = id
      model.save()
      model.paint()
      if (id !== target.id) {
        const message = model.body.querySelector('.tl-feedback')
        if (message instanceof HTMLElement) respond(message,message.textContent,false)
      }
      const current = model.body.querySelector('button[aria-pressed="true"]')
      if (current instanceof HTMLElement) current.focus({preventScroll:true})
    })
    model.body.append(show)
    if (asked && !hit) feed(model,asked === 'profit' ? '你点了利润。请回到营业收入的表里，找指定的那项生意。' :
      asked === 'total' ? '这一行是公司全部的收入。请再点题目里指定的那项生意。' : '这行在同一张表里。现在请点题目指定的那一项。',false)
    if (!hit) return
    const share = percent(target.raw,all)
    model.body.append(original(d,target.page,target.label + ' ' + format(target.raw) + ' ' + d.rawUnit + '。' +
      (a ? '另查第 3 页合并营业收入 ' : '同页 Net revenue 合计 ') + format(all) + ' ' + d.rawUnit + '。'),
      bar(target.label,share,100,format(share) + '%'),
      result('这项生意占全公司多少？',format(share) + '%',
        rowCaption(target) + ' ÷ ' + convert(all) + ' ' + bn(ctx) + ' × 100。页面用年报上的原数计算，最后保留两位小数。'),
      hint('这两笔钱怎么换成亿？','年报上的金额除以 ' + format(d.divisor) + '，就可以用' + bn(ctx) + '来读。'))
    next(model,phase === 1 ? '查另一项业务' : '看四项生意加起来有多少')
    return
  }
  if (phase === 3) {
    model.body.append(heading(a ? '四项主要生意加起来，离全公司收入还差多少？' : '把另外两项生意也加进来'),meta(d),
      result('还要加上这两行',rowCaption(third),rowCaption(fourth)),
      original(d,third.page,[third,fourth].map(row=>row.label + ' ' + format(row.raw) + ' ' + d.rawUnit).join('，') + '。'))
    model.body.append(result('四项生意加起来有多少？',money(ctx,amount(sum,d.divisor)),
      a ? '这四项是公司的主要生意，比全公司的营业收入少 ' + money(ctx,amount(all-sum,d.divisor)) + '。'
        : '四项加起来，正好是全公司的营业收入。'),
      hint('看用来相加的四行',...d.business.map(({label,raw})=>label + ' ' + format(raw) + ' ' + d.rawUnit + '。'),
        '全公司的营业收入是 ' + format(all) + ' ' + d.rawUnit + '。页面用原数相加，再换成' + bn(ctx) + '并保留两位小数。'))
    next(model,a ? '找那笔差在哪一行' : '回原表找游戏收入')
    return
  }
  if (a) {
    model.body.append(heading('其他产品，还是其他业务？'),meta(d))
    const matched = model.state.other === 'line'
    const status = live()
    model.body.append(group('差额来自哪里',[
      toggle('其他产品',model.state.other === 'product',()=> {
        model.state.other = 'product'
        model.save()
        model.paint()
        const message = model.body.querySelector('.tl-feedback')
        if (message instanceof HTMLElement) respond(message,message.textContent,false)
      }),
      toggle('其他业务',matched,()=>model.change({other:'line'}))
    ]),status)
    if (matched) {
      model.body.append(result('年报在哪一行写了这笔差？',money(ctx,amount(all-sum,d.divisor)),'其他产品已经算在主要生意里。加上其他业务，才对得上全公司的收入。'),
        original(d,'201','其他业务 ' + format(all-sum) + ' 元。',d.notesReport ?? d.report))
      next(model,'核对纸条')
    } else if (model.state.other) respond(status,'你点的其他产品已经算过了。请点主要生意以外的那一行。',false,false)
  } else {
    model.body.append(heading('回年报找 Gaming（游戏）那一行'),meta(d))
    const selectedId = model.state.gaming
    const matched = selectedId === third.id
    model.body.append(table(model,'另一摊业务',[third,fourth].map(row=>({id:row.id,label:row.label,reading:rowCaption(row).split(' ').slice(-2).join(' ')})),selectedId,id=>{
      model.state.gaming = id
      model.save()
      model.paint()
      if (id !== third.id) {
        const message = model.body.querySelector('.tl-feedback')
        if (message instanceof HTMLElement) respond(message,message.textContent,false)
      }
    }))
    if (!matched) {
      if (selectedId) feed(model,'你点的是 Embedded，里面有装进其他设备的芯片。请改点 Gaming（游戏）。',false)
      return
    }
    model.body.append(result('Gaming（游戏）收入',money(ctx,amount(third.raw,d.divisor)),
      '游戏收入比嵌入式业务多 ' + money(ctx,amount(third.raw-fourth.raw,d.divisor)) + '。'),
      hint('看页面用哪两行来减',
        '游戏收入是 ' + format(third.raw) + ' 百万美元。嵌入式业务收入是 ' + format(fourth.raw) + ' 百万美元。页面用这两个原数相减，再换成亿美元。'))
    next(model,'看纸条会记下什么')
  }
}

/** @param {Context} ctx */
export function lab(ctx) {
  const data = evidence[ctx.market]
  const render = [business, years, liquidity, competition, price][ctx.part-1]
  const model = labView(ctx,view => {
    render(ctx,view,data)
    if (view.state.phase>1 && ctx.part<5) {
      view.body.append(button('回到上一步',()=>{
        const phase = view.state.phase-1
        view.change({phase,finished:false})
      },'text-link'))
    }
  })
  model.node.classList.add('trial-one-lab')
  model.paint()
  return model.node
}


function yearAxis(years, values, from, to) {
  const axis = el('div','tl-timeline')
  for (const [i,year] of years.entries()) {
    const marked = i === from || i === to
    const step = el('div','tl-timeline-step' + (marked ? ' is-marked' : ''))
    const label = i === from ? '从这年比 ' : i === to ? '比到这年 ' : ''
    step.append(el('span','tl-label',label + year),el('strong','u',values[i] ?? '还没放'))
    axis.append(step)
  }
  return axis
}

function yearDemo(owner, model, ctx) {
  const mockYears = ['前年','去年','今年']
  const rows = [['收入',[60,80,100]],['利润',[6,12,9]],['经营净现金',[5,10,4]]]
  const chart = el('div','tl-year-demo')
  const choices = group('模拟报表行',rows.map(([name],i)=>toggle(String(name),false,()=>{
    model.state.demoMetric = i
    model.save()
    paint()
  })))
  const ranges = group('从哪个年度比',[
    toggle('最近两年',false,()=>{model.state.demoYears = 1; model.save(); paint()}),
    toggle('首尾两年',false,()=>{model.state.demoYears = 0; model.save(); paint()})
  ])
  function paint() {
    const row = model.state.demoMetric ?? 0
    const start = model.state.demoYears ?? 1
    const [name,values] = rows[row]
    const diff = movement(values[start],values[2])
    for (const [i,child] of [...choices.children].entries()) child.setAttribute('aria-pressed',String(i === row))
    for (const [i,child] of [...ranges.children].entries()) child.setAttribute('aria-pressed',String(i === 1-start))
    chart.replaceChildren(yearAxis(mockYears,[...values].map(value=>money(ctx,value)),start,2),
      result(name + ' · ' + mockYears[start] + '到今年',signed(diff.percent) + '%',
        '(' + values[2] + ' − ' + values[start] + ') ÷ ' + values[start] + ' × 100。'))
  }
  owner.append(el('p','','先点不同的报表行，看看收入、利润和现金各怎么变。再换一年作比较。'),choices,ranges,chart)
  paint()
}

function years(ctx, model, d) {
  if (demo(model,ctx,owner=>yearDemo(owner,model,ctx))) return
  const picked = model.state.order ??= []
  const yearLabels = ['2021','2022','2023']
  const yearDates = isA(ctx) ? yearLabels : ['2021-12-25','2022-12-31','2023-12-30']
  const phase = model.state.phase
  const convert = one(d)
  const source = d.series.map(metric => pageLabel(metric.page) + ' ' + metric.label).join(' · ')
  const explain = (metric,from) => {
    const [oldRaw,newRaw] = [metric.values[from],metric.values[2]]
    const diff = movement(oldRaw,newRaw)
    const signedDelta = signed(amount(diff.delta,d.divisor)) + ' ' + bn(ctx)
    const direction = diff.delta > 0 ? '上升' : diff.delta < 0 ? '下降' : '持平'
    return {
      direction, fraction:diff.percent == null ? null : signed(diff.percent) + '%', signedDelta,
      explanation:yearLabels[from] + ' 到 2023 年，' + metric.label + direction + ' ' +
        (diff.percent == null ? format(amount(Math.abs(diff.delta),d.divisor)) + ' ' + bn(ctx) + '。起点为零或负，只比金额。'
          : format(Math.abs(diff.percent)) + '%。金额差 ' + signedDelta + '。')
    }
  }
  if (phase === 1) {
    model.body.append(heading('按从早到晚的顺序点三个年份'),meta(d),
      el('p','tl-note','年报先写最近一年。这里请从最早一年开始点。'),
      group('原表列顺序',[2,1,0].map(index=>toggle(yearDates[index],picked.includes(index),event=>{
        if (picked.includes(index)) {
          respond(status,'这年已经排好了。请点下一年，也可以撤回上一个年份。',null)
        } else if (index !== picked.length) {
          model.state.yearMiss = index
          model.save()
          respond(status,'这个是 ' + yearDates[index] + '。左起第 ' + (picked.length+1) + ' 格要找 ' + yearDates[picked.length] + '。',false)
        } else {
          picked.push(index)
          model.change({yearMiss:null},false)
          const controls = [...model.body.querySelectorAll('.tl-choice')]
          const nextYear = controls.find(control=>control.getAttribute('aria-pressed') === 'false')
          if (nextYear instanceof HTMLElement) nextYear.focus({preventScroll:true})
          else {
            const proceed = model.body.querySelector('.tl-footer .button-primary')
            if (proceed instanceof HTMLElement) proceed.focus({preventScroll:true})
          }
        }
      }))))
    model.body.append(yearAxis(yearLabels,picked.map(i=>convert(d.series[0].values[i]) + ' ' + bn(ctx)),-1,-1))
    const miss = model.state.yearMiss
    const status = feed(model,miss != null ? '先找 ' + yearDates[picked.length] + '，再贴下一年。' : '',miss != null ? false : null)
    if (picked.length) model.body.append(footer(
      button('撤回上一个年份',()=>{picked.pop();model.change({yearMiss:null})}),
      ...(picked.length === 3 ? [button('看排好的三年收入',()=>model.change({phase:2}),'button-primary')] : [])
    ))
    if (!isA(ctx)) model.body.append(hint('看看 AMD 每年结账的日子','先看 AMD 每年在哪一天结账。公司算一年的天数可能不同，这里照年报各自算的一年来比。这三年分别在 2021-12-25、2022-12-31、2023-12-30 结账。'))
    return
  }
  const rowIndex = Math.min(2,phase-2)
  const metric = d.series[rowIndex]
  const from = phase > 4 ? (model.state.range ?? 1) : 1
  const chart = el('div','tl-year-chart')
  const activeIndex = phase > 4 ? (model.state.metric ?? 0) : rowIndex
  const shown = d.series[activeIndex]
  const stats = explain(shown,from)
  const answer = result(shown.label + '变了多少？',stats.fraction ?? stats.signedDelta,stats.explanation)
  answer.setAttribute('role','status')
  chart.append(yearAxis(yearLabels,shown.values.map(raw=>convert(raw) + ' ' + bn(ctx)),from,2),
    tone(answer,movement(shown.values[from],shown.values[2]).delta))
  model.body.append(heading(phase > 4 ? '换一个起点，结论还一样吗？' : '看最近一年怎么变：' + metric.label),meta(d))
  if (phase > 4) {
    model.body.append(group('报表行',d.series.map(({label},i)=>toggle(label,activeIndex===i,()=>model.change({metric:i})))),
      group('比较年份',[
        toggle('最近两年',from===1,()=>model.change({range:1})),
        toggle('首尾两年',from===0,()=>model.change({range:0,lookedFirst:true}))
      ]))
  }
  model.body.append(chart,original(d,shown.page,shown.label + '。年报把最近一年放在最前面，原数依次是 ' +
    [...shown.values].reverse().map(raw=>format(raw) + ' ' + d.rawUnit).join('、') + '。'),
    hint('看页面怎么比较这两年','先用 2023 年的数减去较早一年的数。较早一年的数大于零时，再用这个差除以它，乘 100，最后保留两位小数。较早一年的数是零或负数时，只比较金额。要是公司重算了一列，比较时要用同一种算法。'))
  if (phase <= 4) {
    next(model,['接着看利润','接着看做生意收到的净现金','换一年再比'][rowIndex])
    return
  }
  const direction = isA(ctx) ? '最近一年三行都上升，三年经营净现金先降后升' : '三年净利润连降。营业收入比最早一年高，比上年低'
  if (model.state.lookedFirst) publishedRow(ctx,model,1,{
    fact:direction,source:reportTitle(d) + ' · ' + source,
    period:'2021 至 2023 年',
    unit:bn(ctx) + '、%',
    calculation:d.series.map(metric=>explain(metric,1).explanation).join(' '),
    missing:'这三行的变化没有告诉我们下一年会怎样。'
  })
  else model.body.append(el('p','tl-note','请点“首尾两年”，看看换了哪一年来比以后，结果有什么不同。'))
  model.body.append(footer(button('回到三年的排序',()=>model.change({phase:1}))))
}

function cashRulers(owner, ctx, cash, debt, total, label, blocked, scale = 1) {
  const gaps = cashGaps(cash,blocked,debt,total)
  const show = n => money(ctx,amount(n,scale))
  const stored = cash-blocked
  const top = Math.max(total,stored,1)
  const labels = [[label,debt,gaps.debt],['流动负债合计',total,gaps.total]]
  for (const [name,value,gap] of labels) {
    const pane = el('div','tl-ruler')
    pane.append(el('strong','',String(name)))
    pane.append(bar('可用的期末现金',stored,top,show(stored)),bar('账单',value,top,show(value),'is-marked'))
    const phrase = gap < 0 ? '还差 ' + show(-gap) : gap > 0 ? '还剩 ' + show(gap) : '刚好够'
    pane.append(tone(el('p','tl-gap','用手里能动的钱减去这张账单，' + phrase + '。'),gap))
    owner.append(pane)
  }
}

function cashDemo(owner, model, ctx) {
  const value = model.state.demoBlocked ?? 0
  const rulers = el('div','tl-rulers')
  const options = group('临时不能用的钱',[0,3].map(blocked=>toggle(blocked ? '暂扣 3 亿' : '暂不扣减',value===blocked,()=>{
    model.state.demoBlocked = blocked
    model.save()
    paint()
  })))
  function paint() {
    const blocked = model.state.demoBlocked ?? 0
    for (const [i,child] of [...options.children].entries()) child.setAttribute('aria-pressed',String(Number(blocked > 0)===i))
    rulers.replaceChildren()
    cashRulers(rulers,ctx,8,5,12,'短期借款',blocked)
  }
  owner.append(el('p','','期末现金 8 亿，短期借款 5 亿，流动负债一共 12 亿。两条尺共用同一笔现金。'),options,rulers)
  paint()
}

function liquidity(ctx, model, d) {
  if (demo(model,ctx,owner=>cashDemo(owner,model,ctx))) return
  const a = isA(ctx)
  const c = d.cash
  const phase = model.state.phase
  const cashLabel = a ? '期末现金及现金等价物' : 'Cash and cash equivalents'
  const unit = bn(ctx)
  const convert = one(d)
  const dGaps = cashGaps(c.balance,0,c.debt,c.liabilities)
  const chooseCash = phase === 1
  const chooseDebt = phase === 2
  const label = c.debtLabel
  if (chooseCash || chooseDebt) {
    model.body.append(heading(chooseCash ? '找年底账上有多少钱' : '找起初要拿现金还的那一笔债'),meta(d))
    const slug = chooseCash ? 'cash' : 'debt'
    const options = chooseCash ? [
      {id:'cash',label:cashLabel,reading:convert(c.balance),sub:unit},
      {id:'flow',label:a ? '经营活动产生的现金流量净额' : 'Net cash provided by operating activities',sub:'全年的经营收支差'}
    ] : a ? [
      {id:'debt',label,reading:convert(c.debt),sub:unit},
      {id:'total',label:'流动负债合计',reading:convert(c.liabilities),sub:unit}
    ] : [
      {id:'debt',label,reading:convert(c.debt),sub:unit},
      {id:'zero',label:'把未单列的短期借款记成 0'},
      {id:'total',label:'Total current liabilities（流动负债合计）',reading:convert(c.liabilities),sub:unit}
    ]
    model.body.append(el('p','',chooseCash ? '请点年底账上剩下的钱。那一年的收支已经算进这个数里。' : a ?
      '先点短期借款。等会儿再拿同一笔现金来比公司一年内要付的所有钱。' :
      '年报没有单列短期借款。请点一年内到期的长期债务账面净额，再拿同一笔现金去比全部流动负债。'))
    model.body.append(table(model,'圈原表一行',options,model.state.cashPick,id=>{
      if (id === slug) model.change({phase:phase+1,cashPick:null})
      else {
        model.change({cashPick:id},false)
        const p = model.body.querySelector('.tl-feedback')
        if (p instanceof HTMLElement) respond(p,p.textContent,false)
        const focus = model.body.querySelector('button[aria-pressed="true"]')
        if (focus instanceof HTMLElement) focus.focus({preventScroll:true})
      }
    }))
    if (model.state.cashPick) feed(model,chooseCash ? '这是一年来的流水。期末余额已经包含全年收付。' :
      model.state.cashPick==='zero' ? '年报没单列短期借款。请点报告确实列出的一年内到期长期债务。' : '你点的是全部一年内要付的钱。请先点我们要单独看的那笔债。',false)
    return
  }
  if (phase === 3) {
    model.body.append(heading('用同一笔现金，看看两张账单各能不能付'),meta(d))
    const ruler = el('div','tl-rulers')
    cashRulers(ruler,ctx,c.balance,c.debt,c.liabilities,label,0,d.divisor)
    model.body.append(ruler,original(d,c.balancePage,cashLabel + ' ' + format(c.balance) + ' ' + d.rawUnit + '。另查 ' +
      pageLabel(c.debtPage) + ' 的' + label + ' ' + format(c.debt) + '，流动负债合计 ' + format(c.liabilities) + ' ' + d.rawUnit + '。'))
    model.body.append(hint('看两张账单怎么算','页面用同一笔现金分别减去两张账单，算完再换成' + unit + '并保留两位小数。这一笔短债已经包括在全部流动负债里。'))
    next(model,a ? '翻附注，找不能动的钱' : '翻附注，看看列出了哪些借款')
    return
  }
  const rulers = el('div','tl-rulers')
  model.body.append(heading(a ? '有一笔暂不能用，会怎样？' : '两种借款余额都是零，能说所有短期借款都是零吗？'),meta(d))
  if (a) {
    const blocked = model.state.blocked === true
    cashRulers(rulers,ctx,c.balance,c.debt,c.liabilities,label,blocked ? c.restricted : 0,d.divisor)
    model.body.append(original(d,c.detailPage,'有 ' + format(c.restricted) + ' 元押在别处，暂时不能动，可是还算在年底的现金里。另外 ' + format(c.excluded) + ' 元，年报已经先扣掉了，这里不用再扣一次。（年报上叫“质押式报价回购”。）',d.notesReport ?? d.report),
      group('要不要先拿掉那笔不能动的钱？',[
        toggle('用年报里的全部现金余额',!blocked,()=>model.change({blocked:false})),
        toggle('试一试：先拿掉 10 亿元',blocked,()=>model.change({blocked:true,pressureChecked:true}))
      ]),rulers)
    if (!model.state.pressureChecked) model.body.append(el('p','tl-note','点“试一试”，先拿掉还算在余额里但不能动的钱。看看两张账单各还差多少。'))
  } else {
    model.body.append(original(d,c.detailPage,
      '别把这笔债算两次。年报这里写的是同一笔一年内到期的长期债务，按借来的本金算是 750 百万美元。在约好的额度里还了再借，叫循环授信。公司还可以发短期票据借钱，这种票据叫商业票据。这两项欠款都是零。'),
      result('公司从循环授信借了多少还没还？','0 百万美元'),
      result('还有多少商业票据款没还？','0 百万美元'),
      result('所有短期借款有多少？','年报没有单独列出','附注 8 只说了这两种借款。它们都是零，不能据此判断所有短期借款都是零。'))
  }
  if (!a || model.state.pressureChecked) {
    const stress = a ? cashGaps(c.balance,c.restricted,c.debt,c.liabilities) : null
    const gap = value => (value < 0 ? '少 ' : '多 ') + convert(Math.abs(value))
    publishedRow(ctx,model,2,{
      fact:'期末现金比' + label + '多 ' + money(ctx,amount(dGaps.debt,d.divisor)),
      source:reportTitle(d) + ' · ' + pageLabel(c.balancePage) + ' ' + cashLabel + ' · ' + pageLabel(c.debtPage) + ' 负债项目 · ' + pageLabel(c.detailPage) + ' 附注',
      period:d.period + '期末',
      unit,
      calculation:'现金 ' + convert(c.balance) + '，减掉' + label + ' ' + convert(c.debt) + '，还' + gap(dGaps.debt) +
        '。要是一年里要还的全部都算上，就' + gap(dGaps.total) + '。' +
        (stress ? '再拿掉那笔不能动的钱，只还短期借款，还' + gap(stress.debt) + '；全部都还，' + gap(stress.total) + '。' : '') +
        '单位都是' + unit + '。',
      missing:a ? '拿掉这笔钱，只是往坏处试一次。还要去查：借的钱哪天要还，这笔钱哪天能动。' : '年报没有把短期借款单独列出来。还要去查：哪天要还，后来又收到多少钱。'
    })
  }
  model.body.append(footer(button('回去看两张账单差多少钱',()=>model.change({phase:3}))))
}


function competitionDemo(owner, model, ctx) {
  const plate = el('div')
  const controls = group('只换收入',[100,120].map(value=>toggle('收入 ' + value + ' 亿',false,()=>{
    model.state.demoSales = value
    model.save()
    paint()
  })))
  function paint() {
    const sales = model.state.demoSales ?? 100
    const prior = percent(4,80)
    const now = percent(6,sales)
    const change = round(now-prior)
    for (const [index,control] of [...controls.children].entries()) control.setAttribute('aria-pressed',String([100,120][index]===sales))
    const bars = el('div','tl-bars')
    bars.append(bar('去年：4 ÷ 80',prior,10,format(prior) + '%'),
      bar('今年：6 ÷ ' + sales,now,10,format(now) + '%','is-marked'))
    plate.replaceChildren(result('销售费用占比变化',signed(change) + ' 个百分点','费用保持 6 ' + bn(ctx) + '。点不同的收入，看看同一笔费用占收入的百分比怎么变。'),bars)
  }
  owner.append(el('p','','在这个例子里，纸盒厂说：“附近两家纸厂也接短单，顾客可能改订。”公司多花了钱，光凭这一点能看出订单变了吗？'),controls,plate)
  paint()
}

function competition(ctx, model, d) {
  if (demo(model,ctx,owner=>competitionDemo(owner,model,ctx))) return
  const a = isA(ctx)
  const comp = d.competition
  const phase = model.state.phase
  const rawSales = d.series[0].values
  const current = comp.expense.at(-1)
  const ratio = percent(current,rawSales[2])
  const rival = a ? '未点名' : comp.rival
  const pages = pageLabel(comp.page) + ' 竞争 · ' + pageLabel(comp.expensePage) + ' ' + comp.expenseLabel
  if (phase === 1) {
    model.body.append(heading('看年报怎么说对手和竞争'),meta(d),
      el('blockquote','tl-quote',comp.quote),original(d,comp.page,comp.quote))
    const picked = model.state.compWho
    const options = [[rival,true],[a ? '经销商' : '所有电脑厂商',false],[a ? '顾客' : '经销商',false]]
    const status = live()
    model.body.append(el('p','','这段原话说了哪一家是它的对手吗？'),group('对手是谁',options.map(([name,ok])=>toggle(String(name),picked===name,()=>{
      model.state.compWho = name
      model.state.compWhoOk = ok
      model.save()
      model.paint()
      const line = model.body.querySelector('.tl-feedback')
      if (!ok && line instanceof HTMLElement) respond(line,line.textContent,false)
    }))),status)
    if (picked) respond(status,model.state.compWhoOk ? '这一段提到的对手：' + rival : '那一项没有在这段话里出现。请重读原话，再选文中确实提到的对手。',Boolean(model.state.compWhoOk),false)
    if (model.state.compWhoOk) {
      const pickedCondition = model.state.compCondition
      model.body.append(el('p','','这段原话说的是哪件事？'),group('原文说怎样竞争',[
        toggle(comp.condition,pickedCondition==='yes',()=>model.change({compCondition:'yes'})),
        toggle('客户已经大量流失',pickedCondition==='no',()=>{
          model.change({compCondition:'no'},false)
          const matches = [...model.body.querySelectorAll('.tl-feedback')]
          const line = matches.at(-1)
          if (line instanceof HTMLElement) respond(line,line.textContent,false)
        })
      ]))
      if (pickedCondition==='yes') {
        model.body.append(result('原话说他们在争什么？',comp.condition,a ? '报告没点名一家对手。' : '这一段只谈电脑处理器的供应竞争。'))
        next(model,'分开年报说的和还要查的')
      } else if (pickedCondition==='no') feed(model,'原话说了竞争，却没有说销量降了。请选年报确实提到的事。',false)
    }
    return
  }
  if (phase === 2) {
    const seen = model.state.compTag ??= {}
    model.body.append(heading('这句话放在哪边？'),meta(d),el('p','','接下来会看到两句话。读完每句，选年报已经证实了它，还是我们还要查。'))
    const tags = [
      {key:'claim',phrase:'销量已经下降了',why:'年报这句话没有给销量。请点“还要查”。'},
      {key:'test',phrase:'下年查同一费用占收入多少',why:'这是明年可以做的事。现在还没看到明年的年报，请点“还要查”。'}
    ]
    const currentTag = tags.find(({key})=>seen[key] !== 'pending')
    if (currentTag) {
      const line = live()
      model.body.append(result('当前这句',currentTag.phrase),group('放进哪边',[
        toggle('已经证实',seen[currentTag.key] === 'wrong',()=>{
          seen[currentTag.key] = 'wrong'
          model.save()
          respond(line,currentTag.why,false)
        }),
        toggle('还要查',false,()=>{seen[currentTag.key]='pending';model.save();model.paint(true)})
      ]),line)
      if (seen[currentTag.key] === 'wrong') respond(line,currentTag.why,false,false)
    } else {
      const guess = field('你猜顾客是留下了，还是去了别家？写一句自己的想法（选填）。',
        model.state.compGuess,value=>{model.state.compGuess=value;model.save()},{maxLength:180})
      model.body.append(result('年报原话',comp.quote),
        el('p','','下面写的是你的猜想。明年可以再找同一笔费用，看它占收入多少。'),
        guess.frame)
      next(model,'看费用占收入多少')
    }
    return
  }
  model.body.append(heading(a ? '销售费用占了多少？' : '研发费用占了多少？'),meta(d))
  const expense = comp.expense.map((value,index)=>({year:a ? 2022+index : 2023,value,
    sales:a ? rawSales[index+1] : rawSales[2]}))
  const formula = hint('看页面怎么算这笔费用占几成','页面用费用除以同一年全公司的营业收入，再乘 100，最后保留两位小数。',
    ...expense.map(({year,value,sales})=>year + ' 年费用是 ' + format(value) + '，收入是 ' + format(sales) + '，单位都是' + d.rawUnit + '。'))
  const bars = el('div','tl-bars')
  for (const {year,value,sales} of expense) {
    const share = percent(value,sales)
    bars.append(bar(year + ' 年',share,100,format(share) + '%'))
  }
  model.body.append(original(d,comp.expensePage,comp.expenseLabel + '，' + expense.map(({year,value})=>year + ' 年 ' + format(value) + ' ' + d.rawUnit).join('，') + '。'),
    bars,result(comp.expenseLabel + '占 2023 年营业收入多少？',format(ratio) + '%',
      a ? '上一年占 ' + format(percent(expense[0].value,expense[0].sales)) + '%。两年比较的都是全公司的收入。'
        : '这是全公司的研发费。年报没有单列电脑处理器的研发费。'),formula)
  if (a && comp.channels?.length) {
    const channels = comp.channels
    const rawTotal = channels.reduce((sum,row)=>sum+row.raw,0)
    const opened = model.state.channels === true
    if (!opened) {
      model.body.append(footer(button('看公司通过谁卖货',()=>model.change({channels:true}),'button-primary')))
      return
    }
    const bars = el('div','tl-bars')
    for (const row of channels) bars.append(bar(row.label,row.raw,rawTotal,format(percent(row.raw,rawTotal)) + '%'))
    model.body.append(hint('看年报里的卖货方式',
      '经销是请别的商家卖，直营是公司自己卖。页面用每种方式的收入除以主要生意的总收入。这些收入已经算在产品收入里。',
      ...channels.map(row=>row.label + ' ' + format(row.raw) + ' 元。'),
      external(d.report,'打开年报，查印刷第 14 页 ↗')),bars)
  }
  publishedRow(ctx,model,3,{
    fact:a ? '年报说比的是谁买起来更方便，没有写对手是谁' : '客户机竞争者是' + rival,
    source:reportTitle(d) + ' · ' + pages,
    period:d.period,unit:'%',
    calculation:comp.expenseLabel + '占全公司 2023 年营收 ' + format(ratio) + '%。',
    missing:(a ? '还要去查：别家在哪里卖、卖了多少，和它放在一起比。' : '全公司研发费用不能告诉我们这类处理器丢了多少订单。') +
      (model.state.compGuess?.trim() ? '我的猜想是「' + model.state.compGuess.trim() + '」。' : '')
  })
}

function priceDemo(owner, model, ctx) {
  const output = el('div','tl-demo-split-result')
  output.setAttribute('role','status')
  const controls = group('假设倍数',[8,12,16,24].map(k=>toggle(k + ' 倍',false,()=>{
    model.state.demoMultiple = k
    model.save()
    paint()
  })))
  const splits = group('每股单位',[
    toggle('拆前 1 股',false,()=>{model.state.demoSplit=false;model.save();paint()}),
    toggle('1 股拆成 2 股',false,()=>{model.state.demoSplit=true;model.save();paint()})
  ])
  const basisCases = [['aligned','两边都按同一股数算'],['mixed','价格和利润各用拆股前后的一边'],['loss','过去每股亏损']]
  const examples = group('试试看这两个每股数字能不能比',basisCases.map(([id,label])=>toggle(label,false,()=>{
    model.state.demoEpsCase = id
    model.save()
    paint()
  })))

  function paint() {
    const k = model.state.demoMultiple ?? 12
    const count = model.state.demoSplit === true ? 2 : 1
    const price = 24 / count
    const eps = 1.5 / count
    const required = requiredEps(price,k)
    const basis = model.state.demoEpsCase ?? 'aligned'
    for (const [i,control] of [...controls.children].entries()) control.setAttribute('aria-pressed',String([8,12,16,24][i]===k))
    for (const [i,control] of [...splits.children].entries()) control.setAttribute('aria-pressed',String(count===i+1))
    for (const [i,control] of [...examples.children].entries()) control.setAttribute('aria-pressed',String(basisCases[i][0]===basis))
    const proof = el('div','tl-demo-split-proof')
    const addShares = (label,value) => {
      const shares = el('div','tl-demo-split-lane')
      for (let index = 0; index < count; index++) shares.append(el('span','u',format(value)+' '+ctx.unit))
      proof.append(el('p','tl-label',label),shares)
    }
    addShares('现在每股的股价',price)
    if (basis !== 'mixed') addShares(basis==='loss' ? '去年每股亏的钱' : '去年每股赚的钱',eps)
    proof.append(el('p','',count+' 股 × '+format(price)+' '+ctx.unit+' ＝ '+format(price*count)+' '+ctx.unit+
      '。'+(count===2?'拆股前，手里这一股也是这个价。':'点“1 股拆成 2 股”，看看手里的股票加起来值多少钱。')))
    if (basis === 'mixed') {
      const mismatched = count===2 ? 1.5 : .75
      output.replaceChildren(proof,result('一边是拆股以前，一边是拆股以后','先别比',
        '这边用拆'+(count===2?'后':'前')+'报价，另一边却用拆'+(count===2?'前':'后')+
        '每股盈利 '+format(mismatched)+' '+ctx.unit+'。先换成同一种股数单位。'))
      return
    }
    const message = '股价 '+format(price)+' '+ctx.unit+'，除以 '+k+' 倍，每股要赚 '+format(required)+' '+ctx.unit+'。'
    let comparison
    if (basis==='loss') {
      comparison = '去年每股亏了 '+format(eps)+' '+ctx.unit+'。从亏钱到赚钱，算不出增长了百分之几，只看每股要赚多少。'
    } else {
      const change = movement(eps,price/k).percent
      comparison = '去年每股赚 '+format(eps)+' '+ctx.unit+'，'+(change>0 ? '要多赚 '+format(change)+'% 才够。' :
        change<0 ? '比去年少赚 '+format(Math.abs(change))+'% 也够。' : '和去年一样就够。')
    }
    const prediction = result('按 '+k+' 倍需要的每股盈利',format(required)+' '+ctx.unit,message+comparison)
    output.replaceChildren(proof,prediction)
  }
  owner.append(el('p','','先选一个倍数，看每股要赚多少才能配得上这个价。再拆成两股，看股价和每股赚的钱怎样一起变。'),controls,splits,output,
    hint('试试什么时候不能直接比',examples,'如果表里的数字已经按拆股调整过，就不要再除一次。分红另外记。'))
  paint()
}

function evidencePaper(ctx, model, d, row) {
  const rows = ctx.book.rows ??= []
  const draft = ctx.book.draft ??= {}
  const saved = ctx.papers.notes.at(-1)
  const current = [...rows]
  current[4] = row
  model.body.append(heading('读一遍我写的五行纸条'),meta(d))
  const active = model.state.paperRow ?? 4
  const titles = ['业务与占比','三年变化','现金与债务范围','竞争和费用','当时的收盘与每股盈利']
  const select = el('select')
  select.setAttribute('aria-label','纸条行')
  for (const [i,title] of titles.entries()) {
    const option = el('option','',(i+1) + ' · ' + title + (current[i] ? '' : '（还没查）'))
    option.value = String(i)
    select.append(option)
  }
  select.value = String(active)
  select.addEventListener('change',()=>model.change({paperRow:Number(select.value)},false))
  model.body.append(select)
  const selected = current[active]
  if (selected) {
    model.body.append(result(titles[active],selected.fact),
      hint('看看这一行从哪来、怎么算、还有什么要查',
        '出处：' + selected.source, '这段时间：' + selected.period, '用的单位：' + selected.unit,
        '页面算的是：' + selected.calculation,'还要查：' + selected.missing,
        active < 4 ? backToRow() : external(d.quoteReport,'回看收盘资料 ↗')))
    function backToRow() {
      const back = trialReview(ctx,'S1',active+1,'回写这一行的那一节 →')
      back.addEventListener('click',event=>{
        if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        const section = ctx.book.sections[active+1]
        if (!section) return
        section.stage = 'lab'
        section.inspect = true
        model.save()
      })
      return back
    }
  } else {
    model.body.append(el('p','tl-note','这一行还没查过。'),
      trialReview(ctx,'S1',active+1,'回对应的一节去查 →'))
  }
  const assumption = field('你为什么愿意付这个倍数？',draft.assumption,value=>{draft.assumption=value;model.save()},{maxLength:300})
  const missing = field('还有什么最要紧的事没查清？',draft.missing,value=>{draft.missing=value;model.save()},{multiline:true,maxLength:500})
  const status = live()
  model.body.append(assumption.frame,missing.frame,status)
  if (saved) {
    model.body.append(el('p','tl-note','你上次交的是第 ' + saved.version + ' 版，用的是 ' + saved.cutoff + ' 以前的资料。再交一次，会存成新的一版，旧的还在。'))
  }
  function submit() {
    if (!Array.from({length:5},(_,i)=>current[i]).every(Boolean)) {
      respond(status,'有一行还没写好。请在上方选“还没查”的那一行，再按链接回去查。',false)
      return
    }
    if (!draft.assumption?.trim() || !draft.missing?.trim()) {
      respond(status,'还少了你愿意付这个倍数的理由，或最想查的事。请写完再交出。',false)
      ;(!draft.assumption?.trim() ? assumption.input : missing.input).focus()
      return
    }
    ask({title:'交出这版五行纸条',text:'这版纸条会交给下一章。之后的修改可以另存一版。',accept:'交出纸条'},()=>{
      const cutoff = d.cutoff
      const latest = ctx.papers.notes.reduce((max,note)=>Math.max(max,note.version),0)
      const note = {version:latest+1,market:ctx.market,cutoff,rows:current.map(item=>({...item})),
        assumption:draft.assumption.trim(),missing:draft.missing.trim()}
      ctx.papers.notes.push(note)
      rows[4] = {...row}
      model.state.finished = true
      model.state.savedVersion = note.version
      if (ctx.save() === false) {
        const copy = el('textarea','tl-note-copy')
        copy.readOnly = true
        copy.setAttribute('aria-label','可复制的五行纸条')
        copy.value = [d.company + ' · ' + cutoff + ' · 第 ' + note.version + ' 版',
          ...note.rows.map((item,i)=>(i+1) + ' ' + Object.values(item).join(' ｜ ')),
          '我的假设 ' + note.assumption,'最大的疑问 ' + note.missing].join('\n')
        model.body.append(copy)
        respond(status,'这次会话里已保留纸条。浏览器存不了，请先复制这一版。',null)
        return
      }
      if (ctx.state.done) updatePass(ctx)
      model.done()
    })
  }
  model.body.append(footer(button('回去看股价从哪里来',()=>model.change({phase:4})),
    button(saved ? '再存一版，带到下一章' : '交出纸条',submit,'button-primary')))
}

function price(ctx, model, d) {
  if (demo(model,ctx,owner=>priceDemo(owner,model,ctx))) return
  const a = isA(ctx)
  const phase = model.state.phase
  const q = d.quote
  const prior = a ? '基本每股收益' : 'Basic（基本每股收益）'
  const label = a ? '上海' : '纽约'
  if (phase === 1) {
    model.body.append(heading('选年报公开后才能看到的收盘价'),meta(d))
    const status = feed(model,model.state.badDate ? '这次收盘时年报还没公布。请选下面那个年报公开后的交易日。' : '',model.state.badDate ? false : null)
    model.body.insertBefore(group('交易地收盘日',[
      toggle('年报公开前的收盘',!!model.state.badDate,()=>{
        model.state.badDate = true
        model.save()
        respond(status,'这次收盘时年报还没公布。请选下面那个年报公开后的交易日。',false)
      }),
      toggle(label + ' ' + d.cutoff,false,()=>model.change({phase:2,badDate:false}))
    ]),status)
    return
  }
  if (phase === 2) {
    model.body.append(heading('在年报里找“基本每股收益”'),meta(d),
      result('当时的收盘价',format(q.price) + ' ' + ctx.unit,label + ' ' + d.cutoff + ' 收盘。'))
    const status = feed(model,model.state.badEps ? '你点的是稀释后每股收益。请改点年报里的“基本每股收益”。' : '',model.state.badEps ? false : null)
    model.body.insertBefore(group('年报行名',[
      toggle(prior,model.state.epsPicked===true,()=>model.change({epsPicked:true,badEps:false})),
      toggle(a ? '稀释每股收益' : 'Diluted（稀释后每股收益）',!!model.state.badEps,()=>{
        model.change({badEps:true,epsPicked:false},false)
        const line = model.body.querySelector('.tl-feedback')
        if (line instanceof HTMLElement) respond(line,line.textContent,false)
      })
    ]),status)
    if (model.state.epsPicked) {
      const unitText = a ? '每股单位是元。按加权平均普通股股数算，不能直接用年末股数。' :
        '用净利润 854 百万美元除以 1,614 百万股，每股约赚 0.53 美元。'
      model.body.append(original(d,q.epsPage,d.period+' · '+prior+' '+format(q.eps)+' '+ctx.unit+'／股。'+unitText),
        result('上一年每股赚了多少？',format(q.eps)+' '+ctx.unit+'／股','这就是你选中的“基本每股收益”。'))
      next(model,'用收盘价算每股要赚多少')
    }
    model.body.append(footer(button('重选收盘日',()=>model.change({phase:1}))))
    return
  }
  const tried = model.state.multiplesTried ?? []
  const passes = q.multiples.every(k=>tried.includes(k) || model.state.correct?.['multiple-'+k])
  const aCheck = '每天的报价没有写明，过去的股价有没有为分红、拆股等事调过。这样调价叫复权。年报第 64–65 页写了公司买回一部分股票，再把这些股票注销。我们没在这里看到一股拆成几股、几股合成一股，或给股东送股、转增股数。第 40 页写了上一次每股分了 1.04 元，那时还没到我们选的这一天。'
  const uCheck = '我们还没查到拆股和分红的记录。这里先用文件里写的每股价格和每股利润来算。收盘当天就能看到这个价格，引用它的那份报告要到 2025-02-05 才提交。'
  const unknown = a ? '还没查这个股价有没有为分红、拆股调过。' : '没有查到拆股和分红。先照文件里写的每股来算。'
  const row = {
    fact:d.cutoff + ' 收盘 ' + format(q.price) + ' ' + ctx.unit + '，上一年每股赚 ' + format(q.eps) + ' ' + ctx.unit,
    source:reportTitle(d) + ' · ' + pageLabel(q.epsPage) + ' ' + prior + ' · ' + (a ? '上交所行情收盘列' : '2024 财年 10-K 封面引用的收盘'),
    period:d.period + '与' + d.cutoff + '收盘',
    unit:ctx.unit + '／股',calculation:q.multiples.map(k=>format(q.price) + ' ÷ ' + k + ' ≈ ' + format(requiredEps(q.price,k))).join(' · '),
    missing:unknown
  }
  if (phase >= 5) {
    evidencePaper(ctx,model,d,row)
    return
  }
  model.body.append(heading('股价不动，每股要赚多少才配得上？'),meta(d),
    result('保持这个收盘价不变',format(q.price) + ' ' + ctx.unit,label + ' ' + d.cutoff + '。只用来比较。'))
  if (!a) seeQuoteCaveat()
  function seeQuoteCaveat() {
    model.body.append(el('p','tl-note','我们还没有查到拆股和分红的记录。这里先用文件上写的每股价格和每股利润来算。'))
  }
  if (phase >= 4) {
    model.body.append(result('去年每股赚的钱，和两种倍数要求的数',format(q.eps) + ' ' + ctx.unit + '／股',
      q.multiples.map(k=>k + ' 倍要求 ' + format(requiredEps(q.price,k)) + ' ' + ctx.unit + '／股').join('，') + '。以过去每股盈利直接试算约 ' +
      format(requiredEps(q.price,q.eps)) + ' 倍。'))
    const checked = !!model.state.checkedUnits
    if (!checked) model.body.append(el('p','tl-note','点开下面的检查，看看股价和利润是不是按同样的股数算。再读一遍五行纸条。'))
    const detail = hint('检查股价和每股利润能不能放在一起比',a ? aCheck : uCheck,
      a ? '在上交所行情选择证券代码 600887，核对应交易日的收盘列。' : '定位封面非关联股东持股市值一句，只核收盘当天价格。',
      external(d.quoteReport,a ? '打开上交所行情 ↗' : '打开对应封面 ↗'))
    detail.open = checked
    detail.addEventListener('toggle',()=>{
      if (!detail.open || model.state.checkedUnits) return
      model.state.checkedUnits = true
      model.save()
      if (!model.body.querySelector('.tl-check-units')) {
        const proceed = footer(button('读一遍五行纸条',()=>model.change({phase:5}),'button-primary'))
        proceed.classList.add('tl-check-units')
        detail.after(proceed)
      }
    })
    model.body.append(detail)
    if (checked) next(model,'读一遍五行纸条')
    model.body.append(footer(button('返回去换一个倍数',()=>model.change({phase:3}))))
    return
  }
  const selected = model.state.multiple
  model.body.append(group('你肯付每股赚的钱的几倍？',q.multiples.map(k=>toggle(k + ' 倍',selected===k,()=>{
    model.change({multiple:k,multiplesTried:[...new Set([...tried,k])]},false)
    const active = model.body.querySelector('button[aria-pressed="true"]')
    if (active instanceof HTMLElement) active.focus({preventScroll:true})
  }))))
  if (selected == null) {
    model.body.append(footer(button('回看基本每股收益',()=>model.change({phase:2}))))
    return
  }
  const calculated = result('按 ' + selected + ' 倍，每股要赚多少？',
    format(requiredEps(q.price,selected)) + ' ' + ctx.unit + '／股',
    '收盘价 ' + format(q.price) + ' ' + ctx.unit + ' 除以 ' + selected + '，结果保留到分。去年实际每股赚了 ' +
    format(q.eps) + ' ' + ctx.unit + '。')
  calculated.setAttribute('role','status')
  model.body.append(calculated)
  if (passes) next(model,'并排看两种倍数和去年实际赚的钱')
  else model.body.append(el('p','tl-note','再选上面另一档倍数，看看每股要赚的钱变了多少。'))
  model.body.append(footer(button('回看基本每股收益',()=>model.change({phase:2}))))
}
