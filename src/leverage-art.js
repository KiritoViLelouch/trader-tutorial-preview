import {el,link} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,judged,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {amount,readAmount} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {leverageGaps} from './leverage.js'
import {longRow,newOrder,marginPath,interestCost,cover,shortPer,openShort,shortBalance,fundPage} from './leverage-math.js'
import {leverageCompare,leverageGate,leverageMaintain,leverageShort,leverageMargin,leverageReset} from './leverage-visuals.js'

const modes=[1,2,3]
const note=text=>el('p','note',text)
const dollars=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)
const percent=n=>signed(n)+'%'
const pressure=m=>m===3?'起初买了三倍的股票（只试风险）':m===2?'起初买了两倍的股票':'不借钱'
const outcome=n=>n<0?'就算把自己的钱全用来还债，你还欠 '+dollars(-n)+'。':n===0?'自己的钱刚好全用来还债。':'自己的钱还剩 '+dollars(n)+'。'

/** @type {import('./story.js').Lab} */
function widerPosition(state,save) {
  const initial={price:30,selected:0,stepped:false}
  return experiment(state,save,initial,leverageGaps[1],(s,change)=>{
    const rows=modes.map(m=>longRow(m,s.price))
    const item=rows.find(row=>row.m===s.selected)
    const items=[leverageCompare({price:s.price,rows:rows.map(row=>({...row,multiple:row.m,market:row.value})),
      selected:s.selected||undefined,onPick:selected=>change({selected:selected===s.selected?0:selected})})]
    if (s.price>19) items.push(action('step','让股价跌 1 美元',()=>change({price:s.price-1,stepped:true}),true))
    if (s.stepped) items.push(switches('选择股价直接涨跌到多少',[27,20,33,19],s.price,price=>change({price}),n=>'让股价变成 '+n+' 美元'))
    const formula=item?'手里的股票值 '+dollars(item.value)+' ，减掉欠券商的 '+dollars(item.debt)+' ＝ '+dollars(item.equity)+'。'+
      (item.current==null?'':'现在股票价值是自己剩下的钱的 '+money(item.current)+' 倍。'):
      '让股价跌 1 美元，100、200、300 股分别少 100、200、300 美元。买到三倍的例子只用来看看风险。'
    const result=item?pressure(item.m)+'，'+outcome(item.equity)+(item.current==null?'':item.change===0?'自己的钱和刚开始一样多。':'和刚开始相比，自己的钱变了 '+signed(item.change)+' 美元。'):
      '每股 '+dollars(s.price)+'。'+rows.map(row=>pressure(row.m)+' '+outcome(row.equity)).join('')
    return {items,formula,result,movement:item?.change}
  },s=>s.stepped)
}

const orderModes=/** @type {const} */ (['cash','loan','old'])
const charges=[1800,3000,6000,9000]
const transition='新规则从 2026-06-04 生效，券商可以过渡到 2027-10-20。旧规则要求被认定为典型日内交易者的人保有 25,000 美元。新规则改为查当天交易时的资金要求，不再用这个身份和金额。先确认券商已经用哪一套。'

