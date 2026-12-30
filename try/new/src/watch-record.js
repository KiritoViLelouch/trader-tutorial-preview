import {tint,verdict} from './alert.js'
import {button,el,link} from './dom.js'
import {trial} from './entry-math.js'
import {references} from './references.js'
import {revisit} from './revisit.js'
import {money} from './numbers.js'
import {answerTimes,countLooks,endingBalance,isOpportunity,journal,questions,receiptText,saleRecord,screen,thirdTicket,yuan} from './watch-drill.js'

/** @typedef {import('./watch-drill.js').Run} Run */
/** @typedef {import('./watch-drill.js').Archive} Archive */
/** @typedef {import('./watch-visuals.js').DrillAction} Act */

export function pick(key,title,run,primary=false) {
  const control=button(title,run,primary?'button-primary':'button-secondary')
  control.dataset.focus='watch-'+key
  return control
}

const line=text=>el('p','',text)
function fold(label,...body) {
  const panel=el('details')
  panel.append(el('summary','',label),...body)
  return panel
}

/** 账单上已成交的实扣费用和假设买入时的估算费用分开呈现。 */
function fees({commission,transfer,tax}) {
  return '佣金 '+yuan(commission)+'，过户费 '+yuan(transfer)+'，印花税 '+yuan(tax)+'。'
}

function sources() {
  const notes=fold('回看课文和原始出处')
  for (const [id,part,label,ref] of /** @type {const} */ ([
    ['A3',2,'持有和可卖',1],['A5',5,'一笔交易的账单',5],['A8',4,'收盘时的两件事',4]
  ])) {
    notes.append(revisit({id,part,label:'回看 '+id+'/'+part+' · '+label},'三天演练'),references(id,ref))
  }
  return notes
}

function instructions() {
  return fold('演练说明和费用',
    line(trial+' · 北京时间 · 约 3 至 5 分钟。'),
    line('你有 3,000 元模拟资金，试着过三个交易日。每天最多看五眼，也可以不买不卖。'),
    line('晴禾纸品，沪市主板普通交易日。两组各从现金 3,000 元、没有持股和挂单开始，不合并。'),
    line('一眼只看一个时刻。跳过就不能补看，重读不多算。点过第一眼，当天问题就定了。只有看过对应时刻才算查到。'),
    line('标着“可决定”时才可买卖。这里假设下一笔能按屏上的价格一次成交 100 股，不借钱，不卖空，不留挂单。未看的机会不下单。'),
    line('今天买的普通 A 股到下个交易日才能卖。买入要付股款和费用，卖出收到股款减去费用。拒单和不动都不收费。'),
    line('佣金假设万分之 2.5，至少 5 元，已含代收监管费和交易所手续费。买卖各收过户费，成交额除以 100,000。只在卖出时收印花税，成交额除以 2,000。每笔每项四舍五入到分。'))
}

/** @param {Run} run */
function receipts(run) {
  const rows=run.days.flatMap(journal)
  const panel=fold('历史回执和逐笔费用')
  if (!rows.length) panel.append(line('还没有到需要做决定的时刻。'))
  for (const {day,time,receipt,state} of rows) {
    const part=el('section','watch-log')
    const order=receipt && receipt.choice!=='不'?receipt.choice+' 100 股 · ':''
    part.append(el('strong','','第 '+day+' 天 '+time+' · '+order+state))
    if (receipt) {
      const {price,charge,after}=receipt
      part.append(line(receiptText(receipt)))
      if (charge.amount) part.append(line(yuan(price)+' × 100 股，成交额 '+yuan(charge.amount)+'。'+fees(charge)))
      else part.append(line('没有成交，不扣费。'))
      part.append(line('现金 '+yuan(after.cash)+'，持有 '+after.shares+' 股，当天还能卖 '+after.available+' 股。'))
    }
    panel.append(part)
  }
  return panel
}

/** 只列亲自打开的记录。已错过的时刻不能借回看来补看。
 * @param {Run} run */
