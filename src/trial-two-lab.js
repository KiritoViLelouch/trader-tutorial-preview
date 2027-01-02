import {selectVersion,resumeSite} from './trial-two-progress.js'
import {updatePass} from './trial-lesson.js'
import {outcomes} from './trial-two-results.js'
import {choices,claimText,labels,iy,aSide,words,sim,val,see,display} from './trial-two-ui.js'
import {button, el, link} from './dom.js'
import {open} from './trial-two-index.js'
import {ask} from './dialog.js'
import {evidence} from './trial-one-math.js'
import {activeFields,validReviewDate,sealDecision,capacity, checkClaim,priceAction,priceBand,centRange, sourceCount, trade} from './trial-two-math.js'
import {
  external, field, footer, format, group, heading, hint, labView, live, numeric, respond, result, signed, toggle
} from './trial-lab.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context */
/** @typedef {import('./trial-records.js').EvidenceNote} Note */
/** @typedef {import('./trial-records.js').Decision} Decision */

/** @typedef {{key:string,label:string,options?:string[][],source?:boolean,custom?:boolean,type?:string,min?:number,positive?:boolean,money?:boolean,
 * why?:string,lead?:string,live?:()=>string,validate?:(value:string)=>string}} FieldSpec */
/** @param {Partial<FieldSpec>} [options] @returns {FieldSpec} */
const writer = (key,label,options={}) => ({key,label, ...options})
/** @returns {FieldSpec} */
const pick = (key,label,options,why) => ({key,label,options,why})
const required = '这一项还空着。请填好或选一个答案，再继续。'
const periods = ctx => aSide(ctx) ? '2024 年合并报表' : '2024 财年 10-K'
const stat = (ctx,i) => aSide(ctx) ? ['营业收入','归母净利润','经营净现金'][i] : ['Net revenue（收入）','Net income（净利润）','Net cash provided by operating activities（经营净现金）'][i]
const sampleMeta = ['模拟报表 · 上年到末年','模拟报表 · 上年到末年','模拟报表 · 末年','模拟年报 · 竞争段','模拟收盘 · 第 1 日']
const sampleFacts = ['营业收入从 80 亿到 100 亿，增 25%','经营净现金从 10 亿到 4 亿','现金比短借多 3 亿','两家纸厂也接短单','收盘 24，过去每股赚 1.50']
/** @returns {Note} */
const sample = ctx => ({
  version:0,market:ctx.market,cutoff:'第 1 日',
  rows:sampleFacts.map((fact,i)=>({fact,source:sampleMeta[i],period:'模拟年度',unit:iy(ctx),calculation:fact,missing:'模拟事实只用于这个练习。'})),
  assumption:'假设 12 倍',missing:'订单没有独立原件。'
})

/** @param {Context} ctx */
function workspace(ctx) {
  const shelf = ctx.book.draft ??= {}
  const drafts = shelf.versions ??= {}
  const notes = ctx.papers.notes ?? []
  if (shelf.activeVersion == null) shelf.activeVersion = notes.at(-1)?.version ?? 0
  const note = notes.find(item=>item.version === shelf.activeVersion) ?? sample(ctx)
  const draft = drafts[note.version] ??= {fields:{},cursor:{},columns:[],audit:{},stale:{},previewed:false}
  return {shelf,note,draft,f:draft.fields,simulated:note.version===0,
    sealed:note.version ? ctx.papers.decisions.find(decision=>decision.version===draft.sealed) ?? null : draft.simSealed ?? null}
}

function sampleReference(ctx, model) {
  const state=model.state
  const ref=el('div','tl-sample-reference')
  const line=live()
  const actions=group('样张的决定',choices.map(([id,label])=>toggle(label,false,()=>{
    state.referenceDecision=id
    model.save()
    paint()
  })))
  function paint() {
    const choice=state.referenceDecision??'buy'
    const selected=state.referenceLine??0
    const isBuy=choice==='buy'
    const unit=ctx.unit
    const moneyUnit=iy(ctx)
    const lines=[
      '第 1 日，我决定'+words(choice)+'，预计下一年经营净现金至少 6 '+moneyUnit+'。',
      '模拟报表里，收入从 80 亿到 100 亿，但经营净现金从 10 亿到 4 亿。我想知道新增收入是不是收回来了。',
      '如果明年的报表显示经营净现金低于 6 '+moneyUnit+'，我就承认看错了，先不要再买。'+(isBuy?'如果已经买了，就按原先写好的退出办法做。':'我这次没买。'),
      '假设每股赚 1.50 或 2，两边都给 12 倍，范围 18 到 24 '+unit+'。低于我写的最低价，就先查为什么。高于最高价，就先等。'+(isBuy?'':'先留作比较。'),
      isBuy?'我手里有 5,000，最多在这一家公司放 3,000。这次全亏掉也不能超过 2,406，里面还要留 6 买入费用。按每股 24 '+unit+'买 100 股，跌到 21 就试着退出。假设卖出没费用，这样会亏 306，我写好的上限是 310。如果没卖掉，我就先查还有多少没卖，再暂停加钱。':
        choice==='wait'?'还没查到公司能不能收到客户欠的钱。这次先买 0 股。':'我受不了这笔钱一直收不回来的风险。这次买 0 股。',
      isBuy?'第 30 日去看公告。如果公司先说有钱收不回来，我就提前看。到时候如果还没有下一年报，我就先停下来。':
        choice==='wait'?'第 30 日复查，坏账公告先出就提前看。下一年报到 6 亿再重估，缺报暂停。':
          '第 30 日复查后归档。除非连续两年达到 6 亿，再拿出来重看。'
    ]
    for(const [index,control] of [...actions.children].entries()) control.setAttribute('aria-pressed',String(choices[index][0]===choice))
    line.replaceChildren(el('strong','','六栏里的第 '+(selected+1)+' 栏 · '+labels[selected]+'。'),document.createTextNode(lines[selected]))
  }
  function turn(delta) {
    state.referenceLine=((state.referenceLine??0)+delta+6)%6
    model.save()
    paint()
  }
  ref.append(sim(),actions,line,footer(button('上一栏',()=>turn(-1)),button('下一栏',()=>turn(1))))
  paint()
  return hint('看看纸盒厂怎样写六行',ref)
}

function draftStart(ctx, work, model) {
  const {body,state,change,save} = model
  body.append(heading('选一张纸条，照着写决定'),el('p','',work.simulated ? '现在用纸盒厂的模拟纸条来练习。' :
    '现在用你交出的第 ' + work.note.version + ' 版纸条，资料到 ' + work.note.cutoff + ' 为止。'))
  const options = el('select','tl-note-select')
  options.setAttribute('aria-label','你要用哪一版纸条？')
  for (const note of [...ctx.papers.notes].reverse()) {
    const item = el('option','', '我写的第 ' + note.version + ' 版纸条 · 资料到 ' + note.cutoff + ' 为止')
    item.value = String(note.version)
    options.append(item)
  }
  const mock = el('option','','纸盒厂的练习纸条（模拟数据）')
  mock.value = '0'
  options.append(mock)
  options.value = String(work.note.version)
  const onward = button('用这张纸条写决定',()=>{
    const version = Number(options.value)
    if (version===work.note.version && !work.draft.nextColumn) {
      change({personal:true,column:1,switchOpen:false,startPaper:false})
      return
    }
    switchPaper(ctx,work,version)
  },'button-primary')
  body.append(options,sampleReference(ctx,model))
  if (work.simulated && !ctx.papers.notes.length) body.append(link('trial/S1/5','也可以回 S1 整理自己的纸条 →','text-link'))
  body.append(footer(button('返回',()=>change({startPaper:false,switchOpen:false})),onward))
  if (state.finished) see(body,'换一张纸条，原来写过的话还会留在那一版里。')
}

// 切版时带走自己的空格、答题位置和批改。章末情景与小考不依赖纸条。
function switchPaper(ctx,work,version) {
  selectVersion(ctx.book,version)
  const current = workspace(ctx)
  const {column,part} = resumeSite(current.draft,current.sealed)
  const target = ctx.book.sections[part] ??= {}
  const progress = target.lab ??= {}
  Object.assign(progress,{personal:true,column:Math.min(6,column),audit:column===7,
    startPaper:false,switchOpen:false,bandRead:false,finished:column===8,returnToAudit:false})
  target.stage = 'lab'
  target.inspect = true
  updatePass(ctx)
  ctx.save()
  if (ctx.part===part) ctx.redraw()
  else location.hash='trial/S2/'+part
}