/** @type {import('./story.js').Lab} */
function openAccount(state,save) {
  const initial={mode:0,cost:1800,cash:1900,notice:false,old:false,checked:false}
  return experiment(state,save,initial,leverageGaps[2],(s,change)=>{
    if (s.notice) {
      const items=[leverageGate({mode:'notice',cash:s.cash,note:s.old?transition:'打开券商的通知，看看它什么时候改用新规则。'}),
        action('old-screenshot','看旧规则里的 25,000 美元',()=>change({old:true})),
        action('back','回到这张买股票的单子',()=>change({notice:false},'notice'))]
      if (s.old) items.push(link('learn/U4/3','回看美股日内交易规则怎么换','review-link'))
      return {items,result:s.old?'旧截图管的是日内交易。从空账户开始买这笔股票，要另外查这张单子的条件。':'先确认券商什么时候开始用新的日内交易规则。'}
    }
    const mode=orderModes[s.mode]
    const original=newOrder(s.cost,mode==='old'?1900:s.cash,mode)
    const amount=original.required
    const items=[leverageGate({mode:mode==='loan'?'borrow':mode,cash:mode==='old'?1900:s.cash,cost:mode==='old'?undefined:s.cost,
      required:amount,shortfall:original.gap,remaining:mode==='cash'?original.rest:undefined,note:mode==='old'?'账户里原来有 2,100 美元是自己的。后来股票跌了。':undefined}),
      switches('选择要试哪种买法',[0,1,2],s.mode,mode=>change({mode,checked:s.checked||mode===1}),i=>['全部用自己的钱付','向券商借一部分','看已经买了以后，股价跌了怎么办'][i])]
    if (mode!=='old') items.push(selectOne('选择这张单子要买多少钱',charges,s.cost,cost=>change({cost}),n=>dollars(n)),
      switches('选择账户里已经到账的钱',[1900,3000],s.cash,cash=>change({cash}),n=>'在账户里放 '+dollars(n)))
    else items.push(action('switch-stock','卖掉这只，再用借款买另一只',()=>change({mode:1,cost:3000,cash:1900,checked:true})))
    items.push(action('notice','看券商关于更换规则的通知',()=>change({notice:true},'old-screenshot')))
    if (mode==='old') return {items,formula:'这一条查的是新单子。旧股票跌了，要另外查还能不能继续拿着。卖掉再买，就要查新单子的要求。',
      result:'股价跌了以后，自己的钱还剩 1,900 美元。要查券商要求你留多少钱。欠钱或欠股票时，取钱以后还得满足这个要求。'}
    if (mode==='cash') return {items,result:original.allowed?'用自己的钱付了 '+dollars(s.cost)+'。账户里自己的现金还剩 '+dollars(original.rest)+'。加上刚买的股票，账户里自己的钱仍是 '+dollars(s.cash)+'。':
      '现金还差 '+dollars(original.gap)+'，这张单子没买成。你的现金仍是 '+dollars(s.cash)+'。'}
    const full=newOrder(s.cost,s.cash,'cash')
    return {items,formula:full.allowed?'自己付全款够了，还剩 '+dollars(full.rest)+'。':
      '如果全部用自己的钱付，还差 '+dollars(full.gap)+'。要借钱，账户里自己的钱至少要有 '+dollars(original.required)+'。',
      result:original.allowed?'自己的钱够申请这笔借款了。还要看券商的其他条件。':
        '要借钱，自己的钱还差 '+dollars(original.gap)+'。所以这次借不到。'}
  },s=>s.checked)
}

const notices=[
  '券商可以提高借钱以后账户要留的钱。',
  '券商可以先卖掉你账户里的股票，再通知你。',
  '券商可能马上卖，也可能自己决定卖哪只。',
  '卖掉股票以后也可能还欠钱。比如你借了 600 美元，股票跌得太快，只卖回 450 美元。还没算利息，你就已经差 150 美元。'
]
const paths=['试券商要求留 25% 的走势','把券商要求改成 30%，重走同一段涨跌','看跌到 27 美元就涨回去的走势']
const startRun=()=>({day:0,sold:/** @type {number[]} */ ([]),pick:-1,missing:false})
const checkRun=(branch,run)=>marginPath(branch,run.day,run.sold)
const finished=(branch,run)=>{
  const data=checkRun(branch,run)
  return data.last&&!data.pending.length
}