function readings(run) {
  const panel=fold('重读看过的时刻')
  const {first}=countLooks(run)
  for (const [i,day] of run.days.entries()) {
    const block=el('section','watch-log')
    const goal=questions[day.goal]??'还没选问题'
    block.append(el('strong','','第 '+day.number+' 天 · '+goal))
    if (!day.looks.length) block.append(line('这天一眼也没看。'))
    if (day.goal==='可卖' && !first[i]) {
      const slots=answerTimes(day).join('、')
      block.append(line((day.closed?'错过了 ':'可以在这些时刻核对 ')+slots+'。只算标有“可决定”的那一眼。'))
    }
    for (const {time,before} of day.looks) {
      const fields=screen(run.group,day.number,time).map(({label,value})=>label+' '+value)
      if (isOpportunity(day.number,time)) fields.push('决定前可卖 '+before.available+' 股')
      block.append(line(time+'　'+fields.join('，')+'。'+(first[i]===time?'这一眼答到了。':'')))
    }
    panel.append(block)
  }
  return panel
}

/** @param {Run} run */
function closing(run) {
  const {cash,shares,close,total,gain}=endingBalance(run)
  const summary=el('div','watch-slip')
  summary.append(el('p','watch-total','最后现金 '+yuan(cash)+'，手里 '+shares+' 股，按收盘价合计 '+yuan(total)+'，和起点比 '+money(gain/100,2,true)+' 元。'),
    line(yuan(cash)+' ＋ '+shares+' 股 × '+yuan(close)+' ＝ '+yuan(total)+'。'),
    el('p','note','没卖出的股票只按第三天收盘价计入，不预扣卖出费用。'))
  return summary
}

/** @param {Run} run */
function routeCopy(run) {
  return fold('查看留作起点的'+run.group+'组流水',closing(run),readings(run),receipts(run))
}

/** @param {Archive} archive @param {Act} act */
export function shelf(archive,act) {
  const run=archive.runs[archive.group]
  const panel=el('div','watch-shelf')
  const other=run.group==='甲'?'乙':'甲'
  panel.append(instructions())
  if (run.stage!=='done') panel.append(receipts(run),readings(run))
  panel.append(sources())
  if (archive.saved && JSON.stringify(archive.saved)!==JSON.stringify(run)) panel.append(routeCopy(archive.saved))
  const actions=el('div','watch-tools-row watch-switch')
  actions.append(pick('switch','换到'+other+'组',()=>act('switch',other)),
    pick('retry','重新演练',()=>act('retry')))
  panel.append(actions,el('p','note','换组会保留这一组的进度。两组各算各的。'))
  return panel
}

/** @param {Run} run @param {Act} act */
function saleCheck(run,act,fresh=false) {
  const {day,time,opening,before,own}=saleRecord(run)
  const sample=own?'翻出你第 '+day+' 天 '+time+' 被拒的卖单。':'借一个例子。第一天上午买入 100 股，14:50 想卖。'
  const box=el('section','watch-review')
  const options=el('div','watch-tools-row')
  box.append(el('h2','','哪一笔是今天想卖却还轮不到卖？'),line(sample),
    line('当天一早有 '+opening+' 股，这一笔下单前手里有 '+before.shares+' 股。那时有多少股能卖？'),options)
  for (const shares of [0,100]) {
    const item=pick('sale-'+shares,shares+' 股',()=>act('sale',String(shares)))
    item.setAttribute('aria-pressed',String(run.answers.sale===shares))
    if (run.answers.sale===shares) tint(item,shares===0)
    options.append(item)
  }
  if (run.answers.sale!=null) {
    const ok=run.answers.sale===0
    const mark=el('p','watch-check answer-mark',ok?'当时可卖 0 股。':'再查一早的股数，减去今天已卖的。')
    verdict(mark,ok,fresh)
    box.append(mark,line('今天新买的不能当天卖，原来能卖的也没有剩。'))
  }
  return box
}

