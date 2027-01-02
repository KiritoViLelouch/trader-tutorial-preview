import {el} from './dom.js'
import {action,experiment,judged,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {amount} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {money,whole} from './numbers.js'
import {revisit} from './revisit.js'
import {graduationBook,graduationHoldings,graduationReceipt} from './graduation-visuals.js'
import {auditA,countsForExecution,demoA,excessText,feeA,fundShares,markAudit,names,orderText,pendingA,signClosing,statsA,supplement} from './graduation-math.js'
import {graduationGaps} from './graduation.js'
import {closingDraw,closingStart} from './closing-art.js'
import {db} from './store.js'

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const percent=n=>money(n,Number.isInteger(n)?0:2)+'%'
const field=(label,value)=>({label,value})
const days=Array.from({length:10},(_,i)=>i+1)
const dayName=i=>'第 '+i+' 天'
const references=['我的账户','一直留着现金','第一天就买了宽基基金','用第一笔买入的钱买宽基基金']
const dayParts=['开盘前签的决定','下午 2 点签的决定']
const routes=['第一种示范走势','第二种示范走势']

/** @template T @param {import('./experiment.js').Change<T>} change @param {string} next */
function focusChecked(change,next) {
  const apply=(patch,focus)=>change(patch,focus)
  return Object.assign(apply,{answer:(patch,focus)=>change.answer(patch,focus??next)})
}

/** @param {import('./experiment.js').Experiment} state @param {import('./graduation-math.js').GradContext} ctx */
function startRound(state,ctx) {
  const round=(ctx.demo?'示范':'本人')+ctx.run.number
  if (state.sample?.round!==round) {
    delete state.sample
    delete state.past
    delete state.tried
  }
  return round
}

/** @type {import('./graduation-math.js').GraduateLab} */
function auditBooks(state,save,ctx) {
  const run=ctx.run
  const round=startRound(state,ctx)
  const initial={round,day:10,view:'money',reference:0,eye:0,reason:false,pocket:false,patching:false,fact:'',supplementReason:'',error:'',
    checked:false,executed:false,route:0,demoReceipt:-1,demos:[{answer:-1,shown:false,seen:false},{answer:-1,shown:false,seen:false}],done:false,...emptyEntry()}
  return experiment(state,save,initial,graduationGaps[5],(s,change)=>{
    const {day,view,reference,eye,route}=s
    const facts=auditA(run,day)
    const source=ctx.demo?'示范账户':'我的账户'
    const dateSelect=()=>selectOne('查看哪天的账',days,day,day=>change({day,eye:0,reason:false}),dayName)
    const title=source+' · '+dayName(day)+'收盘'

    if (view==='demo') {
      const record=s.demos[route]
      const correct=record.answer===0
      const looking=s.demoReceipt??-1
      const labels=['按原计划挂单卖出','不挂卖单，继续拿着']
      const receiptKeys=['demo-receipt-follow','demo-receipt-wait']
      const eyeName=move=>dayName(move.day)+' · '+(move.phase==='open'?'开盘':'14:00')
      const history=breach=>demoA(route,breach,13).moves.slice(10,13)
      const update=(patch,focus='',answer=false)=>(answer?change.answer:change)(
        {demos:s.demos.map((item,i)=>i===route?{...item,...patch}:item)},focus)
      const routePick=selectOne('换一种示范走势',[0,1],route,route=>change({route,demoReceipt:-1}),n=>routes[n])
      const back=action('audit-back','回自己的账',()=>change({view:'money',demoReceipt:-1},'查看哪天的账'))
      /** @param {HTMLElement} book */
      function addReceiptButtons(book) {
        const columns=book.querySelector('.grad-book-pair')?.children
        labels.forEach((label,index)=>{
          const control=action(receiptKeys[index],'看看第 6 天下单的结果',()=>change({demoReceipt:index},'demo-close-receipt'))
          control.setAttribute('aria-label','看看第 6 天下单的结果，'+label)
          columns?.[index]?.append(control)
        })
        return book
      }
      if (looking>=0) {
        const receipts=history(looking===1).map(move=>{
          const receipt=move.receipts.find(item=>item.kind==='sell')
          const fields=receipt&&record.shown?[field('卖出限价',yuan(receipt.limit)),field('费用',yuan(receipt.fees)),
            ...(receipt.filled?[field('成交价',yuan(receipt.price)),field('净到账',yuan(receipt.net))]:[])]:[]
          return graduationReceipt({title:eyeName(move),status:receipt?(receipt.filled?'成交':'没卖掉'):'没挂卖单',
            fields,note:receipt?(receipt.filled?undefined:receipt.reason):'没有提交卖单。'})
        })
        return {items:[...receipts,action('demo-close-receipt','回去比较这两笔',()=>change({demoReceipt:-1},receiptKeys[looking]),true)],
          result:labels[looking]+' · 第 6 天开盘、14:00 和第 7 天开盘。'}
      }
      if (record.shown) {
        const followed=auditA(demoA(route,false),10).value
        const broken=auditA(demoA(route,true),10).value
        const items=[addReceiptButtons(graduationBook({title:routes[route]+' · 第 10 天',
          left:{label:labels[0],fields:[field('净值',yuan(followed))]},
          right:{label:labels[1],fields:[field('净值',yuan(broken))]}})),routePick,
          action('demo-cover','先把赚了多少、亏了多少藏起来',()=>update({shown:false,answer:-1},'哪一笔照着计划做了'))]
        if (s.demos.every(item=>item.shown||item.seen)&&s.executed&&!s.done) items.push(action('audit-finish','两本账都看完了，核对结果',()=>{
          const pending=run.moves.find(pendingA)
          if (!ctx.demo&&pending) return change({view:'execute',day:pending.day,eye:pending.time%2,patching:true,
            fact:'',supplementReason:'',error:''},pending.reason?'audit-fact':'audit-reason')
          if (!ctx.demo&&!markAudit(run)) return change({error:'当时的事实还没补齐。'},'audit-back')
          change({done:true},'换一种示范走势')
        },true))
        else items.push(back)
        const stats=statsA(run)
        return {items,result:s.done?'两本账都核对好了。'+(stats.total?'模拟决定 '+stats.total+' 次，照做 '+stats.followed+' 次。':'还没有可计的决定。'):
          s.error||'没挂卖单的账户和按计划挂了卖单的账户相差 '+signed(broken-followed)+'。有没有照做，要看当时下了什么单。'}
      }
      const summary=breach=>history(breach).map(move=>{
        const receipt=move.receipts.find(item=>item.kind==='sell')
        return field(eyeName(move),receipt?(receipt.filled?'挂了卖单，卖掉了':'挂了卖单，还没卖掉'):'没有提交卖单')
      })
      const book=addReceiptButtons(graduationBook({title:routes[route]+' · 先看有没有照做',
        left:{label:labels[0],fields:summary(false)},right:{label:labels[1],fields:summary(true)}}))
      const answer=selectOne('哪一笔照着计划做了',[-1,0,1],record.answer,index=>{
        if (index<0) update({answer:-1},'哪一笔照着计划做了')
        else update({answer:index},'哪一笔照着计划做了',true)
      },index=>index<0?'选哪一笔照着计划做了':index===0?'按约定挂了卖单的那笔':'继续拿着的那笔')
      const items=[book,routePick,answer,correct?
        action('demo-show','现在看看两个账户的盈亏',()=>update({shown:true,seen:true},'换一种示范走势'),true):back]
      const judgment=record.answer<0?undefined:judged(correct,'一共挂了三次卖单。第 6 天开盘时价格不合适，下午没人买。到了第 7 天开盘才卖掉。',
        '约好订单取消就挂卖单。没挂单的才是破例。选「按约定挂了卖单的那笔」。','哪一笔照着计划做了')
      return {items,result:'你写的是订单取消就挂卖单，没卖掉就等下次看盘再挂。哪一笔照着计划做了？',judgment}
    }

    if (view==='execute') {
      const move=facts.entries[eye]
      const sheet=move?run.versions[move.version-1]?.sheet:undefined
      const receipts=move?.receipts.filter(item=>!item.filled)??[]
      const original=move?.expected.kind==='sell'?sheet?.lines[4]:sheet?.lines[3]
      const fields=move?[field('原话',original??orderText(move.expected)),field('实际签下',orderText(move.order))]:[]
      if (move?.limitUnknown) fields.push(field('承受额','旧单未记，只保留当时的动作判断。'))
      if (move?.riskQuote?.excess) fields.push(field('全亏了会损失多少，最多能承受多少',yuan(move.riskQuote.total)+' ／ '+yuan(move.riskQuote.limit)))
      if (s.reason) fields.push(...receipts.map(item=>field('未成交',item.reason)))
      const ledger=graduationBook({title:title+' · 核对当时有没有照做',fields,note:move?.fact||undefined})
      if (move&&s.patching&&pendingA(move)&&!ctx.demo) {
        const form=el('form','lab-entry')
        const reasons=['','原条件到了','还没到','钱或股不够','临时改意']
        if (!move.reason) {
          const select=selectOne('audit-reason',reasons,s.supplementReason,supplementReason=>{
            s.supplementReason=supplementReason
            state.sample={...s}
            save()
          },reason=>reason||'选当时理由')
          select.setAttribute('aria-label','选当时理由')
          form.append(select)
        }
        if (!move.fact) {
          const input=el('input','widget-number-input')
          input.type='text'
          input.value=s.fact
          input.dataset.focus='audit-fact'
          input.placeholder='当时查到的一条事实'
          input.setAttribute('aria-label','补当时查到的一条事实')
          input.oninput=()=>{s.fact=input.value;state.sample={...s};save()}
          form.append(input)
        }
        const submit=el('button','button-secondary','只补当时证据')
        submit.type='submit'
        form.append(submit)
        form.onsubmit=event=>{
          event.preventDefault()
          const error=supplement(run,move.time,s.supplementReason,s.fact)
          change.answer({error,patching:!!error},error?(move.reason?'audit-fact':'audit-reason'):'换到同一天的另一次看盘')
        }
        return {items:[ledger,form,action('audit-cancel','回到这次看的记录',()=>change({patching:false,error:''},'audit-supplement'))],
          result:'只补当时已经知道的事实和理由，原话和提交动作留在原处。',judgment:s.error?unanswered(s.error):undefined}
      }
      const items=[ledger,dateSelect(),selectOne('换到同一天的另一次看盘',[0,1],eye,eye=>change({eye,reason:false}),i=>dayParts[i]),
        action('audit-money','回去看现金和股票',()=>change({view:'money',reason:false},'查看哪天的账'))]
      if (receipts.length) items.push(action('audit-unfilled',s.reason?'收起没成交的原因':'看看为什么没成交',()=>change({reason:!s.reason})))
      if (move&&pendingA(move)&&!ctx.demo) items.push(action('audit-supplement','补当时理由',()=>change({patching:true,
        supplementReason:'',fact:'',error:''},move.reason?'audit-fact':'audit-reason'),true))
      else if (!receipts.length) items.push(action('audit-demos','看看两种示范走势的结果',()=>change({view:'demo'},'换一种示范走势'),true))
      const result=!move||!countsForExecution(run,move)?'你只是多看了一次行情，不影响照做的比例。':move.followed?
        (move.limitUnknown?'原账记为照做，无法核对上限。':'这次你照做了。')+(receipts.length?'有没有成交，要另外看成交记录。':''):
        '这次没有照做，记一次破例。'+(move.riskQuote?.excess?excessText(move.riskQuote):'')+(move.reason?'当时理由：'+move.reason+'。':'还没写你当时为什么这样做。')
      return {items,result}
    }

    const held=facts.held.flatMap((count,i)=>count?[field('还持有 '+names[i],whole(count)+(i===3?' 份':' 股')+' × '+yuan(facts.prices[i]))]:[])
    if (!s.checked) {
      const task=amount('按同一天收盘算净值','元',facts.value,'现金 + 各持有数量 × 当天的收盘价。填到分。','把余股按当日收盘价估值，再加现金。')
      const answer=labEntry(state,save,s,focusChecked(change,'查看哪天的账'),'audit-worth',[task],'核对净值')
      if (!answer.ok) return {items:[graduationBook({title,fields:[field('现金',yuan(facts.cash)),...held]}),answer.form],
        formula:task.hint,result:answer.message||'刚才的 5,100 元只是例子。这里用「'+source+'」第 10 天的实际数字。'+
          (held.length?'把手里的股票或基金按收盘价算，再加上现金。':'手里没有股票和基金，填上面这笔现金就行。'),judgment:answer.judgment}
    }
    const {matched}=facts
    const compare=reference===1?5000:reference===3?matched.value:facts.fund
    const delta=(Math.round(facts.value*100)-Math.round(compare*100))/100
    const same=matched.budget?'第一笔买入连同费用花了 '+yuan(matched.budget)+'。用同样的预算，按第一天每份 2 元的价格整手买宽基基金，能买 '+whole(matched.shares)+
      ' 份。实际花了 '+yuan(matched.cost)+'，账户里还保留现金 '+yuan(matched.cash)+'。跟买了 2,400 份宽基基金的账户相比，净值相差 '+
      signed(matched.value-facts.fund)+'。差别在于两个账户留了不同比例的现金。':'截至这天，你还没买入。用来比较的账户也把钱都留成了现金。'
    const positions=facts.held.flatMap((held,i)=>held?[{label:names[i],held,sellable:facts.available[i],unit:i===3?'份':'股'}]:[])
    const own=s.pocket?graduationHoldings({rows:positions,cash:facts.cash}):
      graduationBook({title,fields:[field('净值',yuan(facts.value)),field('比起点',signed(facts.value-5000))]})
    const book=reference===0?own:
      graduationBook({title,left:{label:source,fields:[field('这天账户值多少',yuan(facts.value))]},
        right:{label:references[reference],fields:[field('这天账户值多少',yuan(compare))]},
        note:reference===2?'第一天按 2 元买 '+whole(fundShares)+' 份，佣金 5 元，留现金 195 元。':reference===3?same:undefined})
    const items=[book,
      selectOne('查看哪天的账',days,day,day=>change({day,checked:true,eye:0,reason:false}),dayName),
      selectOne('换一个账户和自己比',[0,1,2,3],reference,reference=>change({reference,checked:true,pocket:false}),n=>references[n]),
      action('audit-execute','看看每次有没有按计划做',()=>change({view:'execute',checked:true,executed:true},'换到同一天的另一次看盘'))]
    if (reference===0) items.push(action('audit-pocket',s.pocket?'回净值':'核对现金和剩下的股票',()=>change({pocket:!s.pocket,checked:true})))
    if (s.executed) items.push(action('audit-demos','看看两种示范走势的结果',()=>change({view:'demo'},'换一种示范走势'),true))
    const result=reference===0?'净值 '+yuan(facts.value)+'，较起点 '+signed(facts.value-5000)+'。':
      '仍是'+dayName(day)+'，'+source+'比'+references[reference]+' '+signed(delta)+'。'
    return {items,result,judgment:!s.checked?judged(true,'你算的净值和账上的一致。',''):undefined}
  },s=>s.done,{locked:true})
}

/** @param {import('./graduation-math.js').Run} run */
function drawdownPoints(run) {
  let peak=5000, high=5000,low=5000,worst=0
  for (const day of days) {
    const value=auditA(run,day).value
    peak=Math.max(peak,value)
    const loss=(peak-value)/peak
    if (loss>worst) {worst=loss;high=peak;low=value}
  }
  return {high,low}
}

/** @type {import('./graduation-math.js').GraduateLab} */
function ownReview(state,save,ctx) {
  const run=ctx.run
  const initial={round:startRound(state,ctx),stage:'counts',exception:0,closing:closingStart(),...emptyEntry()}
  const stats=statsA(run)
  const points=drawdownPoints(run)
  return experiment(state,save,initial,graduationGaps[6],(s,change)=>{
    if (s.stage==='close'||!!run.certificate) return closingDraw(state,save,s,change,{
      currency:'元',guardBudget:true,isExample:ctx.demo,
      samples:[0,1,2].map(lots=>({label:lots===0?'试 0 手':'试 '+lots+' 手',amount:String(lots*1000),fee:money(lots?feeA(0,10,lots).net-lots*1000:0)})),
      diversifiedSamples:[0,5,10].map(lots=>{
        const {amount,fees}=feeA(3,2,lots)
        return {label:lots?'试宽基 '+whole(lots*100)+' 份':'试 0 份',amount:String(amount),fee:money(fees)}
      }),
      onComplete:closing=>signClosing(run,closing,db),certificate:()=>run.certificate,
      after:()=>revisit({id:'F17',part:6,label:'带回第 17 章核对'},'第 34 章第 6 节')
    })

    if (s.stage==='counts') {
      const tasks=[amount('模拟决定次数','次',stats.total,'计划要求做决定的次数，加上计划外实际出手的次数。','只是多看了一次行情，不用数进去。'),
        amount('照做次数','次',stats.followed,'按约定下了单，就算没成交，也算照做。','不能多过模拟决定次数。')]
      const answer=labEntry(state,save,s,focusChecked(change,'audit-count-next'),'audit-count',tasks,'核对次数')
      if (answer.ok) return {items:[graduationBook({fields:[field('模拟决定',stats.total+' 次'),field('照做',stats.followed+' 次')]}),
        action('audit-count-next','再看哪些时候没照做',()=>change({stage:'exceptions',...emptyEntry()},'audit-exception-next'),true)],
      result:stats.rate==null?'还没有做过需要计数的决定，算不出照做的比例。':'你照做的比例是 '+percent(stats.rate)+'。'}
      return {items:[answer.form],result:answer.message||'对照上一节的执行账，数一数计划要求你做了几次决定。计划外下的单也要算进去。只是自己多看几次行情，即使签字说继续等，也不多算一次决定。',judgment:answer.judgment}
    }
    if (s.stage==='exceptions') {
      const fields=stats.exceptions.length?[field('这次为什么没照做',stats.exceptions[s.exception])]:[field('破例记录','这一遍没有破例')]
      const items=[graduationBook({title:'看破例原因',fields})]
      if (stats.exceptions.length>1) items.push(selectOne('看看另一次为什么没照做',stats.exceptions.map((_,i)=>i),s.exception,
        exception=>change({exception}),i=>'第 '+(i+1)+' 条'))
      items.push(action('audit-exception-next','再算算从最高点跌下来，最多跌了多少',()=>change({stage:'drawdown',...emptyEntry()},'audit-drawdown-0'),true))
      return {items,result:'看当时的事实和原句，后来有盈亏也不改那天的判断。'}
    }
    const task=amount('最深收盘回撤','%',stats.drawdown,'（此前的最高净值 − 后来的较低净值）÷ 最高净值，再乘 100%。',
      '用少掉的钱除以此前最高的净值。填百分数，四舍五入到小数点后两位。')
    const answer=labEntry(state,save,s,focusChecked(change,'audit-plan'),'audit-drawdown',[task],'核对回撤')
    const fields=[field('此前最高净值',yuan(points.high)),field('后来的较低净值',yuan(points.low))]
    const exhibits=[graduationBook({title:'按每天收盘算，从高处跌得最多的一次',fields})]
    if (answer.ok) {
      exhibits.push(action('audit-plan','写下我接下来准备怎么做',()=>change({stage:'close'},'closing-needed-1'),true))
      return {items:exhibits,result:'最深收盘回撤 '+percent(stats.drawdown)+'。'+(!run.audited&&!ctx.demo?'随后还要完成第 5 节的两本账核对。':'')}
    }
    return {items:[...exhibits,answer.form],result:answer.message||'要用你自己账户收盘时的净值算。别用那天最低的股价。',formula:task.hint,judgment:answer.judgment}
  },s=>s.closing.sealed||!!run.certificate,{locked:true})
}

export const auditLab={5:auditBooks,6:ownReview}