/** @param {Context} ctx */
export function draftMenu(ctx) {
  if (!ctx.book.draft?.versions || ctx.state.lab?.switchOpen) return null
  const work = workspace(ctx)
  if (!work.draft.nextColumn && !work.sealed) return null
  const which = work.simulated?'纸盒厂样张':'第 '+work.note.version+' 版纸条'
  const detail = hint('我的六栏 · '+which)
  detail.classList.add('trial-saved')
  const options = el('select','tl-note-select')
  options.setAttribute('aria-label','选择原来用的纸条')
  for (const note of [...ctx.papers.notes].reverse().concat([sample(ctx)])) {
    const item = el('option','',note.version?'第 '+note.version+' 版纸条 · 资料到 '+note.cutoff+' 为止':'纸盒厂的练习纸条（模拟数据）')
    item.value=String(note.version)
    options.append(item)
  }
  options.value=String(work.note.version)
  const brief = el('p','note')
  const show = ()=>{
    const {column:position,field} = resumeSite(work.draft,work.sealed)
    const where = work.sealed?'已经存好。想改，就另外写一页。':position===7?'六行已经写好了，接着逐句检查。':
      '你上次写到第 '+position+' 栏「'+labels[position-1]+'」第 '+(field+1)+' 空。'
    brief.textContent=where+'选择其他纸条也会保留这份。'
  }
  show()
  detail.addEventListener('toggle',show)
  detail.append(brief,options,
    footer(button('接着写这份草稿',()=>switchPaper(ctx,work,Number(options.value)))))
  return detail
}

function edit(ctx, work, model, key, value) {
  const old = work.f[key]
  if (old === value) return
  work.f[key] = value
  if (key==='count' && (numeric(old)===0 || numeric(value)===0)) delete work.f.noFill
  if (key==='goal') work.f.cut=value
  if (key==='rule' && work.draft.columns[0]) work.draft.columns[0]=sentence(ctx,work,1)
  if (key==='review' && work.draft.columns[2]?.includes('查报表。')) {
    work.draft.columns[2]=sentence(ctx,work,3)
    if (work.draft.read) delete work.draft.read[3]
  }
  const affected = {
    choice:[1,4,5,6],period:[1,3,6],metric:[1,3,6],goal:[1,3],support:[2],supportReason:[2],concern:[2],concernReason:[2],
    rule:[3],cut:[3],holding:[3,5],bandMode:[4,5],loEps:[4,5],loMultiple:[4,5],loWhy:[4],
    hiEps:[4,5],hiMultiple:[4,5],hiWhy:[4],bandMissing:[4,5],revalue:[4],
    funding:[5],cash:[5],company:[5],loss:[5],entry:[5],fee:[5],sellFee:[5],count:[5],qtyWhy:[5],exit:[5],plan:[5],noFill:[5],
    review:[6],beforeReview:[6],noReport:[6]
  }[key] ?? []
  for (const number of affected) {
    if (work.draft.columns[number-1]) work.draft.stale[number] = true
    if (work.draft.read) delete work.draft.read[number]
    // 改上游会更换后面的选项。重查要从该栏第一空开始，不能跳过已失效的数量。
    if (number > (model.state.column ?? [1,3,4,5][ctx.part-1])) {
      delete work.draft.cursor[number]
    }
  }
  if (ctx.book.sections[4]?.lab) ctx.book.sections[4].lab.finished=false
  work.draft.audit = {}
  model.save()
}

const budgetLabels = {
  cash:'手里能用的钱',
  company:'一家公司最多放多少钱',
  loss:'这笔钱全没了，最多亏得起多少'
}

function firstLimit(ctx, budgets) {
  if (Object.values(budgets).some(value=>!Number.isFinite(value) || value<0)) return ''
  const smallest = Math.min(...Object.values(budgets))
  const names = Object.entries(budgets).filter(([,value])=>value===smallest).map(([key])=>'“'+budgetLabels[key]+'”')
  return names.join('、')+'先挡住你。连费用最多能花 '+val(ctx,smallest)+'。'
}

function loanRoom(ctx, work) {
  const f = work.f
  if (f.funding==='pending') return null
  const data = Object.fromEntries(['cash','company','loss','entry','fee','sellFee','exit','plan'].map(key=>[key,numeric(f[key])]))
  const [cash,company,loss,price,fee,exit,sellFee,plan] = [data.cash,data.company,data.loss,data.entry,data.fee,data.exit,data.sellFee,data.plan]
  const band = personalBand(work)
  if ([cash,company,loss,price,fee,exit,sellFee,plan].some(n=>!Number.isFinite(n) || n<0)
      || price <= 0 || exit >= price || !band || price > band.high || price < band.low || f.choice!=='buy') return null
  return capacity({market:ctx.market,cash,company,loss,price,fee,exit,sellFee,plan})
}

function personalBand(work) {
  const f = work.f
  if (f.bandMode !== 'estimate') return null
  return priceBand(numeric(f.loEps),numeric(f.loMultiple),numeric(f.hiEps),numeric(f.hiMultiple))
}

function bandWords(ctx,band,personal=false) {
  const cents = centRange(band)
  const range = val(ctx,band.low)+' 至 '+val(ctx,band.high)
  if (!cents) return '两端显示为 '+range+'。用未取整的数核对，没有精确到分的价格落在里面，这次填零股。'
  if (cents.low===band.low && cents.high===band.high) return (personal?'我只考虑 ':'你写的范围是 ')+range+'。'
  const prices = cents.low===cents.high ? val(ctx,cents.low) : val(ctx,cents.low)+' 至 '+val(ctx,cents.high)
  return '两端显示为 '+range+'。按原数比较，精确到分可填的价格是 '+prices+'。'
}

const rowRead = (ctx, work, key) => work.note.rows[Number(work.f[key])]
const rowWords = (ctx,work,key) => rowRead(ctx,work,key)?.fact ?? '缺证'
const rowCredit = (ctx,work,key) => rowRead(ctx,work,key)?.source ?? '未找到原件'

function sentence(ctx, work, number) {
  const f = work.f
  const w = key => display(f[key])
  const written = (label,key) => {
    const text = w(key).trim()
    const endsSentence = /[。！？.!?…][」』”’）)]*$/u.test(text)
    return label+'「'+text+'」'+(endsSentence?'':'。')
  }
  const band = personalBand(work)
  const size = loanRoom(ctx,work)
  const metric = f.metric === '' || f.metric == null ? '＿＿' : stat(ctx,Number(f.metric))
  const cutoff = work.simulated ? '第 1 日' : work.note.cutoff
  switch (number) {
    case 1: return '截至'+cutoff+'，我决定'+words(f.choice)+'。我预计'+w('period')+'的'+metric+(f.rule==='le'?'超过 ':'至少到 ')+w('goal')+' '+iy(ctx)+'。'
    case 2: return '支持我想法的一条事实是「'+rowWords(ctx,work,'support')+'」（'+rowCredit(ctx,work,'support')+'）。'+
      written('我看重这条事实的理由是','supportReason')+
      '也有一条事实让我担心：「'+rowWords(ctx,work,'concern')+'」（'+rowCredit(ctx,work,'concern')+'）。'+
      written('我担心的是','concernReason')
    case 3: return '到'+w('period')+'，若'+metric+(f.rule==='le'?'不高于':'低于')+' '+w('cut')+' '+iy(ctx)+'，我就承认看错了，先不要再买。'+
      (f.holding==='不适用（无持仓）' ? '我还没有买。' : written('我事先写下的应对办法是','holding'))+
      '我会在'+(work.simulated ? '第 '+w('review')+' 日' : w('review'))+'查报表。到了那天还没公布，或者报表统计的范围变了，我就先停下来。'
    case 4: return f.bandMode==='missing'
      ? written('我还缺的资料是','bandMissing')+written('我打算再估价的时间或条件是','revalue')+'这次填 0 股。'
      : '我假设不顺利时每股赚 '+w('loEps')+'，愿付 '+w('loMultiple')+' 倍。'+written('我这样估的理由是','loWhy')+
      '我假设顺利时每股赚 '+w('hiEps')+'，愿付 '+w('hiMultiple')+' 倍。'+written('我这样估的理由是','hiWhy')+
      (band ? bandWords(ctx,band,true)+'低于我写的最低价，就先查为什么。高于最高价，就先等。' : '我还要检查算出的两个价。')
    case 5: {
      const count = numeric(f.count)
      const reason = written('我选择这个股数的理由是','qtyWhy')
      if (band && !centRange(band)) return '这个范围里没有精确到分的价格。我填 0 股。'+reason+'我没有买，这次不用写怎么卖。'
      if (size && count===0) return '可用现金 '+w('cash')+'，一家公司最多放 '+w('company')+'，整笔全亏最多承受 '+w('loss')+
        '。三个上限一起算，最多能买 '+size.maximum+' 股。按计划能亏多少再算，最多 '+size.planned+' 股。这次填 0 股。'+reason+
        '我没有买，这次不用写怎么卖。买入费用和卖出费用都是 '+val(ctx,0)+'。'
      const paid = size && trade(numeric(f.entry),count,numeric(f.fee),numeric(f.exit),numeric(f.sellFee))
      return size && paid
      ? '可用现金 '+w('cash')+'，一家公司最多放 '+w('company')+'，整笔全亏最多承受 '+w('loss')+'，买入费用 '+w('fee')+
        '。按费用和计划能亏多少来算，最多买 '+size.planned+' 股。我按 '+w('entry')+' 买 '+w('count')+' 股，连费用一共花 '+val(ctx,paid.cost)+'。'+reason+
        '跌到 '+w('exit')+' 就试着退出。卖出费用估计是 '+w('sellFee')+'，预计亏 '+val(ctx,paid.loss)+'，计划最多亏 '+w('plan')+'。'+
        written('如果没卖掉，我写下的办法是','noFill')+'这些金额的单位是'+ctx.unit+'。'
      : (f.choice==='buy' ? '上限还没查清，先不买。' : '')+'这次填 0 股。'+reason+'我没有买，这次不用写怎么卖。'
    }
    default: return '我在'+(work.simulated ? '第 '+w('review')+' 日' : w('review'))+'再查'+w('period')+'的'+metric+'。'+
      written('我会提前查看的情况是','beforeReview')+written('到了那天仍没有材料，我写下的做法是','noReport')
  }
}

