import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {planOf,signPlan,nightNow,orderText,submitNight,nightBars,nightTape,riskU,nightDiscipline,reportTarget,disciplineAt,names,orderInputs,floorPrice,stopIssue} from './overnight-math.js'
import {overnightChart,overnightSlip,overnightReceipt,overnightSessions,overnightSettlement,overnightReport} from './overnight-visuals.js'
import {cashPaper,sessionPaper,stopPaper,usd,qty,field,sessionName} from './night-paper.js'
import {overnightGaps} from './overnight.js'

/** @typedef {import('./overnight-math.js').Order} Order */
/** @typedef {import('./overnight-math.js').NightLab} NightLab */
/** @typedef {import('./overnight-math.js').Session} Session */
const spans={1:[1,1],2:[2,3],3:[4,4],4:[5,5],5:[6,10]}
const assets=[0,1,2,3]
const sessions=/** @type {Session[]} */ (['pre','regular','after'])
const sellKinds=/** @type {Order['kind'][]} */ (['open','stop','floor'])
const reasons=['原条件到了','还没到','钱或股不够','临时改意']
const fallbackText='未成不补第二张，醒来查余股和下一晚的可卖数。'
const stopText={open:'常规开盘卖',stop:'触发后按接盘价卖',floor:'触发后守住最低价'}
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
  /** @type {NightLab} */
  const lab=(state,save,ctx)=>{
    const {run}=ctx
    const [first,last]=spans[part]
    const nickname=ctx.demo?'示范账户':'十晚账户'
    if (state.sample&&state.sample.round!==run.number) delete state.sample
    const initial={round:run.number,view:'eye',signedDay:0,draftingDay:0,chosen:Math.min(3,run.versions.at(-1)?.plan.item??0),
      showFee:false,reveal:/** @type {Session} */ ('regular'),track:0,reserve:'账户现金，不计息',prepared:false,staying:2,riskDetail:false,stopAt:280,
      review:'第六天醒来，第十天收盘再核总账',stopNote:'只剩设定金额或付款日提前，停止新买。',
      paperStep:0,paperDay:2,paperSession:/** @type {Session} */ ('pre'),paperLimit:15,paperCash:300,
      settleDate:0,showSettlement:false,stopMode:'stop',otherPath:false,revision:'',amending:false,...fresh()}
    return experiment(state,save,initial,overnightGaps[part],(s,change)=>{
      const drafting=()=>({...s,...state.sample})
      const writing=(key,text)=>{state.sample={...drafting(),[key]:text,factEdited:key==='fact'||s.factEdited,error:''};save()}
      const switchView=(view,focus='')=>change({view,error:''},focus)
      const fromEye=(view='eye',focus='')=>change({...fresh(),view,showFee:false,track:0,amending:false},focus)
      const paperBack=action('night-paper-back-main','回'+nickname,()=>fromEye('eye','night-paper-open'))
      const paperButton=action('night-paper-open','用独立试纸',()=>change({view:'paper',paperStep:0,showSettlement:false},'只看哪个时段'))
      if (s.view==='paper') {
        if (part===2&&run.moves.length>=last) return sessionPaper(s,change,paperBack)
        if (part===3) return cashPaper(s,change,paperBack)
        if (part===5&&run.moves.length>=6) return stopPaper(s,change,paperBack,(run.number-1)%2,run.moves.length===10)
      }
      const completed=run.moves.length>=last
      const nightMove=run.moves.find(move=>move.day===s.signedDay)
      const receiptView=['sleep','report-before','reported','report-after','tracking','receipt','sessions','settlement','journal','revise','amend-confirm'].includes(s.view)
      const editingNext=s.amending&&nightMove&&nightMove.day===run.moves.length&&nightMove.day<10
      if (s.view==='finished'||completed&&!editingNext&&(!receiptView||!nightMove)) {
        const entry=run.moves[last-1]
        const items=/** @type {HTMLElement[]} */ ([overnightSlip({title:nickname+' · 第 '+last+' 晚回单已核对',fields:entry?
          [field('按同日常规收盘估的净值',usd(entry.value))]:[]})])
        if (part===2||part===3||part===5) items.push(paperButton)
        return {items,result:part===5?'十份晨间回单都已核对，下一节对照钱和执行。':'这几夜核对完了，下一节用同一个账户。'}
      }
      if (!run.versions.length) return {items:[overnightSlip({title:nickname,fields:[]})],result:'先留好第一晚的决策单，再用这份账户。'}

      const now=nightNow(run)
      const {day,account,plan}=now
      const item=assets.includes(s.chosen)?s.chosen:0
      const title=nickname+' · 第 '+day+' 晚睡前'
      const stamp=(order)=>names[order.item??item]+'上次常规收盘 '+usd(now.prices[order.item??item])+'。'+now.condition
      const rate=order=>riskU(run,order)
      const from=run.versions.at(-1).from
      const needsReserve=part===2&&day===2&&from<=1&&!s.prepared

      if (needsReserve&&s.view==='eye') return {items:[overnightSlip({title,fields:[field('第 2 晚先留一句','不买的钱放哪儿？')]}),
        selectOne('不买的钱放哪儿',['账户现金，不计息','留在账户里，等下次复查'],s.reserve,reserve=>change({reserve})),
        action('night-reserve','保存余款的去处',()=>{
          const error=signPlan(run,{...plan,reserve:s.reserve},'先写今晚不用的钱放哪儿。')
          change(error?{error}:{prepared:true,error:''},'night-amount')
        },true)],result:s.error||'这一格只写余款的去处，不等于下了一张买单。'}

      if (part===4&&day===5&&!s.prepared&&['eye','stress','staying','stops'].includes(s.view)) {
        const examined=rate({kind:'wait'})
        const held=examined.held
        if (s.view==='eye') return {items:[overnightReport({stage:'before',expected:2,fields:[field('71 号上次收盘',usd(now.prices[0]))]}),
          action('night-stress','先试持仓一起少两成',()=>switchView('stress','night-staying'),true)],
          result:'财报还没发布。先把自己承担的部分写清楚。'}
        if (s.view==='stress') return {items:[overnightSlip({title:'所有持仓一起受挫',fields:[field('若都少五分之一',usd(examined.stress))]}),
          action('night-staying','只算 71 号想留几股',()=>change({view:'staying',staying:held},'第5夜愿留0'),true)],
          result:'先合计价格变化，已有现金不跟着跌。'}
        if (s.view==='staying') {
          const possible=[...new Set([held,Math.max(0,held-1),0])]
          const caseOrder=/** @type {Order} */ (s.staying===held?{kind:'wait'}:{kind:'open',item:0,shares:held-s.staying})
          const preview=rate(caseOrder)
          const net=s.staying<held?(held-s.staying)*now.prices[0]-1:null
          return {items:[overnightSlip({title:'睡前估一下两种结果',fields:s.riskDetail?
            [field('卖成后，余股归零会少',usd(preview.remain*now.prices[0])),field('卖成计入费用后共少',usd(preview.zero)),
              ...(net==null?[]:[field('卖成后净收',usd(net))])]:
            [field('如愿剩下',qty(preview.remain)),field('卖不成会剩',qty(preview.fail)),field('假设次日开在 32，会少',usd(preview.fall))]}),
            switches('第5夜愿留',possible,s.staying,staying=>change({staying}),n=>held===0?'继续等':n===held?'全留':n===0?'先卖清':'先卖一股'),
            action('night-risk-detail',s.riskDetail?'回到假设开盘价':'试余股归零',()=>change({riskDetail:!s.riskDetail})),
            action('night-stops','接着写何时停和何时复查',()=>switchView('stops','低到多少停止新买'),true)],
          result:s.riskDetail?'若没卖掉，全部归零仍可能少 '+usd(preview.failed)+'。':'选择先试一下会剩多少股。选完仍要签实际的那一张单。'}
        }
        return {items:[overnightSlip({title:'财报前写下退出思路',fields:[field('目前愿留',qty(s.staying)),
          field('第 4 天日终净值',usd(run.moves[3].value))]}),
          el('p','note','日终净值降到多少就停止新买（含等于）？'),
          selectOne('低到多少停止新买',[260,280,300],s.stopAt,stopAt=>change({stopAt}),usd),
          selectOne('哪晚复查',['第六天醒来，第十天收盘再核总账','第六天醒来，醒来先查是否成交'],s.review,review=>change({review})),
          action('night-risk-done','确定停手与复查安排',()=>change({view:'eye',prepared:true,error:''},'night-sell'),true),
          action('night-back','回到留股估算',()=>switchView('staying','第5夜愿留0'))],
          result:(run.moves[3].value<=s.stopAt?'第 4 天已经到线。':'从第 4 天起每天核对。')+'付款日提前也停新买。旧股不会自动卖出。'}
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
      const back=action('night-back',s.amending?'改明晚草稿':'改今晚委托',()=>s.amending?switchView('revise','night-amend-wait'):fromEye('eye','night-amount'))
      const previous=run.moves.at(-1)
      const bedtime=overnightSlip({title,fields:[field('已交收现金',usd(account.cash)),field('待收款',usd(account.pending)),
        ...(previous?[field('上晚回单',previous.receipt.status)]:[]),
        ...(account.live?[field('还在等的单',orderText(account.live.order))]:[])]})
      const commit=()=>{
        const draft=drafting()
        const ordinal=s.draftingDay||day
        // 已签的这一晚只能重新打开已存在的回单。
        if (run.moves.some(move=>move.day===ordinal)) return change({view:'sleep',signedDay:ordinal},'night-wake')
        if (!draft.fact.trim()) return change({error:'留一条当时看见的事实，再签。'},'night-fact')
        if (!draft.fallback.trim()) return change({error:'写明没成交后怎么做。'},'night-fallback')
        const order=draft.order
        const issue=stopIssue(order,now.prices[order.item],account.held[order.item])
        if (issue) return change({view:'stop-rule',error:issue},'night-trigger')
        const snapshots=run.versions.length
        if (part===4&&day===5) {
          const outlook=rate(order)
          const error=signPlan(run,{...plan,stress:outlook.stress,report:order,target:s.staying,worst:outlook.worst,
            stop:s.stopAt,stopNote:s.stopNote,review:s.review},'财报发布之前，写下愿留、最坏和复查。')
          if (error) return change({error})
        }
        const error=submitNight(run,order,draft.reason,draft.fact,draft.fallback,ordinal)
        if (error) {
          run.versions.length=snapshots
          return change({error})
        }
        change({view:'sleep',signedDay:ordinal,showFee:false,track:0,error:''},'night-wake')
      }

      if (s.view==='eye') {
        const buttons=account.live?[
          action('night-keep','继续等',()=>setOrder({kind:'keep'},'reason','当时为何这样做0')),
          action('night-cancel','撤回',()=>setOrder({kind:'cancel'},'reason','当时为何这样做0')),
          action('night-replace','撤回换一张',()=>switchView('replace','night-amount'))]:[
          action('night-amount','按金额买',()=>setOrder({kind:'amount',item},'amount','今晚选哪个对象')),
          action('night-limit','约价买卖',()=>setOrder({kind:'buy',item,session:'regular'},'limit-side','选买或卖')),
          action('night-sell','安排卖出',()=>setOrder({kind:'open',item},'sell-kind','挑哪一种卖单0')),
          action('night-wait','今晚不发',()=>setOrder({kind:'wait'},'reason','当时为何这样做0'))]
        return {items:[bedtime,row(...buttons),action('night-known','看已知记录',()=>switchView('known','看哪个对象的历史'))],
          result:now.stopped?'已经触发停止新买的条件。旧股不会自己卖。'+now.condition:now.condition}
      }
      if (s.view==='replace') return {items:[bedtime,
        row(action('night-amount','按金额买',()=>setOrder({kind:'amount',item},'amount','今晚选哪个对象')),
          action('night-limit','约价买卖',()=>setOrder({kind:'buy',item,session:'regular'},'limit-side','选买或卖')),
          action('night-sell','安排卖出',()=>setOrder({kind:'open',item},'sell-kind','挑哪一种卖单0'))),back],
        result:'下一交易日盘前先取消旧单的预留，再核唯一的新单。'}
      if (s.view==='known') return {items:[overnightChart({bars:nightBars(run,item),title:names[item]+' · 已收盘的常规交易日',
        current:{label:'上次常规收盘',price:now.prices[item]}}),selectOne('看哪个对象的历史',assets,item,chosen=>change({chosen}),i=>names[i]),
        ...(part===3||part===5&&run.moves.length>=6?[paperButton]:[]),back],result:'只看已结束的常规盘。明天成交价在签单前未知。'}

      const order=s.order
      const draftItem=order.item??item
      const subject=selectOne('今晚选哪个对象',assets,draftItem,item=>change({order:{...order,item},
        ...orderInputs(order.kind,account.held[item],now.prices[item]),error:''}),i=>names[i])
      const checkStop=(test,complete=true)=>stopIssue(test,now.prices[test.item],account.held[test.item],complete)
      const compareAmount=(budget,asset)=>{
        const target=now.expected
        if (order.kind!=='amount'||target.kind!=='amount'||!Number.isFinite(budget)) return ''
        const delta=budget-target.budget
        const changed=asset!==target.item
        if (!delta&&!changed) return ''
        return '原约 '+names[target.item]+' '+usd(target.budget)+'，本次 '+names[asset]+' '+usd(budget)+'。'+
          (delta?'比原约'+(delta>0?'多 ':'少 ')+usd(Math.abs(delta))+'。':'金额相同，对象变了。')
      }
      const difference=compareAmount(order.budget,draftItem)
      const nextReason=patch=>change({order:{...order,...patch},view:s.amending?'amend-confirm':'reason',error:''},
        s.amending?'写明变更原因':'当时为何这样做0')
      const finalize=(label,fieldName,patch,view='reason')=>action('night-order-next',label,()=>{
        const text=drafting()
        const entry=patch(text)
        if (s.view==='stop-rule'||s.view==='floor') {
          const issue=checkStop({...order,...entry},s.view==='floor')
          if (issue) return change({error:issue},s.view==='floor'?fieldName:issue.includes('股')?'night-shares':fieldName)
        }
        if (Object.values(entry).some(n=>typeof n==='number'&&!Number.isFinite(n))) return change({error:'先填写本页的数字。'},fieldName)
        if (view==='reason') nextReason(entry)
        else {
          const price=view==='floor'&&entry.trigger!==order.trigger?{limit:String(floorPrice(entry.trigger))}:{}
          change({order:{...order,...entry},view,error:'',...price},view==='floor'?'night-limit-price':'night-days0')
        }
      },true)
      if (s.view==='amount') {
        const preview=text=>{
          const budget=readAmount(text)
          if (!Number.isSafeInteger(budget)||budget<=0) return '预算填正整美元，另留 1 美元费用。'
          return compareAmount(budget,draftItem)+'拟留 '+usd(budget+1)+'（含 1 美元手续费）。成交股数等醒来。'
        }
        const budget=number('night-budget','最多花多少钱','美元',s.amount,text=>{
          writing('amount',text)
          // 输入过程中只换下方读数，保留手机键盘和光标。
          const result=budget.closest('.bench')?.querySelector('.bench-result')
          if (result) result.textContent=preview(text)
        })
        return {items:[overnightSlip({title:'按金额买 · 只在常规开盘',fields:[field('自由现金',usd(account.cash))]}),subject,
          budget,finalize('接着写理由','night-budget',d=>({budget:readAmount(d.amount)})),back],result:s.error||preview(s.amount)}
      }
      if (s.view==='limit-side') return {items:[overnightSlip({title:'整股限价 · 先定方向和时段',fields:[]}),
        selectOne('选买或卖',/** @type {('buy'|'sell')[]} */ (s.amending&&account.live?['sell']:['buy','sell']),
          order.kind,kind=>change({order:{...order,kind}}),v=>v==='buy'?'约价买':'约价卖'),
        selectOne('只在哪段有效',sessions,order.session,session=>change({order:{...order,session:/** @type {Session} */ (session)}}),sessionName),
        action('night-order-next','接着写限价和股数',()=>switchView('limit','今晚选哪个对象'),true),back],result:'只在这一段工作，没成就到期。'}
      if (s.view==='limit') return {items:[overnightSessions({active:order.session,
        fields:order.kind==='sell'?[field(account.live?'撤回后可卖':'当前可卖',qty(account.held[draftItem]))]:[]}),subject,
        number('night-limit-price','限价','美元',s.limit,limit=>writing('limit',limit)),
        number('night-shares','数量','股',s.shares,shares=>writing('shares',shares)),
        finalize('接着写理由','night-limit-price',d=>({limit:readAmount(d.limit),shares:readAmount(d.shares)})),
        action('night-back','回去改时段',()=>switchView('limit-side','选买或卖'))],result:s.error||'限价填 1 到 100 的整美元，数量填正整数。只看这一段的报价。'}
      if (s.view==='sell-kind') return {items:[overnightSlip({title:'要怎样卖这一份股票',fields:[]}),
        switches('挑哪一种卖单',sellKinds,order.kind,kind=>change({order:{...order,kind},
          ...(kind===order.kind?{}:orderInputs(kind,account.held[draftItem],now.prices[draftItem])),error:''},'挑哪一种卖单'+sellKinds.indexOf(kind)),kind=>stopText[kind]),
        action('night-sell-next','接着写卖出数量',()=>switchView(order.kind==='open'?'open-sell':'stop-rule','今晚选哪个对象'),true),back],
      result:'碎股可以选常规开盘卖。止损只看合资格的常规成交，盘外跳价不会启动。'}
      if (s.view==='open-sell') return {items:[overnightSlip({title:'常规盘开盘卖',fields:[field(account.live?'撤回后可卖':'这个对象当前可卖',qty(account.live?account.held[draftItem]:now.available[draftItem]))]}),subject,
        number('night-shares','数量','股',s.shares,shares=>writing('shares',shares)),
        finalize('接着写理由','night-shares',d=>({shares:readAmount(d.shares)})),
        action('night-back','回去改卖出方式',()=>switchView('sell-kind','挑哪一种卖单0'))],result:s.error||'按开盘时的对手价，盘外不工作。'}
      if (s.view==='stop-rule') return {items:[overnightSlip({title:stopText[order.kind],fields:[field('触发只看','常规盘成交'),field('能用于止损的整股',qty(Math.floor(account.held[draftItem])))]}),subject,
        number('night-trigger','触发价','美元',s.trigger,trigger=>writing('trigger',trigger)),
        number('night-shares','数量','股',s.shares,shares=>writing('shares',shares)),
        finalize(order.kind==='floor'?'再写最低卖价':'再选有效期','night-trigger',d=>({trigger:readAmount(d.trigger),shares:readAmount(d.shares)}),
          order.kind==='floor'?'floor':'duration'),action('night-back','回去改卖出方式',()=>switchView('sell-kind','挑哪一种卖单0'))],
      result:s.error||(account.held[draftItem]<1?'没有可卖的整股。碎股可改用常规开盘卖。':'触发价要低于昨日常规收盘。只给已经付清的整股设止损。')}
      if (s.view==='floor') return {items:[overnightSlip({title:'触发后最低肯卖多少',fields:[field('触发线',usd(order.trigger))]}),
        number('night-limit-price','最低卖价','美元',s.limit,limit=>writing('limit',limit)),
        finalize('再选有效期','night-limit-price',d=>({limit:readAmount(d.limit)}),'duration'),
        action('night-back','回去改触发价',()=>switchView('stop-rule','night-trigger'))],result:s.error||'最低卖价不能高过触发价。'}
      if (s.view==='duration') return {items:[overnightSlip({title:'止损保留多久',fields:[field('还没签的委托',orderText(order))]}),
        switches('夜单有效期',day===10?[1]:[1,2],order.days??1,days=>change({order:{...order,days}}),n=>n===1?'当日收盘止':'再留一个常规日'),
        action('night-order-next','接着写理由',()=>nextReason({days:order.days??1}),true),
        action('night-back','回去改价',()=>switchView(order.kind==='floor'?'floor':'stop-rule','night-limit-price'))],
      result:day===10?'第十天只做当日单，日终不留挂单。':'保留的整股先占住，过期、撤回或成交才释放。'}

      if (s.view==='reason') return {items:[overnightSlip({title:'签之前想一句理由',fields:[field('准备用的委托',orderText(order)),...(difference?[field('对照原约',difference)]:[])]}),
        switches('当时为何这样做',reasons,s.reason,reason=>change({reason,fact:s.factEdited?s.fact:stamp(order),view:'confirm',error:''},'night-sign')),
        back],result:'点一句理由，下一步核对当时的事实和未成安排。'}
      if (s.view==='confirm') {
        const {risk,warning,label}=nightDiscipline(run,order,now.expected)
        const report=part===4&&day===5?risk:null
        const target=report?reportTarget(run,order,s.staying):null
        const fieldList=[field('准备提交',orderText(order)),field('理由',s.reason)]
        if (difference) fieldList.push(field('对照原约',difference))
        if (target) fieldList.push(field('71 号目标余股',qty(s.staying)),
          field('委托全成后余股',target.remain==null?'无法预先确定':qty(target.remain)))
        if (report) fieldList.push(s.riskShown?field(report.added?label:'归零的保守上限',usd(report.worst)):
          field('如果没卖成会留',qty(report.fail)))
        return {items:[overnightSlip({title:report?'财报前最后核一遍':'签这一晚前最后核一遍',fields:fieldList}),
          textarea('night-fact','当时看到的事实',s.fact,text=>writing('fact',text)),
          textarea('night-fallback','没有成交怎么办',s.fallback,text=>writing('fallback',text)),
          report&&!s.riskShown?action('night-zero','看归零上限',()=>change({riskShown:true},'night-sign'),true):
            action('night-sign','签今晚这一张',commit,true),back],
        result:s.error||(target?.issue||warning&&(!report||s.riskShown)?
          (target?.issue||'')+(warning&&(!report||s.riskShown)?warning+'。':'')+'坚持签会记一次破例。':
          report&&s.riskShown?'原定承受额 '+usd(plan.tolerance)+'。这一步仍没看到财报结果。':'签完不能半夜改。醒来再读当晚的回单。')}
      }

      if (!nightMove) return {items:[bedtime,back],result:'这一晚还没有回单。'}
      const move=nightMove
      const rec=move.receipt
      const asset=move.actual?.item??move.order.item??item
      const tape=()=>nightTape(run,move.day,asset)
      const continueNight=action('night-next','确认这晚的回单',()=>fromEye(move.day>=last?'finished':'eye','night-amount'),true)
      const receiptButton=action('night-receipt','看这一夜的回单',()=>change({view:'receipt',amending:false,error:''},'night-next'),true)
      if (s.view==='sleep') return {items:[overnightSlip({title:'第 '+move.day+' 晚 · 睡前已签',fields:[field('已签的动作',orderText(move.order))]}),
        action('night-wake','醒来看回单',()=>switchView(move.report?'report-before':part===5&&move.day===6?'tracking':'receipt','night-next'),true)],
      result:'到醒来为止没有下一张委托。'}
      if (s.view==='report-before') {
        const afternoon=rec.filled&&rec.time==='17:00'
        const position=afternoon?rec.shares*move.prices[asset]:0
        const reverse=afternoon?(move.actual.kind==='buy'?rec.net-position:position-rec.net):0
        return {items:[overnightChart({bars:nightBars(run,0,move.day),title:'第 '+move.day+' 天 · 常规盘已经收盘'}),
          action('night-report','打开 16:15 财报',()=>switchView('reported','night-after'),true)],
        formula:'常规收盘时净值 '+usd(Math.round((move.value+reverse)*100)/100)+'。',result:'先看常规收盘，财报和盘后报价都还盖住。'}
      }
      if (s.view==='reported') return {items:[overnightReport({stage:'reported',expected:2,earned:move.report.current,outlook:move.report.next}),
        action('night-after','再看盘后报价',()=>switchView('report-after','night-receipt'),true)],
      result:'这两条数字是财报内容，实际盘后报价另揭。'}
      if (s.view==='report-after') return {items:[overnightReport({stage:'after',quote:nightTape(run,move.day,0).after}),receiptButton],
        result:'盘后是单独一段。日终持仓仍按常规收价估值。'}
      if (s.view==='tracking') {
        const known=tape()
        const opening=known.regular[0]
        const gap=(opening-known.previous)/known.previous*100
        if (!s.track) return {items:[overnightSessions({active:'regular',fields:[],note:'盘外先盖住。'}),
          action('night-track','揭合资格的常规成交',()=>change({track:1},'night-receipt'),true)],result:'止损不读盘前、盘后单点。'}
        return {items:[overnightChart({bars:nightBars(run,asset,move.day),title:'只画已收盘的常规交易日',
          current:{label:'开盘和昨收比较',price:opening}}),
          overnightSlip({title:'只在常规盘核触发',fields:[field('开盘相对昨收',money(gap,Number.isInteger(gap)?0:2,true)+'%'),
            field('触发',rec.triggered?(rec.triggerAt&&rec.triggerPrice!=null?rec.triggerAt+' · '+usd(rec.triggerPrice):'上晚已触发，今晚按原底价查'):'这一笔没有启动')]}),receiptButton],
        result:rec.triggered?'已触发。再看下一位买家，不按触发价猜成交。':'没有触发记录就不填卖价。'}
      }
      if (s.view==='sessions') {
        const bar=tape()
        const active=/** @type {Session} */ (s.reveal)
        return {items:[active==='regular'?overnightChart({bars:nightBars(run,asset,move.day),title:'常规盘已收盘日线'}):
          overnightSlip({title:'历史回看 · '+sessionName(active),fields:[field(active==='pre'?'08:00':'17:00',
            active==='pre'?usd(bar.before):bar.after==null?'无对手':usd(bar.after))]}),
          switches('只照亮这一段',sessions,active,reveal=>change({reveal}),sessionName),receiptButton],result:'盘外报价单列，不放进常规日线。'}
      }
      if (s.view==='settlement') return {items:[overnightSettlement({day:'第 '+move.day+' 天回单',available:move.account.cash,pending:move.account.pending,
        settles:move.account.pending?(move.day===10?'下周一盘前':move.day===5?'第 6 天（周一）盘前':'第 '+(move.day+1)+' 天盘前'):undefined}),receiptButton],
      result:'已收和待收是两栏，交收那天只把钱移过去。'}
      if (s.view==='journal') {
        const old=run.versions.find(version=>version.sheet.version===move.version)?.sheet
        return {items:[overnightSlip({title:'第 '+move.day+' 晚原签记录',fields:[field('当时的版本','第 '+move.version+' 版'),
          field('原计划',old?.lines[3]??orderText(move.expected)),field('实际提交',orderText(move.order)),field('当时事实',move.fact),
          field('没成怎么办',move.fallback)]}),receiptButton,
        ...(move.day===run.moves.length&&move.day<10?[action('night-revise','改明晚用的句子',()=>switchView('revise','night-amend-wait'))]:[])],
      result:disciplineAt(run,move).excess||(move.followed?'这次照原约执行，未成的风险仍单独留。':'这次偏离原约，不能用现在的股价重新解释它。')}
      }
      if (s.view==='revise') {
        const extra=account.live?
          action('night-amend-cancel','明晚撤回原单',()=>setOrder({kind:'cancel'},'amend-confirm','写明变更原因',true)):
          action('night-amend-amount','为明晚写金额买单',()=>setOrder({kind:'amount',item},'amount','今晚选哪个对象',true))
        return {items:[overnightSlip({title:'只改明晚的决定',fields:[field('已签的这晚',orderText(move.order))]}),
          action('night-amend-wait',account.live?'明晚继续等原单':'明晚先不发',()=>setOrder({kind:account.live?'keep':'wait'},'amend-confirm','写明变更原因',true)),extra,
          action('night-amend-limit','为明晚写一张限价单',()=>setOrder({kind:account.live?'sell':'buy',item,session:'regular'},'limit-side','选买或卖',true)),
          action('night-amend-sell','为明晚安排卖出',()=>setOrder({kind:'open',item},'sell-kind','挑哪一种卖单0',true)),receiptButton],
        result:'这几行只给明晚。这一晚仍对旧稿。'}
      }
      if (s.view==='amend-confirm') {
        if (move.day!==run.moves.length||move.day>=10) return {items:[receiptButton],result:'那天已经签过了，原稿会留在当时的版本。'}
        const version=run.versions.length
        const items=/** @type {HTMLElement[]} */ ([overnightSlip({title:'只改明晚的决定',fields:[field('明晚拟做',orderText(order)),...(difference?[field('对照原约',difference)]:[])]}),
          selectOne('写明变更原因',['按原退出思路再查','信息仍不足，明晚先查','暂停新买，先查账户现金'],s.revision||'信息仍不足，明晚先查',revision=>change({revision}))])
        if (!plan.reserve.trim()) items.push(selectOne('明晚没买的钱放哪儿',['账户现金，不计息','留在账户里，等下次复查'],s.reserve,
          reserve=>change({reserve})))
        items.push(action('night-revise-sign','只保存到明晚',()=>{
          if (run.versions.length!==version) return change({view:'journal',amending:false,error:''},'night-receipt')
          const reason=s.revision||'信息仍不足，明晚先查'
          const error=signPlan(run,{...plan,reserve:plan.reserve||s.reserve,next:order,nextDay:move.day+1},reason,move.day===4)
          if (error) change({error})
          else change({view:'journal',amending:false,error:''},'night-receipt')
        },true),receiptButton)
        return {items,result:s.error||'改动会另存一个版本。这一晚仍对旧稿。'}
      }

      const hist=/** @type {{label:string,value:string}[]} */ ([])
      if (rec.filled) {
        hist.push(field('成交价',usd(rec.price)),field('实际成交',qty(rec.shares)))
        if (move.day!==1&&!s.showFee) hist.push(field(rec.net<0||['open','sell','stop','floor'].includes(move.actual.kind)?'当晚待收':'含费扣款',
          ['open','sell','stop','floor'].includes(move.actual.kind)?usd(move.account.pending):usd(rec.net)))
        if (s.showFee) hist.push(field('股款',usd(rec.amount)),field('成交费',usd(rec.fee)),field('当前现金',usd(move.account.cash)))
      } else {
        hist.push(field('回单说明',rec.reason||rec.status))
        if (rec.short>0) hist.push(field('还差',usd(rec.short)))
        if (rec.expires>move.day) hist.push(field('这张单保留到','第 '+rec.expires+' 天常规收盘'))
      }
      const discipline=disciplineAt(run,move)
      if (move.day===1&&discipline.over>0) hist.push(field('委托上限超出承受额',usd(discipline.over)))
      if (move.day===5&&!s.showFee) hist.push(field('醒来仍持有 71 号',qty(move.account.held[0])))
      const receipt=overnightReceipt({title:'第 '+move.day+' 天晨间回单',status:rec.status,fields:hist,
        note:move.day===5&&rec.filled&&rec.time==='17:00'?'财报公告后才成交。':undefined})
      const items=/** @type {HTMLElement[]} */ (part===2&&move.actual.kind!=='wait'&&!rec.rejected?
        [overnightSessions({active:move.actual.session??'regular'}),receipt,continueNight]:[receipt,continueNight])
      if (rec.filled) items.push(action('night-fees',s.showFee?'合上费用':'看这一笔费用',()=>change({showFee:!s.showFee})))
      if (part===2||part===5) items.push(action('night-sessions','另看一个时段',()=>change({view:'sessions',reveal:move.actual.session??'regular'},'只照亮这一段1')))
      if (part===3||part===5) items.push(action('night-settlement','钱哪天可用',()=>switchView('settlement','night-receipt')))
      items.push(action('night-journal','核当时的原稿',()=>switchView('journal','night-receipt')))
      return {items,result:move.day===1&&rec.filled?'实际用掉 '+usd(rec.amount)+'，拿到 '+qty(rec.shares)+'。':
        move.unresolved||rec.reason||discipline.excess||(move.followed?'已按原约记录。':'与原计划不同，记一次破例。'),
      formula:s.showFee?'按当日常规收盘价估的净值 '+usd(move.value)+'。':undefined}
    },s=>s.view==='finished'||run.moves.length>last,{locked:true})
  }
  return lab
}

/** @satisfies {Record<number,NightLab>} */
export const nightLab={2:overnightLab(2),3:overnightLab(3),4:overnightLab(4),5:overnightLab(5)}