/** @type {import('./story.js').Lab} */
function maintain(state,save) {
  const initial={branch:0,runs:[startRun(),startRun(),startRun()],selected:0,view:0,notice:0}
  const progress=note('')
  progress.setAttribute('role','status')
  progress.setAttribute('aria-atomic','true')
  const shortPaths=['要求留 25% 的走势','要求留 30% 的走势','跌到 27 美元就涨回去的走势']
  /** @param {{runs: ReturnType<typeof startRun>[]}} sample */
  const checked=sample=>paths.map((_,branch)=>finished(branch,sample.runs[branch]))
  function updateProgress() {
    const sample=/** @type {typeof initial} */ (state.sample??initial)
    const completed=checked(sample)
    const nextBranch=completed.indexOf(false)
    const count=completed.filter(Boolean).length
    const statuses=shortPaths.map((label,branch)=>{
      const current=branch===sample.branch
      if (completed[branch]) return current?'已经看完'+label+'，现在还在这一路。':'已经看完'+label+'。'
      return current?'正在看'+label+'。':'还没看'+label+'。'
    })
    let next='三种走势都看完了，可以继续做练习。'
    if (nextBranch>=0) {
      const branch=sample.branch
      const run=sample.runs[branch]
      const resume=(state.filling?'切回模拟图，':'')+(sample.view?'回去看股价一天一天变，':'')
      if (completed[branch]) next=resume+'接着走「'+paths[nextBranch]+'」。'
      else if (checkRun(branch,run).pending.length) next=resume+(run.pick===1?'先打开券商卖出成交的记录。':'先选券商要不要卖掉股票。')
      else next=resume+'看下一天的股价。'
    }
    const text='三种走势里看完了 '+count+' 种。'+statuses.join('')+next
    // 提示紧贴报价和按钮。切到补空或选看时移到页签下，仍能接着走。
    if (state.filling||sample.view) lab.firstElementChild?.after(progress)
    else lab.querySelector('.leverage-maintain')?.append(progress)
    if (progress.textContent!==text) progress.textContent=text
  }
  const lab=experiment(state,()=>{ updateProgress(); save() },initial,leverageGaps[3],(s,change)=>{
    const run=s.runs[s.branch]
    const data=checkRun(s.branch,run)
    const pending=data.pending[0]
    const selected=pending??(s.selected||data.rows.find(r=>!r.sold&&r.equity===r.required)?.m)
    const picked=data.rows.find(r=>r.m===selected)
    const edit=(patch,focus='')=>change({runs:s.runs.map((item,i)=>i===s.branch?{...item,...patch}:item)},focus)
    const back=action('back','回去看股价一天一天变',()=>change({view:0},'next'))
    if (s.view===1) return {items:[leverageGate({mode:'notice',cash:0,heading:'券商能怎么做，第 '+(s.notice+1)+' / 4',note:notices[s.notice]}),
      action('notice-next','看券商说明的下一条',()=>change({notice:(s.notice+1)%notices.length})),back],
      result:'这里说的是券商有权做什么。股票卖没卖掉，要看成交记录。'}
    if (s.view===2) {
      const interest=interestCost()
      const row=longRow(2,20,25,interest)
      return {items:[leverageMaintain({price:20,rate:25,rows:[{...row,multiple:row.m,shortfall:row.gap}]}),back],
        formula:'这个例子只算 10 天利息，用的是 6% 的年利率。3,000 美元 × 6% × 10 ÷ 360 ＝ '+dollars(interest)+'。这是另一个模拟账户。',
        result:'加上利息，一共欠券商 '+dollars(row.debt)+'。'+outcome(row.equity)+'券商要求至少留 25%，还差 '+dollars(row.gap)+'。'}
    }
    const items=[leverageMaintain({price:data.price,rate:data.rate,timeline:data.prices,pending:data.pending,
      rows:data.rows.map(row=>({...row,multiple:row.m,shortfall:row.gap})),selected,
      onPick:selected=>change({selected:selected===s.selected?0:selected})})]
    const completed=checked(s)
    const nextBranch=completed.indexOf(false)
    const open=paths.map((_,i)=>i).filter(i=>completed[i]||i===s.branch)
    if (open.length>1&&pending==null) items.push(switches('选择要看的涨跌走势',open,s.branch,branch=>change({branch,selected:0}),i=>paths[i]))
    if (pending!=null) {
      items.push(switches('第一次低于要求时，要继续拿还是卖掉？',[0,1],run.pick,pick=>change.answer({runs:s.runs.map((r,i)=>i===s.branch?
        {...run,pick,missing:false}:r)},pick===1?'receipt':'第一次低于要求时，要继续拿还是卖掉？0'),i=>i?'模拟券商卖出':'继续拿着股票'))
      if (run.pick===1) items.push(action('receipt','打开券商卖出成交的记录',()=>{
        edit({sold:[...run.sold,pending],pick:-1,missing:false},'next')
      },true))
      if (run.pick===1&&!run.missing) items.push(action('missing','看还没收到成交记录时怎么办',()=>edit({missing:true})))
    } else if (!data.last) items.push(action('next','看下一天的股价',()=>edit({day:run.day+1,pick:-1,missing:false}),true))
    else if (nextBranch>=0) items.push(action('next',paths[nextBranch],()=>change({branch:nextBranch,selected:0},'next'),true))
    items.push(action('notice','看券商可以怎么做',()=>change({view:1,notice:0},'notice-next')))
    if (data.last&&!data.pending.length) items.push(action('interest','看加上借款利息会怎样',()=>change({view:2},'back')))
    const summary=data.rows.map(row=>pressure(row.m)+' '+(row.sold?'卖掉以后只剩现金 '+dollars(row.cash)+'。':outcome(row.equity))).join('')
    const formula=picked?.sold?'成交记录写的是每股 '+dollars(picked.sale)+' 卖出，股票一股也没剩。':
      picked?.m===1?'没有借钱，这 100 股的价值就是自己的钱，一共 '+dollars(picked.equity)+'。':
      picked?'自己的钱有 '+dollars(picked.equity)+'，券商要求留 '+dollars(picked.required)+'，还差 '+dollars(picked.gap)+'。':undefined
    const result=run.missing?'还没收到成交的记录。股票和欠款都先留在账上。':
      pending!=null?pressure(pending)+'的账户第一次低于券商要求的 '+data.rate+'%。':summary
    const judgment=run.pick<0?undefined:judged(run.pick===1,'这种模拟情况需要卖。要等成交记录才能知道卖没卖掉。','账户里自己的钱已经少于券商的要求。请先改选模拟卖出。',
      '第一次低于要求时，要继续拿还是卖掉？'+run.pick)
    return {items,result,formula,judgment}
  },s=>checked(s).every(Boolean))
  updateProgress()
  return lab
}

