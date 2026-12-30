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
const pressure=m=>m===3?'三倍压力试算':m===2?'两倍':'不借钱'
const outcome=n=>n<0?'自己的钱用完后还欠 '+dollars(-n)+'。':n===0?'自己的钱全用来还债。':'自己的钱还剩 '+dollars(n)+'。'

/** @type {import('./story.js').Lab} */
function widerPosition(state,save) {
  const initial={price:30,selected:0,stepped:false}
  return experiment(state,save,initial,leverageGaps[1],(s,change)=>{
    const rows=modes.map(m=>longRow(m,s.price))
    const item=rows.find(row=>row.m===s.selected)
    const items=[leverageCompare({price:s.price,rows:rows.map(row=>({...row,multiple:row.m,market:row.value})),
      selected:s.selected||undefined,onPick:selected=>change({selected:selected===s.selected?0:selected})})]
    if (s.price>19) items.push(action('step','每股少 1 美元',()=>change({price:s.price-1,stepped:true}),true))
    if (s.stepped) items.push(switches('直接换到哪一价',[27,20,33,19],s.price,price=>change({price}),n=>'到 '+n))
    const formula=item?'持仓值 '+dollars(item.value)+' − 欠款 '+dollars(item.debt)+' ＝ '+dollars(item.equity)+'。'+
      (item.current==null?'':'现在市值是净值的 '+money(item.current)+' 倍。'):
      '每股少 1 美元，100、200、300 股分别少 100、200、300 美元。三倍只作压力试算。'
    const result=item?pressure(item.m)+'，'+outcome(item.equity)+(item.current==null?'':item.change===0?'和起初一样多。':'比起初变动 '+signed(item.change)+' 美元。'):
      '每股 '+dollars(s.price)+'。'+rows.map(row=>pressure(row.m)+' '+outcome(row.equity)).join('')
    return {items,formula,result,movement:item?.change}
  },s=>s.stepped)
}

const orderModes=/** @type {const} */ (['cash','loan','old'])
const charges=[1800,3000,6000,9000]
const transition='2026-06-04 生效，可过渡至 2027-10-20。旧制的 25,000 美元针对已认定的典型日内交易者。新制取消该身份和对应门槛，改查盘中要求。先查券商是否切换。'

/** @type {import('./story.js').Lab} */
function openAccount(state,save) {
  const initial={mode:0,cost:1800,cash:1900,notice:false,old:false,checked:false}
  return experiment(state,save,initial,leverageGaps[2],(s,change)=>{
    if (s.notice) {
      const items=[leverageGate({mode:'notice',cash:s.cash,note:s.old?transition:'按券商通知核对切换时间，不把旧截图当今天的统一要求。'}),
        action('old-screenshot','旧截图 25,000',()=>change({old:true})),
        action('back','回到购买单',()=>change({notice:false},'notice'))]
      if (s.old) items.push(link('learn/U4/3','回看美股日内规则过渡','review-link'))
      return {items,result:s.old?'旧截图是日内交易管理的一条规定。这节的空户新买仍按这笔单的实际条件查。':'先查券商用的是哪套盘中规则。'}
    }
    const mode=orderModes[s.mode]
    const original=newOrder(s.cost,mode==='old'?1900:s.cash,mode)
    const amount=original.required
    const items=[leverageGate({mode:mode==='loan'?'borrow':mode,cash:mode==='old'?1900:s.cash,cost:mode==='old'?undefined:s.cost,
      required:amount,shortfall:original.gap,remaining:mode==='cash'?original.rest:undefined,note:mode==='old'?'原净值 2,100 美元，随后股票下跌。':undefined}),
      switches('查哪种情形',[0,1,2],s.mode,mode=>change({mode,checked:s.checked||mode===1}),i=>['全额现金','要借一部分','原来够，只因下跌变少'][i])]
    if (mode!=='old') items.push(selectOne('换一张购买单',charges,s.cost,cost=>change({cost}),n=>dollars(n)),
      switches('目前已到账现金',[1900,3000],s.cash,cash=>change({cash}),n=>'现金 '+dollars(n)))
    else items.push(action('switch-stock','卖掉再换另一只',()=>change({mode:1,cost:3000,cash:1900,checked:true})))
    items.push(action('notice','抽一张券商过渡通知',()=>change({notice:true},'old-screenshot')))
    if (mode==='old') return {items,formula:'没有新交易或承诺，不单因这一条补款或卖出。卖掉再买是新承诺。',
      result:'下跌后自己的钱还剩 1,900 美元。仍要查维持要求。有借款或欠股时，不能随意提款让净值低于要求。'}
    if (mode==='cash') return {items,result:original.allowed?'全额支付 '+dollars(s.cost)+'。自己的现金还剩 '+dollars(original.rest)+'。连刚买的股票，净值仍为 '+dollars(s.cash)+'。':
      '现金少 '+dollars(original.gap)+'，这笔未支付。你的现金仍是 '+dollars(s.cash)+'。'}
    const full=newOrder(s.cost,s.cash,'cash')
    return {items,formula:full.allowed?'全款够，还剩 '+dollars(full.rest)+'。':
      '全款还差 '+dollars(full.gap)+'。要借款，净值至少要有 '+dollars(original.required)+'。',
      result:original.allowed?'要借款，净值够了。仍要查券商的其他条件。':
        '要借款，净值还差 '+dollars(original.gap)+'。这笔借款未获通过。'}
  },s=>s.checked)
}