/** @returns {FieldSpec[]} */
function columnFields(ctx,work,index) {
  const f = work.f
  const lineOptions = [0,1,2].map(i=>[String(i),stat(ctx,i)])
  const sources = work.note.rows.map((row,i)=>[String(i),row.fact,row.source])
  const numericField = (key,label,options={}) => writer(key,label,{type:'number',...options})
  const reviewDate = work.simulated
    ? numericField('review','在第几天去看看报表公布了没有？',{min:2,validate:v=>Number.isInteger(numeric(v))?'':'请填整数日。'})
    : writer('review','哪一天去看看报表公布了没有？',{type:'date',validate:v=>validReviewDate(v,work.note.cutoff)?'':
      '你选的日子太早了。请填一个比纸条的资料日期更晚的日子。'})
  switch (index) {
    case 1: return [
      pick('choice','这次我怎样决定？',choices),
      pick('period','等哪一期报表？',[[work.simulated ? '下一年' : periods(ctx),work.simulated ? '下一年' : periods(ctx)]]),
      pick('metric','你打算用报表里哪一行来检查想法？',lineOptions),
      numericField('goal','预计'+(f.rule==='le'?'超过':'至少')+'多少（'+iy(ctx)+'）？',{lead:'比较时保留原数。收入、利润和现金是不同的行。'})
    ]
    case 2: return [
      {...pick('support','哪一行支持你的判断？',sources),source:true},
      writer('supportReason','这条事实为什么让你觉得自己的想法有道理？',{type:'long',options:[['业务增长可能带来更多回款','业务增长可能带来更多回款'],['这行记录了当期的变化','这行记录了当期的变化']],custom:true}),
      {...pick('concern','纸条上哪一行会让你怀疑自己的想法？',sources),source:true,
        validate:value=>value===f.support ? '这行已经用来支持你的想法了。请选择另一行，说明你还担心什么。' : ''},
      writer('concernReason','这条事实让你担心什么？',{type:'long',options:[['利润留下了，钱未必收到了','利润留下了，钱未必收到了'],['还缺下一期可比数据','还缺下一期可比数据']],custom:true})
    ]
    case 3: return [
      {...pick('rule','正好到这条线时，撤回吗？',[['lt','只有比这个数低，才算我看错了'],['le','刚好等于这个数，也算我看错了']]),
        lead:'第 1 栏选了'+display(f.period)+' · '+stat(ctx,Number(f.metric))+'。你定的是 '+display(f.goal)+' '+iy(ctx)+'。',
        validate:()=>Number.isFinite(numeric(f.goal)) ? '' : '先回第 1 栏写下要验证的数。'},
      { ...pick('cut','确认要用刚才写的那个数',[[f.goal??'','沿用 '+display(f.goal)+' '+iy(ctx)]]),
        validate:value=>numeric(value)===numeric(f.goal) ? '' : '这个数应该和第一行里的预测用同一个。请回去检查。'},
      writer('holding','如果已经买了，发现自己看错时怎么办？',{type:'long',options:[['先停加，按原退出计划查余单','先别再买，照原来写的退出办法检查有没有没卖掉的'],['不适用（无持仓）','我还没有买']],custom:true}),
      reviewDate
    ]
    case 4: return [
      pick('bandMode','现在的资料够试算两端吗？',[['estimate','用两组条件试算'],['missing','材料还没找到，先不估价']]),
      ...(f.bandMode === 'missing' ? [
        writer('bandMissing','缺哪一条资料？',{type:'long'}),
        writer('revalue','什么时候再试估？',{type:'long'})
      ] : [
        numericField('loEps','不顺利时，公司每股能赚多少（'+ctx.unit+'）',{min:0,positive:true}),
        numericField('loMultiple','不顺利时，你愿意付几倍？',{min:0,positive:true}),
        writer('loWhy','为什么给不顺利的时候写这两个数？',{type:'long'}),
        numericField('hiEps','顺利时，公司每股能赚多少（'+ctx.unit+'）',{min:0,positive:true}),
        numericField('hiMultiple','顺利时，你愿意付几倍？',{min:0,positive:true,validate:()=>personalBand(work) ? '' : '你算出的顺利时价格比不顺利时还低。请回上一步检查本来想填的数。'}),
        writer('hiWhy','为什么给顺利的时候写这两个数？',{type:'long'})
      ])
    ]
    case 5: {
      const band = personalBand(work)
      const isBuy = f.choice === 'buy' && !!centRange(band)
      const allocation = pick('funding','这次能查清三个限额和买入和卖出的费用吗？',[
        ['checked','能，我来把数填好'],['pending','还没查清，先不买']
      ])
      if (!isBuy || f.funding==='pending') return [
        ...(isBuy?[allocation]:[]),
        numericField('count','这次写多少股？',{min:0,options:[['0','0 股']],custom:true,
          lead:band && !centRange(band) ? bandWords(ctx,band) : '',
          validate:value=>numeric(value)===0 ? '' : band && !centRange(band) ? '区间里没有精确到分的价格，这次填零。' : '等待、不买或上限未核，这次填零。'}),
        writer('qtyWhy','为什么这次写零？',{type:'long',options:[['先查回款和可比报表','先查回款和可比报表'],['还没核足资料，先不下单','还没核足资料，先不下单']],custom:true})
      ]
      const moneyField = (key,label,options={})=>numericField(key,label+'（'+ctx.unit+'）',{min:0,money:true,...options})
      return [
        allocation,
        moneyField('cash','可用现金',{lead:'每一项都先扣掉旧仓、其他挂单和不能动的钱。'}),
        moneyField('company','一家公司最多放多少钱'),
        moneyField('loss','这笔钱全没了，你最多亏得起多少'),
        moneyField('entry','计划买入价',{positive:true,lead:bandWords(ctx,band)+'区间外先等。',
          validate:value=>numeric(value) < band.low || numeric(value) > band.high ? '买入价不在你签好的范围内。区间外不下单，改计划买价或回第一栏选择等待。' : ''}),
        moneyField('fee','为买入留多少费用'),
        moneyField('exit','跌到多少试着退出',{positive:true,validate:value=>numeric(value)>=numeric(f.entry)?'这次试的是价格下降时的损失。退出测试价要低于买入价。':''}),
        moneyField('sellFee','预计卖出费用'),
        moneyField('plan','这笔计划损失最多多少'),
        numericField('count','这次要填多少股？',{min:0,lead:aSide(ctx)?'这里模拟沪深普通主板，按 100 股一手。':'这里模拟整股下单。',
          live:()=> {
            const room = loanRoom(ctx,work)
            return room ? '三个数里最小的那个，先决定最多买 '+format(room.maximum)+' 股，核计划损失后上限 '+format(room.planned)+' 股。' : '钱和价格还没查清。请回上面检查你写好的数。'
          },
          validate:value=> {
            const quantity = numeric(value)
            const room = loanRoom(ctx,work)
            if (!room) return quantity===0 ? '' : '还不知道最多可以买几股。请填 0 股。'
            if (!Number.isInteger(quantity) || quantity % room.lot !== 0) return '需要按本路线的交易单位填整数。'
            return quantity > room.planned ? '你写的股数比上限多了。请把股数改到上限以内。' : ''
          }}),
        writer('qtyWhy',numeric(f.count)===0?'为什么这次写零？':'为什么用这个数量？',{type:'long'}),
        ...(numeric(f.count)>0?[writer('noFill','如果没能卖掉，接下来怎么办？',{type:'long',options:[['查看余单，暂停加钱，再按原计划处理','查看余单，暂停加钱，再按原计划处理']],custom:true})]:[])
      ]
    }
    default: return [
      reviewDate,
      writer('beforeReview','什么情况会让你提前查看？',{type:'long',options:[['出现坏账或回款异常公告','出现坏账或回款异常公告'],['先有公司发布对应财务公告','先有公司发布对应财务公告']],custom:true}),
      writer('noReport','到了那天仍没有材料，怎么办？',{type:'long',options:[['暂停加钱，重查发布日','暂停加钱，重查发布日']],custom:true})
    ]
  }
}

