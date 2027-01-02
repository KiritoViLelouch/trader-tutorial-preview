import {button,el,link} from './dom.js'
import {trialReview} from './trial-lesson.js'
import {ask} from './dialog.js'
import {evidence,amount,movement} from './trial-one-math.js'
import {checkClaim,later,priceChange} from './trial-two-math.js'
import {external,footer,format,group,heading,hint,live,numeric,respond,result,signed,toggle} from './trial-lab.js'
import {claimText,labels,iy,aSide,sim,val,see} from './trial-two-ui.js'

const fixed = value => value.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const priceDelta = value => (value>0?'+':value<0?'−':'')+fixed(Math.abs(value))

function sampleLetters(ctx) {
  const unit=ctx.unit
  const nice = [
    '我考虑试买，预计下一年经营净现金至少 180 亿元。',
    '收入和归母净利润都上升，可能带来更多回款。不过年末现金里还有用途受限的一笔。回查 S1 的第 2、3 行。',
    '如果经营净现金低于 180 亿元，我就承认看错了，先不再买。如果已经买了，我就看看原先写好的退出办法。',
    '假设每股赚 1.50 或 1.64 '+unit+'，分别愿付 17 或 18 倍，范围 25.50 至 29.52 '+unit+'。低了重查，高了等。',
    '现金 5,000，单家公司和全损各限 3,000。模拟按 27.95 买 100 股，买费 6，总计 2,801 '+unit+'。跌到 25 试退，卖费预留 6，按 25 成交预计少 307 '+unit+'，小于计划上限 320。如果没全卖掉，就先不要再买，检查还有多少股没卖出去。',
    '8 月 30 日再看。如果公司先公告有笔钱不能动，我就提前看。用下一份年报查当初的想法。年报还没公布，就先停下来。'
  ]
  return aSide(ctx) ? {good:nice,bare:['听说会涨，10 月 8 日看。']} : {
    good:['我想看看下一财年经营净现金能否达到 30 亿美元。','先看下一年报的现金行，再看报价。'],
    bare:['朋友说经营会更好。']
  }
}

// 先存市场标记，避免读过后续却在重新打开时被记成首次判断。已留过标记的仍可回看。
function showLater(ctx,work,model,next) {
  const seen = ctx.book.previewed
  const marked = work.draft.previewed
  ctx.book.previewed = true
  work.draft.previewed = true
  if (!seen && !model.save()) {
    ctx.book.previewed = seen
    work.draft.previewed = marked
    respond(model.node.querySelector('.tl-storage'),'这次没能存下“已经看过”，所以还没打开后来的资料。请先复制草稿，等能保存了再试。')
    return
  }
  model.change(next)
}