const notices=[
  '券商可能提高自己的保证金要求。',
  '券商可以不先通知就卖出你账户里的证券。',
  '券商不保证给你宽限、也不保证让你挑卖哪只。',
  '卖掉后还可能欠券商钱。假设借了 600 美元，跌得太快只卖回 450 美元，先不算利息，你还欠 150 美元。'
]
const paths=['维持要求 25%','只改要求到 30%','只跌到 27 就回来']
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
  const shortPaths=['25%','30%','跌到 27 后回升']
  /** @param {{runs: ReturnType<typeof startRun>[]}} sample */
  const checked=sample=>paths.map((_,branch)=>finished(branch,sample.runs[branch]))
  function updateProgress() {
    const sample=/** @type {typeof initial} */ (state.sample??initial)
    const completed=checked(sample)
    const nextBranch=completed.indexOf(false)
    const count=completed.filter(Boolean).length
    const statuses=shortPaths.map((label,branch)=>{
      const current=branch===sample.branch
      const status=completed[branch]?(current?'已完成（当前）':'已完成'):current?'当前':'待走'
      return label+' '+status
    })
    let next='往下做独立练习。'
    if (nextBranch>=0) {
      const branch=sample.branch
      const run=sample.runs[branch]
      const resume=(state.filling?'回「动手试试」，':'')+(sample.view?'回到逐日报价，':'')
      if (completed[branch]) next=resume+'接着走「'+paths[nextBranch]+'」。'
      else if (checkRun(branch,run).pending.length) next=resume+(run.pick===1?'先查成交回单。':'先判断是否需要卖出。')
      else next=resume+'报下一价。'
    }
    const text='已完成 '+count+'/3。'+statuses.join(' · ')+'。'+next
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
    const back=action('back','回到逐日报价',()=>change({view:0},'next'))
    if (s.view===1) return {items:[leverageGate({mode:'notice',cash:0,heading:'券商能怎么做 · '+(s.notice+1)+' / 4',note:notices[s.notice]}),
      action('notice-next','看下一条说明',()=>change({notice:(s.notice+1)%notices.length})),back],
      result:'规则说的是券商能做什么。是否已经卖出，要等账户回单。'}
    if (s.view===2) {
      const interest=interestCost()
      const row=longRow(2,20,25,interest)
      return {items:[leverageMaintain({price:20,rate:25,rows:[{...row,multiple:row.m,shortfall:row.gap}]}),back],
        formula:'示例按年息 6% 算 10 天单利。3,000 美元 × 6% × 10 ÷ 360 ＝ '+dollars(interest)+'。这是另一本独立账。',
        result:'欠款含利息共 '+dollars(row.debt)+'。'+outcome(row.equity)+'按 25% 还差 '+dollars(row.gap)+'。'}
    }
    const items=[leverageMaintain({price:data.price,rate:data.rate,timeline:data.prices,pending:data.pending,
      rows:data.rows.map(row=>({...row,multiple:row.m,shortfall:row.gap})),selected,
      onPick:selected=>change({selected:selected===s.selected?0:selected})})]
    const completed=checked(s)
    const nextBranch=completed.indexOf(false)
    const open=paths.map((_,i)=>i).filter(i=>completed[i]||i===s.branch)
    if (open.length>1&&pending==null) items.push(switches('看哪条报价试算',open,s.branch,branch=>change({branch,selected:0}),i=>paths[i]))
    if (pending!=null) {
      items.push(switches('首次不足怎么处理',[0,1],run.pick,pick=>change.answer({runs:s.runs.map((r,i)=>i===s.branch?
        {...run,pick,missing:false}:r)},pick===1?'receipt':'首次不足怎么处理0'),i=>i?'演示卖出':'还能留'))
      if (run.pick===1) items.push(action('receipt','看券商的成交回单',()=>{
        edit({sold:[...run.sold,pending],pick:-1,missing:false},'next')
      },true))
      if (run.pick===1&&!run.missing) items.push(action('missing','试试暂缺成交回单',()=>edit({missing:true})))
    } else if (!data.last) items.push(action('next','报下一价',()=>edit({day:run.day+1,pick:-1,missing:false}),true))
    else if (nextBranch>=0) items.push(action('next',paths[nextBranch],()=>change({branch:nextBranch,selected:0},'next'),true))
    items.push(action('notice','券商能怎么做（选看）',()=>change({view:1,notice:0},'notice-next')))
    if (data.last&&!data.pending.length) items.push(action('interest','只加利息（选看）',()=>change({view:2},'back')))
    const summary=data.rows.map(row=>pressure(row.m)+' '+(row.sold?'只剩现金 '+dollars(row.cash)+'。':outcome(row.equity))).join('')
    const formula=picked?.sold?'按回单每股 '+dollars(picked.sale)+' 结清，0 股。':
      picked?.m===1?'不借钱，100 股市值就是净值 '+dollars(picked.equity)+'。':
      picked?'净值 '+dollars(picked.equity)+'，要求 '+dollars(picked.required)+'，差 '+dollars(picked.gap)+'。':undefined
    const result=run.missing?'缺成交回单，不能先把持股和欠款清零。':
      pending!=null?pressure(pending)+'首次低于 '+data.rate+'% 的要求。':summary
    const judgment=run.pick<0?undefined:judged(run.pick===1,'按本题模拟应处置，成交仍待核。','当前净值低于维持要求。先改判断，不揭下一价。',
      '首次不足怎么处理'+run.pick)
    return {items,result,formula,judgment}
  },s=>checked(s).every(Boolean))
  updateProgress()
  return lab
}