function wizard(ctx, work, model, column, accepted, previous) {
  const {body,save,paint} = model
  const {draft,f,note} = work
  const fields = columnFields(ctx,work,column)
  const position = Math.max(0,Math.min(draft.cursor[column] ?? 0,fields.length-1))
  draft.nextColumn = column
  const item = fields[position]
  const dirty = draft.stale[column]
  const check = value => {
    if (!String(value ?? '').trim()) return item.why ?? required
    if (item.type === 'number') {
      const number = numeric(value)
      if (!Number.isFinite(number)) return '请填一个数字。你可以用小数点，也可以每隔三位写一个逗号。'
      if (item.money && (!Number.isSafeInteger(Math.round(number*100)) || /\.\d{3,}$/.test(String(value).trim()))) return '金额最多填到分。'
      if (item.positive && number <= 0) return '填大于零的数。缺资料可返回选「暂不能估」。'
      if (item.min != null && number < item.min) return '这项至少要 ' + item.min + '。'
    }
    return item.validate?.(value) ?? ''
  }
  body.append(el('p','tl-meta','六栏里的第 '+column+' 栏 · '+(work.simulated?'模拟数据':'第 '+note.version+' 版纸条')+' · 资料到 '+note.cutoff+' 为止'),heading(labels[column-1]+' · '+item.label))
  if (item.lead) see(body,item.lead)
  if (column===4 && position>=4 && f.bandMode==='estimate') {
    const low = priceBand(numeric(f.loEps),numeric(f.loMultiple),numeric(f.loEps),numeric(f.loMultiple))
    if (low) see(body,'低端按你写的条件算，'+f.loEps+' × '+f.loMultiple+' ＝ '+val(ctx,low.low)+'。'+f.loWhy)
  }
  if (dirty) see(body,'你改了前面的条件。请重新检查这一行，再记下来。')
  if (item.live) body.append(result('页面算出最多可以买几股',item.live()))
  const budgetStatus = column===5 && f.funding==='checked' && f.choice==='buy' && centRange(personalBand(work)) ? live() : null
  const currentReceipt = live()
  function refreshReceipt() {
    if (budgetStatus) budgetStatus.textContent = firstLimit(ctx,
      Object.fromEntries(Object.keys(budgetLabels).map(key=>[key,numeric(f[key])])))
    if (!item.live) return
    const count = numeric(f.count)
    const room = loanRoom(ctx,work)
    const fill = trade(numeric(f.entry),count,numeric(f.fee),numeric(f.exit),numeric(f.sellFee))
    currentReceipt.textContent = !fill || !room ? '' :
      !count ? '这次写 0 股，不会产生买卖费用。' : count>room.planned || count%room.lot!==0 ?
        '这个股数不合适。请把股数减到上限以内，并按上面写好的最小单位来填。' :
        '连费用一共花 '+val(ctx,fill.cost)+'，按 '+val(ctx,numeric(f.exit))+' 卖出，扣费后预计少 '+val(ctx,fill.loss)+'。你的计划损失上限是 '+val(ctx,numeric(f.plan))+'。'
  }
  refreshReceipt()
  if (draft.columns.some(Boolean)) {
    const read = el('select','tl-note-select')
    read.setAttribute('aria-label','已写的句子')
    const line = live()
    draft.columns.forEach((text,i)=>{
      if (!text) return
      const option=el('option','',labels[i]+(draft.stale[i+1]?' · 待复核':''))
      option.value=String(i)
      read.append(option)
    })
    if (draft.columns[column-1]) read.value=String(column-1)
    const readBack = ()=>{line.textContent = draft.columns[Number(read.value)]}
    read.addEventListener('change',readBack)
    readBack()
    body.append(hint('看看之前写下的话',read,line))
  }
  const form = el('form','tl-writer')
  const feedback = live()
  const fail = draft.errors?.[column]?.key===item.key ? draft.errors[column].message : ''
  const setValue = value=>{
    if (draft.errors?.[column]) delete draft.errors[column]
    edit(ctx,work,model,item.key,value)
    refreshReceipt()
    respond(feedback,'',null,false)
  }
  let control
  if (!item.options || item.custom) {
    const written = field(item.label,f[item.key],setValue,{multiline:item.type==='long',number:item.type==='number',type:item.type==='date'?'date':'text',maxLength:400})
    written.input.setAttribute('aria-label',item.label)
    written.frame.querySelector('span').hidden = true
    form.append(written.frame)
    control = written.input
  }
  if (item.options?.length) {
    if (item.source) {
      const selector = el('select','tl-note-select')
      selector.setAttribute('aria-label',item.label)
      const empty = el('option','','先选纸条上的一行')
      empty.value = ''
      selector.append(empty)
      for (const [value,line] of item.options) {
        const option = el('option','',line)
        option.value = value
        selector.append(option)
      }
      selector.value = f[item.key] ?? ''
      const cite = live()
      const showCitation = () => {
        const row = note.rows[Number(selector.value)]
        cite.textContent = selector.value && row ? row.fact + '。' + row.source + ' · ' + row.period : ''
      }
      selector.addEventListener('change',()=>{setValue(selector.value);showCitation()})
      form.append(selector,cite)
      showCitation()
    } else {
      const options = group(item.label,item.options.map(([value,label])=>toggle(label,f[item.key]===value,()=>{
        setValue(value)
        if (control) control.value=value
        for (const node of options.children) node.setAttribute('aria-pressed',String(node.textContent===label))
      })))
      form.append(options)
    }
  }
  const actions = footer(button('上一步',()=>{
    if (position > 0) {
      draft.cursor[column] = position-1
      save()
      paint(true)
    } else previous()
  }))
  const submit = el('button','button-primary',position===fields.length-1?'记下这一整行':'记下这项，接着写')
  submit.type = 'submit'
  actions.append(submit)
  if (budgetStatus) form.append(budgetStatus)
  if (item.live) form.append(currentReceipt)
  form.append(actions,feedback)
  form.addEventListener('submit',event=>{
    event.preventDefault()
    const error = check(f[item.key])
    if (error) {
      const errors = draft.errors ??= {}
      errors[column] = {key:item.key,message:error}
      save()
      respond(feedback,error,false)
      return
    }
    if (draft.errors) delete draft.errors[column]
    if (position+1<fields.length) {
      draft.cursor[column] = position+1
      save()
      paint(true)
    } else {
      draft.columns[column-1] = sentence(ctx,work,column)
      draft.nextColumn = column+1
      delete draft.stale[column]
      delete draft.cursor[column]
      if (model.state.returnToAudit) {
        model.state.returnToAudit=false
        draft.nextColumn=7
        if (ctx.part===4) {
          model.change({audit:true,readColumn:column})
        } else {
          const check = ctx.book.sections[4]
          check.stage='lab'
          check.inspect=true
          Object.assign(check.lab,{personal:true,audit:true,readColumn:column})
          ctx.state.stage=ctx.state.done?'summary':'lab'
          save()
          location.hash='trial/S2/4'
        }
        return
      }
      save()
      accepted()
    }
  })
  body.append(form)
  if (fail) respond(feedback,fail,false,false)
}

const claims = [
  {text:'纸盒厂收入从 80 亿增至 100 亿，增长 25%。',answer:'record',why:'年报里能找到这两年的收入，而且两年用的是同一种算法。'},
  {text:'三篇报道都说订单稳。',answer:'missing',why:'三篇都转了同一张无日期的图。没有能核的订单原件。'},
  {text:'明年每股赚 2，我按 12 倍。',answer:'assume',why:'你在猜以后的每股利润，也在假设愿意付几倍。'},
  {text:'没涨就再给它一年。',answer:'missing',why:'明年还可以再拖一年。请改成查哪项经营数字，并选一个复查日。'},
  {text:'最多愿出 24。',answer:'missing',why:'这句只写了每股最多肯付多少钱。还要写这次最多买几股。'}
]

function memoCalendar(model, onward) {
  const {body,state,save} = model
  const activity=el('div','tl-calendar')
  const status=live()
  const step=state.extendDay??0
  const rule=state.calendarRule
  const day=state.calendarReview
  const dayLabel = step ? '已延期 '+step+' 年' : '第 1 日'
  const action=rule==='dated'?'到约好的那天，就按原来写的条件查。没材料就先停下来。':step===0?
    '「没涨就再等一年」还没给最后期限。':'又延了一年。股价没告诉你最初的经营判断是否成立。'
  activity.append(el('p','tl-label','纸盒厂日历 · 模拟数据'),
    result('日历停在',rule==='dated'?(day??'等你选复查日'):dayLabel,action))
  activity.append(group('到时检查什么',[
    toggle('没涨，再延一年',rule==='extend',()=>{
      state.calendarRule='extend'
      state.calendarReview=null
      state.extendDay=step+1
      save()
      model.paint(true)
    }),
    toggle('约一天检查经营净现金',rule==='dated',()=>{
      state.calendarRule='dated'
      save()
      model.paint(true)
    })
  ]))
  if (rule==='dated') {
    const calendar=el('select','tl-note-select')
    calendar.setAttribute('aria-label','约定复查日')
    for(const date of ['','第 30 日','第 60 日']) {
      const option=el('option','',date||'先选复查日')
      option.value=date
      calendar.append(option)
    }
    calendar.value=day??''
    calendar.addEventListener('change',()=>{
      state.calendarReview=calendar.value
      save()
      model.paint(true)
    })
    activity.append(calendar,el('p','tl-note','到你选好的日子，找最近一份用同样算法的报表，看做生意净收进来多少钱。还没公布就先停，等下一份年报再按原条件查。'))
    if (day) activity.append(footer(button('记下复查日，再看下一句',onward,'button-primary')))
  }
  body.append(activity,status)
}