/** @param {Run} run @param {Act} act */
function fundsCheck(run,act,fresh=false) {
  const box=el('section','watch-review')
  const options=el('div','watch-tools-row')
  box.append(el('h2','','假如第一天早晚都买，第二天上午再买一手，哪组钱不够？'),
    line('两组各从 3,000 元算起。先减去前两笔，再跟第三笔要付的钱比。'))
  for (const group of /** @type {const} */ (['甲','乙'])) {
    const {first,second,quote}=thirdTicket(group)
    box.append(line(group+'组，前两笔付 '+yuan(first)+' 和 '+yuan(second)+'。第三笔含费需 '+yuan(quote.net)+'。'))
  }
  box.append(options)
  for (const group of ['甲','乙']) {
    const item=pick('funds-'+group,group+'组',()=>act('funds',group))
    item.setAttribute('aria-pressed',String(run.answers.funds===group))
    if (run.answers.funds===group) tint(item,group==='乙')
    options.append(item)
  }
  if (!run.answers.funds) return box
  const ok=run.answers.funds==='乙'
  const mark=el('p','watch-check answer-mark',ok?'乙组现金不够。':'再比第三笔前的现金和含费实付。')
  verdict(mark,ok,fresh)
  box.append(mark,line('钱不够的这一笔没买成，也没扣费。'))
  const pair=el('div','watch-pair')
  for (const group of /** @type {const} */ (['甲','乙'])) {
    const {before,quote,receipt}=thirdTicket(group)
    const bill=el('div','watch-slip')
    bill.append(el('strong','',group+'组 · 第三张小票'),line('手上还有 '+yuan(before.cash)+'。'),
      line('想买 100 股，股款 '+yuan(quote.amount)+'。'+fees(quote)),
      line('合计要付 '+yuan(quote.net)+'。'),el('strong','',receipt.reason?
        '差 '+yuan(receipt.shortage)+'，拒单，实扣 0.00 元。':'成交后剩 '+yuan(receipt.after.cash)+'。'))
    pair.append(bill)
  }
  box.append(pair)
  return box
}

/** @param {Archive} archive @param {Act} act */
export function review(archive,act,fresh='') {
  const run=archive.runs[archive.group]
  const {group,stage,answers}=run
  const box=el('section','watch-review')
  box.dataset.stage=stage
  box.append(el('p','eyebrow',trial+' · '+group+'组'))
  const next=title=>pick('advance',title,()=>act('advance'),true)
  switch (stage) {
    case 'looks': {
      const {total,useful}=countLooks(run)
      box.append(el('h2','','哪几眼查到了想知道的事？'),
        line('三天一共看了 '+total+' 眼，其中 '+useful+' 眼回答了当天的问题。'),
        el('p','note','同一天只算第一次。看得少不加分。'),readings(run),next('核对账户合计'))
      break
    }
    case 'total':
      box.append(el('h2','','这三天，账户有什么变化？'),closing(run),receipts(run),
        el('p','note','不看赚亏来评分。接下来只核对能不能卖、钱够不够。'),next('核对能卖的股数'))
      break
    case 'sale':
      box.append(saleCheck(run,act,fresh==='sale'))
      if (answers.sale===0) box.append(next('核对第三笔买单'))
      break
    case 'funds':
      box.append(fundsCheck(run,act,fresh==='funds'))
      if (answers.funds==='乙') box.append(next('完成核对'))
      break
    case 'done': {
      const kept=JSON.stringify(archive.saved)===JSON.stringify(run)
      box.append(el('h2','','三天演练已核对通过'),
        line('三天是编出来的例子，没法证明哪种做法以后会赚钱。今天选择不动也能完成这次练习。'),
        el('blockquote','watch-slip','如果明天没有挂单，也没有要查的事，你会打开几次？'),
        link('learn/A9/1','接着看一根 K 线 →','button-primary'),
        link('compare','回到分岔口 →','button-secondary'),
        fold('回看这三天',closing(run),readings(run),receipts(run)))
      if (kept) box.append(el('p','note','已留存这条'+group+'组流水，供下次模拟使用。'))
      else box.append(pick('retain',archive.saved?'改用这条'+group+'组流水作起点':'留这条流水作下次模拟的起点',()=>act('retain')))
      box.append(shelf(archive,act))
      break
    }
  }
  return box
}