const quotes=[30,40,100,200,0]
const coverLabels=['跌到 30','回到 40','涨到 100','再涨一倍到 200','理论价格 0']
const tomorrow=[30,70]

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
      items.push(switches('独立观察报价',quotes,s.quote,quote=>change({quote,settled:false}),n=>coverLabels[quotes.indexOf(n)]))
      if (!theory&&!settled) items.push(action('return','按这价买回还股',()=>change({settled:true,paid:current,fee:0,closed:true}),true))
      items.push(action('recall','第二天被要回',()=>change({recall:true,renewed:false,tail:-1,settled:false},'replace')))
    } else if (!s.settled) {
      if (!s.renewed) {
        items.push(action('replace','另借到同样的股票',()=>change({renewed:true},'续券后看哪路0')),
          action('forced','没找到，按回单买回',()=>change({settled:true,paid:50,fee:2,closed:true}),true))
      } else {
        items.push(switches('续券后看哪路',[0,1],s.tail,tail=>change({tail}),n=>'揭开次日报价'+(n?'二':'一')))
        if (s.tail>=0) items.push(action('return','按次日报价买回',()=>change({settled:true,paid:current,fee:4,closed:true}),true))
      }
    } else if (!s.renewed) items.push(switches('已还股，只看后续报价',[0,1],s.tail,tail=>change({tail}),n=>'查看后来报价'+(n?'二':'一')))
    if (s.recall) items.push(action('restart',s.settled?'重看借股被要回':'回到独立报价试算',()=>change({
      recall:s.settled,renewed:false,tail:-1,settled:false
    },s.settled?'replace':'独立观察报价0')))
    items.push(more('碰到分红呢？','借来的股票分红时，通常还要向出借方补偿分红。本题没有分红。借费也会变。假设借 100 股，头两天每天每股收 1 美分，两天共 2 美元。第三天涨到每股 3 美分，这一天就要 3 美元。实际算法看合同。'))
    if (theory) return {items,formula:'40 美元 × 10 股 ＝ '+dollars(until.proceeds)+'。买回成本最低按零算。',
      result:'不计费的毛利上限是 '+dollars(until.gross)+'。能否买回、是否还股要另查。没见回单，仍欠 10 股。'}
    if (!settled) return {items,formula:'还欠 10 股。买回要花 '+dollars(until.cost)+'，原卖款是 400 美元。',
      result:(s.recall&&!s.renewed?'当日报价 50 美元，出借人要求还股。':s.recall&&s.tail<0?'另借到同样的股票，仍欠 10 股。':'报价 '+dollars(current)+'。')+
        (until.gross?'不计借费，现在买回会让自己的钱变动 '+signed(until.gross)+' 美元。':'现在买回，不计费就和原来一样多。')+'股价再涨，买回更贵，亏损没有固定上限。'}
    return {items,movement:until.net,formula:'按 '+dollars(until.price)+'回补 10 股，毛额 '+signed(until.gross)+' 美元，借费 '+dollars(until.fee)+'。',
      result:'欠股已经归零。相对原来的自有资金，这笔净变动 '+signed(until.net)+' 美元。'+
        (s.recall?'现在看到的报价是 '+dollars(current)+'。已用过的旧卖款不能再花一次。':'')}
  },s=>s.closed)
}