function auditMemo(ctx, work, model) {
  const {body,state,change} = model
  if (state.personal) {
    const column = state.column ?? 1
    wizard(ctx,work,model,column,()=>{
      if (column===1) change({column:2})
      else {
        state.finished = true
        model.done()
      }
    },()=>column===1?change({personal:false,startPaper:true}):change({column:1}))
    return
  }
  if (state.startPaper) return draftStart(ctx,work,model)
  const index = state.memo ?? 0
  const line = claims[index]
  body.append(sim(),heading(index<claims.length ? '这句话能在原来的材料里查到吗？' : '数一数能回去查看的文件'))
  if (line) {
    body.append(el('blockquote','tl-quote',line.text))
    const feedback = live()
    groupMemo()
    function groupMemo() {
      const picked = state.memoPicked?.[index]
      body.append(group('便条的去处',[
        ['record','年报里能查到'],['assume','这是我对以后作的假设'],['missing','现在还缺材料']
      ].map(([id,label])=>toggle(label,picked===id,()=>{
        const previous = state.memoPicked ??= {}
        previous[index]=id
        model.save()
        model.paint()
        const current = model.body.querySelector('.tl-feedback')
        if (current instanceof HTMLElement) respond(current,current.textContent,id===line.answer)
      }))),feedback)
      if (picked) respond(feedback,picked===line.answer ? line.why : '再看这句话用的是什么材料。'+line.why,picked===line.answer,false)
      function rewind(next) {
        const picks=state.memoPicked??={}
        for (const key of Object.keys(picks)) if (Number(key)>next) delete picks[key]
        const reset=next<3?{calendarRule:null,calendarReview:null,extendDay:0}:{}
        change({memo:next,...reset})
      }
      if (picked===line.answer && index===3) memoCalendar(model,()=>change({memo:index+1}))
      if (picked || index>0) body.append(footer(
        ...(index>0?[button('上一句',()=>rewind(index-1))]:[]),
        ...(picked===line.answer&&index!==3?[button('下一句',()=>change({memo:index+1}),'button-primary')]:[])
      ))
    }
    return
  }
  const sourceIds = [null,null,null]
  const seen = state.records ??= {}
  if (seen.report) sourceIds.push('report')
  if (seen.copy) sourceIds.push('report')
  if (seen.order) sourceIds.push('order')
  const independent = sourceCount(sourceIds)
  const network = el('div','tl-network')
  const edges = el('ul','tl-net-edges')
  for (const label of ['转发一','转发二','转发三']) {
    const entry=el('li','',label)
    const arrow=el('span','tl-net-arrow','→')
    arrow.setAttribute('aria-hidden','true')
    entry.append(arrow)
    edges.append(entry)
  }
  network.setAttribute('aria-label','三条转发都指向同一张无日期截图')
  network.append(edges,el('span','tl-net-target','同一张无日期截图'))
  const extras = [['report','查看年报原文'],['copy','看年报复印件'],['order','查看另一份订单公告']]
  const hasReport=seen.report||seen.copy
  const description = [
    hasReport?(seen.report&&seen.copy?'原文和复印件回到同一份年报，只算一份。':seen.report?'年报原行能查到一份原件。':'复印件带着可回查页码，指向同一份年报。'):'',
    seen.order?'独立订单公告单算一份。':'',
    !independent?'这三条转发都回到同一张无日期截图，有效原件是零份。':'三条转发本身没有新增原件。'
  ].filter(Boolean).join(' ')
  body.append(network,result('一共找到几份各自独立的原文件？',format(independent)+' 份',description),
    group('加入原件',extras.map(([id,label])=>toggle(label,!!seen[id],()=>{
      seen[id]=!seen[id]
      model.save()
      model.paint(true)
    }))),
    footer(button('回看便条',()=>change({memo:0,memoPicked:{},calendarRule:null,calendarReview:null,extendDay:0})),button('选张纸条，写我的决定',()=>change({startPaper:true}),'button-primary')))
}

function claimLine(ctx, work, model) {
  const {body,state,change} = model
  if (state.personal && (!work.draft.columns[0] || work.draft.stale[1])) {
    body.append(heading('先写下要用哪个数字检查想法'),
      el('p','','写好第 1 栏的报表行和目标数，回来再定哪种结果算错。'),
      reviewLink(ctx,1,'打开第 1 栏 →'),footer(button('回看 6 亿的练习',()=>change({personal:false}))))
    return
  }
  if (state.personal) {
    wizard(ctx,work,model,3,()=>{
      state.finished = true
      model.done()
    },()=>change({personal:false}))
    return
  }
  const receipts = [5.9,6,7.5,null,null]
  const receiptNames=['差一点：5.9 亿','刚好等于：6 亿','超过：7.5 亿','到了那天还没公布','公布了，但统计范围变了']
  const selected = state.receipt ?? 0
  const inclusive = state.inclusive === true
  const value = receipts[selected]
  const correct = checkClaim(value,6,inclusive)
  const answerKey = selected+'-'+Number(inclusive)
  const answered = state.claimChecks ??= {}
  const answer = answered[answerKey]
  const requiredCases = [1,0,3]
  const remaining = flag => requiredCases.filter(i=>answered[i+'-'+Number(flag)]!==checkClaim(receipts[i],6,flag))
  const nextCases = remaining(inclusive)
  const ready = nextCases.length===0 || remaining(!inclusive).length===0
  body.append(sim(),heading('用报表里的数和 6 亿比一比'),
    el('p','','约好经营净现金'+(inclusive?'不高于':'低于')+' 6 亿就撤回。先用同一个规则，试刚好等于、差一点和到了日子还没公布。'),
    el('p','tl-note','想多试一步的话，可以换一种规则，也可以试超过 6 亿或统计范围变了。'),
    hint('回看利润和经营净现金','纸盒厂末年利润 9 '+iy(ctx)+'，经营净现金只有 4 '+iy(ctx)+'。两行放一起，是为了问赚到的钱有没有收回来。',
      ...(work.simulated?[]:[work.note.rows[1]?.fact??'自己的纸条没有这一行。',work.note.rows[1]?.source??'缺原件。'])))
  const changeRule = flag => {
    change({inclusive:flag,receipt:1})
  }
  body.append(group('正好相等时怎么判',[
    toggle('低于 6 亿才算看错',!inclusive,()=>changeRule(false)),toggle('等于 6 亿也算看错',inclusive,()=>changeRule(true))
  ]))
  const receipt = el('div','tl-threshold')
  receipt.append(el('span','',value==null?receiptNames[selected]:format(value)+' 亿'),el('i','',value==null?'？':value<6?'＜':value>6?'＞':'＝'),el('span','','你定的是 6 亿'))
  body.append(group('选一个报表结果试试',receiptNames.map((label,index)=>
    toggle(label,selected===index,()=>change({receipt:index})))),receipt)
  if (answer===correct) body.append(result('和你定的线差多少？',value==null?claimText(correct):signed(value-6)+' 亿',value==null?
    (selected===3?'年报还没有出来。到了约好的那天还没有，就先停下来，不再买。':'这次算进去的生意和上次不一样。先找到算法一样的那一行，再来判断。'):'按目前的约定，'+(correct==='撤回'?'承认看错了，先不要再买。':'继续观察。')))
  body.append(group('看到这个结果，你接下来怎么做？',[['达到','继续观察'],['撤回','承认看错了，先不要再买'],['未定','还不能判，先停下来查材料']].map(([id,label])=>
    toggle(label,answer===id,()=>{
      answered[answerKey]=id
      model.save()
      model.paint()
      const line = model.body.querySelector('.tl-feedback')
      if (line instanceof HTMLElement) respond(line,line.textContent,id===correct)
    }))))
  if (answer) {
    const status = live()
    body.append(status)
    respond(status,answer===correct?'你按事先写好的条件做了决定。':value==null?(selected===3?'没公布就不能判达标。':'统计范围变了，先等可比数字。'):
      value===6 ? (inclusive?'你选的是“不高于”。刚好等于 6 亿，也算看错。':'你选的是“低于”。刚好等于 6 亿，还不能算看错。') :
        '先看报表里的钱是不是少于 6 亿，再按上面选好的规则判断。',answer===correct,false)
  }
  if (ready) {
    body.append(live('三种结果都答对了。现在可以写自己的认错条件，也可以接着试选学的结果。'),
      footer(button('写我的认错条件',()=>change({personal:true}),'button-primary')))
  } else {
    body.append(live('要写自己的认错条件，按现在这条规则还需要答对：'+
      nextCases.map(i=>'“'+receiptNames[i]+'”').join('、')+'。'))
  }
}

