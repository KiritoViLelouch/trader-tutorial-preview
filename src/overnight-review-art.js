import {el} from './dom.js'
import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {amount,readAmount} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {answerNumber,money} from './numbers.js'
import {revisit} from './revisit.js'
import {validDay,livingImpact,usLivingImpact} from './docket.js'
import {overnightBook,overnightReceipt,overnightSlip} from './overnight-visuals.js'
import {auditU,demoU,disciplineAt,localReviewDay,markAudit,reservePurpose,names,orderText,signClosing,statsU} from './overnight-math.js'
import {overnightGaps} from './overnight.js'
import {closingDraw,closingStart} from './closing-art.js'
import {db} from './store.js'

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const percent=n=>money(n,Number.isInteger(n)?0:2)+'%'
const shares=n=>answerNumber(n)+' 股'
const field=(label,value)=>({label,value})
const days=Array.from({length:10},(_,i)=>i+1)
const dayName=i=>'第 '+i+' 天'
const books=['我的账户','只留现金','第一晚用钱买宽基基金']
const routes=['第一个示范','第二个示范']
const chooseDemo='选要看的示范'
const chooseDay='选要查看哪一天的记录'
const checkCounts='检查这两个次数'
const checkDrawdown='检查跌了百分之几'
const switchBudget='把闲钱和最多能亏的钱都改成 90 美元'

/** @template T @param {import('./experiment.js').Change<T>} change @param {string} next */
function focusAfterCheck(change,next) {
  const apply=(patch,focus)=>change(patch,focus)
  return Object.assign(apply,{answer:(patch,focus)=>change.answer(patch,focus??next)})
}

/** @param {import('./overnight-math.js').Run} run */
function cashDrawdown(run) {
  let high=300,peak=300,low=300,maximum=0
  for (const day of days) {
    const value=auditU(run,day).value
    peak=Math.max(peak,value)
    const fall=(peak-value)/peak
    if (fall>maximum) {maximum=fall;high=peak;low=value}
  }
  return {high,low}
}

/** 只处理尚未签署的美元草稿。切回闲钱时也不恢复以前填的正金额。
 * @param {ReturnType<typeof closingStart>} draft
 * @param {Partial<ReturnType<typeof closingStart>>} [patch] */
function prepareClosing(draft,patch={}) {
  if (draft.sealed&&!patch.sealed) return draft
  // 点选预设句时连同是否近期要用一起更新。手写用途不能解除已选的预留。
  if (patch.purpose!=null) draft={...draft,needed:reservePurpose(patch.purpose)}
  if (draft.needed||reservePurpose(draft.purpose)) {
    const retry=draft.step==='proposal'||draft.mode>=2&&!['purpose','limits','choice'].includes(draft.step)
    draft={...draft,needed:true,amount:'0',fee:'0',mode:draft.mode>=2?1:draft.mode,step:retry?'choice':draft.step}
  }
  // 旧版未签的正金额可能已经选了会缩减生活开支，不能从确认页直接带过去。
  if ((draft.living===true||draft.impact?.trim()===livingImpact||draft.impact?.trim()===usLivingImpact)&&
      (readAmount(draft.amount??'')>0||readAmount(draft.fee??'')>0)) {
    return {...draft,amount:'0',fee:'0',mode:1,living:true,step:'choice',problem:'',error:''}
  }
  if ((draft.step==='ready'||draft.step==='whole')&&(!validDay(draft.date)||draft.date<localReviewDay()))
    return {...draft,step:'date',sealed:false,error:'date',problem:'复查日已过，请选今天或以后的日期。'}
  return draft
}