const accountOpen=['初始总要求','扣掉卖款后另备']
const openingTask=(value,i)=>amount(accountOpen[i],'美元',value,i?'总额减已经留存的卖款，保留到分。':'卖空成交额乘 150%，保留到分。',
  i?'这次只问自己的钱，先减掉已经留存的卖款。':'总要求中包含已经留存的卖款。')

/** @type {import('./story.js').Lab} */
function shortMargin(state,save) {
  const initial={stage:0,price:60,check:10,answer:-1,returned:false,missing:false,done:false,...emptyEntry()}
  return experiment(state,save,initial,leverageGaps[5],(s,change)=>{
    const move=(patch,focus='')=>change({...emptyEntry(),...patch},focus)
    if (s.stage<2) {
      const data=openShort()
      const task=labEntry(state,save,s,change,'short-open',[
        openingTask(s.stage?data.extra:data.total,s.stage)
      ],'核对这一格')
      const items=[leverageMargin({mode:'open',price:50,shares:100,proceeds:s.stage?data.proceeds:undefined,
        required:s.stage||task.ok?data.total:undefined,deposit:s.stage&&task.ok?data.extra:undefined})]
      if (!task.ok) items.push(task.form)
      else items.push(action('next',s.stage?'价格涨到 60，改查维持':'移开盖子，核对自有的部分',
        ()=>move({stage:s.stage+1},s.stage?'看当前价0':'short-open-0'),true))
      const result=s.stage===0?'开仓价每股 50 美元，共借卖 100 股。先按 150% 算总要求。':
        task.ok?'总额 '+dollars(data.total)+'，卖款留 '+dollars(data.proceeds)+'，自己的钱另备 '+dollars(data.extra)+'。':
          '卖款已经留在账户里。再算另外要有多少自己的钱。'
      return {items,judgment:task.judgment,result:task.message||result}
    }
    if (s.stage===3) {
      const per=shortPer(s.check)
      const correct=per.per===per.base?0:1
      const items=[leverageMargin({mode:'perShare',price:s.check,fixed:per.base,rate:per.proportional,
        required:s.answer===correct?per.per:undefined}),
        switches('查哪个每股价',[10,5,4,2],s.check,check=>move({check,answer:-1}),n=>'每股 '+dollars(n)),
        switches('取哪一边',[0,1],s.answer,answer=>change.answer({answer,done:s.done||answer===correct}),
          i=>i?'取按比例金额':'取固定金额'),
        action('back','回到账户维持要求',()=>move({stage:2},'per'))]
      return {items,formula:s.check>=5?'股价至少 5 美元，比较 5 美元和现价的 30%。':'股价低于 5 美元，比较 2.50 美元和现价全额。',
        judgment:s.answer<0?undefined:judged(s.answer===correct,'取两数较大的这一边。','两个金额都换成每股美元，再挑较大的。','取哪一边'+s.answer),
        result:s.answer===correct?'这一价每股要求 '+dollars(per.per)+'。只取一边，不把两数相加。':'这里只拆每股要求，先挑两个金额里较大的。'}
    }
    const snapshot=shortBalance(s.price)
    const items=[leverageMargin({mode:'maintain',price:s.price,shares:s.returned?0:snapshot.shares,equity:snapshot.equity,
      required:s.returned?undefined:snapshot.required,shortfall:s.returned?undefined:snapshot.gap,returned:s.returned,missing:s.missing})]
    if (!s.returned) {
      items.push(switches('看当前价',[60,40],s.price,price=>move({price,missing:false}),n=>'每股 '+dollars(n)))
      if (snapshot.gap>0) items.push(switches('回补回单',[0,1],s.missing?0:-1,
        status=>change({missing:status===0,returned:status===1}),i=>i?'查到券商回补回单':'暂缺回补回单'))
    } else items.push(action('restore','回到还没回补的账户',()=>change({returned:false,missing:false},'看当前价0')))
    items.push(action('per','拆开每股的维持要求',()=>move({stage:3,answer:-1},'查哪个每股价0')))
    const formula=s.returned?'题给回单已按当时报价买回 100 股。股票已经还清。':
      '留存的现金 7,500 美元减去欠股现值 '+dollars(snapshot.value)+'，才是现在自己的钱。'
    return {items,formula,result:outcome(snapshot.equity)+(s.returned?'现在没有欠股。':s.missing?
      '回单缺失，仍按欠 100 股待核。':'维持要留 '+dollars(snapshot.required)+'，还差 '+dollars(snapshot.gap)+'。')}
  },s=>s.done)
}