function bandLab(ctx, work, model) {
  const {body,state,change} = model
  const saved = (state.finished ?? ctx.state.labDone) && work.draft.columns[3] && !work.draft.stale[4]
  model.node.classList.toggle('tl-band-unrecorded',!saved)
  if (state.personal) {
    if (state.bandRead && !work.draft.stale[4]) {
      body.append(heading('看看当时的价在你写的哪个位置'))
      const band = personalBand(work)
      const current = work.simulated ? 24 : evidence[ctx.market].quote.price
      const place = band && priceAction(current,band.low,band.high)
      const position = place==='重查' ? '比你写的最低价还低，先查出了什么事。' : place==='等待' ? '比你写的最高价还高，照约好的先等。' : '现在的价在你写的两个价中间。'
      body.append(result(work.simulated ? '模拟收盘价' : '当时价格 · '+work.note.cutoff,val(ctx,current),
        band ? bandWords(ctx,band)+position
          : '资料没核齐，区间留空。这次的买入股数为零。'))
      if (work.f.choice && work.f.choice!=='buy') see(body,'你的决定是「'+words(work.f.choice)+'」，这次数量为零。')
      else if (place==='考虑') see(body,'你选了考虑买一点。还要看看手里能用的钱、买卖的费用和最多亏得起多少。')
      if (!work.simulated) body.append(hint('看这张价的来源',
        '收盘以后，不一定还能按这个价买到。这是当时的资料，不是今天的建议。要查 '+work.note.cutoff+' 的收盘价，'+
          (aSide(ctx)?'请在上交所的行情里找伊利股份，用上海当地的日期。':'请在 AMD 的报告里找纳斯达克收盘价，用纽约当地的日期。'),
        external(evidence[ctx.market].quoteReport,'回查价格 ↗')))
      const editPrices = button('改我愿意付的两个价',()=>change({bandRead:false,finished:false}))
      if (saved) {
        see(body,'你已经记下这一行。接着按“记住这一点，做练习”。')
        body.append(footer(editPrices))
      } else {
        see(body,'先按“记下我愿意付的价”，这一行写好后就可以做练习。')
        body.append(footer(editPrices,button('记下我愿意付的价',()=>{state.finished=true;model.done()},'button-primary')))
      }
    } else wizard(ctx,work,model,4,()=>change({bandRead:true}),()=>change({personal:false}))
    return
  }
  const highMultiple = state.highMultiple ?? 12
  const range = priceBand(1.5,12,2,highMultiple)
  const index = state.bandIndex ?? 0
  const quotes = [17,18,24,25,19]
  const quote = quotes[index]
  const action = priceAction(quote,range.low,range.high)
  const notes = state.pricePicks ??= {}
  const key = index+'-'+highMultiple
  const answer = notes[key]
  body.append(sim(),heading(!state.folded?'先写好愿意付的两个价':'把今天的股价和两个价相比'))
  if (!state.folded) {
    body.append(el('p','','不顺利时，假设每股赚 1.50。顺利时，假设每股赚 2。两种情况都先用 12 倍。'),
      el('p','tl-note','用每股赚的钱乘以你肯付的倍数，算出两个价。先记下这两个价，再看今天的股价。'),
      footer(button('记下两个价，再看今天的股价',()=>change({folded:true}),'button-primary')))
    return
  }
  const method = state.bandDecision ?? 'buy'
  const decisionPractice = state.bandChoices ??= {}
  body.append(result('你写下的价格范围',format(range.low)+' 至 '+val(ctx,range.high),'不顺利时用 1.50 × 12，顺利时用 2 × '+highMultiple+'。'),
    group('只改顺利时愿意付的倍数',[12,10].map(k=>toggle('顺利时 '+k+' 倍',k===highMultiple,()=>change({highMultiple:k,changedBand:k===10||state.changedBand})))),
    group('点一个价，假设是今天的股价',quotes.map((price,i)=>toggle(val(ctx,price),index===i,()=>change({bandIndex:i})))),
    result('现在用哪个价来比？',val(ctx,quote)),
    el('p','tl-note','先用 12 倍把每个价试一遍，再改成 10 倍，看看哪些价要换一种做法。'))
  const status = live()
  body.append(group('照你写的，该怎么办？',['重查','考虑','等待'].map(label=>toggle(label,answer===label,()=>{
    notes[key]=label
    model.save()
    model.paint()
    const line=model.body.querySelector('.tl-feedback')
    if (line instanceof HTMLElement) respond(line,line.textContent,label===action)
  }))),status)
  const inRange = quote===range.low || quote===range.high
    ? '刚好等于你写的最低价或最高价，也在范围内。即便这样，你还是可以等。'
    : '今天的价在你写的两个价之间。可以考虑买一点，也可以再等一等。'
  if (answer) respond(status,answer===action ? (action==='考虑'?inRange:
      action==='重查'?'比你写的最低价还低，先查出了什么事。':'比你写的最高价高 '+val(ctx,quote-range.high)+'。照你写好的，先等。') :
    '先看看今天的价比两个价高还是低。刚好等于其中一个，也在你的范围内。',answer===action,false)
  const originalPassed = quotes.every((price,i)=>notes[i+'-12']===priceAction(price,18,24))
  const alteredPassed = quotes.every((price,i)=>notes[i+'-10']===priceAction(price,18,20))
  const sorted = quotes.filter((price,i)=>notes[i+'-'+highMultiple]===priceAction(price,range.low,range.high)).length
  body.append(el('p','tl-note','顺利时给 '+highMultiple+' 倍，'+quotes.length+' 个股价里你选对了 '+sorted+' 个。'))
  if (originalPassed && alteredPassed) {
    body.append(el('p','','再试试“再等等”和“先放下这家公司”，看看股数怎么变。'),group('决定再换一次',choices.map(([id,label])=>toggle(label,method===id,()=>{decisionPractice[id]=true;change({bandDecision:id})}))),
      el('p','tl-note',method==='buy'?(action==='重查'?'现在的价比你写的最低价还低。先查出了什么事。':action==='等待'?'现在的价比你写的最高价还高。先等一等。':'现在的价在范围里。决定前还要算这次最多买几股、能受得了亏多少。'):'决定暂不买，即使价格在范围内，数量还是零股。'))
  }
  if (originalPassed&&alteredPassed&&decisionPractice.wait&&decisionPractice.skip) {
    body.append(footer(button('写我愿意付的价，或记下还缺什么',()=>change({personal:true}),'button-primary')))
  }
}

// 本机写不进去时仍能抄走未收好的空。候选词转为读者看到的句子。
function unfinishedCopy(ctx) {
  const work = workspace(ctx)
  const lines = [(work.simulated?'纸盒厂的练习纸条（模拟数据）':'第 '+work.note.version+' 版纸条')+' · 资料到 '+work.note.cutoff+' 为止']
  for (let column=1; column<=6; column++) {
    const previous = work.draft.columns[column-1]
    const answers = []
    for (const item of columnFields(ctx,work,column)) {
      const value = work.f[item.key]
      if (!String(value??'').trim()) continue
      const choice = item.options?.find(([key])=>key===value)
      answers.push(item.label+'　'+(choice?choice.slice(1).join(' · '):value))
    }
    if (!previous && !answers.length) continue
    lines.push('第 '+column+' 栏 · '+labels[column-1])
    if (previous) lines.push((work.draft.stale[column]?'原句待复核。':'')+previous)
    if (!previous || work.draft.stale[column]) lines.push(...answers)
  }
  return lines.length>1 ? lines.join('\n') : ''
}

/** @param {Context} ctx */
export function lab(ctx) {
  const copy = el('textarea','tl-note-copy')
  copy.readOnly = true
  copy.setAttribute('aria-label','六栏草稿和未收好的空')
  const rescue = hint('复制未保存的文字',copy,button('全选这些文字',()=>{copy.focus();copy.select()}))
  rescue.hidden = true
  const save = ()=>{
    const saved = ctx.save()
    if (!saved) copy.value = unfinishedCopy(ctx)
    rescue.hidden = saved || !copy.value
    return saved
  }
  const model = labView({...ctx,save},view=>{
    const work=workspace(ctx)
    if (work.sealed && ctx.part<4) return precedingRead(ctx,work,view)
    const render=[auditMemo,claimLine,bandLab,sizing,outcomes][ctx.part-1]
    if (render) render(ctx,work,view)
  })
  model.node.classList.add('trial-two-lab')
  model.node.append(rescue)
  model.paint()
  return model.node
}

