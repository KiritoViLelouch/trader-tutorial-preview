import {button,el,link} from './dom.js'
import {trialReview} from './trial-lesson.js'
import {ask} from './dialog.js'
import {evidence,amount,movement} from './trial-one-math.js'
import {checkClaim,later,priceChange} from './trial-two-math.js'
import {external,footer,format,group,heading,hint,live,numeric,respond,result,signed,toggle} from './trial-lab.js'
import {labels,iy,aSide,sim,val,see} from './trial-two-ui.js'

const fixed = value => value.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const priceDelta = value => (value>0?'+':value<0?'−':'')+fixed(Math.abs(value))

function sampleLetters(ctx) {
  const unit=ctx.unit
  const nice = [
    '我考虑试买，预计下一年经营净现金至少 180 亿元。',
    '收入和归母净利润都上升，可能带来更多回款。不过年末现金里还有用途受限的一笔。回查 S1 的第 2、3 行。',
    '低于 180 亿元就撤回、停加，按原退出计划复查持股。',
    '假设每股赚 1.50 或 1.64 '+unit+'，分别愿付 17 或 18 倍，范围 25.50 至 29.52 '+unit+'。低了重查，高了等。',
    '现金 5,000，单家公司和全损各限 3,000。模拟按 27.95 买 100 股，买费 6，总计 2,801 '+unit+'。跌到 25 试退，卖费预留 6，按 25 成交预计少 307 '+unit+'，小于计划上限 320。没卖完就停加、查余单。',
    '8 月 30 日复查。若先有资金受限公告就提前看。用下一份年报核预测，缺报暂停。'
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
    respond(model.node.querySelector('.tl-storage'),'「已看后续」没能保存，资料暂未展开。请先复制草稿，恢复保存后再试。')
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
  body.append(sim(),heading('先给原来的理由打勾，再拆信'))
  const aNote = side==='good' ? '画好了买价范围、退出条件和复查日，可以逐条核回去。' : '原话只有「朋友懂行」。'
  if (!seen) body.append(group('纸面的两份理由',[
    toggle('甲 · 看原话',side==='good',()=>change({sampleLetter:'good'})),
    toggle('乙 · 看原话',side==='bare',()=>change({sampleLetter:'bare'}))
  ]))
  if (!seen) body.append(el('blockquote','tl-quote',aNote))
  if (!seen) {
    const feedback=live()
    const answer=samplePicks[side]
    const expected=side==='good'?'yes':'no'
    body.append(group('能否复核',[
      toggle('有条件可核',answer==='yes',()=>mark('yes')),toggle('还缺条件',answer==='no',()=>mark('no'))
    ]),feedback)
    function mark(answer) {
      samplePicks[side]=answer
      model.save()
      model.paint()
      const line=model.body.querySelector('.tl-feedback')
      if(line instanceof HTMLElement) respond(line,line.textContent,answer===expected)
    }
    if (answer) respond(feedback,answer===expected?'这一项先记好。':'只读这封留下的原话，找能判它对错的条件。',answer===expected,false)
    if (samplePicks.good==='yes'&&samplePicks.bare==='no') body.append(footer(button('拆两封练习信',()=>change({openSample:true}),'button-primary')))
    return
  }
  const hold=state.sampleHold ?? true
  const cases=el('div','tl-pair')
  for(const [id,letter] of [['good','甲'],['bare','乙']]) {
    const quote=id==='good' ? (swap?27:21) : (swap?21:27)
    cases.append(result(letter+(id==='good'?' · 理由齐':' · 仍缺条件'),signed(priceChange(24,quote,hold?100:0))+' '+ctx.unit,
      '24 → '+quote+'，'+(hold?'假设买 100 股，只看价差。':'没有买，持股损益零。')))
  }
  body.append(cases,group('换两封信的结局',[
    toggle('原来的两封',!swap,()=>change({swap:false})),
    toggle('交换后来的价格',swap,()=>change({swap:true,swapped:hold||state.swapped}))
  ]),group('假设有没有买',[
    toggle('买 100 股',hold,()=>change({sampleHold:true,swapped:swap||state.swapped})),
    toggle('都不买',!hold,()=>change({sampleHold:false}))
  ]))
  see(body,'这两封只比价格，不含费用、税和分红。买入时，把后来价格换给对方再看一次。')
  body.append(footer(button('回看两封原话',()=>change({openSample:false}))))
  if (state.swapped) {
    const laterButton=button(real?'拆我这版后的资料':'看历史案例',()=>{
      if(real) change({historical:true})
      else ask({title:'先做哪一步',text:'先看后续会记为「已看后续」。已看以后仍然可以另开一页练习。',accept:'先看后续',refuse:'取消'},()=>{
        showLater(ctx,work,model,{historical:true,peek:true})
      })
    },'button-primary')
    body.append(footer(laterButton,work.sealed?trialReview(ctx,'S2',4,'回看封存稿 →'):link('trial/S2/4','先回去封存 →','text-link')))
  }
}

function historical(ctx,work,model) {
  const {body,state,change} = model
  const a = aSide(ctx)
  const info = later[ctx.market]
  const base = evidence[ctx.market]
  const afterQuotes = info.quotes.filter(q=>q.date>base.cutoff)
  const paper = work.sealed
  const sampleLines=sampleLetters(ctx)
  const order = a ? ['price','company'] : ['company','price']
  const stage = state.historyStage ?? 0
  const mode = order[stage] ?? 'finish'
  const actual = !!paper && !work.simulated
  const sampleChoice = state.historicalPaper==='own' && !actual ? 'good' : state.historicalPaper ?? (actual?'own':'good')
  const sampleIndex = state.historicalLine ?? 0
  const chosen = state.reportRow ?? 0
  body.append(el('p','tl-meta',info.company+' · 历史教学 · 这是当时的资料，不是今天的建议。'))
  if (state.peek || actual && paper.previewed) see(body,'已看后续。这次按复习记录，不能当作第一次判断。')
  if (!state.prepared) {
    const original = state.originalChecks ??= {}
    body.append(heading('再读一句原稿'),
      el('p','', (a?'上海':'纽约')+' '+base.cutoff+' 收盘后。'+val(ctx,base.quote.price)+' 只作比较，不保证能按这个价格成交。'))
    if (a) {
      const records = [...(actual?[['own','我的封存稿']]:[]),['good','甲的原话'],['bare','乙的原话']]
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
        body.append(group('按封存时的原话判',['能核','缺依据和上限'].map(value=>toggle(value,value===current,()=>{
          original[sampleChoice]=value
          change({},false)
          const line=model.body.querySelector('.tl-feedback')
          if (line instanceof HTMLElement) respond(line,line.textContent,value===expected)
        }))),feedback)
        if (current) respond(feedback,(current===expected?'这封标对了。':'再看原稿。')+
          (sampleChoice==='good'?'甲能指回原行，也写了条件和数量。':'乙只写了听说和日期，不能回查依据或数量。'),current===expected,false)
      }
      if (original.good!=='能核'||original.bare!=='缺依据和上限') {
        see(body,'先逐句读两份模拟决定，分别给甲和乙标一次。')
        return
      }
    } else if (actual) {
      body.append(result('我的第 '+paper.version+' 版 · 怎样算错',paper.columns[2]))
    } else see(body,'这次用模拟条件练习。分别试试经营净现金至少 30 亿美元、至少 32 亿美元。')
    body.append(footer(button(a?'先看后来的价格':'先核下一年报',()=>{
      showLater(ctx,work,model,{prepared:true})
    },'button-primary')))
    return
  }

  if (mode==='price') {
    const index=state.laterQuote ?? 0
    const guess=state.priceGuesses ??= {}
    const quote=afterQuotes[index]
    const answered=guess[index]
    body.append(heading(a ? '翻下一张收盘记录' : '三行都升，价签会更高吗？'),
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
          hypothetical==null ? '缺可核对的计划买入价，不能算纸面持有价差。' :
          qty ? '按计划买价 '+val(ctx,entry)+' 和 '+qty+' 股试算，价差 '+signed(hypothetical)+' '+ctx.unit+'。不含费税、分红。' :
            '这张计划没有买入，持股损益为 0。每股报价变化另记。')
        priceResult.classList.add(priceDiff>0?'tl-gain':priceDiff<0?'tl-loss':'tl-flat')
        body.append(feedback,priceResult)
        respond(feedback,(correctly?'猜对了。':'后来的价与你猜的不同。')+
          (priceDiff>0?'这张收盘比当时高。':priceDiff<0?'这张收盘比当时低。':'两张价格相同。'),correctly,false)
        if (!qty) body.append(hint('假如当时买了 100 股',
          '只做对照，假设按原比较价买入，价差为 '+signed(priceChange(base.quote.price,quote.price,100))+' '+ctx.unit+'。不计费税分红，不记进持股损益。'))
        body.append(hint('看原件和日期',a?'找交易地日期和收盘列。行情未明示是否调整过旧价。核实于 2026-12-29。':
          '在两份封面上找非关联股东持股市值一句。都取第二财季最后交易日纳斯达克全球精选市场收盘价。第一份在 2025-02-05 提交，第二份在 2026-02-04 提交。报价在交易日已公开。核实于 2026-12-29。',
          ...(a ? [external(base.quoteReport,'打开上交所行情 ↗')] :
            [external(base.quoteReport,'打开 2024 财年 10-K ↗'),external(info.quoteReport,'打开 2025 财年 10-K/A ↗')])))
        if (a&&info.dividend) body.append(hint('分红另算',
          '实施公告第 1–2 页，每股含税 1.20 元。2024-05-29 公布，06-04 登记，06-05 除息并发放。除息是把分红从股价参考起点里扣掉。没有送股、转增。符合条件才能另计股息，只比报价看不出总收益。2024 年报第 67 页的回购注销没有把一股拆成多股。核实于 2026-12-29。',
          external(info.dividend,'查看实施公告 ↗'),external(info.report,'回查回购注销 ↗')))
        if (a&&afterQuotes.length>1) body.append(footer(button('换另一交易日',()=>change({laterQuote:(index+1)%afterQuotes.length}))))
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
      body.append(footer(button(a?'再核下一份年报':'分别记下结果',()=>change({historyStage:stage+1}),'button-primary')))
    }
    return
  }

  if (mode==='company') {
    const row=info.series[chosen]
    const guesses=state.reportGuesses ??= {}
    const current=guesses[chosen]
    const delta=amount(row.after-row.before,info.divisor)
    body.append(heading('只翻下一年报的一行'),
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
        row.label+'，'+base.period+'第 '+base.series[chosen].page+' 页与 '+info.period+'第 '+row.page+' 页。原数 '+format(row.before)+' → '+format(row.after)+' '+info.rawUnit+'。',
        (a?'公司在 '+info.published+' 发布。上年比较栏与当年抄的数相同。遇到后来更正的数字，要保留当初看到的那一份。':
          '本财年截至 2024-12-28，提交于 '+info.published+'。算基本每股收益的股数从 1,614 增至 1,620 百万股。')+
        '基本每股收益从 '+fixed(base.quote.eps)+' 到 '+fixed(info.eps)+' '+ctx.unit+'，见第 '+info.epsPage+' 页。核实于 2026-12-29。',
        external(base.report,'打开原年度报告 ↗'),external(info.report,'打开下一年报 ↗'),external(info.release,'核对报告发布日期 ↗')))
      if (a && chosen===0) see(body,'若当初写的是「收入不降」，这一条落空了。经营净现金是另一行。')
      if (actual && chosen===2) body.append(hint('另看两条模拟判断',a?
        '原数超过 180 亿元，也达到 200 亿元。两条都只检验经营净现金。':
        '30.41 亿美元能达到 30 亿的目标，没达到 32 亿。两条都只检验经营净现金。'))
      const isPersonal = actual && Number(paper.details.metric)===chosen
      const thresholds = a?[180,200]:[30,32]
      const customThreshold = state.demoThreshold ?? thresholds[0]
      if (!actual && chosen===2) body.append(group('试两条原先写的经营线',thresholds.map(n=>toggle('至少 '+n+' '+iy(ctx),customThreshold===n,()=>change({demoThreshold:n})))))
      const threshold = isPersonal ? paper.details.threshold : !actual && chosen===2 ? customThreshold : null
      const version = isPersonal ? '按我封存的条件' : '试用原来的示范条件'
      if (threshold != null) {
        const compare = checkClaim(row.after/info.divisor,threshold,isPersonal && paper.details.rule==='le')
        const checks = state.finalClaims ??= {}
        const trial = chosen+'-'+threshold
        const decision = checks[trial]
        const line=live()
        body.append(el('p','',version+'，这行'+(isPersonal&&paper.details.rule==='le'?'不高于':'低于')+' '+threshold+' '+iy(ctx)+' 就撤回。'),
          group('这条预测怎样了',['达到','撤回','未定'].map(label=>toggle(label,decision===label,()=>{
            checks[trial]=label
            model.save()
            model.paint()
            const feedback=[...model.body.querySelectorAll('.tl-feedback')].at(-1)
            if (feedback instanceof HTMLElement) respond(feedback,feedback.textContent,compare===label)
          }))),line)
        if(decision) respond(line,compare===decision?'按原话已经复核。':'回看原来选的那一行和界线，别用另一个数字替代。',compare===decision,false)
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
    if (Object.keys(guesses).length===info.series.length && doneLine) body.append(footer(
      button(a?'分别记下结果':'再翻后来的收盘价',()=>change({historyStage:stage+1}),'button-primary')))
    return
  }

  body.append(heading('回执和原话分开核'),el('p','','有了经营数字和后来报价，能断定按计划成交了吗？'))
  const tested=state.execution
  const status=live()
  body.append(group('是否有真实下单回单',[
    toggle('现在能核实际成交',tested==='yes',()=>{
      change({execution:'yes'},false)
      const line=model.body.querySelector('.tl-feedback')
      if (line instanceof HTMLElement) respond(line,line.textContent,false)
    }),
    toggle('没有回单，暂不能判',tested==='no',()=>change({execution:'no'}))
  ]),status)
  if (tested==='yes') respond(status,'后来的收盘记录无法证明那一单有没有成交。',false,false)
  if (tested==='no') {
    respond(status,'经营符合与否、报价升降、执行回单，各用各的资料。',true,false)
    const row = info.series[actual?paper.details.metric:2]
    const threshold = actual?paper.details.threshold:state.demoThreshold ?? (a?180:30)
    const claim = checkClaim(row.after/info.divisor,threshold,!!(actual&&paper.details.rule==='le'))
    const which = afterQuotes[state.laterQuote??0]
    const move = which ? priceChange(base.quote.price,which.price,1) : null
    const holding = actual ? paper.quantity : a && state.laterQuote!==1 ? 100 : 0
    body.append(result('经营判断',claim,row.label+' '+fixed(amount(row.after,info.divisor))+' '+iy(ctx)+'，原定界线 '+threshold+' '+iy(ctx)+'。'),
      result('报价对照',move==null?'缺报价':priceDelta(move)+' '+ctx.unit+'／股',
        (which?which.date+'。':'')+(holding?'假设持有 '+holding+' 股，实际成交还缺回单。':'计划没有买入，持股损益为零。')))
    if (work.sealed && !work.simulated) {
      work.draft.previewed=true
      ctx.book.previewed=true
      model.save()
    }
    if (!ctx.state.labDone) body.append(footer(button('收好复查',()=>{state.finished=true;model.done()},'button-primary')))
  }
  body.append(footer(button('回看拆信顺序',()=>change({historyStage:0,prepared:false}))))
}

export function outcomes(ctx,work,model) {
  if (!model.state.historical) sampleOutcomes(ctx,work,model)
  else historical(ctx,work,model)
}
