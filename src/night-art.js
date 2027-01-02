import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {planOf,signPlan,nightNow,orderText as orderSummary,submitNight,nightBars,nightTape,riskU,nightDiscipline,reportTarget,disciplineAt,names as tickers,orderInputs,floorPrice,stopIssue,noWholeShares} from './overnight-math.js'
import {overnightChart,overnightSlip,overnightReceipt,overnightSessions,overnightSettlement,overnightReport,overnightStatus} from './overnight-visuals.js'
import {cashPaper,sessionPaper,stopPaper,usd,qty,field,sessionName} from './night-paper.js'
import {overnightGaps} from './overnight.js'

/** @typedef {import('./overnight-math.js').Order} Order */
/** @typedef {import('./overnight-math.js').NightLab} NightLab */
/** @typedef {import('./overnight-math.js').Session} Session */
const spans={1:[1,1],2:[2,3],3:[4,4],4:[5,5],5:[6,10]}
const assets=[0,1,2,3]
const sessions=/** @type {Session[]} */ (['pre','regular','after'])
const sellKinds=/** @type {Order['kind'][]} */ (['open','stop','floor'])
const reasonLabels={
  原条件到了:'计划里说的情况已经出现',
  还没到:'计划里说的情况还没出现',
  钱或股不够:'钱或股票不够完成这笔交易',
  临时改意:'我临时改了主意'
}
const reasons=Object.keys(reasonLabels)
const revisionLabels={
  按原退出思路再查:'还是按原计划，到时再看要不要卖',
  '信息仍不足，明晚先查':'我知道得还不够，明晚先查清楚',
  '暂停新买，先查账户现金':'暂时不再买，先看账户还有多少钱'
}
const reviewLabels={
  '第六天醒来，第十天收盘再核总账':'第六天醒来查单子，第十天收盘再看整个账户',
  '第六天醒来，醒来先查是否成交':'第六天醒来先查这张单子有没有成交'
}
const reserveLabels={
  '账户现金，不计息':'先把钱留在账户里，不会有利息',
  '留在账户里，等下次复查':'先把钱留在账户里，下次再回来看看'
}
const reserveText=value=>reserveLabels[value]??value
const fallbackText='如果这张单没成交，就先不补下第二张。醒来再查剩了几股，下一晚能卖几股。'
const stopText={open:'在白天开盘时卖',stop:'到触发价后，按买家出价卖',floor:'到触发价后，低于最低卖价就不卖'}
const fresh=()=>({order:/** @type {Order} */ ({kind:'wait'}),amount:'',shares:'',limit:'',trigger:'',
  reason:'',fact:'',fallback:fallbackText,factEdited:false,formal:false,riskShown:false,error:''})

function number(name,label,unit,text,write) {
  const {node,input}=numericInput(label,unit,name)
  input.dataset.focus=name
  input.value=text
  input.oninput=()=>write(input.value)
  return node
}

function textarea(name,title,text,write) {
  const element=el('textarea','widget-text-input candidate-note-input')
  element.name=name
  element.dataset.focus=name
  element.setAttribute('aria-label',title)
  element.placeholder=title
  element.rows=1
  element.maxLength=160
  element.value=text
  element.oninput=()=>write(element.value)
  return element
}