function sampleOutcomes(ctx,work,model) {
  const {body,state,change} = model
  const side = state.sampleLetter ?? 'good'
  const seen = state.openSample===true
  const swap = state.swap===true
  const samplePicks = state.samplePicks ??= {}
  const real = work.sealed && !work.simulated
  body.append(sim(),heading('先判断原来的话能不能查'))
  const aNote = side==='good' ? '甲写下了愿意付的价、什么时候退出、哪一天复查，还写了明年经营净现金至少 6 亿。'
    : '乙只写了：“朋友很懂。”'
  if (!seen) body.append(group('纸面的两份理由',[
    toggle('读甲的原话',side==='good',()=>change({sampleLetter:'good'})),
    toggle('读乙的原话',side==='bare',()=>change({sampleLetter:'bare'}))
  ]))
  if (!seen) body.append(el('blockquote','tl-quote',aNote))
  if (!seen) {
    const feedback=live()
    const answer=samplePicks[side]
    const expected=side==='good'?'yes':'no'
    body.append(group('能否复核',[
      toggle('写了能查的条件',answer==='yes',()=>mark('yes')),toggle('没有写能查的条件',answer==='no',()=>mark('no'))
    ]),feedback)
    function mark(answer) {
      samplePicks[side]=answer
      model.save()
      model.paint()
      const line=model.body.querySelector('.tl-feedback')
      if(line instanceof HTMLElement) respond(line,line.textContent,answer===expected)
    }
    if (answer) respond(feedback,answer===expected?'这一项先记好。':'只读这封留下的原话，找能判它对错的条件。',answer===expected,false)
    if (samplePicks.good==='yes'&&samplePicks.bare==='no') {
      body.append(footer(button('先看两家公司做到了没有',()=>change({openSample:true,reviewSampleCompany:true}),'button-primary')))
    }
    return
  }
  if (state.reviewSampleCompany && !state.sampleCompanyReviewed) {
    const company = state.sampleCompanyMarks ??= {}
    const companyResults = [
      {id:'good',name:'甲',cash:7,correct:'yes'},
      {id:'bare',name:'乙',cash:5,correct:'unknown'}
    ]
    for (const {id,name,cash,correct} of companyResults) {
      const mark=company[id]
      const explanation = id==='good'
        ? '甲写的是至少 6 亿。公司做到了。'
        : '乙没有写要看哪个数，也没有写多少算是做到。'
      body.append(result(name+'后来收到多少经营净现金？',cash+' '+iy(ctx)),
        group('给'+name+'原来的话打个记号',[['yes','公司做到了'],['no','公司没做到'],['unknown','原话没有可核对的条件']]
          .map(([value,text])=>toggle(name+'：'+text,mark===value,()=>{
            company[id]=value
            change({},false)
          }))))
      if (mark) {
        const status=live()
        body.append(status)
        respond(status,explanation,mark===correct,false)
      }
    }
    if (companyResults.every(({id,correct})=>company[id]===correct)) {
      body.append(footer(button('公司那一项记好了，再翻股价',()=>change({sampleCompanyReviewed:true}),'button-primary')))
    }
    body.append(footer(button('回看两封原话',()=>change({openSample:false}))))
    return
  }
  const hold=state.sampleHold ?? true
  const cases=el('div','tl-pair')
  for(const [id,letter] of [['good','甲'],['bare','乙']]) {
    const quote=id==='good' ? (swap?27:21) : (swap?21:27)
    cases.append(result(letter+(id==='good'?' · 理由写全了':' · 还差条件'),signed(priceChange(24,quote,hold?100:0))+' '+ctx.unit,
      '24 → '+quote+'，'+(hold?'假设买 100 股，只看价差。':'没有买，所以没赚也没亏。')))
  }
  body.append(cases,group('换两封信的结局',[
    toggle('用原来的股价',!swap,()=>change({swap:false})),
    toggle('交换两家后来各是多少钱',swap,()=>change({swap:true,swapped:hold||state.swapped}))
  ]),group('假设有没有买',[
    toggle('买 100 股',hold,()=>change({sampleHold:true,swapped:swap||state.swapped})),
    toggle('都不买',!hold,()=>change({sampleHold:false}))
  ]))
  see(body,'两份练习的盈亏只算股价之间的差，费用、税和分红都没有算。用 100 股试一次，再交换两家的价格。')
  body.append(footer(button('回看两封原话',()=>change({openSample:false}))))
  if (state.swapped) {
    const laterButton=button(real?'拿我的这一页对照后来发生的事':'看历史案例',()=>{
      if(real) change({historical:true})
      else ask({title:'先做哪一步',text:'先看了后来的事，页面会记下“已经看过”。看过以后，还是可以另外写一页来练。',accept:'先看后来的事',refuse:'取消'},()=>{
        showLater(ctx,work,model,{historical:true,peek:true})
      })
    },'button-primary')
    body.append(footer(laterButton,work.sealed?trialReview(ctx,'S2',4,'回看存好的那一页 →'):link('trial/S2/4','先回去把这一页存好 →','text-link')))
  }
}