const quotes=[30,40,100,200,0]
const coverLabels=['看股价跌到 30 美元','看股价回到 40 美元','看股价涨到 100 美元','看股价再涨一倍到 200 美元','只算股价跌到 0 美元时最多能赚多少']
const tomorrow=[30,70]
const coverOutcome=(amount,projected=false)=>amount===0?'刚好回本':
  (amount>0?'赚':'亏')+(projected?' ':'了 ')+dollars(Math.abs(amount))

/** @type {import('./story.js').Lab} */
function borrowedShares(state,save) {
  const initial={quote:40,recall:false,renewed:false,tail:-1,settled:false,paid:0,fee:0,closed:false}
  return experiment(state,save,initial,leverageGaps[4],(s,change)=>{
    const current=s.recall?(s.tail<0?50:tomorrow[s.tail]):s.quote
    // 旧试算可能曾把理论零价记作成交。保留练习记录，重看时不凭这笔勾销欠股。
    const theory=current===0
    const settled=!theory&&s.settled&&s.paid>0
    const until=settled?cover(s.paid,s.fee):cover(current)
    const items=[leverageShort({price:current,shares:until.shares,cost:theory?undefined:until.cost,proceeds:until.proceeds,
      gross:settled?until.gross:undefined,fee:settled?until.fee:undefined,net:settled?until.net:undefined,returned:settled})]
    if (!s.recall) {
      items.push(switches('选择买回来时的股价',quotes,s.quote,quote=>change({quote,settled:false}),n=>coverLabels[quotes.indexOf(n)]))
      if (!theory&&!settled) items.push(action('return','按这个价格买回来，把股票还掉',()=>change({settled:true,paid:current,fee:0,closed:true}),true))
      items.push(action('recall','看出借人第二天要求还股',()=>change({recall:true,renewed:false,tail:-1,settled:false},'replace')))
    } else if (!s.settled) {
      if (!s.renewed) {
        items.push(action('replace','另找一家借同样的股票',()=>change({renewed:true},'选择另借到股票后的报价0')),
          action('forced','没借到，按成交记录买回来还',()=>change({settled:true,paid:50,fee:2,closed:true}),true))
      } else {
        items.push(switches('选择另借到股票后的报价',[0,1],s.tail,tail=>change({tail}),n=>'看第二天的报价'+(n?'二':'一')))
        if (s.tail>=0) items.push(action('return','按第二天的价格买回来还',()=>change({settled:true,paid:current,fee:4,closed:true}),true))
      }
    } else if (!s.renewed) items.push(switches('股票已经还清，选择接下来要看的价格',[0,1],s.tail,tail=>change({tail}),n=>'看后来的报价'+(n?'二':'一')))
    if (s.recall) items.push(action('restart',s.settled?'重做出借人要求还股的练习':'回去试不同买回价',()=>change({
      recall:s.settled,renewed:false,tail:-1,settled:false
    },s.settled?'replace':'选择买回来时的股价0')))
    items.push(more('借来的股票分红了，该怎么办？','借来的股票分红时，你通常要给出借人补同一笔钱。这个例子没有发分红。借股费也会变。假设借 100 股，头两天每天每股收 1 美分，两天共 2 美元。第三天涨到每股 3 美分，这一天就要 3 美元。你要付多少，要看借股合同。'))
    if (theory) return {items,formula:'你用每股 40 美元卖掉 10 股，收到 '+dollars(until.proceeds)+'。算最多能赚多少时，最低的买回成本按零算。',
      result:'还没算借股费，最多能赚 '+dollars(until.gross)+'。能不能买到要另查。还没看到成交记录，账上仍欠 10 股。'}
    if (!settled) return {items,formula:'你还欠出借人 10 股。现在买回来要花 '+dollars(until.cost)+'，当时卖出去收到了 400 美元。',
      result:(s.recall&&!s.renewed?'当天股价是 50 美元，出借人要求你归还股票。':s.recall&&s.tail<0?'另找一家借同样的股票，仍欠 10 股。':'报价 '+dollars(current)+'。')+
        '先不算借股费，现在买回来会'+coverOutcome(until.gross,true)+'。股价再涨，买回更贵，亏损没有固定上限。'}
    return {items,movement:until.net,formula:'按每股 '+dollars(until.price)+' 买回 10 股。先不算借股费，这笔'+coverOutcome(until.gross)+'。借股费是 '+dollars(until.fee)+'。',
      result:'借来的股票已经还清。把借股费也算上，这笔'+coverOutcome(until.net)+'。'+
        (s.recall?'这次打开的股价是 '+dollars(current)+'。当初卖股票收到的钱已经拿去买回股票了。':'')}
  },s=>s.closed)
}