function sizingDemo(ctx, work, model) {
  const {body,state,change} = model
  const budget = state.testLoss ?? 2400
  const cash = state.testCash ?? 5000
  const funding = {cash,company:3000,loss:budget}
  const method = state.testChoice ?? 'buy'
  const plan = state.testPlan ?? 310
  const checked = state.testBudgets ?? {}
  const checkedChoices = state.testChoices ?? {}
  const untriedBudgets = [2405.99,2406].filter(value=>!checked[value])
  const untriedChoices = choices.filter(([id])=>!checkedChoices[id])
  const provisional = capacity({market:ctx.market,...funding,price:24})
  const planned = capacity({market:ctx.market,...funding,price:24,exit:21,sellFee:0,plan})
  const position = planned?.planned ?? 0
  const bought = method==='buy' ? position : 0
  const fill = trade(24,bought,6,21,0)
  body.append(sim(),heading('哪一个数先挡住你？'))
  see(body,'先找到最小的数。用 5,000 '+ctx.unit+'的现金试差一分和刚好够，再试计划亏损和三种决定。')
  const ceiling = el('div','tl-caps')
  for (const [key,value] of Object.entries(funding)) {
    const track = el('div','tl-cap')
    const line = el('div','tl-cap-line')
    const fillLine = el('i')
    const cutoff = el('i','tl-cap-cut')
    fillLine.style.inlineSize = Number(value)/50+'%'
    cutoff.style.insetInlineStart = Number(provisional?.limit ?? 0)/50+'%'
    line.append(fillLine,cutoff)
    const label = budgetLabels[key] + (value===provisional?.limit ? '（最小）' : '')
    track.append(el('span','',label),el('strong','u',val(ctx,value)),line)
    ceiling.append(track)
  }
  body.append(ceiling,el('p','tl-note',firstLimit(ctx,funding)),
    group('换个手里能用的钱',[5000,2000].map(value=>toggle('手里有 '+val(ctx,value),cash===value,()=>change({testCash:value})))),
    group('换个最多亏得起的金额',[2400,2405.99,2406,3006].map(value=>toggle(format(value),budget===value,()=>{
    checked[value]=true
    change({testLoss:value,testBudgets:checked})
  }))),
  result('扣掉买入费用后，最多能买几股？',format(provisional?.maximum)+' 股',
    '最小的是 '+val(ctx,provisional?.limit)+'。先留 6 '+ctx.unit+'做买入费用，剩下的除以每股 24 '+ctx.unit+'，'+
    (provisional?.limit===6+24*provisional?.maximum?'正好 ':'最多能买 ')+format(provisional?.maximum)+' 股。'+
    (aSide(ctx)?'不够一手的零头不买。':'不够一股的零头不买。')))
  if (untriedBudgets.length) {
    const names = untriedBudgets.map(value=>'“'+format(value)+'”').join('和')
    body.append(live('接下来点'+names+'。试完这两个金额，就能看退出计划。'))
    return
  }
  body.append(heading('看看按退出计划可能亏多少'),group('只换你愿意承担的计划亏损',[
      toggle('这笔最多计划亏 310',plan===310,()=>change({testPlan:310,testedPlan:true})),
      toggle('这笔最多计划亏 300',plan===300,()=>change({testPlan:300,testedPlan:true}))
    ]),group('换个决定',choices.map(([id,label])=>toggle(label,method===id,()=>{
      checkedChoices[id]=true
      change({testChoice:id,testChoices:checkedChoices})
    }))),result('按现在的决定买几股？',format(bought)+' 股',
      '先扣费，再按每股 21 试退出。计划损失上限 '+val(ctx,plan)+'。当前含费花 '+val(ctx,fill.cost)+
      '，假设成交少 '+val(ctx,fill.loss)+'。等和不买都按零股。'))
  if (!state.testedPlan) {
    body.append(live('接下来点一个计划亏损上限：“这笔最多计划亏 310”或“这笔最多计划亏 300”。'))
  }
  if (untriedChoices.length) {
    const names = untriedChoices.map(([,label])=>'“'+label+'”').join('、')
    body.append(live('三种决定里还没试过：'+names+'。'))
  }
  if (provisional && state.testedPlan && !untriedChoices.length) {
    body.append(live('都试过了。现在可以写自己的股数和退出办法。'),
      footer(button('把买几股和怎么退出写下来',()=>change({personal:true,column:5}),'button-primary')))
  }
}

function reviewLink(ctx,column,label) {
  const part = [1,1,2,3,4,4][column-1]
  const target = link('trial/S2/'+part,label,'text-link')
  target.addEventListener('click',()=>{
    const section = ctx.book.sections[String(part)] ??= {}
    section.stage='lab'
    section.inspect=true
    section.lab ??= {}
    Object.assign(section.lab,{personal:true,column,bandRead:false,audit:false,
      returnToAudit:ctx.part===4 && ctx.state.lab.audit===true})
    ctx.save()
  })
  return target
}