function reviewPersonalLines(paper,model) {
  const {body,state,change} = model
  const marked = state.personalLineMarks ??= {}
  const selected = state.personalLine ?? 0
  const card = el('div','tl-personal-review')
  const pick = el('select','tl-note-select')
  pick.setAttribute('aria-label','选一句想核对的原话')
  const marks = [['yes','资料支持这句'],['no','资料和这句不符'],['unknown','还缺资料，暂时不能判']]
  for (const [index,label] of labels.entries()) {
    const status = marks.find(([key])=>marked[index]===key)?.[1] ?? '还没核对'
    const choice = el('option','',label+'（'+status+'）')
    choice.value=String(index)
    pick.append(choice)
  }
  pick.value=String(selected)
  pick.onchange=()=>change({personalLine:Number(pick.value)},false)
  card.append(el('p','','逐句看你当时写的东西。公司数字可以查年报。要判断有没有照着买卖，还要查自己的回单。'),
    pick,el('blockquote','tl-quote',paper.columns[selected]),
    group('给这句原话打个记号',marks.map(([key,label])=>toggle(label,marked[selected]===key,()=>{
      marked[selected]=key
      change({},false)
    }))))
  const count = Object.keys(marked).length
  card.append(el('p','tl-note','6 句里，你已经核对了 '+count+' 句。'))
  card.append(footer(button('检查下一句',()=>change({personalLine:(selected+1)%labels.length}))))
  body.append(card)
  return count===labels.length
}