const accountOpen=['刚开始时账户里总共要放多少钱？','留下卖股票的钱后，自己还要放多少钱？']
const openingTask=(value,i)=>amount(accountOpen[i],'美元',value,i?'用总额减去已经留在账户的卖款，算到美分。':'把卖出去收的钱乘 150%，算到美分。',
  i?'这里问自己另放多少钱，所以要先减去已经留在账户的卖款。':'账户里要放的总额里，已经包括卖股票收来的钱。')

/** @type {import('./story.js').Lab} */
function shortMargin(state,save) {
  const initial={stage:0,price:60,check:10,answer:-1,returned:false,missing:false,done:false,...emptyEntry()}
  return experiment(state,save,initial,leverageGaps[5],(s,change)=>{
    const move=(patch,focus='')=>change({...emptyEntry(),...patch},focus)
    if (s.stage<2) {
      const data=openShort()
      const task=labEntry(state,save,s,change,'short-open',[
        openingTask(s.stage?data.extra:data.total,s.stage)
      ],'检查这个金额')
      const items=[leverageMargin({mode:'open',price:50,shares:100,proceeds:s.stage?data.proceeds:undefined,
        required:s.stage||task.ok?data.total:undefined,deposit:s.stage&&task.ok?data.extra:undefined})]
      if (!task.ok) items.push(task.form)
      else items.push(action('next',s.stage?'把股价涨到每股 60 美元，算账户还差多少':'接着算自己还要放多少钱',
        ()=>move({stage:s.stage+1},s.stage?'选择现在的股价0':'short-open-0'),true))
      const result=s.stage===0?'开始时每股 50 美元，你借了 100 股来卖。先乘 150%，算账户里总共要放多少钱。':
        task.ok?'账户总共要放 '+dollars(data.total)+'。卖股票收的钱已经留了 '+dollars(data.proceeds)+'，你还得放自己的 '+dollars(data.extra)+'。':
          '卖股票收到的钱已经留在账户里。再算你自己还要放多少钱。'
      return {items,judgment:task.judgment,result:task.message||result}
    }
    if (s.stage===3) {
      const per=shortPer(s.check)
      const correct=per.per===per.base?0:1
      const items=[leverageMargin({mode:'perShare',price:s.check,fixed:per.base,rate:per.proportional,
        required:s.answer===correct?per.per:undefined}),
        switches('选择现在每股多少美元',[10,5,4,2],s.check,check=>move({check,answer:-1}),n=>'每股 '+dollars(n)),
        switches('选择两个金额中较大的',[0,1],s.answer,answer=>change.answer({answer,done:s.done||answer===correct}),
          i=>i?'用按股价算的金额':'用固定的金额'),
        action('back','回到整个账户要留多少钱',()=>move({stage:2},'per'))]
      return {items,formula:s.check>=5?'股价至少是 5 美元，就比一比 5 美元和现在股价的 30%，哪个金额更大。':'股价低于 5 美元，就比一比 2.50 美元和现在的股价，哪个金额更大。',
        judgment:s.answer<0?undefined:judged(s.answer===correct,'对了，两个数里这个金额更大。','你选了较小的数。把它们都换成每股多少钱，再选较大的。','选择两个金额中较大的'+s.answer),
        result:s.answer===correct?'按这个股价，每股要留 '+dollars(per.per)+'。这里只用较大的那个数。':'这是两种算法算出每股要留的钱。请选较大的金额。'}
    }
    const snapshot=shortBalance(s.price)
    const items=[leverageMargin({mode:'maintain',price:s.price,shares:s.returned?0:snapshot.shares,equity:snapshot.equity,
      required:s.returned?undefined:snapshot.required,shortfall:s.returned?undefined:snapshot.gap,returned:s.returned,missing:s.missing})]
    if (!s.returned) {
      items.push(switches('选择现在的股价',[60,40],s.price,price=>move({price,missing:false}),n=>'每股 '+dollars(n)))
      if (snapshot.gap>0) items.push(switches('选择有没有收到买回股票的成交记录',[0,1],s.missing?0:-1,
        status=>change({missing:status===0,returned:status===1}),i=>i?'打开券商买回股票的成交记录':'看还没收到买回记录时怎么办'))
    } else items.push(action('restore','回到股票还没买回来时',()=>change({returned:false,missing:false},'选择现在的股价0')))
    items.push(action('per','算算每股要留多少钱',()=>move({stage:3,answer:-1},'选择现在每股多少美元0')))
    const formula=s.returned?'成交记录写着，券商按当时的价格买回了 100 股。股票已经还清。':
      '把账户里的 7,500 美元减去现在买回这些股票的钱， '+dollars(snapshot.value)+'，就是现在还剩的自己的钱。'
    return {items,formula,result:outcome(snapshot.equity)+(s.returned?'现在已经还清了借来的股票。':s.missing?
      '还没收到买回股票的成交记录，账上先留着欠的 100 股。':'券商要求至少留 '+dollars(snapshot.required)+'，还差 '+dollars(snapshot.gap)+'。')}
  },s=>s.done||s.stage===2)
}