/** @type {import('./overnight-math.js').NightLab} */
export function overnightReview(state,save,ctx) {
  const run=ctx.run
  const round=(ctx.demo?'示范':'本人')+run.number
  if (state.sample?.round!==round) {
    delete state.sample
    delete state.past
    delete state.tried
  }
  const initial={round,day:10,view:'money',groupMoney:false,groupChange:'',groupDate:'',groupSaved:false,groupError:'',reference:0,pocket:false,checked:false,execution:false,execAnswer:-1,receipt:false,
    route:0,limit:false,demos:[{answer:-1,shown:false},{answer:-1,shown:false}],auditError:false,
    exception:0,trial:0,trialAnswer:-1,closing:closingStart(),...emptyEntry()}
  const stats=statsU(run)
  const points=cashDrawdown(run)
  const lab=experiment(state,save,initial,overnightGaps[6],(s,change)=>{
    if (s.view==='closing'||run.certificate) {
      return closingDraw(state,save,s,change,{
        currency:'美元',guardBudget:true,policy:{prepare:prepareClosing,today:localReviewDay,reserve:reservePurpose},
        isExample:ctx.demo,
        samples:[{label:'试填买入 80 美元，手续费 1 美元',amount:'80',fee:'1'}],
        onComplete:closing=>signClosing(run,closing,db),certificate:()=>run.certificate,
        after:()=>revisit({id:'F17',part:6,label:'去第 17 章查看这份决定'},'美股第 12 章第 6 节')
      })
    }

    const {day,view,reference,route}=s
    const facts=auditU(run,day)
    const source=ctx.demo?'示范账户':'我的账户'
    const date=()=>selectOne(chooseDay,days,day,day=>change({day,execAnswer:-1,receipt:false}),dayName)
    const title=source+' · '+dayName(day)+'收盘时'

    if (view==='groups') {
      const group=followed=>run.moves.filter(move=>move.followed===followed).map(move=>{
        const previous=move.day===1?300:run.moves[move.day-2].value
        const gap=move.value-previous
        return field('第 '+move.day+' 晚',s.groupMoney?
          (gap===0?'和上一天一样多':(gap<0?'比上一天少 ':'比上一天多 ')+usd(Math.abs(gap))):'已分到这一组')
      })
      const empty=[field('这组','没有记录')]
      const followed=group(true)
      const other=group(false)
      const board=overnightBook({title:'十晚的记录分成两组',left:{label:'照着做了',fields:followed.length?followed:empty},
        right:{label:'没有照着做',fields:other.length?other:empty}})
      const back=action('group-back','回到每晚的账户记录',()=>change({view:'money'}))
      if (!s.groupMoney) return {items:[board,action('group-money','看两组每晚赚了还是亏了',()=>change({groupMoney:true},'group-change'),true),back],
        result:'已经分成两组。现在可以看每晚比前一天多了还是少了。'}
      const text=el('textarea','widget-text-input')
      text.rows=2
      text.maxLength=160
      text.placeholder='写下下次最想改的一件事'
      text.setAttribute('aria-label',text.placeholder)
      text.dataset.focus='group-change'
      text.value=s.groupChange??''
      const date=el('input','widget-text-input')
      date.type='date'
      date.dataset.focus='group-date'
      date.setAttribute('aria-label','哪一天回来看这条记录？')
      date.min=localReviewDay()
      date.value=s.groupDate??''
      const label=el('label','note','哪一天回来看这条记录？')
      label.append(date)
      for(const [input,key] of /** @type {const} */ ([[text,'groupChange'],[date,'groupDate']])) input.oninput=()=>{
        state.sample={...s,...state.sample,[key]:input.value,groupSaved:false,groupError:''}
        save()
      }
      return {items:[board,text,label,action('group-save','保存想改的事和回来看的日期',()=>{
        if (!text.value.trim()) return change({groupSaved:false,groupError:'请先写下下次最想改的一件事，再点保存。'},'group-change')
        if (!validDay(date.value)||date.value<localReviewDay()) return change({groupSaved:false,groupError:'请选择今天或以后的日期，再点保存。'},'group-date')
        change({groupChange:text.value,groupDate:date.value,groupSaved:true,groupError:''})
      },true),back],result:s.groupError||(s.groupSaved?'已经保存。到 '+s.groupDate+' 回来看自己有没有做到。':
        '每条记录都和前一天的收盘相比。写下一件最想改的事，再选一天回来查。')}
    }

    if (view==='money') {
      const positions=facts.held.flatMap((count,i)=>count?[field('手里的 '+names[i],shares(count)+'，每股收盘价是 '+usd(facts.prices[i]))]:[])
      const pocket=overnightBook({title,fields:[field('已到账、可以用的钱',usd(facts.cash)),field('还在路上的钱',usd(facts.pending)),...positions]})
      if (!s.checked) {
        const task=amount('算这天收盘时账户一共值多少','美元',facts.value,'用股数乘以当天的收盘价，算出股票值多少。再加上已经到账的钱和还在路上的卖款。金额填到分。',
          '已到账的钱和还在路上的卖款各算一次。如果手里还有股票，再加上按当天收盘价算出的价值。改好金额后再检查。')
        const entry=labEntry(state,save,s,focusAfterCheck(change,chooseDay),'overnight-worth',[task],'检查这天收盘的账户总值')
        if (!entry.ok) return {items:[action('group-sort','先按有没有照着做分两组',()=>change({view:'groups',groupMoney:false},'group-money')),pocket,entry.form],formula:task.hint,result:entry.message||'先算第十天收盘时，账户里的钱和股票一共值多少。',judgment:entry.judgment}
      }
      const comparison=reference===1?300:facts.fund
      const gap=reference===1?facts.value-300:facts.difference
      const ledger=reference===0?(s.pocket?pocket:overnightBook({title,fields:[field('收盘时账户一共值多少',usd(facts.value)),
        field('和刚开始相比多了或少了多少',signed(facts.value-300))]})):overnightBook({title,left:{label:source,fields:[field('这一天收盘时的价值',usd(facts.value))]},
        right:{label:books[reference],fields:[field('这一天收盘时的价值',usd(comparison))]},
        note:reference===2?'第一晚拿 299 美元买了 14.95 股宽基基金，另付 1 美元手续费。':undefined})
      const items=[ledger,selectOne(chooseDay,days,day,day=>change({day,checked:true,execAnswer:-1,receipt:false}),dayName),
        selectOne('选择同一天要跟什么比',[0,1,2],reference,reference=>change({reference,checked:true,pocket:false}),n=>books[n]),
        action('overnight-execution','看这一晚有没有照计划做',()=>change({view:'execution',checked:true},'night-follow'))]
      if (reference===0) items.push(action('night-wallet',s.pocket?'回到收盘时的账户价值':'看能用的钱、还在路上的钱和手里的股票',()=>change({pocket:!s.pocket,checked:true})))
      if (s.execution) items.push(action('overnight-demo','看两组示范，比较不同做法',()=>change({view:'demo'},chooseDemo),true))
      const startGap=facts.value-300
      const changeText=value=>value===0?'一样多':(value<0?'少了 ':'多了 ')+usd(Math.abs(value))
      const result=reference===0?'这天收盘时，账户一共值 '+usd(facts.value)+'。和刚开始比，'+changeText(startGap)+'。':
        '同样是'+dayName(day)+'，'+source+'和“'+books[reference]+'”相比，'+changeText(gap)+'。'
      return {items,result,judgment:!s.checked?judged(true,'你算出了账户总值。还在路上的卖款只算一次。',''):undefined}
    }

    if (view==='execution'||view==='count-ledger') {
      const move=facts.move
      const old=run.versions.find(item=>item.sheet.version===move.version)?.sheet
      const {tolerance,risk,excess,label}=disciplineAt(run,move)
      const relevant=move.expected.kind==='stop'||move.expected.kind==='floor'||move.expected.kind==='keep'||move.expected.kind==='sell'||move.expected.kind==='open'?4:3
      const ledger=overnightBook({title:dayName(day)+' · 看有没有照计划做',left:{label:'当时写好的计划',fields:[
        field('当时签好的那句话',old?.lines[relevant]??orderText(move.expected)),field('按计划这一晚要做什么',orderText(move.expected))]},
      right:{label:'这一晚实际怎么做',fields:[field('最后签的单子',orderText(move.order)),field('当时能看到的事实',move.fact)]},
      fields:risk?[field('原来定的最多能亏多少',usd(tolerance)),field(label,usd(risk.worst))]:[]})
      const actual=Number(move.followed)
      const same=s.execAnswer===actual
      const items=[s.receipt?overnightReceipt({title:dayName(day)+' · 实际成交记录',status:move.receipt.status,
        fields:[field('有照着计划做吗？',move.followed?'照着做了':'没有照着做'),field('成交了几股',move.receipt.filled?shares(move.receipt.shares):'未成交'),
          field('这一笔还在路上的钱',usd(facts.pending))],note:move.unresolved||move.receipt.reason||undefined}):ledger,date()]
      if (view==='count-ledger') {
        items.push(action('night-receipt',s.receipt?'回到当晚的计划':'打开实际成交记录',()=>change({receipt:!s.receipt})),
          action('night-count-back','回去填签了几晚、照做了几晚',()=>change({view:'counts'},'night-count-1'),true))
        return {items,result:s.receipt?dayName(day)+'，'+(move.followed?'照着计划做了。':'没有照着计划做。')+excess:
          '选一晚，比比原来的计划和当晚签的单子。再打开成交记录，看看单子有没有成交。'}
      }
      if (!s.receipt) items.push(row(action('night-follow','这晚照着计划做了',()=>change.answer({execAnswer:1,
        execution:s.execution||actual===1},'night-follow')),
      action('night-exception','这晚没有照着计划做',()=>change.answer({execAnswer:0,execution:s.execution||actual===0},'night-exception'))))
      if (same) items.push(action('night-receipt',s.receipt?'回到当晚做了什么':'打开实际成交记录',()=>change({receipt:!s.receipt})))
      items.push(s.execution?action('overnight-demo','看两组示范，比较不同做法',()=>change({view:'demo'},chooseDemo),true):
        action('overnight-audit-back','回去看账户收盘时值多少',()=>change({view:'money'},chooseDay)))
      const judgment=s.execAnswer<0||s.receipt?undefined:judged(same,
        excess||(move.followed?'当晚签的单子符合计划。单子后来有没有成交，要另外查记录。':'当晚签的单子和计划不同。后来赚了还是亏了，都不会改变当晚的决定。'),
        excess||'比一比签下的单子和原计划，再看有没有超过原先定的最多能亏的钱。比完重新选一次。',s.execAnswer?'night-follow':'night-exception')
      return {items,result:s.receipt?'这里能看到有没有成交、成交了几股、还有多少钱没到账。要查有没有照着计划做，请回头比对当晚的单子。':(s.execAnswer<0?'先判断那晚有没有照计划做，再打开结果。':same?'现在可以点“打开实际成交记录”。':'再比一比计划和实际的单子，重新选一次。'),judgment}
    }

    if (view==='demo') {
      const record=s.demos[route]
      const correct=record.answer===1
      const edit=(patch,focus='',grade=false)=>(grade?change.answer:change)({demos:s.demos.map((item,i)=>i===route?{...item,...patch}:item)},focus)
      const selectRoute=selectOne(chooseDemo,[0,1],route,route=>change({route,limit:false}),n=>routes[n])
      if (!record.shown) {
        const items=[overnightBook({title:routes[route]+' · 先看这两晚怎么做',left:{label:'照着原来的计划做',fields:[field('第五晚','下止损单，留到第二个交易日收盘'),field('第六晚','让原来的卖单继续有效')]},
          right:{label:'没有照着原来的计划做',fields:[field('第五晚','下同样的止损单'),field('第六晚','撤掉原来的卖单，手里的股票先不卖')]}}),selectRoute,
        row(action('demo-prior','第五晚下单时',()=>edit({answer:0},'demo-prior',true)),
          action('demo-cancel','第六晚决定怎么处理卖单时',()=>edit({answer:1},'demo-cancel',true)))]
        items.push(correct?action('demo-reveal','看两种做法最后各赚了还是亏了',()=>edit({shown:true},chooseDemo),true):
          action('overnight-audit-back','回去看账户收盘时值多少',()=>change({view:'money'},chooseDay)))
        return {items,result:'计划是让这张卖单继续有效。哪一晚没有照计划做？',judgment:record.answer<0?undefined:
          judged(correct,'第六晚撤掉了原本要留下的单子。这一晚没有照计划做。','第五晚的单子符合计划。想一想第六晚改了什么，再选一次。',correct?'demo-cancel':'demo-prior')}
      }
      const branch=/** @type {0|1} */ (route)
      const followed=demoU(branch,'stop')
      const chosen=demoU(branch,s.limit?'floor':'hold')
      const first=followed.moves[0]
      const sale=followed.moves[5].receipt
      const originalValue=auditU(followed,10).value
      const oppositeValue=auditU(chosen,10).value
      const difference=oppositeValue-originalValue
      const compare=difference===0?'账户最后和照计划卖出时一样多。':
        '账户最后比照计划卖出时'+(difference<0?'少了 ':'多了 ')+usd(Math.abs(difference))+'。'
      const sixth=auditU(chosen,6)
      const comparison=overnightBook({title:routes[route]+' · 两种做法的结果',
        note:'这个模拟账户买了 '+shares(first.receipt.shares)+'，还剩 '+usd(first.account.cash)+'。照着计划做的那组，第六晚每股卖了 '+usd(sale.price)+'。每笔成交收 '+usd(sale.fee)+'手续费。',
        left:{label:'照计划卖出',fields:[field('第 10 天收盘时账户值多少',usd(originalValue))]},
        right:{label:s.limit?'最低肯卖 37 美元':'撤单后一直拿着股票',fields:[field('第 10 天收盘时账户值多少',usd(oppositeValue)),
          ...(s.limit?[field('第 6 天还没到账的卖款',usd(sixth.pending)),field('第 6 天手里还剩几股',shares(sixth.held[0]))]:[])]}})
      const items=[comparison,selectRoute,action('demo-floor',s.limit?'回到撤单后一直拿着股票的结果':'试试每股最低卖 37 美元会怎样',()=>change({limit:!s.limit})),
        action('overnight-audit-back','回去看账户收盘时值多少',()=>change({view:'money',limit:false},chooseDay))]
      if (s.execution&&s.demos.every(item=>item.shown)) items.push(action('night-finish','继续检查我这十晚的记录',()=>{
        if (!ctx.demo&&!markAudit(run)) return change({auditError:true},'overnight-audit-back')
        change({view:'counts',...emptyEntry()},'night-count-0')
      },true))
      const result=s.auditError?'还有一晚缺了当时看到的情况或下单的理由。先回去补齐自己的记录，再回来看。':s.limit?
        (sixth.pending?'有买家肯出至少 37 美元，股票卖掉了。卖款还在路上。':'没有买家肯出至少 37 美元，所以这些股票还没卖掉。'):
        '如果撤单后一直拿着股票，'+compare+'后来股价怎么走，都不会改变你那晚有没有照计划做。'
      return {items,result}
    }

    if (view==='counts') {
      const total=readAmount(s.values[0]??'')
      const count=readAmount(s.values[1]??'')
      const under=count<stats.followed
      const review=run.moves.filter(move=>move.followed===under).map(move=>move.day)
      const wholeCount='请填 0 或更大的整数。填好再点“'+checkCounts+'”。'
      const hint=!Number.isInteger(count)||count<0?wholeCount:
        count>stats.total?'填的晚数比已经签过的晚数还多。每晚只算一次。改好后再检查。':
        (under?'照着计划做的晚数少算了。':'照着计划做的晚数多算了。')+'点“回去看这十晚各做了什么”，回看第 '+review.join('、')+' 晚。数清楚以后回来改。'
      const checkLedger=action('night-count-ledger','回去看这十晚各做了什么',()=>change({view:'count-ledger',receipt:false,
        day:s.submitted&&count!==stats.followed&&review.length?review[0]:day},chooseDay))
      const totalHint=!Number.isInteger(total)||total<0?wholeCount:'点“回去看这十晚各做了什么”，重新数签过几晚。数清楚以后回来改。'
      const tasks=[
        amount('一共签了几次决定','次',stats.total,'写下并签了“继续等”，也算一次。重看同一晚只算一次。',totalHint),
        amount('照着计划做了几晚？','次',stats.followed,'对着每晚的计划，查当晚有没有照做，有没有超过最多能亏的钱。',hint)
      ]
      const entry=labEntry(state,save,s,focusAfterCheck(change,'night-exceptions'),'night-count',tasks,checkCounts)
      const practiced=kinds=>run.moves.some(m=>kinds.includes(m.order.kind))?'已经练过':'还没练过'
      if (entry.ok) return {items:[overnightBook({title:'我一共签了几晚，照做了几晚？',fields:[
        field('一共签了几次决定',stats.total+' 次'),field('照着计划做了几晚',stats.followed+' 次'),
        field('练过下买单吗？',practiced(['amount','buy'])),field('练过下卖单吗？',practiced(['open','sell','stop','floor']))]}),
        action('night-exceptions','查看没有照计划做的晚上',()=>change({view:'exceptions',...emptyEntry()},'night-drawdown'),true),checkLedger],
      result:stats.rate==null?'还没签过决定，暂时算不出照着计划做的比例。':'照着计划做的比例是 '+percent(stats.rate)+'。'}
      return {items:[entry.form,checkLedger],result:entry.message||'先数一共签了几晚，再数有几晚照着计划做。按计划等着也算照做。超过自己定的损失上限，就算没照做。',judgment:entry.judgment}
    }

    if (view==='exceptions') {
      const items=[overnightBook({title:'看看哪几晚没有照计划做',fields:[stats.exceptions.length?field('当时的原因',stats.exceptions[s.exception]):field('这次记录','每晚都照着计划做了')]})]
      if (stats.exceptions.length>1) items.push(selectOne('看另一晚没有照做的记录',stats.exceptions.map((_,i)=>i),s.exception,
        exception=>change({exception}),i=>'第 '+(i+1)+' 条'))
      items.push(action('night-drawdown','再算账户从高处最多跌了多少',()=>change({view:'drawdown',...emptyEntry()},'night-drawdown-0'),true))
      return {items,result:'比一比当晚写的计划和实际的单子，找出哪里没照做。解释原因时，只用当时已经知道的信息。'}
    }

    if (view==='drawdown') {
      const task=amount('按每天收盘的账户价值算，最多跌了百分之几','%',stats.drawdown,'先用下跌前的最高收盘价值减去跌下来后的最低收盘价值。再用差额除以下跌前的最高收盘价值，乘 100%。百分数四舍五入到小数点后两位。',
        '先算这段跌了多少钱，再除以下跌前的最高收盘价值，乘 100。把结果四舍五入到小数点后两位，填进百分号旁边的格子，再检查一次。')
      const entry=labEntry(state,save,s,focusAfterCheck(change,'night-trial'),'night-drawdown',[task],checkDrawdown)
      const book=overnightBook({title:'找出账户从高点跌得最多的一段',fields:[field('下跌之前，账户收盘时最高值多少',usd(points.high)),field('这段下跌里，账户收盘时最低值多少',usd(points.low))]})
      if (entry.ok) return {items:[book,action('night-trial','试三种情况，看看哪笔钱能动用',()=>change({view:'trial'},'night-reserve'),true)],
        result:'按每天收盘的账户价值算，跌得最多的一段跌了 '+percent(stats.drawdown)+'。'}
      return {items:[book,entry.form],result:entry.message||'找出从高点往下跌得最多的一段，算算跌了百分之几。',formula:task.hint,judgment:entry.judgment}
    }

    if (s.trial===0) {
      const reserved=s.trialAnswer===0
      const items=[overnightSlip({title:'模拟情况：这笔钱近期要用',fields:[field('近期要付的生活费','80 美元')]}),
        row(action('night-reserve','把要用的钱先留出来',()=>change.answer({trialAnswer:0},'night-reserve')),
          action('night-use','仍然用这笔钱来试买',()=>change.answer({trialAnswer:1},'night-use')))]
      if (reserved) items.push(action('trial-next','看这笔钱近期不用时会怎样',()=>change({trial:1,trialAnswer:-1},'trial-cost'),true))
      return {items,result:'这 80 美元很快就要付生活费。你准备拿它来买股票吗？',judgment:s.trialAnswer<0?undefined:
        judged(reserved,'把 80 美元留给生活费，本次用 0 美元。','这 80 美元很快就要付生活费。点“把要用的钱先留出来”，再看下一个例子。',s.trialAnswer?'night-use':'night-reserve')}
    }
    const enough=s.trial===2
    const limit=enough?90:80
    const items=[overnightBook({title:'买股加上手续费，手里的钱够吗？',fields:[field('近期不用的钱和最多能亏的钱','两个数都是 '+usd(limit)),
      field('买股票的钱加手续费','80 美元 + 1 美元')]}),action('trial-cost','把买股的钱和手续费加起来',()=>change.answer({trialAnswer:0},'trial-cost'))]
    if (s.trialAnswer>=0) items.push(enough?action('trial-next','写我自己的决定',()=>change({view:'closing'},'closing-needed-1'),true):
      action('trial-next',switchBudget,()=>change({trial:2,trialAnswer:-1},'trial-cost'),true))
    return {items,result:'先算买股票的钱加上手续费是多少。再比一比，手里的闲钱和最多能亏的钱各够不够。',judgment:s.trialAnswer<0?undefined:
      judged(enough,'买股连手续费一共要 81 美元。闲钱够，亏得起的钱也够。','买股连手续费一共要 81 美元。闲钱差 1 美元，最多能亏的钱也差 1 美元。点“'+switchBudget+'”，再试一次。','trial-cost')}
  },s=>s.groupSaved||s.closing.sealed||!!run.certificate,{locked:true})
  lab.classList.add('overnight-review')
  return lab
}