export function overnightLab(part) {
  // 只有本节的引子用了公司名。这里只给展示的报价和指令补上名字，不改账户或签过的原话。
  const company = part===4 ? '溪石公司（71 号）' : tickers[0]
  const names = part===4 ? [company,...tickers.slice(1)] : tickers
  const display = text=>part===4 ? text.replaceAll('71 号',company) : text
  const orderText = order=>display(orderSummary(order))
  /** @type {NightLab} */
  const lab=(state,save,ctx)=>{
    const {run}=ctx
    const [first,last]=spans[part]
    const nickname=ctx.demo?'示范账户':'十晚账户'
    if (state.sample&&state.sample.round!==run.number) delete state.sample
    const initial={paperFloor:37,round:run.number,view:'eye',signedDay:0,draftingDay:0,chosen:Math.min(3,run.versions.at(-1)?.plan.item??0),
      showFee:false,reveal:/** @type {Session} */ ('regular'),track:0,reserve:'账户现金，不计息',prepared:false,staying:2,riskDetail:false,stopAt:280,
      review:'第六天醒来，第十天收盘再核总账',stopNote:'如果账户只剩自己设定的金额，或要提前用钱，就停止新买。',
      paperStep:0,paperDay:2,paperSession:/** @type {Session} */ ('pre'),paperLimit:15,paperCash:300,
      settleDate:0,showSettlement:false,stopMode:'stop',otherPath:false,revision:'',amending:false,...fresh()}
    return experiment(state,save,initial,overnightGaps[part],(s,change)=>{
      const drafting=()=>({...s,...state.sample})
      const writing=(key,text)=>{state.sample={...drafting(),[key]:text,factEdited:key==='fact'||s.factEdited,error:''};save()}
      const switchView=(view,focus='')=>change({view,error:''},focus)
      const fromEye=(view='eye',focus='')=>change({...fresh(),view,showFee:false,track:0,amending:false},focus)
      const paperBack=action('night-paper-back-main','回到'+nickname,()=>fromEye('eye','night-paper-open'))
      const paperButton=action('night-paper-open','打开不改账户的模拟练习',()=>change({view:'paper',paperStep:0,showSettlement:false},'选择这张单子在哪段有效'))
      if (s.view==='paper') {
        if (part===2) return sessionPaper(s,change,paperBack)
        if (part===3) return cashPaper(s,change,paperBack)
        if (part===5&&run.moves.length>=6) return stopPaper(s,change,paperBack,(run.number-1)%2,run.moves.length===10)
      }
      const completed=run.moves.length>=last
      const nightMove=run.moves.find(move=>move.day===s.signedDay)
      const receiptView=['sleep','report-before','reported','report-after','tracking','receipt','sessions','settlement','journal','revise','amend-confirm'].includes(s.view)
      const editingNext=s.amending&&nightMove&&nightMove.day===run.moves.length&&nightMove.day<10
      if (s.view==='finished'||completed&&!editingNext&&(!receiptView||!nightMove)) {
        const entry=run.moves[last-1]
        const items=/** @type {HTMLElement[]} */ ([overnightSlip({title:nickname+' · 第 '+last+' 晚的成交记录已经检查过',fields:entry?
          [field('按白天收盘价算，账户一共还值多少',usd(entry.value))]:[]})])
        if (part===2||part===3||part===5) items.push(paperButton)
        return {items,result:part===5?'十晚的成交记录都看过了。下一节看哪些晚照计划做了，再看赚亏。':'这几晚的记录已经看完。下一节继续用这个账户。'}
      }
      if (!run.versions.length) return {items:[overnightSlip({title:nickname,fields:[]})],result:'先写好第一晚的计划，再用这个账户。'}

      const now=nightNow(run)
      const {day,account,plan}=now
      const item=assets.includes(s.chosen)?s.chosen:0
      const title=nickname+' · 第 '+day+' 晚睡前'
      const stamp=(order)=>names[order.item??item]+'上一次白天收盘时是 '+usd(now.prices[order.item??item])+'。'+now.condition
      const rate=order=>riskU(run,order)
      const from=run.versions.at(-1).from
      const needsReserve=part===2&&day===2&&from<=1&&!s.prepared

      if (needsReserve&&s.view==='eye') return {items:[overnightSlip({title,fields:[field('第二晚要决定什么','不买股票的钱放在哪里？')]}),
        selectOne('不买股票的钱放在哪里',Object.keys(reserveLabels),s.reserve,reserve=>change({reserve}),reserveText),
        action('night-reserve','保存这笔钱放在哪里',()=>{
          const error=signPlan(run,{...plan,reserve:reserveText(s.reserve)},'先写今晚不用的钱放在哪里。')
          change(error?{error}:{prepared:true,error:''},'night-amount')
        },true),paperButton],result:s.error||'现在只决定钱放在哪里。还没有买股票。'}

      if (part===4&&day===5&&!s.prepared&&['eye','stress','staying','stops'].includes(s.view)) {
        const examined=rate({kind:'wait'})
        const held=examined.held
        if (s.view==='eye') return {items:[overnightReport({stage:'before',expected:2,fields:[field(company+'上次白天收盘价',usd(now.prices[0]))]}),
          action('night-stress','让手里的股票一起跌两成',()=>switchView('stress','night-staying'),true)],
          result:'业绩还没公布。先算自己最多可能少多少钱。'}
        if (s.view==='stress') return {items:[overnightSlip({title:'手里的股票一起跌两成',fields:[field('这些股票一起跌两成，会少多少钱',usd(examined.stress))]}),
          action('night-staying','选要留几股'+company+'的股票过夜',()=>change({view:'staying',staying:held},'第五晚准备留几股？0'),true)],
          result:'把股票少掉的钱加起来。现金没有跟着跌。'}
        if (s.view==='staying') {
          const possible=[...new Set([held,Math.max(0,held-1),0])]
          const caseOrder=/** @type {Order} */ (s.staying===held?{kind:'wait'}:{kind:'open',item:0,shares:held-s.staying})
          const preview=rate(caseOrder)
          const net=s.staying<held?(held-s.staying)*now.prices[0]-1:null
          return {items:[overnightSlip({title:'睡前比较卖成和没卖成会剩几股',fields:s.riskDetail?
            [field('如果卖成，剩下的股票跌到零会少多少钱',usd(preview.remain*now.prices[0])),field('如果卖成，再算上费用，一共会少多少钱',usd(preview.zero)),
              ...(net==null?[]:[field('卖成以后扣掉费用能收多少钱',usd(net))])]:
            [field('卖成以后还剩几股',qty(preview.remain)),field('没卖成会剩几股',qty(preview.fail)),field('如果第二天开盘 32 美元，会少多少钱',usd(preview.fall))]}),
            switches('第五晚准备留几股？',possible,s.staying,staying=>change({staying}),n=>held===0?'手里没有股，继续等':n===held?'把手里的股全部留下':n===0?'试卖掉手里的全部股票':'试先卖 1 股'),
            action('night-risk-detail',s.riskDetail?'回去看开盘在 32 美元的结果':'看剩下的股票跌到零会少多少',()=>change({riskDetail:!s.riskDetail})),
            action('night-stops','接着写什么时候停买，什么时候回来再看',()=>switchView('stops','账户值多少钱时停止新买'),true)],
          result:s.riskDetail?'要是没卖掉，股票全跌到零，会少 '+usd(preview.failed)+'。':'先选想留几股，看看风险有多大。实际的单子接下来再写。'}
        }
        return {items:[overnightSlip({title:'业绩出来前，写清楚什么时候停买',fields:[field('愿意留几股过夜',qty(s.staying)),
          field('第四天收盘时，账户一共值多少钱',usd(run.moves[3].value))]}),
          el('p','note','收盘时账户值多少钱，你就不再买？只要降到这个金额或更低，就停下。'),
          selectOne('账户值多少钱时停止新买',[260,280,300],s.stopAt,stopAt=>change({stopAt}),usd),
          selectOne('什么时候再回来查',Object.keys(reviewLabels),s.review,review=>change({review}),review=>reviewLabels[review]??review),
          action('night-risk-done','保存什么时候停买和复查',()=>change({view:'eye',prepared:true,error:''},'night-sell'),true),
          action('night-back','回到想留几股的试算',()=>switchView('staying','第五晚准备留几股？0'))],
          result:(run.moves[3].value<=s.stopAt?'第四天已经到了你选的停买金额。':'从第四天以后，每次收盘都核对一次。')+'用钱的日期提前了也要停止新买。手里的股票还要另下卖单。'}
      }

      /** @param {Order} order */
      const setOrder=(order,view,focus,amending=false)=>{
        const target=order.kind==='amount'&&now.expected.kind==='amount'?now.expected:null
        const selected=target?{kind:order.kind,item:target.item}:order
        const at=selected.item
        change({...fresh(),order:selected,draftingDay:day,view,amending,
          amount:target?String(target.budget):'',
          ...(at!=null?orderInputs(selected.kind,account.held[at],now.prices[at]):{})},focus)
      }
      const back=action('night-back',s.amending?'回去改明晚的单子':'回去改今晚的单子',()=>s.amending?switchView('revise','night-amend-wait'):fromEye('eye','night-amount'))
      const previous=run.moves.at(-1)
      const bedtime=overnightSlip({title,fields:[field('已经到账、能用的钱',usd(account.cash)),field('还在路上的钱',usd(account.pending)),
        ...(previous?[field('上一晚的成交结果',overnightStatus(previous.receipt.status))]:[]),
        ...(account.live?[field('还没成交、仍有效的单子',orderText(account.live.order))]:[])]})
      const commit=()=>{
        const draft=drafting()
        const ordinal=s.draftingDay||day
        // 已签的这一晚只能重新打开已存在的回单。
        if (run.moves.some(move=>move.day===ordinal)) return change({view:'sleep',signedDay:ordinal},'night-wake')
        if (!draft.fact.trim()) return change({error:'请先写一条当时看到的事实，再签单。'},'night-fact')
        if (!draft.fallback.trim()) return change({error:'请先写没成交的话，接下来怎么办。'},'night-fallback')
        const order=draft.order
        const issue=stopIssue(order,now.prices[order.item],account.held[order.item])
        if (issue) return change({view:'stop-rule',error:issue},'night-trigger')
        const snapshots=run.versions.length
        if (part===4&&day===5) {
          const outlook=rate(order)
          const error=signPlan(run,{...plan,stress:outlook.stress,report:order,target:s.staying,worst:outlook.worst,
            stop:s.stopAt,stopNote:s.stopNote,review:reviewLabels[s.review]??s.review},'在业绩公布前，写下要留几股、最多会少多少钱、什么时候再检查。')
          if (error) return change({error})
        }
        const error=submitNight(run,order,reasonLabels[draft.reason]??draft.reason,draft.fact,draft.fallback,ordinal)
        if (error) {
          run.versions.length=snapshots
          return change({error})
        }
        change({view:'sleep',signedDay:ordinal,showFee:false,track:0,error:''},'night-wake')
      }

      if (s.view==='eye') {
        const buttons=account.live?[
          action('night-keep','继续等这张单子成交',()=>setOrder({kind:'keep'},'reason','选当时为什么这样做0')),
          action('night-cancel','撤回这张单子',()=>setOrder({kind:'cancel'},'reason','选当时为什么这样做0')),
          action('night-replace','撤回旧单并换一张',()=>switchView('replace','night-amount'))]:[
          action('night-amount','写一张按金额买的单子',()=>setOrder({kind:'amount',item},'amount','选择今晚想买卖哪只股票')),
          action('night-limit','写一张指定最高买价或最低卖价的单子',()=>setOrder({kind:'buy',item,session:'regular'},'limit-side','选择这张单子是买还是卖')),
          action('night-sell','写一张卖股票的单子',()=>setOrder({kind:'open',item},'sell-kind','选择用哪一种方法卖0')),
          action('night-wait','今晚先不下单',()=>setOrder({kind:'wait'},'reason','选当时为什么这样做0'))]
        return {items:[bedtime,row(...buttons),action('night-known','看已经收盘的价格',()=>switchView('known','看哪只股票或基金的价格'))],
          result:now.stopped?'已经到了计划里要停止新买的时候。手里的股票要另外下单才能卖。'+now.condition:now.condition}
      }
      if (s.view==='replace') return {items:[bedtime,
        row(action('night-amount','写一张按金额买的单子',()=>setOrder({kind:'amount',item},'amount','选择今晚想买卖哪只股票')),
          action('night-limit','写一张指定最高买价或最低卖价的单子',()=>setOrder({kind:'buy',item,session:'regular'},'limit-side','选择这张单子是买还是卖')),
          action('night-sell','写一张卖股票的单子',()=>setOrder({kind:'open',item},'sell-kind','选择用哪一种方法卖0'))),back],
        result:'下一天开盘以前先取消旧单，放出预留的股票或钱，再检查唯一的新单。'}
      if (s.view==='known') return {items:[overnightChart({bars:nightBars(run,item),title:names[item]+'到上次收盘为止的日线',
        current:{label:'上次白天的收盘价',price:now.prices[item]}}),selectOne('看哪只股票或基金的价格',assets,item,chosen=>change({chosen}),i=>names[i]),
        ...(part===2||part===3||part===5&&run.moves.length>=6?[paperButton]:[]),back],result:'这里只写已经收盘的价格。明天的成交价要签单以后才看得到。'}

      const order=s.order
      const draftItem=order.item??item
      const subject=selectOne('选择今晚想买卖哪只股票',assets,draftItem,item=>change({order:{...order,item},
        ...orderInputs(order.kind,account.held[item],now.prices[item]),error:''}),i=>names[i])
      const checkStop=(test,complete=true)=>stopIssue(test,now.prices[test.item],account.held[test.item],complete)
      const compareAmount=(budget,asset)=>{
        const target=now.expected
        if (order.kind!=='amount'||target.kind!=='amount'||!Number.isFinite(budget)) return ''
        const delta=budget-target.budget
        const changed=asset!==target.item
        if (!delta&&!changed) return ''
        return '原来打算花 '+usd(target.budget)+' 买 '+names[target.item]+'，这次打算花 '+usd(budget)+' 买 '+names[asset]+'。'+
          (delta?'比原计划'+(delta>0?'多花 ':'少花 ')+usd(Math.abs(delta))+'。':'花的钱一样，买的股票换了。')
      }
      const difference=compareAmount(order.budget,draftItem)
      const nextReason=patch=>change({order:{...order,...patch},view:s.amending?'amend-confirm':'reason',error:''},
        s.amending?'为什么要改明晚的计划':'选当时为什么这样做0')
      const finalize=(label,fieldName,patch,view='reason')=>action('night-order-next',label,()=>{
        const text=drafting()
        const entry=patch(text)
        if (s.view==='stop-rule'||s.view==='floor') {
          const issue=checkStop({...order,...entry},s.view==='floor')
          if (issue) return change({error:issue},s.view==='floor'?fieldName:issue.includes('股')?'night-shares':fieldName)
        }
        if (Object.values(entry).some(n=>typeof n==='number'&&!Number.isFinite(n))) return change({error:'这里还有数字没填好。请检查这一页的输入框。'},fieldName)
        if (view==='reason') nextReason(entry)
        else {
          const price=view==='floor'&&entry.trigger!==order.trigger?{limit:String(floorPrice(entry.trigger))}:{}
          change({order:{...order,...entry},view,error:'',...price},view==='floor'?'night-limit-price':'night-days0')
        }
      },true)
      if (s.view==='amount') {
        const preview=text=>{
          const budget=readAmount(text)
          if (!Number.isSafeInteger(budget)||budget<=0) return '买股票的金额请填正整数美元，再另留 1 美元付手续费。'
          return compareAmount(budget,draftItem)+'连同 1 美元手续费，先留出 '+usd(budget+1)+'。醒来再看买到了几股。'
        }
        const budget=number('night-budget','最多花多少钱','美元',s.amount,text=>{
          writing('amount',text)
          // 输入过程中只换下方读数，保留手机键盘和光标。
          const result=budget.closest('.bench')?.querySelector('.bench-result')
          if (result) result.textContent=preview(text)
        })
        return {items:[overnightSlip({title:'这张按金额买的单子只在白天开盘时有效',fields:[field('已经到账、可以用的钱',usd(account.cash))]}),subject,
          budget,finalize('下一步，写当时的理由','night-budget',d=>({budget:readAmount(d.amount)})),back],result:s.error||preview(s.amount)}
      }
      if (s.view==='limit-side') return {items:[overnightSlip({title:'先选限价单是买是卖、什么时候有效',fields:[]}),
        selectOne('选择这张单子是买还是卖',/** @type {('buy'|'sell')[]} */ (s.amending&&account.live?['sell']:['buy','sell']),
          order.kind,kind=>change({order:{...order,kind}}),v=>v==='buy'?'设置最高买价':'设置最低卖价'),
        selectOne('选择单子在哪个时段有效',sessions,order.session,session=>change({order:{...order,session:/** @type {Session} */ (session)}}),sessionName),
        action('night-order-next','下一步，写最高买价或最低卖价和股数',()=>switchView('limit','选择今晚想买卖哪只股票'),true),back],result:'这张单子只在你选的时段有效。时段结束还没成交，单子就到期了。'}
      if (s.view==='limit') return {items:[overnightSessions({active:order.session,
        fields:order.kind==='sell'?[field(account.live?'撤回旧单后能卖几股':'现在能卖几股',qty(account.held[draftItem]))]:[]}),subject,
        number('night-limit-price',order.kind==='buy'?'每股最高愿出多少钱':'每股最低愿收多少钱','美元',s.limit,limit=>writing('limit',limit)),
        number('night-shares',order.kind==='buy'?'要买几股':'要卖几股','股',s.shares,shares=>writing('shares',shares)),
        finalize('下一步，写当时的理由','night-limit-price',d=>({limit:readAmount(d.limit),shares:readAmount(d.shares)})),
        action('night-back','回去改买卖方向和时段',()=>switchView('limit-side','选择这张单子是买还是卖'))],result:s.error||'每股价格填 1 到 100 美元之间的整数。股数也要填整数，最少 1 股。只看选中这段的报价。'}
      if (s.view==='sell-kind') return {items:[overnightSlip({title:'选这只股票怎么卖',fields:[]}),
        switches('选择用哪一种方法卖',sellKinds,order.kind,kind=>change({order:{...order,kind},
          ...(kind===order.kind?{}:orderInputs(kind,account.held[draftItem],now.prices[draftItem])),error:''},'选择用哪一种方法卖'+sellKinds.indexOf(kind)),kind=>stopText[kind]),
        action('night-sell-next','下一步，写想卖几股',()=>switchView(order.kind==='open'?'open-sell':'stop-rule','选择今晚想买卖哪只股票'),true),back],
      result:'想卖不满一股的股票，可以选白天开盘时卖。这张止损单要等白天有一笔成交碰到触发价或更低，才会开始找买家。盘前和盘后的报价不会让它启动。'}
      if (s.view==='open-sell') return {items:[overnightSlip({title:'在白天开盘时卖',fields:[field(account.live?'撤回旧单后能卖几股':'现在能卖几股',qty(account.live?account.held[draftItem]:now.available[draftItem]))]}),subject,
        number('night-shares','要卖几股','股',s.shares,shares=>writing('shares',shares)),
        finalize('下一步，写当时的理由','night-shares',d=>({shares:readAmount(d.shares)})),
        action('night-back','回去改卖出方式',()=>switchView('sell-kind','选择用哪一种方法卖0'))],result:s.error||'白天开盘时，按当时买家愿出的价格卖。这张单子在盘前和盘后都无效。'}
      if (s.view==='stop-rule') return {items:[overnightSlip({title:stopText[order.kind],fields:[field('什么时段的成交能让卖单启动','只看白天的成交'),field('这张止损单最多能卖几股',qty(Math.floor(account.held[draftItem])))]}),subject,
        number('night-trigger','跌到多少钱就开始找买家','美元',s.trigger,trigger=>writing('trigger',trigger)),
        number('night-shares','要卖几股','股',s.shares,shares=>writing('shares',shares)),
        finalize(order.kind==='floor'?'下一步，写最低肯卖多少钱':'下一步，选这张单子留多久','night-trigger',d=>({trigger:readAmount(d.trigger),shares:readAmount(d.shares)}),
          order.kind==='floor'?'floor':'duration'),action('night-back','回去改卖出方式',()=>switchView('sell-kind','选择用哪一种方法卖0'))],
      result:s.error||(account.held[draftItem]<1?noWholeShares:'让卖单开始找买家的价格要低于前一天白天的收盘价。只有已经付清的整股可以用这种卖单。')}
      if (s.view==='floor') return {items:[overnightSlip({title:'开始找买家后，每股最低肯卖多少钱？',fields:[field('跌到多少才开始卖',usd(order.trigger))]}),
        number('night-limit-price','最低卖价','美元',s.limit,limit=>writing('limit',limit)),
        finalize('下一步，选这张单子留多久','night-limit-price',d=>({limit:readAmount(d.limit)}),'duration'),
        action('night-back','回去改开始找买家的价格',()=>switchView('stop-rule','night-trigger'))],result:s.error||'最低卖价要等于或低于让卖单开始找买家的价格。'}
      if (s.view==='duration') return {items:[overnightSlip({title:'这张止损单留多久？',fields:[field('还没签的卖单',orderText(order))]}),
        switches('选这张卖单留多久',day===10?[1]:[1,2],order.days??1,days=>change({order:{...order,days}}),n=>n===1?'只留到当天白天收盘':'留到下一个交易日白天收盘'),
        action('night-order-next','下一步，写当时的理由',()=>nextReason({days:order.days??1}),true),
        action('night-back','回去改卖单里的价格',()=>switchView(order.kind==='floor'?'floor':'stop-rule','night-limit-price'))],
      result:day===10?'第十晚的卖单只留到当天白天收盘。那时还没成交，单子就到期了。':'这张单子还有效时，同一批股票不能再下另一张卖单。等这张单子到期、撤回或成交后，再看手里还有几股可以卖。'}

      if (s.view==='reason') return {items:[overnightSlip({title:'签单前，先写当时为什么这样做',fields:[field('准备下的单子',orderText(order)),...(difference?[field('和原来写的计划对照',difference)]:[])]}),
        switches('选当时为什么这样做',reasons,s.reason,reason=>change({reason,fact:s.factEdited?s.fact:stamp(order),view:'confirm',error:''},'night-sign'),reason=>reasonLabels[reason]),
        back],result:'先选一句理由。下一步确认当时知道什么、没成交又怎么办。'}
      if (s.view==='confirm') {
        const {risk,warning,label}=nightDiscipline(run,order,now.expected)
        const report=part===4&&day===5?risk:null
        const target=report?reportTarget(run,order,s.staying):null
        const fieldList=[field('准备下的单子',orderText(order)),field('理由',reasonLabels[s.reason]??s.reason)]
        if (difference) fieldList.push(field('和原来写的计划对照',difference))
        if (target) fieldList.push(field(part===4?'打算留下多少股'+company+'的股票':'打算留下多少股 71 号',qty(s.staying)),
          field('单子全部卖成以后会剩几股',target.remain==null?'现在还算不出剩几股':qty(target.remain)))
        if (report) fieldList.push(s.riskShown?field(report.added?label:'股票跌到零，最多会少多少钱',usd(report.worst)):
          field('如果没卖成还会剩几股',qty(report.fail)))
        return {items:[overnightSlip({title:report?'在业绩公布前再核对一遍':'签单以前再核对一遍',fields:fieldList}),
          textarea('night-fact','当时看到的事实',s.fact,text=>writing('fact',text)),
          textarea('night-fallback','这张单子没成交的话，接下来怎么办？',s.fallback,text=>writing('fallback',text)),
          report&&!s.riskShown?action('night-zero','看股票跌到零最多会少多少钱',()=>change({riskShown:true},'night-sign'),true):
            action('night-sign','确认今晚这张单子',commit,true),back],
        result:s.error||(target?.issue||warning&&(!report||s.riskShown)?
          display(target?.issue||'')+(warning&&(!report||s.riskShown)?warning:'')+'如果现在签，这一晚就算没有照计划做。':
          report&&s.riskShown?'原来定的最多能亏 '+usd(plan.tolerance)+'。业绩还没公布。':'在这个练习里，签过的单子要等醒来查结果。')}
      }

      if (!nightMove) return {items:[bedtime,back],result:'这张单子还没有结果。'}
      const move=nightMove
      const rec=move.receipt
      const asset=move.actual?.item??move.order.item??item
      const tape=()=>nightTape(run,move.day,asset)
      const continueNight=action('night-next','看完这张成交记录，继续',()=>fromEye(move.day>=last?'finished':'eye','night-amount'),true)
      const receiptButton=action('night-receipt','看醒来时的成交记录',()=>change({view:'receipt',amending:false,error:''},'night-next'),true)
      if (s.view==='sleep') return {items:[overnightSlip({title:'第 '+move.day+' 晚已经签好了',fields:[field('睡前确认了怎么做',orderText(move.order))]}),
        action('night-wake','现在醒来，看单子的结果',()=>switchView(move.report?'report-before':part===5&&move.day===6?'tracking':'receipt','night-next'),true)],
      result:'这一晚的决定已经保存。醒来以后就能看结果。'}
      if (s.view==='report-before') {
        const afternoon=rec.filled&&rec.time==='17:00'
        const position=afternoon?rec.shares*move.prices[asset]:0
        const reverse=afternoon?(move.actual.kind==='buy'?rec.net-position:position-rec.net):0
        return {items:[overnightChart({bars:nightBars(run,0,move.day),title:'第 '+move.day+' 天 · 白天已经收盘'}),
          action('night-report','打开 16:15 公布的业绩',()=>switchView('reported','night-after'),true)],
        formula:'白天收盘时，账户一共值 '+usd(Math.round((move.value+reverse)*100)/100)+'。',result:'现在先看白天的收盘价。业绩和收盘后的价格下一步才打开。'}
      }
      if (s.view==='reported') return {items:[overnightReport({stage:'reported',expected:2,earned:move.report.current,outlook:move.report.next}),
        action('night-after','再看收盘以后的报价',()=>switchView('report-after','night-receipt'),true)],
      result:'这两条是业绩报告里的数字。收盘后的股价下一步才打开。'}
      if (s.view==='report-after') return {items:[overnightReport({stage:'after',quote:nightTape(run,move.day,0).after}),receiptButton],
        result:'收盘以后是另一个交易时段。算账户收盘时值多少，仍用白天的收盘价。'}
      if (s.view==='tracking') {
        const known=tape()
        const opening=known.regular[0]
        const gap=(opening-known.previous)/known.previous*100
        if (!s.track) return {items:[overnightSessions({active:'regular',fields:[],note:'这里先只看白天的成交。'}),
          action('night-track','看白天哪笔成交让卖单开始找买家',()=>change({track:1},'night-receipt'),true)],result:'这张止损单只看白天的成交。'}
        return {items:[overnightChart({bars:nightBars(run,asset,move.day),title:'画出已经收盘的白天交易',
          current:{label:'把开盘价和前一天的收盘价比一比',price:opening}}),
          overnightSlip({title:'看白天的成交有没有让卖单开始工作',fields:[field('开盘价比前一天收盘涨跌多少',money(gap,Number.isInteger(gap)?0:2,true)+'%'),
            field('哪笔成交让卖单开始找买家',rec.triggered?(rec.triggerAt&&rec.triggerPrice!=null?rec.triggerAt+' · '+usd(rec.triggerPrice):'这张卖单上一晚就开始找买家了，这一晚仍按原来的最低卖价来查。'):'这一笔没有让卖单开始工作')]}),receiptButton],
        result:rec.triggered?'这张卖单已经开始工作。接下来查有没有买家愿意买、愿意付多少。':'这张单子没有开始工作，所以没有卖出价。'}
      }
      if (s.view==='sessions') {
        const bar=tape()
        const active=/** @type {Session} */ (s.reveal)
        return {items:[active==='regular'?overnightChart({bars:nightBars(run,asset,move.day),title:'已经收盘的白天交易日线'}):
          overnightSlip({title:'回看这天的'+sessionName(active),fields:[field(active==='pre'?'08:00':'17:00',
            active==='pre'?usd(bar.before):bar.after==null?'这时没有可成交的报价':usd(bar.after))]}),
          switches('选择只看哪个交易时段',sessions,active,reveal=>change({reveal}),sessionName),receiptButton],result:'白天以外的报价单独看，白天的日线只用白天的成交。'}
      }
      if (s.view==='settlement') return {items:[overnightSettlement({day:'第 '+move.day+' 天卖出的钱什么时候到账',available:move.account.cash,pending:move.account.pending,
        settles:move.account.pending?(move.day===10?'下星期一开盘前':move.day===5?'第 6 天（星期一）开盘前':'第 '+(move.day+1)+' 天开盘前'):undefined}),receiptButton],
      result:'到了交收日，同一笔钱从“还在路上”移到“可以用”。'}
      if (s.view==='journal') {
        const old=run.versions.find(version=>version.sheet.version===move.version)?.sheet
        return {items:[overnightSlip({title:'第 '+move.day+' 晚当时写下的计划',fields:[field('当晚按第几版计划做','第 '+move.version+' 版'),
          field('原计划',old?.lines[3]??orderText(move.expected)),field('当晚最后签了什么',orderText(move.order)),field('当时知道什么',move.fact),
          field('没成交的话，下一步怎么办',move.fallback)]}),receiptButton,
        ...(move.day===run.moves.length&&move.day<10?[action('night-revise','改写明晚打算做什么',()=>switchView('revise','night-amend-wait'))]:[])],
      result:disciplineAt(run,move).excess||(move.followed?'这次照着计划做了。要是单子没成交，也要记下剩在手里的股票和风险。':'这次没有照计划做。现在的股价是后来才知道的，回看时要用当时的信息。')}
      }
      if (s.view==='revise') {
        const extra=account.live?
          action('night-amend-cancel','安排明晚撤回这张单子',()=>setOrder({kind:'cancel'},'amend-confirm','为什么要改明晚的计划',true)):
          action('night-amend-amount','为明晚写一张按金额买的单子',()=>setOrder({kind:'amount',item},'amount','选择今晚想买卖哪只股票',true))
        return {items:[overnightSlip({title:'给明晚另写一份计划',fields:[field('这一晚已经签下的做法',orderText(move.order))]}),
          action('night-amend-wait',account.live?'安排明晚继续等这张单子':'明晚先不下单',()=>setOrder({kind:account.live?'keep':'wait'},'amend-confirm','为什么要改明晚的计划',true)),extra,
          action('night-amend-limit','为明晚写一张指定最高买价或最低卖价的单子',()=>setOrder({kind:account.live?'sell':'buy',item,session:'regular'},'limit-side','选择这张单子是买还是卖',true)),
          action('night-amend-sell','为明晚写一张卖股票的单子',()=>setOrder({kind:'open',item},'sell-kind','选择用哪一种方法卖0',true)),receiptButton],
        result:'这是明晚的计划。现在这晚已经签过了，仍看当时写的那份。'}
      }
      if (s.view==='amend-confirm') {
        if (move.day!==run.moves.length||move.day>=10) return {items:[receiptButton],result:'这一晚已经签过了，仍然可以看当时签下的计划。'}
        const version=run.versions.length
        const items=/** @type {HTMLElement[]} */ ([overnightSlip({title:'给明晚另写一份计划',fields:[field('明晚打算怎么做',orderText(order)),...(difference?[field('和原来写的计划对照',difference)]:[])]}),
          selectOne('为什么要改明晚的计划',Object.keys(revisionLabels),s.revision||'信息仍不足，明晚先查',revision=>change({revision}),reason=>revisionLabels[reason]??reason)])
        if (!plan.reserve.trim()) items.push(selectOne('明晚不用来买股票的钱放在哪儿',Object.keys(reserveLabels),s.reserve,
          reserve=>change({reserve}),reserveText))
        items.push(action('night-revise-sign','保存明晚的新计划',()=>{
          if (run.versions.length!==version) return change({view:'journal',amending:false,error:''},'night-receipt')
          const reason=revisionLabels[s.revision||'信息仍不足，明晚先查']??s.revision
          const error=signPlan(run,{...plan,reserve:plan.reserve||reserveText(s.reserve),next:order,nextDay:move.day+1},reason,move.day===4)
          if (error) change({error})
          else change({view:'journal',amending:false,error:''},'night-receipt')
        },true),receiptButton)
        return {items,result:s.error||'改动会另存一份。查这一晚时，仍要和当时签的计划对照。'}
      }

      const hist=/** @type {{label:string,value:string}[]} */ ([])
      if (rec.filled) {
        hist.push(field('成交价',usd(rec.price)),field('成交了几股',qty(rec.shares)))
        if (move.day!==1&&!s.showFee) hist.push(field(rec.net<0||['open','sell','stop','floor'].includes(move.actual.kind)?'这晚还在路上的钱':'加上费用一共扣了多少钱',
          ['open','sell','stop','floor'].includes(move.actual.kind)?usd(move.account.pending):usd(rec.net)))
        if (s.showFee) hist.push(field(['open','sell','stop','floor'].includes(move.actual.kind)?'扣手续费前卖了多少钱':'买股票本身花了多少钱',usd(rec.amount)),field('这笔交易的手续费是多少',usd(rec.fee)),field('已经到账、可以用的钱',usd(move.account.cash)))
      } else {
        hist.push(field('这张单子的结果',rec.reason||overnightStatus(rec.status)))
        if (rec.short>0) hist.push(field('算上手续费还差多少钱',usd(rec.short)))
        if (rec.expires>move.day) hist.push(field('这张单留到什么时候','第 '+rec.expires+' 天白天收盘'))
      }
      const discipline=disciplineAt(run,move)
      if (move.day===1&&discipline.over>0) hist.push(field('算上手续费，比最多能亏的钱多多少',usd(discipline.over)))
      if (move.day===5&&!s.showFee) hist.push(field(part===4?'醒来时手里还有几股'+company+'的股票':'醒来时手里还有几股 71 号',qty(move.account.held[0])))
      const receipt=overnightReceipt({title:'第 '+move.day+' 天醒来看到的交易结果',status:rec.status,fields:hist,
        note:move.day===5&&rec.filled&&rec.time==='17:00'?'这张单子是在业绩公布以后成交的。':undefined})
      const items=/** @type {HTMLElement[]} */ (part===2&&move.actual.kind!=='wait'&&!rec.rejected?
        [overnightSessions({active:move.actual.session??'regular'}),receipt,continueNight]:[receipt,continueNight])
      if (rec.filled) items.push(action('night-fees',s.showFee?'收起这笔成交的费用':'打开这笔成交的费用',()=>change({showFee:!s.showFee})))
      if (part===2||part===5) items.push(action('night-sessions','查看其他交易时段',()=>change({view:'sessions',reveal:move.actual.session??'regular'},'选择只看哪个交易时段1')))
      if (part===3||part===5) items.push(action('night-settlement','看钱哪天能用',()=>switchView('settlement','night-receipt')))
      items.push(action('night-journal','看当初签好的计划',()=>switchView('journal','night-receipt')))
      return {items,result:move.day===1&&rec.filled?'买股票花了 '+usd(rec.amount)+'，拿到 '+qty(rec.shares)+'。':
        move.unresolved||rec.reason||discipline.excess||(move.followed?'这一次照着计划做了。':'这一次没有照着计划做，记下来以后复查。'),
      formula:s.showFee?'按当天白天的收盘价算，账户一共值 '+usd(move.value)+'。':undefined}
    },s=>s.view==='finished'||run.moves.length>last,{locked:true})
  }
  return lab
}

/** @satisfies {Record<number,NightLab>} */
export const nightLab={2:overnightLab(2),3:overnightLab(3),4:overnightLab(4),5:overnightLab(5)}