const markets=['回原处','连涨两天','两天都不动']
/** @type {import('./story.js').Lab} */
function dailyFund(state,save) {
  const initial={branch:0,m:2,stage:0,carry:0,wrong:false,finished:false,...emptyEntry()}
  return experiment(state,save,initial,leverageGaps[6],(s,change)=>{
    const day=/** @type {1|2} */ (s.stage===0?1:2)
    const data=fundPage(s.branch,s.m,day)
    const first=fundPage(s.branch,s.m,1)
    const carry=amount('把第一天末额填到这里','美元',data.start,'填第一页算出的当天末额。','第二天从昨天基金的结账金额开始。')
    const task=s.stage===1?labEntry(state,save,s,change,'fund-carry',[carry],'核对第二天开头'):null
    const items=[leverageReset({page:day,start:s.stage===1?undefined:s.stage===2?s.carry:data.start,
      indexFrom:data.from,indexTo:data.to,rate:data.rate,multiplier:s.m,end:s.stage===1?undefined:data.end,
      wrong:s.stage===2&&s.wrong?data.wrong:undefined})]
    const restart=patch=>change({...emptyEntry(),...patch,stage:0,carry:0,wrong:false},'next')
    if (s.stage===0) items.push(action('next','翻到第二天',()=>change({...emptyEntry(),stage:1},'fund-carry-0'),true))
    if (s.stage===1) {
      items.push(note('第一页结账是 '+dollars(first.end)+'。把它手动写到第二页。'))
      if (!task.ok) items.push(task.form)
      else items.push(action('next','代入公式，核对第二天末额',()=>change({
        stage:2,carry:readAmount(s.values[0]),finished:true
      },'wrong'),true))
    }
    if (s.stage===2) {
      items.push(action('wrong',s.wrong?'盖回错单':'错用整段倍数',()=>change({wrong:!s.wrong})),
        switches('另算哪条指数路径',[0,1,2],s.branch,branch=>restart({branch,finished:true}),i=>markets[i]))
    }
    if (s.finished&&s.stage===0) items.push(switches('另算哪条指数路径',[0,1,2],s.branch,branch=>restart({branch}),i=>markets[i]))
    items.push(switches('算哪只基金',[2,-1],s.m,m=>restart({m}),
      n=>n===2?'每日两倍':'每日反向一倍'))
    const formula=data.rate===0?'指数点位不动，基金也和当天起点一样多。':'指数今天变动 '+percent(data.indexRate)+'，基金当天变动 '+percent(data.rate)+'。'+(s.stage!==1?
      dollars(s.stage===2?s.carry:data.start)+' ×（1 '+(data.rate<0?'− ':'＋ ')+money(Math.abs(data.rate),2)+'%）＝ '+dollars(data.end)+'。':'')
    const result=s.stage===1?task.message||(task.ok?'第二天的起点核对通过。现在可以算当天末额。':'第二页先写你从第一页带过来的金额。'):
      '第 '+day+' 天最后剩 '+dollars(data.end)+'。'+(s.wrong?
        data.wrong===data.end?'这次碰巧相同。':'错用整段倍数得 '+dollars(data.wrong)+'。两天逐日重置才是本题的目标。':'')
    return {items,formula,result,judgment:task?.judgment}
  },s=>s.finished)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const leverageLab={1:widerPosition,2:openAccount,3:maintain,4:borrowedShares,5:shortMargin,6:dailyFund}