function historical(ctx,work,model) {
  const {body,state,change} = model
  const a = aSide(ctx)
  const info = later[ctx.market]
  const base = evidence[ctx.market]
  const afterQuotes = info.quotes.filter(q=>q.date>base.cutoff)
  const paper = work.sealed
  const sampleLines=sampleLetters(ctx)
  const order = a && state.prepared && !state.reviewCompanyFirst ? ['price','company'] : ['company','price']
  const stage = state.historyStage ?? 0
  const mode = order[stage] ?? 'finish'
  const actual = !!paper && !work.simulated
  const sampleChoice = state.historicalPaper==='own' && !actual ? 'good' : state.historicalPaper ?? (actual?'own':'good')
  const sampleIndex = state.historicalLine ?? 0
  const chosen = state.reportRow ?? 0
  body.append(el('p','tl-meta',info.company+' · 历史教学 · 这是当时的资料，不是今天的建议。'))
  if (state.peek || actual && paper.previewed) see(body,'你已经看过后来发生的事，这一次只算复习。')
  if (!state.prepared) {
    const original = state.originalChecks ??= {}
    body.append(heading('回看当时写下的话'),
      el('p','', (a?'上海':'纽约')+' '+base.cutoff+' 收盘后。'+val(ctx,base.quote.price)+' 只作比较，不保证能按这个价格成交。'))
    if (a) {
      const records = [...(actual?[['own','我存好的那一页']]:[]),['good','甲的原话'],['bare','乙的原话']]
      body.append(group('读哪张原话',records.map(([id,text])=>toggle(text,sampleChoice===id,()=>change({historicalPaper:id,historicalLine:0})))))
      const lines=sampleChoice==='own'?paper.columns:sampleLines[sampleChoice]
      const label=sampleChoice==='own'?'我的第 '+paper.version+' 版':'模拟决定 · '+(sampleChoice==='good'?'甲':'乙')
      const cursor=sampleIndex%lines.length
      body.append(el('p','tl-label',label+(lines.length>1?' · 第 '+(cursor+1)+' 栏 · '+labels[cursor]:'')),
        el('blockquote','tl-quote',lines[cursor]))
      if (lines.length>1) body.append(footer(button('上一句',()=>change({historicalLine:(cursor+lines.length-1)%lines.length})),
        button('下一句',()=>change({historicalLine:(cursor+1)%lines.length}))))
      if (sampleChoice==='good'&&cursor===1) body.append(footer(
        trialReview(ctx,'S1',2,'回查利润和收入 →'),trialReview(ctx,'S1',3,'回查现金范围 →')))
      if (sampleChoice!=='own') {
        const expected=sampleChoice==='good'?'能核':'缺依据和上限'
        const current=original[sampleChoice]
        const feedback=live()
        body.append(group('看原话有没有写清楚怎么查',['能核','缺依据和上限'].map(value=>toggle(value,value===current,()=>{
          original[sampleChoice]=value
          change({},false)
          const line=model.body.querySelector('.tl-feedback')
          if (line instanceof HTMLElement) respond(line,line.textContent,value===expected)
        }))),feedback)
        if (current) respond(feedback,(current===expected?'你看对了。':'再看原稿。')+
          (sampleChoice==='good'?'甲写了到哪里查，还写了什么条件算对和打算买几股。':'乙只写了听说来的话和日期。读完还不知道消息从哪来，也不知道打算买多少。'),current===expected,false)
      }
      if (original.good!=='能核'||original.bare!=='缺依据和上限') {
        see(body,'请读完甲和乙的两份练习，再选各自有没有写下能查的条件。')
        return
      }
    } else if (actual) {
      body.append(result('我的第 '+paper.version+' 版 · 怎样算错',paper.columns[2]))
    } else see(body,'这次用模拟条件练习。分别试试经营净现金至少 30 亿美元、至少 32 亿美元。')
    body.append(footer(button('先看下一年报',()=>{
      showLater(ctx,work,model,{prepared:true,reviewCompanyFirst:true})
    },'button-primary')))
    return
  }

  if (mode==='price') {
    const index=state.laterQuote ?? 0
    const guess=state.priceGuesses ??= {}
    const quote=afterQuotes[index]
    const answered=guess[index]
    body.append(heading(a ? '看看后来哪一天的收盘价' : '三项经营数字都增了，后来股价也会更高吗？'),
      el('p','tl-note',a?'只看上交所当天的收盘列。按交易地日期对照。':'未核到拆股和分红，只用两天披露的价格试算。'))
    if (!quote) body.append(result('价格变化','缺报价','这里不拿年报增长来代替报价。'))
    else {
      body.append(result('先看日期',quote.date,'原先的比较价 '+val(ctx,base.quote.price)+'，取 '+base.cutoff+' 收盘。'))
      if (!answered) body.append(group('先猜后价方向',[
        toggle('上升',false,()=>{guess[index]='up';change({})}),
        toggle('下降',false,()=>{guess[index]='down';change({})}),
        toggle('平了',false,()=>{guess[index]='flat';change({})})
      ]))
      else {
        const priceDiff = priceChange(base.quote.price,quote.price,1)
        const difRate = movement(base.quote.price,quote.price).percent
        const expected = priceDiff>0?'up':priceDiff<0?'down':'flat'
        const correctly = answered===expected
        const feedback=live()
        const qty = actual ? paper.quantity : a&&index===0 ? 100 : 0
        const entry = actual ? numeric(paper.details.entry) : base.quote.price
        const hypothetical = qty>0 ? priceChange(entry,quote.price,qty) : 0
        const rates = a ? '' : ' · '+signed(difRate)+'%'
        const priceResult=result('收盘 '+val(ctx,quote.price),priceDelta(priceDiff)+' '+ctx.unit+'／股'+rates,
          hypothetical==null ? '没找到原先计划的买入价。要算当时买到后来一共差多少钱，得先找到买入价。' :
          qty ? '按计划买价 '+val(ctx,entry)+' 和 '+qty+' 股试算，价差 '+signed(hypothetical)+' '+ctx.unit+'。这里没有算费用、税和分红。' :
            '没有买，所以没赚也没亏。股价变了多少，另外记。')
        priceResult.classList.add(priceDiff>0?'tl-gain':priceDiff<0?'tl-loss':'tl-flat')
        body.append(feedback,priceResult)
        respond(feedback,(correctly?'猜对了。':'后来的价与你猜的不同。')+
          (priceDiff>0?'这张收盘比当时高。':priceDiff<0?'这张收盘比当时低。':'两张价格相同。'),correctly,false)
        if (!qty) body.append(hint('假如当时买了 100 股',
          '假如那时按原来的价买了 100 股，只算股价涨跌，赚或亏的钱是 '+signed(priceChange(base.quote.price,quote.price,100))+' '+ctx.unit+'。这里没有算费用、税和分红，只作比较。'))
        body.append(hint('看原件和日期',a?'想核对这个价，先按交易地的日子找，再看收盘价那一栏。行情里没有写清以前的股价有没有调过。我们在 2026-12-29 核对过。':
          '要核对这两个价，翻到两份报告的封面。找“非关联股东持股市值”，也就是和公司没有关联关系的股东手里的股票值多少钱。两份报告都用公司财年第二个季度最后一个交易日的收盘价。价格来自纳斯达克全球精选市场，交易当天就公开了。两份报告分别在 2025-02-05 和 2026-02-04 提交。我们在 2026-12-29 核对过。',
          ...(a ? [external(base.quoteReport,'打开上交所行情 ↗')] :
            [external(base.quoteReport,'打开 2024 财年 10-K ↗'),external(info.quoteReport,'打开 2025 财年 10-K/A ↗')])))
        if (a&&info.dividend) body.append(hint('分红另算',
          '要算一共赚了多少，光比股价还不够。先查自己能不能拿到分红。能拿到，才把它加进去。这次每股分 1.20 元，还没扣税。公司在 2024-05-29 公布，06-04 登记谁能领，06-05 发钱。当天还要从股价的参考起点里扣掉分红，这叫除息。这次没有送股，也没有把公积金转成股份送给股东，也就是没有转增。公司买回股票再注销，也没有把一股拆成多股。请查实施公告第 1–2 页和 2024 年报第 67 页。我们在 2026-12-29 核对过。',
          external(info.dividend,'查看实施公告 ↗'),external(info.report,'回查回购注销 ↗')))
        if (a&&afterQuotes.length>1) body.append(footer(button('看另一天的收盘价',()=>change({laterQuote:(index+1)%afterQuotes.length}))))
      }
    }
    const canMove = !quote || (a ? afterQuotes.every((_,i)=>Boolean(guess[i])) : Boolean(answered))
    if (canMove) {
      if (a&&afterQuotes.length>1) {
        const swap=state.historyPriceSwap===true
        const first=afterQuotes[swap?1:0]
        const second=afterQuotes[swap?0:1]
        see(body,'这两天特意挑了一低一高，推不出胜率，也看不出中途能否卖掉。')
        const comparison=hint('把两天的结果换给对方',
          group('模拟互换对照日',[
            toggle('按原来的日期',!swap,()=>change({historyPriceSwap:false,compareOpen:true},false)),
            toggle('交换对照日',swap,()=>change({historyPriceSwap:true,compareOpen:true},false))
          ]),
          '甲 '+first.date+' 每股变化 '+signed(priceChange(base.quote.price,first.price,1))+' '+ctx.unit+'，乙 '+second.date+' 每股变化 '+
          signed(priceChange(base.quote.price,second.price,1))+' '+ctx.unit+'。换了后来价格，原来的完整程度仍按原话判。')
        comparison.open=!!state.compareOpen
        comparison.ontoggle=()=>{state.compareOpen=comparison.open;model.save()}
        body.append(comparison)
      }
      body.append(footer(button(order[stage+1]==='company'?'再看下一年报':'分别记下结果',()=>change({historyStage:stage+1}),'button-primary')))
    }
    return
  }

  if (mode==='company') {
    const row=info.series[chosen]
    const guesses=state.reportGuesses ??= {}
    const current=guesses[chosen]
    const delta=amount(row.after-row.before,info.divisor)
    body.append(heading('打开下一年报，先查其中一行'),
      el('p','tl-meta',base.period+' → '+info.period+' · '+iy(ctx)),
      group('经营报表行',info.series.map(({label},index)=>toggle(label,index===chosen,()=>change({reportRow:index})))),
      result('先看上一年同一行',fixed(amount(row.before,info.divisor))+' '+iy(ctx)))
    if (!current) {
      body.append(el('p','','猜这一行后来多了还是少了，再翻下一年的原行。'),
        group('先猜经营方向',[
          toggle('比上年多',false,()=>{guesses[chosen]='up';change({})}),
          toggle('比上年少',false,()=>{guesses[chosen]='down';change({})}),
          toggle('无法预知',false,()=>{guesses[chosen]='unknown';change({})})
        ]))
    } else {
      const figureNow=amount(row.after,info.divisor)
      const bar=el('div','tl-threshold')
      bar.append(el('span','',fixed(amount(row.before,info.divisor))+' '+iy(ctx)),el('i','','→'),el('span','',fixed(figureNow)+' '+iy(ctx)))
      const response=live()
      const direction=delta>0?'up':delta<0?'down':'flat'
      const displayed = amount(figureNow-amount(row.before,info.divisor),1)
      const why = displayed===delta ? '按报表原数相减，最后换单位。' :
        '上面两个数各自取过两位小数，直接相减会有差别。点开原件，先用原数相减，再换单位。'
      const difference=result('这一年变化',signed(delta)+' '+iy(ctx),why)
      difference.classList.add(direction==='up'?'tl-gain':direction==='down'?'tl-loss':'tl-flat')
      body.append(response,bar,difference)
      respond(response,(current==='unknown'?'翻到同一行才能确认。':current===direction?'方向猜对了。':'这行实际方向与你猜的不同。')+
        (direction==='up'?'原数增加。':direction==='down'?'原数减少。':'原数持平。'),current==='unknown'?null:current===direction,false)
      body.append(hint('看原件',
        '把两份年报的“'+row.label+'”放在一起看。这一行从 '+format(row.before)+' 变成了 '+format(row.after)+' '+info.rawUnit+'。'+
        '先翻到'+base.period+'第 '+base.series[chosen].page+' 页，再翻到'+info.period+'第 '+row.page+' 页。',
        (a?'要是公司后来改了数字，也要留下当初看到的那一份。这次年报里列的上一年数字和当年抄下的一样。公司在 '+info.published+' 发布了这份年报。':
          '公司这一年算到 2024-12-28，年报在 '+info.published+' 提交。算基本每股收益用的股数从 1,614 百万股增加到 1,620 百万股。')+
        '基本每股收益从 '+fixed(base.quote.eps)+' 变成了 '+fixed(info.eps)+' '+ctx.unit+'。请查第 '+info.epsPage+' 页。我们在 2026-12-29 核对过。',
        external(base.report,'打开原年度报告 ↗'),external(info.report,'打开下一年报 ↗'),external(info.release,'核对报告发布日期 ↗')))
      if (a && chosen===0) see(body,'若当初写的是「收入不降」，这一条落空了。经营净现金是另一行。')
      if (actual && chosen===2) body.append(hint('另看两条模拟判断',a?
        '只看经营净现金这一行。它超过了 180 亿元，也达到了 200 亿元。':
        '只看经营净现金这一行。30.41 亿美元达到了 30 亿的目标，没达到 32 亿。'))
      const isPersonal = actual && Number(paper.details.metric)===chosen
      const thresholds = a?[180,200]:[30,32]
      const customThreshold = state.demoThreshold ?? thresholds[0]
      if (!actual && chosen===2) body.append(group('试两条原先写的经营线',thresholds.map(n=>toggle('至少 '+n+' '+iy(ctx),customThreshold===n,()=>change({demoThreshold:n})))))
      const threshold = isPersonal ? paper.details.threshold : !actual && chosen===2 ? customThreshold : null
      const version = isPersonal ? '按我存好的条件' : '试用原来的示范条件'
      if (threshold != null) {
        const compare = checkClaim(row.after/info.divisor,threshold,isPersonal && paper.details.rule==='le')
        const checks = state.finalClaims ??= {}
        const trial = chosen+'-'+threshold
        const decision = checks[trial]
        const line=live()
        body.append(el('p','',version+'，这行'+(isPersonal&&paper.details.rule==='le'?'不高于':'低于')+' '+threshold+' '+iy(ctx)+' 就撤回。'),
          group('公司做到了你原来写的吗？',['达到','撤回','未定'].map(label=>toggle(claimText(label),decision===label,()=>{
            checks[trial]=label
            model.save()
            model.paint()
            const feedback=[...model.body.querySelectorAll('.tl-feedback')].at(-1)
            if (feedback instanceof HTMLElement) respond(feedback,feedback.textContent,compare===label)
          }))),line)
        if(decision) respond(line,compare===decision?'你按原来选的数字和条件判对了。':'请重看原来写好的那一行和目标，再用它判断。',compare===decision,false)
      } else see(body,'这行可以观察，只有写进原稿的同一行才能用来核预测。')
    }
    const requiredRow = actual?Number(paper.details.metric):2
    const requiredReport=info.series[requiredRow]
    const thresholds = actual?[paper.details.threshold]:a?[180,200]:[30,32]
    const doneLine = requiredReport && thresholds.every(line=>state.finalClaims?.[requiredRow+'-'+line]===checkClaim(requiredReport.after/info.divisor,line,
      !!(actual&&paper.details.rule==='le')))
    if (Object.keys(guesses).length===info.series.length && !doneLine) {
      see(body,actual?'三行都翻过了。还要回到你写的「'+requiredReport.label+'」，按原来的条件判。':
        '三行都翻过了。还要回到经营净现金，分别试两条界线。')
    }
    if (Object.keys(guesses).length===info.series.length && doneLine) {
      const reviewed = !actual || !state.reviewCompanyFirst || reviewPersonalLines(paper,model)
      if (reviewed) body.append(footer(
        button(order[stage+1]==='price'?'再看后来的收盘价':'分别记下结果',()=>change({historyStage:stage+1}),'button-primary')))
    }
    return
  }

  body.append(heading('最后核对自己有没有照做'),el('p','','有了经营数字和后来报价，能看出自己有没有真的按计划买卖吗？'))
  const tested=state.execution
  const status=live()
  body.append(group('看到真的成交回单了吗？',[
    toggle('能用这些材料确认成交',tested==='yes',()=>{
      change({execution:'yes'},false)
      const line=model.body.querySelector('.tl-feedback')
      if (line instanceof HTMLElement) respond(line,line.textContent,false)
    }),
    toggle('没有成交回单，还不知道',tested==='no',()=>change({execution:'no'}))
  ]),status)
  if (tested==='yes') respond(status,'后来的收盘记录无法证明那一单有没有成交。',false,false)
  if (tested==='no') {
    respond(status,'公司的年报、后来的股价和自己的成交回单，各回答一个问题。',true,false)
    const row = info.series[actual?paper.details.metric:2]
    const threshold = actual?paper.details.threshold:state.demoThreshold ?? (a?180:30)
    const claim = checkClaim(row.after/info.divisor,threshold,!!(actual&&paper.details.rule==='le'))
    const which = afterQuotes[state.laterQuote??0]
    const move = which ? priceChange(base.quote.price,which.price,1) : null
    const holding = actual ? paper.quantity : a && state.laterQuote!==1 ? 100 : 0
    body.append(result('公司做到了吗？',claimText(claim),row.label+' '+fixed(amount(row.after,info.divisor))+' '+iy(ctx)+'。你原来定的是 '+threshold+' '+iy(ctx)+'。'),
      result('股价后来怎么变？',move==null?'没查到股价':priceDelta(move)+' '+ctx.unit+'／股',
        (which?which.date+'。':'')+(holding?'这里按持有 '+holding+' 股作比较。':'没有买，所以没赚也没亏。')),
      result('自己照计划做了吗？','没有成交回单，不能判','收盘价只能说明那一天的价格。要知道有没有成交，要看自己的回单。'))
    if (work.sealed && !work.simulated) {
      work.draft.previewed=true
      ctx.book.previewed=true
      model.save()
    }
    if (!ctx.state.labDone) body.append(footer(button('记下这次复查结果',()=>{state.finished=true;model.done()},'button-primary')))
  }
  body.append(footer(button('回到原来的那一页重新看',()=>change({historyStage:0,prepared:false}))))
}

export function outcomes(ctx,work,model) {
  if (!model.state.historical) sampleOutcomes(ctx,work,model)
  else historical(ctx,work,model)
}