const markets=['试试指数跌了又涨回去','试试指数连续涨两天','试试指数两天都没动']
/** @type {import('./story.js').Lab} */
function dailyFund(state,save) {
  const initial={branch:0,m:2,stage:0,carry:0,wrong:false,finished:false,...emptyEntry()}
  return experiment(state,save,initial,leverageGaps[6],(s,change)=>{
    const day=/** @type {1|2} */ (s.stage===0?1:2)
    const data=fundPage(s.branch,s.m,day)
    const first=fundPage(s.branch,s.m,1)
    const carry=amount('填第一天结束时剩下的钱','美元',data.start,'填第一天结束时基金值多少钱。','第二天从第一天结束时的钱接着算。')
    const task=s.stage===1?labEntry(state,save,s,change,'fund-carry',[carry],'检查第二天从多少钱开始'):null
    const items=[leverageReset({page:day,start:s.stage===1?undefined:s.stage===2?s.carry:data.start,
      indexFrom:data.from,indexTo:data.to,rate:data.rate,multiplier:s.m,end:s.stage===1?undefined:data.end,
      wrong:s.stage===2&&s.wrong?data.wrong:undefined})]
    const restart=patch=>change({...emptyEntry(),...patch,stage:0,carry:0,wrong:false},'next')
    if (s.stage===0) items.push(action('next','翻到第二天的记录',()=>change({...emptyEntry(),stage:1},'fund-carry-0'),true))
    if (s.stage===1) {
      items.push(note('第一天结束时，基金值 '+dollars(first.end)+'。把这笔钱填到第二天开始的那一格。'))
      if (!task.ok) items.push(task.form)
      else items.push(action('next','用填好的金额算第二天结束时剩多少钱',()=>change({
        stage:2,carry:readAmount(s.values[0]),finished:true
      },'wrong'),true))
    }
    if (s.stage===2) {
      items.push(action('wrong',s.wrong?'收起把两天合在一起算的结果':'看看把两天合起来乘倍数会怎样',()=>change({wrong:!s.wrong})),
        switches('选择接下来试哪段指数涨跌',[0,1,2],s.branch,branch=>restart({branch,finished:true}),i=>markets[i]))
    }
    if (s.finished&&s.stage===0) items.push(switches('选择接下来试哪段指数涨跌',[0,1,2],s.branch,branch=>restart({branch}),i=>markets[i]))
    items.push(switches('选择要算的基金',[2,-1],s.m,m=>restart({m}),
      n=>n===2?'每天涨跌幅是指数两倍的基金':'每天涨跌幅和指数相反的基金'))
    const formula=data.rate===0?'指数这天没动，所以基金一天结束时和开始时一样多。':'今天指数的涨跌幅是 '+percent(data.indexRate)+'，基金的涨跌幅是 '+percent(data.rate)+'。'+(s.stage!==1?
      dollars(s.stage===2?s.carry:data.start)+' ×（1 '+(data.rate<0?'− ':'＋ ')+money(Math.abs(data.rate),2)+'%）＝ '+dollars(data.end)+'。':'')
    const result=s.stage===1?task.message||(task.ok?'第二天开始的钱填对了。现在可以算这天结束时还剩多少。':'先把第一天结束时剩的钱填进这一页。'):
      '第 '+day+' 天最后剩 '+dollars(data.end)+'。'+(s.wrong?
        data.wrong===data.end?'这次两种算法碰巧得到同一个数。':'要是把两天合起来乘倍数，会算出 '+dollars(data.wrong)+'。这只基金按每天的涨跌算，第二天从第一天剩下的钱接着算。':'')
    return {items,formula,result,judgment:task?.judgment}
  },s=>s.finished)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const leverageLab={1:widerPosition,2:openAccount,3:maintain,4:borrowedShares,5:shortMargin,6:dailyFund}
