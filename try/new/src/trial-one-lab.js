import {button, el} from './dom.js'
import {trialReview} from './trial-lesson.js'
import {ask} from './dialog.js'
import {amount, cashGaps, evidence, movement, percent, requiredEps, round} from './trial-one-math.js'
import {
  external, field, footer, format, group, heading, hint, labView, live, numbers, respond, result, signed, toggle
} from './trial-lab.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context */
/** @typedef {{fact:string,source:string,period:string,unit:string,calculation:string,missing:string}} Row */

const bn = ctx => '亿' + ctx.unit
const isA = ctx => ctx.market === 'A'
const simLabel = '纸盒厂 · 模拟数据'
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
  return hint('看原件 · ' + pageLabel(page),text,external(url,'打开资料原件 ↗'))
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
    model.body.append(footer(button('到年报里试',() => toMain(model),'button-primary')))
    return true
  }
  const reopened = el('div','tl-demo')
  content(reopened)
  model.body.append(hint('回看纸盒厂示范',reopened))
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
    model.body.append(result('这行已记在草稿里',saved.fact,saved.calculation),
      hint('看出处与待查项',saved.source,saved.missing),
      button('改这一行的疑问',()=>model.change({finished:false})))
  } else {
    model.body.append(result('这一行记什么',row.fact,row.calculation.replace(/。$/,'') + '。' + row.missing))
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
  const caption = el('figcaption','tl-label','整张收据 · ' + money(ctx,total))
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
      : '按产品还未选择，未选余额 '+money(ctx,total)+'。'
    overlapSummary.textContent = localSelected
      ? '斜线是本地包装盒。'+format(local.value)+' ÷ '+format(total)+' ＝ '+format(percent(local.value,total))+
        '%。本地这 '+money(ctx,local.value)+'已经包含在包装盒里，合计保持原样。'
      : ''
    for (const [index,control] of [...actions.children].entries()) control.setAttribute('aria-pressed',String(picks.includes(index)))
  }

  owner.append(el('p','','选两类产品，再碰一下本地包装盒，看同一笔收入印在哪里。'),actions,receipt,
    hint('合计对不上时怎么查',
      '合计低于 80 亿，先把剩下的留作其他或范围待核。',
      '合计超过总额，检查有没有重复算，也看看是否把集团内互相买卖的钱算进来了。',
      '总收入为零时不能算占比。'))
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
    model.body.append(heading('这张收据能对上吗？'),meta(d))
    publishedRow(ctx,model,0,companyRow)
    model.body.append(hint('再看核对过程',
      ...d.business.map(rowCaption),
      a ? '主营与其他业务分开核对。' : '四个业务合计等于全年净营收。'))
    model.body.append(footer(button('重看原表',() => model.change({phase:1}))))
    return
  }
  if (!a && phase === 1 && !model.state.category) {
    model.body.append(heading('先找台式机处理器在哪摊生意'),meta(d),
      original(d,'5','AMD Ryzen™ and AMD Athlon™ series processors 是台式机处理器的例子。'))
    const line = feed(model,model.state.businessError ?? '',model.state.businessError ? false : null)
    const options = [['client','客户机'],['servers','数据中心'],['games','游戏']]
    model.body.insertBefore(group('处理器所在业务',options.map(([id,title]) => toggle(title,model.state.businessChoice === id,() => {
      model.state.businessChoice = id
      if (id === 'client') model.change({category:true,businessError:''})
      else {
        model.state.businessError = '回到产品说明。这里问的是个人电脑里的处理器。'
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
    model.body.append(heading(phase === 1 ? '找和手上这件产品有关的一行' : '再找同一分法下的另一行'),meta(d),
      el('p','',a ? (phase === 1 ? '在主营业务分产品里找液体乳。分母用合并营业收入。' : '找奶粉及奶制品，仍除以合并营业收入。') :
        (phase === 1 ? '在 Net revenue（营业收入）里找 Client（客户机）。' : '在同一个表头下找 Data Center（数据中心）。')))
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
    if (asked && !hit) feed(model,asked === 'profit' ? '你点的是赚下来的钱。看上面标有营业收入的表头。' :
      asked === 'total' ? '这是分母。还要找题目说的那项业务。' : '这行确实在同一表，先找题目指定的那一行。',false)
    if (!hit) return
    const share = percent(target.raw,all)
    model.body.append(original(d,target.page,target.label + ' ' + format(target.raw) + ' ' + d.rawUnit + '。' +
      (a ? '另查第 3 页合并营业收入 ' : '同页 Net revenue 合计 ') + format(all) + ' ' + d.rawUnit + '。'),
      numbers(model,hint('公式、单位和取整',
        '占比＝这一行营业收入 ÷ 合并营业收入 × 100。' + d.rawUnit + '换成' + bn(ctx) + '，除以 ' + format(d.divisor) + '。最后四舍五入到两位小数。'),[
        {key:key+'-amount',label:'金额（' + bn(ctx) + '）',value:amount(target.raw,d.divisor),why:'金额要先从原表单位换算。展开上面的公式核对除数。'},
        {key:key+'-share',label:'占比（%）',value:share,why:'分母用整家公司的营业收入，最后乘 100。'}
      ],()=>model.paint(true)))
    if (model.state.correct?.[key+'-share'] && model.state.correct?.[key+'-amount']) {
      model.body.append(bar(target.label,share,100,format(share) + '%'),
        result('计算结果',format(share) + '%',rowCaption(target) + ' ÷ ' + convert(all) + ' ' + bn(ctx) + '（用原数计算）。'))
      next(model,phase === 1 ? '查另一项业务' : '翻到收据背面')
    }
    return
  }
  if (phase === 3) {
    model.body.append(heading(a ? '四行主营加起来，还差什么？' : '把另外两摊业务补回去'),meta(d),
      result('补回这两行',rowCaption(third),rowCaption(fourth)),
      original(d,third.page,[third,fourth].map(row=>row.label + ' ' + format(row.raw) + ' ' + d.rawUnit).join('，') + '。'))
    const values = [{key:'business-sum',label:'四行合计（' + bn(ctx) + '）',value:amount(sum,d.divisor),why:'用四项原表数求和，最后换单位。'}]
    if (a) values.push({key:'business-left',label:'离合并收入还差（亿元）',value:amount(all-sum,d.divisor),why:'合并营业收入减去四项主营，只在最后取整。'})
    model.body.append(numbers(model,hint('拿哪四个数相加',...d.business.map(({label,raw})=>label + ' ' + format(raw) + ' ' + d.rawUnit),
      '合并营业收入 ' + format(all) + ' ' + d.rawUnit + '。最后换成' + bn(ctx) + '，四舍五入到两位。'),values,()=>model.paint(true)))
    if (values.every(({key})=>model.state.correct?.[key])) {
      model.body.append(result('已核对',money(ctx,amount(sum,d.divisor)),a ? '这是主营业务合计。离合并收入还差 ' + money(ctx,amount(all-sum,d.divisor)) + '。' : '四行相加，等于公司营业收入。'))
      next(model,a ? '找差额那一行' : '翻回去找游戏收入')
    }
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
      model.body.append(result('差额的出处',money(ctx,amount(all-sum,d.divisor)),'其他产品已经在主营里。其他业务补回合并收入的差额。'),
        original(d,'201','其他业务 ' + format(all-sum) + ' 元。',d.notesReport ?? d.report))
      next(model,'核对纸条')
    } else if (model.state.other) respond(status,'其他产品已经算进四行主营了。找列在主营以外的一行。',false,false)
  } else {
    model.body.append(heading('翻回原表，找到 Gaming'),meta(d))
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
      if (selectedId) feed(model,'Embedded 是装进其他设备的芯片等业务。回到 Gaming 那一行。',false)
      return
    }
    model.body.append(numbers(model,hint('计算范围','Gaming 是 ' + format(third.raw) + ' 百万美元。Embedded 是 ' + format(fourth.raw) + ' 百万美元。两项原数相减后再换单位。'),[
      {key:'gaming-amount',label:'Gaming（亿美元）',value:amount(third.raw,d.divisor)},
      {key:'gaming-gap',label:'比 Embedded 多（亿美元）',value:amount(third.raw-fourth.raw,d.divisor)}
    ],()=>model.paint(true)))
    if (model.state.correct?.['gaming-amount'] && model.state.correct?.['gaming-gap']) {
      model.body.append(result('Gaming（游戏）',money(ctx,amount(third.raw,d.divisor)),'比 Embedded 多 ' + money(ctx,amount(third.raw-fourth.raw,d.divisor)) + '。'))
      next(model,'核对纸条')
    }
  }
}

/** @param {Context} ctx */
export function lab(ctx) {
  const data = evidence[ctx.market]
  const render = [business, years, liquidity, competition, price][ctx.part-1]
  const model = labView(ctx,view => {
    render(ctx,view,data)
    if (view.state.phase>1 && ctx.part<5) {
      view.body.append(button('退回上一步',()=>{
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
    const label = i === from ? '起点 ' : i === to ? '终点 ' : ''
    step.append(el('span','tl-label',label + year),el('strong','u',values[i] ?? '待对齐'))
    axis.append(step)
  }
  return axis
}

function yearDemo(owner, model, ctx) {
  const mockYears = ['上上年','上年','末年']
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
      result(name + ' · ' + mockYears[start] + '到末年',signed(diff.percent) + '%',
        '(' + values[2] + ' − ' + values[start] + ') ÷ ' + values[start] + ' × 100。'))
  }
  owner.append(el('p','','同一份报表，先换一行，再换比较起点。'),choices,ranges,chart)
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
    model.body.append(heading('把年签从早到晚贴好'),meta(d),
      el('p','tl-note','原表从新到旧排。课文这边要从早到晚放。'),
      group('原表列顺序',[2,1,0].map(index=>toggle(yearDates[index],picked.includes(index),event=>{
        if (picked.includes(index)) {
          respond(status,'这张年签已经贴好了。用下一年，或撤回上一张。',null)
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
      button('撤回上一张',()=>{picked.pop();model.change({yearMiss:null})}),
      ...(picked.length === 3 ? [button('三年对齐，核营收',()=>model.change({phase:2}),'button-primary')] : [])
    ))
    if (!isA(ctx)) model.body.append(hint('三个财年怎样对齐','截至 2021-12-25、2022-12-31、2023-12-30。财年长度可能不同，本练习各按原报告年度比较。'))
    return
  }
  const rowIndex = Math.min(2,phase-2)
  const metric = d.series[rowIndex]
  const from = phase > 4 ? (model.state.range ?? 1) : 1
  const chart = el('div','tl-year-chart')
  const activeIndex = phase > 4 ? (model.state.metric ?? 0) : rowIndex
  const shown = d.series[activeIndex]
  const pushChart = () => {
    const stats = explain(shown,from)
    chart.replaceChildren(yearAxis(yearLabels,shown.values.map(raw=>convert(raw) + ' ' + bn(ctx)),from,2))
    if (phase > 4 || model.state.correct?.['years-'+rowIndex]) {
      const answer = result(shown.label + '怎样变',stats.fraction ?? stats.signedDelta,stats.explanation)
      answer.setAttribute('role','status')
      chart.append(tone(answer,movement(shown.values[from],shown.values[2]).delta))
    }
  }
  model.body.append(heading(phase > 4 ? '换一个起点，结论还一样吗？' : '核最近一年 · ' + metric.label),meta(d))
  if (phase > 4) {
    model.body.append(group('报表行',d.series.map(({label},i)=>toggle(label,activeIndex===i,()=>model.change({metric:i})))),
      group('比较年份',[
        toggle('最近两年',from===1,()=>model.change({range:1})),
        toggle('首尾两年',from===0,()=>model.change({range:0,lookedFirst:true}))
      ]))
  }
  pushChart()
  model.body.append(chart,original(d,shown.page,shown.label + '。按原表从新到旧依次是 ' +
    [...shown.values].reverse().map(raw=>format(raw) + ' ' + d.rawUnit).join(' → ') + '。'))
  if (phase <= 4) {
    const diff = movement(metric.values[1],metric.values[2])
    const key = 'years-'+rowIndex
    model.body.append(numbers(model,hint('公式和范围','末年减上年，再除以上年正值，乘 100。填带正负号的百分数，四舍五入到两位。上期为零或负只算金额差，重列前后的列不能混用。'),[
      {key,label:'最近一年变动（%）',value:diff.percent,signed:true,why:'先用右边的 2023 减中间的 2022，再除以 2022 年的原数。减少时要带负号。'}
    ],()=>model.paint(true)))
    if (model.state.correct?.[key]) next(model,['掀开利润','掀开经营净现金','切换比较起点'][rowIndex])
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
  else model.body.append(el('p','tl-note','也试一次首尾比较，再把两个时间范围的区别记下来。'))
  model.body.append(footer(button('回到年签',()=>model.change({phase:1}))))
}

function cashRulers(owner, ctx, cash, debt, total, label, blocked, scale = 1, reveal = true) {
  const gaps = cashGaps(cash,blocked,debt,total)
  const show = n => money(ctx,amount(n,scale))
  const stored = cash-blocked
  const top = Math.max(total,stored,1)
  const labels = [[label,debt,gaps.debt],['流动负债合计',total,gaps.total]]
  for (const [name,value,gap] of labels) {
    const pane = el('div','tl-ruler')
    pane.append(el('strong','',String(name)))
    pane.append(bar('可用的期末现金',stored,top,show(stored)),bar('账单',value,top,show(value),'is-marked'))
    if (reveal) {
      const phrase = gap < 0 ? '还差 ' + show(-gap) : gap > 0 ? '多 ' + show(gap) : '刚好够'
      pane.append(tone(el('p','tl-gap','现金减账单＝' + signed(amount(gap,scale)) + ' ' + bn(ctx) + ' · ' + phrase),gap))
    }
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
    model.body.append(heading(chooseCash ? '找年底还在账上的钱' : '给要对照的债务定范围'),meta(d))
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
    model.body.append(el('p','',chooseCash ? '先找期末余额。这里不用一整年的经营净流入。' : a ?
      '先找一笔短期借款，之后再拿同一余额对照全部流动负债。' :
      '原表没单列短期借款。找一年内到期的长期债务账面净额，再拿同一余额对照全部流动负债。'))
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
      model.state.cashPick==='zero' ? '这一项未单列。没查到不能填零。' : '这里先核一笔债。合计已经包含多项短期负担。',false)
    return
  }
  if (phase === 3) {
    model.body.append(heading('一笔现金，面对两张账单'),meta(d))
    const resolved = model.state.correct?.['cash-debt'] && model.state.correct?.['cash-total']
    const ruler = el('div','tl-rulers')
    cashRulers(ruler,ctx,c.balance,c.debt,c.liabilities,label,0,d.divisor,resolved)
    model.body.append(ruler,original(d,c.balancePage,cashLabel + ' ' + format(c.balance) + ' ' + d.rawUnit + '。另查 ' +
      pageLabel(c.debtPage) + ' 的' + label + ' ' + format(c.debt) + '，流动负债合计 ' + format(c.liabilities) + ' ' + d.rawUnit + '。'))
    model.body.append(numbers(model,hint('金额差怎么算','取现金余额减所选账单。两栏分别算，短债已经计在合计里。按原数算完再换 ' + unit + '，取两位。'),[
      {key:'cash-debt',label:'对这笔债（' + unit + '）',value:amount(dGaps.debt,d.divisor),signed:true,why:'先减这一笔，留正负号。'},
      {key:'cash-total',label:'对全部（' + unit + '）',value:amount(dGaps.total,d.divisor),signed:true,why:'这里只减流动负债合计，不能再减一次短债。'}
    ],()=>model.paint(true)))
    if (resolved) next(model,a ? '翻附注，查受限资金' : '翻附注，查短债范围')
    return
  }
  const rulers = el('div','tl-rulers')
  model.body.append(heading(a ? '有一笔暂不能用，会怎样？' : '两项余额为零，能补短借总额吗？'),meta(d))
  if (a) {
    const blocked = model.state.blocked === true
    cashRulers(rulers,ctx,c.balance,c.debt,c.liabilities,label,blocked ? c.restricted : 0,d.divisor)
    model.body.append(original(d,c.detailPage,'质押式报价回购 ' + format(c.restricted) + ' 元仍列在期末余额内。另有 ' + format(c.excluded) + ' 元已经剔除，不再另扣。',d.notesReport ?? d.report),
      group('是否暂扣仍列入的一笔钱',[
        toggle('按年报余额',!blocked,()=>model.change({blocked:false})),
        toggle('假设暂扣 10 亿元',blocked,()=>model.change({blocked:true,pressureChecked:true}))
      ]),rulers)
    if (!model.state.pressureChecked) model.body.append(el('p','tl-note','试扣一次仍在余额里的钱。两条尺会同时改变。'))
  } else {
    const checked = model.state.correct?.['cash-bank'] && model.state.correct?.['cash-paper']
    model.body.append(original(d,c.detailPage,
      '一年内到期长期债务的本金为 750 百万美元。这是同一项债的另一个口径。循环授信没有未偿借款，商业票据没有未偿余额。'),
    numbers(model,hint('这两格的范围','只填附注 8 明示的两种工具余额。它们都不能代表所有类型的短期借款。'),[
      {key:'cash-bank',label:'循环授信已借（百万美元）',value:0},
      {key:'cash-paper',label:'商业票据余额（百万美元）',value:0}
    ],()=>model.paint(true)))
    if (checked) model.body.append(result('所有短期借款','未单列','两种工具余额为零，不能给未单列的总数填零。'))
  }
  if (a ? model.state.pressureChecked : model.state.correct?.['cash-bank'] && model.state.correct?.['cash-paper']) {
    const stress = a ? cashGaps(c.balance,c.restricted,c.debt,c.liabilities) : null
    publishedRow(ctx,model,2,{
      fact:'期末现金比' + label + '多 ' + money(ctx,amount(dGaps.debt,d.divisor)),
      source:reportTitle(d) + ' · ' + pageLabel(c.balancePage) + ' ' + cashLabel + ' · ' + pageLabel(c.debtPage) + ' 负债项目 · ' + pageLabel(c.detailPage) + ' 附注',
      period:d.period + '期末',
      unit,
      calculation:convert(c.balance) + ' 减 ' + convert(c.debt) + ' 得 ' + signed(amount(dGaps.debt,d.divisor)) + '，对流动负债合计为 ' + signed(amount(dGaps.total,d.divisor)) + ' ' + unit +
        (stress ? '。假设扣掉仍列在余额的受限资金，对一笔短债 ' + signed(amount(stress.debt,d.divisor)) + '，对合计 ' + signed(amount(stress.total,d.divisor)) + ' ' + unit : ''),
      missing:a ? '暂扣受限资金只是压力试算。另查账单何时到期和这笔钱何时能用。' : '短期借款未单列。还缺付款日和后续收款记录。'
    })
  }
  model.body.append(footer(button('回看两种差额',()=>model.change({phase:3}))))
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
    bars.append(bar('上年 · 4 ÷ 80',prior,10,format(prior) + '%'),
      bar('今年 · 6 ÷ ' + sales,now,10,format(now) + '%','is-marked'))
    plate.replaceChildren(result('销售费用占比变化',signed(change) + ' 个百分点','费用保持 6 ' + bn(ctx) + '。费用和收入一起看，才知道占比怎么变。'),bars)
  }
  owner.append(el('p','','模拟原句「附近两家纸厂也接短单，客户可能改订」。费用变了，订单有没有变？'),controls,plate)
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
    model.body.append(heading('从原句钉下「谁」和「争什么」'),meta(d),
      el('blockquote','tl-quote',comp.quote),original(d,comp.page,comp.quote))
    const picked = model.state.compWho
    const options = [[rival,true],[a ? '经销商' : '所有电脑厂商',false],[a ? '顾客' : '经销商',false]]
    const status = live()
    model.body.append(group('对手是谁',options.map(([name,ok])=>toggle(String(name),picked===name,()=>{
      model.state.compWho = name
      model.state.compWhoOk = ok
      model.save()
      model.paint()
      const line = model.body.querySelector('.tl-feedback')
      if (!ok && line instanceof HTMLElement) respond(line,line.textContent,false)
    }))),status)
    if (picked) respond(status,model.state.compWhoOk ? '对方 · ' + rival : '回看原文。只写这一段明确提到的人或类别。',Boolean(model.state.compWhoOk),false)
    if (model.state.compWhoOk) {
      const pickedCondition = model.state.compCondition
      model.body.append(group('原文说怎样竞争',[
        toggle(comp.condition,pickedCondition==='yes',()=>model.change({compCondition:'yes'})),
        toggle('客户已经大量流失',pickedCondition==='no',()=>{
          model.change({compCondition:'no'},false)
          const matches = [...model.body.querySelectorAll('.tl-feedback')]
          const line = matches.at(-1)
          if (line instanceof HTMLElement) respond(line,line.textContent,false)
        })
      ]))
      if (pickedCondition==='yes') {
        model.body.append(result('原句说的竞争条件',comp.condition,a ? '报告没点名一家对手。' : '这一段只谈电脑处理器的供应竞争。'))
        next(model,'把猜测和原话分开')
      } else if (pickedCondition==='no') feed(model,'原句只提竞争。这一步没有销量证据。',false)
    }
    return
  }
  if (phase === 2) {
    const seen = model.state.compTag ??= {}
    model.body.append(heading('这句话放在哪边？'),meta(d),el('p','','「销量已经下降了」和「下年查同一费用占收入多少」，哪一句有当年的原行直接支持？'))
    const tags = [
      {key:'claim',phrase:'销量已经下降了',why:'这里没给销量数据，这句需要另查。'},
      {key:'test',phrase:'下年查同一费用占收入多少',why:'这是以后要核的办法。来年原件还没打开。'}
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
        toggle('仍要核对',false,()=>{seen[currentTag.key]='pending';model.save();model.paint(true)})
      ]),line)
      if (seen[currentTag.key] === 'wrong') respond(line,currentTag.why,false,false)
    } else {
      model.body.append(result('已把两句放到待验一边','下一步查费用','能核的只是原报表上的金额、比例和适用范围。'))
      next(model,'核费用占比')
    }
    return
  }
  model.body.append(heading(a ? '销售费用占了多少？' : '研发费用占了多少？'),meta(d))
  const expense = comp.expense.map((value,index)=>({year:a ? 2022+index : 2023,value,
    sales:a ? rawSales[index+1] : rawSales[2]}))
  const formula = hint('公式、原数和换算','费用占比＝费用 ÷ 同期营业收入 × 100，四舍五入到两位。按全公司的原数算。',
    ...expense.map(({year,value,sales})=>year + ' 年用 ' + format(value) + ' ÷ ' + format(sales) + ' ' + d.rawUnit + '。'))
  const specs = expense.map(({year,value,sales})=>({key:'expense-'+year,label:year + ' 年（%）',
    value:percent(value,sales),why:'分子是费用，分母是同一年的全公司营业收入。'}))
  model.body.append(original(d,comp.expensePage,comp.expenseLabel + '，' + expense.map(({year,value})=>year + ' 年 ' + format(value) + ' ' + d.rawUnit).join('，') + '。'),
    numbers(model,formula,specs,()=>model.paint(true)))
  if (!specs.every(({key})=>model.state.correct?.[key])) return
  model.body.append(result(comp.expenseLabel + '占 2023 年营业收入',format(ratio) + '%',
    a ? '上年占 ' + format(specs[0].value) + '%。两年都按全公司口径。' : '这笔研发费是全公司的。没有按电脑处理器单独给。'))
  if (a && comp.channels?.length) {
    const channels = comp.channels
    const rawTotal = channels.reduce((sum,row)=>sum+row.raw,0)
    const opened = model.state.channels === true
    if (!opened) {
      model.body.append(footer(button('查渠道',()=>model.change({channels:true}),'button-primary')))
      return
    }
    const bars = el('div','tl-bars')
    for (const row of channels) bars.append(bar(row.label,row.raw,rawTotal,format(percent(row.raw,rawTotal)) + '%'))
    model.body.append(hint('看原件 · 渠道',
      '经销是通过别的商家卖，直营是自己卖。分母是主营业务收入，不能把这两项同产品收入再加一遍。',
      ...channels.map(row=>row.label + ' ' + format(row.raw) + ' 元。'),
      external(d.report,'打开年报，查印刷第 14 页 ↗')),bars)
  }
  publishedRow(ctx,model,3,{
    fact:a ? '争购买便利，年报未点名对手' : '客户机竞争者是' + rival,
    source:reportTitle(d) + ' · ' + pages,
    period:d.period,unit:'%',
    calculation:comp.expenseLabel + '占全公司 2023 年营收 ' + format(ratio) + '%。',
    missing:a ? '还缺购买渠道、同行和销量的可比证据。' : '全公司研发费用不能告诉我们这类处理器丢了多少订单。'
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
  const basisCases = [['aligned','口径相同'],['mixed','混用拆股前后数字'],['loss','过去每股亏损']]
  const examples = group('换一次盈利口径',basisCases.map(([id,label])=>toggle(label,false,()=>{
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
    const shares = el('div','tl-demo-split-lane')
    shares.setAttribute('aria-hidden','true')
    for (let index = 0; index < count; index++) shares.append(el('span','u',format(price)+' '+ctx.unit))
    const proof = el('div','tl-demo-split-proof')
    proof.append(el('p','tl-label','股价 × 股数 · 同一份持股'),shares,
      el('p','',format(price)+' '+ctx.unit+' × '+count+' 股 ＝ '+format(price*count)+' '+ctx.unit+
        '。'+(count===2?'拆前 24 '+ctx.unit+' × 1 股也是这个总值。':'试拆成两股，看总值是否改变。')))
    if (basis === 'mixed') {
      const mismatched = count===2 ? 1.5 : .75
      output.replaceChildren(proof,result('每股单位对不上','暂停对照',
        '这边用拆'+(count===2?'后':'前')+'报价，另一边却用拆'+(count===2?'前':'后')+
        '每股盈利 '+format(mismatched)+' '+ctx.unit+'。先换成同一种股数单位。'))
      return
    }
    const message = '收盘价 '+format(price)+' ÷ '+k+'。'
    const prediction = basis==='loss'
      ? result('按 '+k+' 倍需要的每股盈利',format(required)+' '+ctx.unit,
        message+'过去每股亏 '+format(eps)+' '+ctx.unit+'。所需盈利照算，起点为负时不报增长率。')
      : result('按 '+k+' 倍需要的每股盈利',format(required)+' '+ctx.unit,
        message+'过去每股赚 '+format(eps)+'，相对过去 '+signed(movement(eps,price/k).percent)+'%。')
    output.replaceChildren(proof,prediction)
  }
  owner.append(el('p','','先保持收盘价不动，只换倍数。再试拆股时每股单位怎样一起变化。'),controls,splits,output,
    hint('试两种不能直接比的情况',examples,'已经按拆股调整过的数据不再除一次。分红另记。'))
  paint()
}

function evidencePaper(ctx, model, d, row) {
  const rows = ctx.book.rows ??= []
  const draft = ctx.book.draft ??= {}
  const saved = ctx.papers.notes.at(-1)
  const current = [...rows]
  current[4] = row
  model.body.append(heading('读回我的五行纸条'),meta(d))
  const active = model.state.paperRow ?? 4
  const titles = ['业务与占比','三年变化','现金与债务范围','竞争和费用','当时的收盘与每股盈利']
  const select = el('select')
  select.setAttribute('aria-label','纸条行')
  for (const [i,title] of titles.entries()) {
    const option = el('option','',(i+1) + ' · ' + title + (current[i] ? '' : ' · 待查'))
    option.value = String(i)
    select.append(option)
  }
  select.value = String(active)
  select.addEventListener('change',()=>model.change({paperRow:Number(select.value)},false))
  model.body.append(select)
  const selected = current[active]
  if (selected) {
    model.body.append(result(titles[active],selected.fact),
      hint('看本行的出处、计算和缺项',
        '原件 · ' + selected.source, '期间 · ' + selected.period, '单位 · ' + selected.unit,
        '我算的 · ' + selected.calculation,'仍缺 · ' + selected.missing,
        active < 4 ? backToRow() : external(d.quoteReport,'回看收盘资料 ↗')))
    function backToRow() {
      const back = trialReview(ctx,'S1',active+1,'回原格改 →')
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
      trialReview(ctx,'S1',active+1,'回原格查 →'))
  }
  const assumption = field('我的倍数假设',draft.assumption,value=>{draft.assumption=value;model.save()},{maxLength:300})
  const missing = field('哪条缺证最妨碍你下结论？',draft.missing,value=>{draft.missing=value;model.save()},{multiline:true,maxLength:500})
  const status = live()
  model.body.append(assumption.frame,missing.frame,status)
  if (saved) {
    model.body.append(el('p','tl-note','最近交出的是第 ' + saved.version + ' 版，截止 ' + saved.cutoff + '。再次交出会另存。'))
  }
  function submit() {
    if (!Array.from({length:5},(_,i)=>current[i]).every(Boolean)) {
      respond(status,'还有行没查过。先用上面的选单找「待查」，回原格核对。',false)
      return
    }
    if (!draft.assumption?.trim() || !draft.missing?.trim()) {
      respond(status,'写下自己的倍数假设和目前最大的疑问，再交出。',false)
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
      model.done()
    })
  }
  model.body.append(footer(button('回看报价口径',()=>model.change({phase:4})),
    button(saved ? '另存一版交给下一章' : '交出纸条',submit,'button-primary')))
}

function price(ctx, model, d) {
  if (demo(model,ctx,owner=>priceDemo(owner,model,ctx))) return
  const a = isA(ctx)
  const phase = model.state.phase
  const q = d.quote
  const prior = a ? '基本每股收益' : 'Basic（基本每股收益）'
  const label = a ? '上海' : '纽约'
  if (phase === 1) {
    model.body.append(heading('先选年报公开之后的收盘'),meta(d))
    const status = feed(model,model.state.badDate ? '这张收盘在年报公开前，当天还读不到这份报告。' : '',model.state.badDate ? false : null)
    model.body.insertBefore(group('交易地收盘日',[
      toggle('年报公开前的收盘',!!model.state.badDate,()=>{
        model.state.badDate = true
        model.save()
        respond(status,'这张收盘在年报公开前，当天还读不到这份报告。',false)
      }),
      toggle(label + ' ' + d.cutoff,false,()=>model.change({phase:2,badDate:false}))
    ]),status)
    return
  }
  if (phase === 2) {
    model.body.append(heading('在年报里取基本每股收益'),meta(d),
      result('当时的收盘价',format(q.price) + ' ' + ctx.unit,label + ' ' + d.cutoff + ' 收盘。'))
    const status = feed(model,model.state.badEps ? '这个是稀释后每股收益。请回到「基本」一行。' : '',model.state.badEps ? false : null)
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
        numbers(model,hint('抄原表的哪一列','只抄这份报告的基本每股收益，每股单位是 '+ctx.unit+'。显示到分。'),[
          {key:'quote-eps',label:'上一年基本每股收益（'+ctx.unit+'／股）',value:q.eps,why:'打开原件格核对「基本」一行。不要把净利润总额当成每股盈利。'}
        ],()=>model.paint(true)))
      if (model.state.correct?.['quote-eps']) next(model,'拿收盘价倒推')
    }
    model.body.append(footer(button('重选收盘日',()=>model.change({phase:1}))))
    return
  }
  const passes = q.multiples.every(k=>model.state.correct?.['multiple-'+k])
  const aCheck = '日线没有说明是否复权。复权是为分红、拆股等事调整旧报价。年报第 64–65 页有回购注销，未见拆并或送转。第 40 页记录上次每股分配 1.04 元，发生在观察之前。'
  const uCheck = '未核到拆股和分红。暂按两项披露的每股单位试算。交易日价格当天已公开，引用它的封面到 2025-02-05 才提交。'
  const unknown = a ? '尚未核对日线价格是否复权。' : '未核到拆股和分红。仅按披露单位试算。'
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
  model.body.append(heading('同一张价签，要赚多少才配得上？'),meta(d),
    result('固定收盘价',format(q.price) + ' ' + ctx.unit,label + ' ' + d.cutoff + '。只用来比较。'))
  if (!a) seeQuoteCaveat()
  function seeQuoteCaveat() {
    model.body.append(el('p','tl-note','未核到拆股和分红。先按两份披露的每股单位试算。'))
  }
  if (phase >= 4) {
    model.body.append(result('报告数与试算并排',format(q.eps) + ' ' + ctx.unit + '／股',
      q.multiples.map(k=>k + ' 倍要求 ' + format(requiredEps(q.price,k)) + ' ' + ctx.unit + '／股').join('，') + '。以过去每股盈利直接试算约 ' +
      format(requiredEps(q.price,q.eps)) + ' 倍。'))
    const checked = !!model.state.checkedUnits
    const detail = hint('查口径',a ? aCheck : uCheck,
      a ? '在上交所行情选择证券代码 600887，核对应交易日的收盘列。' : '定位封面非关联股东持股市值一句，只核收盘当天价格。',
      external(d.quoteReport,a ? '打开上交所行情 ↗' : '打开对应封面 ↗'))
    detail.open = checked
    detail.addEventListener('toggle',()=>{
      if (!detail.open || model.state.checkedUnits) return
      model.state.checkedUnits = true
      model.save()
      if (!model.body.querySelector('.tl-check-units')) {
        const proceed = footer(button('核过口径，读回纸条',()=>model.change({phase:5}),'button-primary'))
        proceed.classList.add('tl-check-units')
        model.body.append(proceed)
      }
    })
    model.body.append(detail)
    if (checked) next(model,'核过口径，读回纸条')
    model.body.append(footer(button('回去换倍数',()=>model.change({phase:3}))))
    return
  }
  const selected = model.state.multiple
  model.body.append(group('试几个倍数',q.multiples.map(k=>toggle(k + ' 倍',selected===k,()=>model.change({multiple:k})))))
  if (selected == null) {
    model.body.append(footer(button('回看基本每股收益',()=>model.change({phase:2}))))
    return
  }
  const key = 'multiple-'+selected
  model.body.append(numbers(model,hint('每股盈利怎么算','所需每股盈利＝收盘价 ÷ 假设倍数，四舍五入到分。倍数要大于零，价和盈利先对齐每股单位。'),[
    {key,label:'每股所需（' + ctx.unit + '）',value:requiredEps(q.price,selected),
      why:'用报价除以倍数。把结果乘回倍数，应该接近价签。'}
  ],()=>model.paint(true)))
  if (model.state.correct?.[key]) {
    model.body.append(result('把倍数乘回报价',format(requiredEps(q.price,selected)) + ' × ' + selected,
      '按原数乘回是 ' + format(q.price) + ' ' + ctx.unit + '。显示到分时可能有少量取整差。'))
    if (passes) next(model,'与报告的每股收益并排看')
    else model.body.append(el('p','tl-note','再点另一档倍数，看看要求变多少。'))
  }
  model.body.append(footer(button('回看基本每股收益',()=>model.change({phase:2}))))
}