function exportPage(work, lines, paper=null) {
  const file = new Blob([['纸面决定 · 资料到 '+work.note.cutoff+' 为止',work.simulated?'纸盒厂 · 模拟数据':'第 '+work.note.version+' 版纸条',
    paper?'存好的第 '+paper.version+' 版 · 存好的时间：'+paper.sealedAt+' · '+(paper.previewed?'已经看过后来发生的事':'存好以前没有在这里看过后来发生的事'):'草稿 · 还没存好',
    '仅作教学，不构成投资建议。',...lines.map((line,i)=>(i+1)+' '+labels[i]+'　'+line)].join('\n')],{type:'text/plain;charset=utf-8'})
  const download=el('a')
  const url=URL.createObjectURL(file)
  download.href=url
  download.download='我的决定.txt'
  download.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

function draftAudit(ctx, work, model) {
  const {body,state,change,save,paint} = model
  const {draft,note,f} = work
  const auditItems = [
    ['sources','两条事实都有能回查的出处'],
    ['reasons','我说清了为什么支持、为什么担心'],
    ['test','反例出现时能推翻我原来的话'],
    ['execution','数量、退出和复查都能照着做']
  ]
  const starting = state.readColumn ?? 1
  const read = draft.read ??= {}
  const room = loanRoom(ctx,work)
  const quantity = numeric(f.count)
  let updated = false
  for (const [index,stored] of draft.columns.entries()) {
    const column = index+1
    if (column===1 || !stored || draft.stale[column] ||
        !columnFields(ctx,work,column).every(({key})=>String(f[key] ?? '').trim())) continue
    const line = sentence(ctx,work,column)
    if (stored===line) continue
    draft.columns[index]=line
    delete read[column]
    updated = true
  }
  if (updated) {
    draft.audit = {}
    save()
  }
  const reviewed = draft.audit
  if (draft.columns[starting-1] && !draft.stale[starting] && !read[starting]) {
    read[starting] = true
    save()
  }
  const unread = [1,2,3,4,5,6].filter(n=>!read[n])
  const currentBand = personalBand(work)
  const blocks = [1,2,3,4,5,6].filter(i=>!draft.columns[i-1] || draft.stale[i])
  const limitsValid = quantity===0 || (room && Number.isInteger(quantity) && quantity>0 && quantity<=room.planned && quantity%room.lot===0 &&
    typeof f.noFill==='string' && f.noFill.trim())
  const select = el('select','tl-note-select')
  select.setAttribute('aria-label','收好的栏')
  for (const [index,title] of labels.entries()) {
    const number=index+1
    const option = el('option','',number+' · '+title+(blocks.includes(number)?' · 待核':''))
    option.value=String(number)
    select.append(option)
  }
  select.value=String(starting)
  select.addEventListener('change',()=>change({readColumn:Number(select.value)},false))
  body.append(el('p','tl-meta','资料到 '+note.cutoff+' 为止'),heading('逐句读回草稿'),select)
  const sentenceHere = draft.columns[starting-1]
  body.append(el('blockquote','tl-quote',sentenceHere ?? '这一栏尚未收好。'),
    footer(button('上一句',()=>change({readColumn:(starting+4)%6+1})),
      button('下一句',()=>change({readColumn:starting%6+1}))))
  if (unread.length && !blocks.length) see(body,'还要读第 '+unread.join('、')+' 栏。逐句看完，再核对四项。')
  const section = [1,1,2,3,4,4][starting-1]
  if (section===4) body.append(button('回这栏修改',()=>change({audit:false,column:starting,returnToAudit:true})))
  else body.append(reviewLink(ctx,starting,'回这一栏修改 →'))
  if (!blocks.length && !unread.length) {
    const box = el('fieldset','tl-review')
    const title = el('legend','','我照着上面六句逐项核过')
    box.append(title)
    for (const [key,label] of auditItems) {
      const control = el('label','tl-check')
      const check = el('input')
      check.type='checkbox'
      check.checked=reviewed[key]===true
      check.addEventListener('change',()=>{reviewed[key]=check.checked;save()})
      control.append(check,el('span','',label))
      box.append(control)
    }
    body.append(box)
  } else if (blocks.length) see(body,'第 '+blocks.join('、')+' 栏还要收好或复核。改过的句子仍可在对应栏读回。')
  const status=live()
  function seal() {
    if (blocks.length || unread.length || !auditItems.every(([key])=>reviewed[key])) {
      respond(status,'请先写完六行，再逐条读一遍，并勾选下面的四项。',false)
      return
    }
    const hasSource = key=>rowRead(ctx,work,key)?.source?.trim() && rowRead(ctx,work,key)?.fact?.trim()
    const dateOK = work.simulated ? Number.isInteger(numeric(f.review)) && numeric(f.review)>=2 : validReviewDate(f.review,note.cutoff)
    if (!hasSource('support') || !hasSource('concern') || f.support===f.concern || !dateOK) {
      respond(status,'回核两行不同的原件和复查日期。复查日要晚于资料截止日。',false)
      return
    }
    if (!limitsValid || !choices.some(([id])=>id===f.choice) ||
        f.period!==(work.simulated ? '下一年' : periods(ctx)) || !['0','1','2'].includes(f.metric) || !['lt','le'].includes(f.rule) ||
        !Number.isFinite(numeric(f.goal)) || numeric(f.cut)!==numeric(f.goal)) {
      respond(status,'请回第 1 行和第 5 行，检查你写的决定、要查的报表行和最多能亏多少。',false)
      return
    }
    ask({title:'存好这一页',text:'会存下你现在写的话和用的第几版纸条。以后想改，就另外写一页。',accept:'存好这版'},()=>{
      const prior = work.simulated ? draft.simHistory ?? [] : ctx.papers.decisions
      const version = prior.reduce((last,item)=>Math.max(last,item.version),0)+1
      const fields = activeFields({...f,band:currentBand})
      const details = {...fields,cutoff:note.cutoff,sourceRows:note.rows,
        threshold:numeric(f.cut),metric:Number(f.metric)}
      for (const key of ['cash','company','loss','entry','fee','exit','sellFee','plan']) {
        if (key in fields) details[key] = numeric(fields[key])
      }
      /** @type {Decision} */
      let decision
      try {
        decision = sealDecision({version,market:ctx.market,noteVersion:note.version,columns:draft.columns,
          choice:f.choice,quantity,companyLimit:details.company??0,sealedAt:new Date().toISOString(),
          previewed:Boolean(ctx.book.previewed || draft.previewed),details})
      } catch {
        respond(status,'第 5 行的买价或股数超过了约好的范围。请回那一行，检查价格、买入和卖出的费用和这次最多愿意亏多少。',false)
        return
      }
      if (work.simulated) draft.simSealed=decision
      else {
        ctx.papers.decisions.push(decision)
        draft.sealed=version
      }
      state.finished=true
      draft.nextColumn=8
      state.sealedRead=1
      if (ctx.save()===false) {
        if (work.simulated) delete draft.simSealed
        else {
          ctx.papers.decisions.pop()
          delete draft.sealed
        }
        state.finished=false
        draft.nextColumn=7
        body.querySelector('.tl-note-copy')?.remove()
        const copy=el('textarea','tl-note-copy')
        copy.readOnly=true
        copy.setAttribute('aria-label','可复制的六栏决定')
        copy.value=decision.columns.join('\n')
        body.append(copy)
        respond(status,'浏览器暂时无法保存。原文在这里，请在离开前复制或导出。')
        return
      }
      // 预览过的章节不能用旧回执充当对这份新决定的核对。
      const review = ctx.book.sections[5]
      if (review?.lab?.historical) {
        const earlier = review.earlier ??= []
        earlier.push({lab:review.lab})
        Object.assign(review,{lab:{},labDone:false,stage:'guess',inspect:false,done:false})
      }
      if (ctx.state.done) updatePass(ctx)
      model.done()
    })
  }
  see(body,'导出的文件含有自己的想法，请自己保管。')
  body.append(footer(button('下载这一页',()=>exportPage(work,draft.columns)),button('检查并存好这一页',seal,'button-primary')),status)
}

function precedingRead(ctx,work,model) {
  const {body,state,change} = model
  if (ctx.part===1 && state.switchOpen) return draftStart(ctx,work,model)
  const number=ctx.part===1 ? state.column ?? 1 : [1,3,4][ctx.part-1]
  body.append(el('p','tl-meta','资料到 '+work.note.cutoff+' 为止'),heading('已经存好第 '+work.sealed.version+' 版'),
    result('第 '+number+' 栏 · '+labels[number-1],work.sealed.columns[number-1]))
  if (ctx.part===1) body.append(footer(button(number===1?'看第 2 栏':'看第 1 栏',()=>change({column:number===1?2:1})),
    button('换证据纸条',()=>change({switchOpen:true}))))
  body.append(footer(link('trial/S2/4','回到存好的那一页，可以另外写一页 →','text-link')))
}

function sealedRead(ctx,work,model) {
  const {body,state,change,save} = model
  const {sealed,draft} = work
  body.append(el('p','tl-meta',(work.simulated ? '纸盒厂 · 模拟数据' : '第 '+sealed.noteVersion+' 版纸条')+' · 资料到 '+work.note.cutoff+' 为止'),
    heading('已经存好第 '+sealed.version+' 版'))
  const number = state.sealedRead ?? 1
  body.append(result('第 '+number+' 栏 · '+labels[number-1],sealed.columns[number-1]),
    footer(button('上一句',()=>change({sealedRead:(number+4)%6+1})),button('下一句',()=>change({sealedRead:number%6+1}))))
  see(body,'存好的时间：'+new Date(sealed.sealedAt).toLocaleString('zh-CN')+'。这一页不能再改。想改，就另外写一页。')
  if (sealed.previewed) see(body,'写这一页以前，你已经看过后来发生的事。')
  else see(body,'这页保留当时的原话。')
  body.append(footer(button('下载这一页',()=>exportPage(work,sealed.columns,sealed)),button('另外写一页',()=>ask({
    title:'另外写一页',text:'现在写的几句会带过去。一栏一栏看过以后，可以再存一版。',accept:'另外写一页'
  },()=>{
    if (work.simulated) {
      draft.simHistory ??= []
      draft.simHistory.push(sealed)
      draft.simSealed=null
    } else draft.sealed=null
    for (const n of [1,2,3,4,5,6]) draft.stale[n]=true
    draft.audit={}
    draft.read={}
    draft.nextColumn=7
    ctx.book.passed=false
    Object.assign(ctx.state,{stage:'lab',done:false,labDone:false,inspect:false})
    Object.assign(state,{audit:true,personal:true,finished:false,readColumn:1})
    // 每次重写都从新回执开始。看过后续的标记属于本市场，不能跟着旧回执清掉。
    const review = ctx.book.sections[5]
    if (review) {
      const earlier = review.earlier ??= []
      earlier.push({version:sealed.version,lab:review.lab})
      Object.assign(review,{lab:{},labDone:false,stage:'guess',inspect:false,done:false})
    }
    save()
    ctx.redraw()
  })),...(open.includes(5)?[link('trial/S2/5','拿这一页去看后来发生的事 →','text-link')]:[])))
  const versions = work.simulated ? draft.simHistory : ctx.papers.decisions.filter(item=>item.noteVersion===sealed.noteVersion&&item.version!==sealed.version)
  if (versions?.length) {
    const options = el('select','tl-note-select')
    options.setAttribute('aria-label','回看旧版本')
    const first = el('option','','挑一版旧稿')
    first.value=''
    options.append(first)
    for (const version of versions) {
      const item=el('option','','第 '+version.version+' 版')
      item.value=String(version.version)
      options.append(item)
    }
    const caption = live()
    options.addEventListener('change',()=>{
      const selected = versions.find(old=>String(old.version)===options.value)
      caption.textContent=selected?.columns[number-1]??''
    })
    body.append(hint('回看同一栏的旧稿',options,caption))
  }
}

function sizing(ctx,work,model) {
  const {state,change} = model
  if (work.sealed) {
    sealedRead(ctx,work,model)
    return
  }
  if (!state.personal) {
    sizingDemo(ctx,work,model)
    return
  }
  if (state.audit) {
    draftAudit(ctx,work,model)
    return
  }
  const earlier = [1,2,3,4].filter(n=>!work.draft.columns[n-1]||work.draft.stale[n])
  if (earlier.length) {
    model.body.append(heading('先把前面几行写好，再算买几股'),
      el('p','','第 '+earlier.join('、')+' 栏还没齐或有改动。原条件没核过，这里先不下单。'),
      reviewLink(ctx,earlier[0],'回第 '+earlier[0]+' 栏 →'),
      footer(button('回看试算',()=>change({personal:false}))))
    return
  }
  const column = state.column ?? 5
  wizard(ctx,work,model,column,()=>{
    if (column===5) change({column:6})
    else change({audit:true})
  },()=>column===6 ? change({column:5}) : change({personal:false}))
}
