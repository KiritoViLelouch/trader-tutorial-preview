import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {action,row,experiment,judged,switches} from './experiment.js'
import {confirmTrade} from './dialog.js'
import {more,selectOne} from './chart-tools.js'
import {queueingGaps} from './queueing.js'
import {tapeDay,queueError,queueStep,queueDetail,settleQueue,queuePool,indexDiff,oppositeBars,oppositeTrade} from './queueing-math.js'
import {queueTape,queueLine,queueCompare,queueSummary,queueAverages,queueOpposite} from './queueing-visuals.js'

/** @typedef {import('./experiment.js').Experiment} Experiment */
/** @typedef {import('./queueing-math.js').QueueReceipt} QueueReceipt */
/** @typedef {Experiment & {receipts?:Partial<Record<number,QueueReceipt>>}} QueueArchive */

const groups=['甲','乙','丙','丁','戊']
const four=[0,1,2,3]
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const shares=n=>whole(n)+' 股'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)
const endStep=group=>group===1||group===2?5:4

/** @type {import('./story.js').Lab} */
function lookAtTape(state,save) {
  const initial={group:0,step:1,seenSteps:1,folded:false,book:true,seen:false}
  const paths=['始终在顶价','低过又回来','低过没回来','','从下往上']
  const moments=['看开盘','再看 10:30','再看 11:00','看收盘']
  return experiment(state,save,initial,queueingGaps[1],(s,change)=>{
    const data=tapeDay(s.group,s.step)
    const last=data.prints.at(-1)
    const items=[queueTape({data:s.book?data:{...data,sealed:null},folded:s.folded,showBook:s.book,step:s.step}),
      switches('换当天的走法',[0,1,2,4],s.group,group=>change({group,step:1,seenSteps:1,folded:false,book:true}),i=>paths[i])]
    const known=Array.from({length:s.seenSteps},(_,i)=>i+1)
    if (s.seenSteps>1) {
      items.push(switches('回看已揭的时点',known,s.step,step=>change({step}),i=>['','开盘','10:30','11:00','收盘'][i]))
    }
    if (s.step===s.seenSteps&&s.step<4) items.push(action('next',moments[s.step],()=>change({
      step:s.step+1,seenSteps:s.step+1,seen:s.seen||s.step===3
    },s.step===3?'fold':'next'),true))
    if (s.step===4) items.push(row(action('fold',s.folded?'摊开成交带':'折成日线',()=>change({folded:!s.folded})),
      action('book',s.book?'只盖掉盘口':'放回收盘盘口',()=>change({book:!s.book}))),
      more('哪些走法不在这四例？','没有成交，不给日线起名。全天平在 20 元、一路下跌没碰顶、只涨到 21 元，都没有碰到 22 元这条上限。'))
    const line=s.step===4&&data.prints.length===3?'11:00 后无成交。':last.time+'，'+yuan(last.price)+'。'
    if (s.step<4) {
      const book=s.step===1&&data.earlyQueue?'模拟盘口显示，10:00 还有买单排在 22 元。':
        data.earlyQueue&&last.price<22?'早上封住过，这时已经打开。':'还没收盘，先看成交。'
      return {items,result:line+book}
    }
    const close=s.book?(data.sealed?'收盘封住。':'收盘没封住。'):
      data.bar.close<22?'收在顶价下，没封住。缺盘口，看不到排队明细。':'收在顶价。缺盘口，还不能说封住了。'
    return {items,result:line+data.shape+'。'+close}
  },s=>s.seen)
}

/** @param {ReturnType<typeof queueStep>} row */
function snapshot(row) {
  return {filled:row.filled,paid:row.paid,cash:row.cash}
}

/** @param {QueueArchive|undefined} source */
export function fourReceipts(source) {
  return four.every(group=>{
    // 老档可能只存回单。能查到步骤时，退到收盘前就不再用那一张。
    if (source?.sample?.steps&&source.sample.steps[group]!==endStep(group)) return false
    const saved=source?.receipts?.[group]
    const expected=queueStep(group,endStep(group))
    return saved&&saved.filled===expected.filled&&saved.paid===expected.paid&&saved.cash===expected.cash
  })
}

const events=['后面加 100 股','前面撤 200 股','放进第一笔实际卖量','再成交 100 股','最后再成交 100 股']

/** @param {QueueArchive} state @param {()=>void} save */
function enterQueue(state,save) {
  const receipts=state.receipts??={}
  const initial={group:0,steps:four.map(()=>-1),price:'',size:'',error:'',errorField:'',edge:-1,sell:false}
  return experiment(state,save,initial,queueingGaps[2],(s,change)=>{
    const group=s.group
    const step=s.steps[group]
    const copyToFourth=()=>action('copy','从甲复制当天回单',()=>{
      receipts[3]={...receipts[0]}
      change({group:3,steps:s.steps.map((current,i)=>i===3?endStep(3):current),error:'',sell:false},'edge')
    })
    if (s.edge>=0) {
      const row=settleQueue({ahead:600,mine:100,behind:200,front:s.edge>0?200:0,back:0,volume:s.edge===2?450:0})
      const items=[queueLine({state:row,label:'独立的 50 股边界',showCash:true,showReceipt:true})]
      if (s.edge<2) items.push(action('edge-next',s.edge===0?'先撤前面 200 股':'再成交 450 股',()=>change({edge:s.edge+1},
        s.edge===1?'back':'edge-next'),true))
      items.push(action('back','回四张排队回单',()=>change({edge:-1},'edge')))
      return {items,result:s.edge===2?'前面清完后只轮到 50 股。实际付 1,100 元，另 50 股还在排队。':
        '这次单独测试半格成交，不用来改甲乙丙丁的回单。'}
    }
    /** @type {HTMLElement[]} */
    const items=[switches('哪一次独立排队',four,group,group=>change({group,error:'',sell:false}),i=>groups[i])]
    if (step<0) {
      const price=numericInput('填写限价','元','queue-price')
      const size=numericInput('填写报买股数','股','queue-size')
      const form=el('form','lab-entry')
      const submit=el('button','button-secondary','报入模拟买队')
      submit.type='submit'
      price.input.value=s.price
      size.input.value=s.size
      for (const input of [price.input,size.input]) {
        input.dataset.focus=input.name
        input.oninput=()=>{
          state.sample={...s,price:price.input.value,size:size.input.value,error:''}
          save()
        }
      }
      form.append(price.node,size.node,submit)
      form.onsubmit=event=>{
        event.preventDefault()
        const p=readAmount(price.input.value),qty=readAmount(size.input.value)
        const error=queueError(p,qty)
        if (error) {
          const errorField=p!==22?'queue-price':'queue-size'
          return change.answer({error,errorField,price:price.input.value,size:size.input.value},errorField)
        }
        confirmTrade({side:'buy',quantity:qty,price:p,fee:0,name:'本题模拟股票',
          description:'10:00 在顶价排队。本题另给排队明细。排上也可能买不到。'},
        ()=>change({steps:s.steps.map((current,i)=>i===group?0:current),error:'',sell:false},'event'))
      }
      items.push(form)
      if (group===3&&receipts[0]&&s.steps[0]===endStep(0)) items.push(copyToFourth())
      return {items,judgment:s.error?judged(false,'',s.error,s.errorField):undefined,
        result:'每次独立用 3,000 元。按题设限价 22 元，报买 100 股。'}
    }
    const row=queueStep(group,step)
    items.unshift(queueLine({state:row,label:groups[group]+' · 10:00 后的队列',showCash:true,showReceipt:true}))
    if (!row.done) items.push(action('event',events[step],()=>{
      const next=queueStep(group,step+1)
      if (next.done) receipts[group]=snapshot(next)
      change({steps:s.steps.map((current,i)=>i===group?step+1:current),sell:false},next.done?'edge':'event')
    },true))
    if (row.filled) items.push(action('sell','当日卖掉',()=>change.answer({sell:true},'sell')))
    if (row.done) items.push(action('edge','另试只轮到 50 股',()=>change({edge:0},'edge-next')))
    const canCopy=row.done&&s.steps[3]<0&&four.slice(0,3).every(i=>receipts[i]&&s.steps[i]===endStep(i))
    if (canCopy) items.push(copyToFourth())
    const text='排在你前面的还剩 '+shares(row.ahead)+'。你实际成交 '+shares(row.filled)+'，花了 '+yuan(row.paid)+'。'
    return {items,judgment:s.sell?judged(false,'','今天刚买的普通 A 股当天不可卖。可卖 0 股。','sell'):undefined,
      formula:row.event+'。报单后的顶价成交量 '+shares(row.volume)+'。总现金 '+yuan(row.cash)+'，包括仍由委托占用的钱。未成的单子收盘后释放占用。',
      result:text+(row.done?'这张回单已保存。':'')+(canCopy?'丁用的是同一天，可直接从甲复制回单。':'')}
  },()=>fourReceipts(state))
}

const oversized=[
  {title:'前面试撤 700 股',front:700,back:0,volume:0,reason:'前面只有 600 股，撤 700 股不放行。'},
  {title:'后面试撤 400 股',front:0,back:400,volume:0,reason:'后面只有 300 股，撤 400 股不放行。'},
  {title:'撤后试成交 900 股',front:200,back:0,volume:900,reason:'撤后只剩 800 股。没有补单，成交 900 股需要补记录。'}
]

/** @type {import('./story.js').Lab} */
function sameSummary(state,save) {
  const initial={step:0,side:0,volume:500,hidden:false,invalid:false,attempt:-1,finished:false}
  const summary=queueSummary({price:22,start:1000,after:800})
  return experiment(state,save,initial,queueingGaps[3],(s,change)=>{
    const {side,volume,step}=s
    const left=queueDetail(0,volume,step),right=queueDetail(1,volume,step)
    const items=[summary]
    if (s.invalid) {
      items.push(switches('试哪种超量',[0,1,2],s.attempt,attempt=>change.answer({attempt}),i=>oversized[i].title),
        action('back','回到原来的明细',()=>change({invalid:false},'oversized')))
      if (s.attempt<0) return {items,result:'这里单独试错误边界，原截图不动。'}
      const {front,back,volume,reason}=oversized[s.attempt]
      const result=settleQueue({ahead:600,mine:100,behind:300,front,back,volume})
      return {items,judgment:judged(result!=null,'','这一个事件不放行。','试哪种超量'+s.attempt),result:reason}
    }
    if (step===0) {
      items.push(queueLine({state:left,label:'两份明细的起点'}),
        switches('这次撤在何处',[0,1],side,side=>change({side}),i=>i?'后面撤':'前面撤'),
        action('cancel','执行撤单 200 股',()=>change({step:1},'sell'),true))
      return {items,result:'开始同价排 1,000 股。下一张汇总会少 200 股，但没有写在哪个位置撤。'}
    }
    items.push(queueCompare({left,right,side,hidden:s.hidden,volume:step===2?volume:undefined,summary:false}))
    if (!s.hidden) items.push(switches('这次撤在何处',[0,1],side,side=>change({side}),i=>i?'后面撤':'前面撤'),
      switches('接下来实际卖来多少',[500,700],volume,volume=>change({volume,step:1}),v=>shares(v)))
    if (step===1) items.push(action('sell','放入 '+shares(volume)+'实际卖单',()=>change({step:2,finished:true},'details'),true))
    else {
      items.push(action('details',s.hidden?'展开两份明细':'合起明细，只留实际回报',()=>change({hidden:!s.hidden})))
      if (!s.hidden) items.push(action('oversized','试试超量的事件',()=>change({invalid:true,attempt:-1},'试哪种超量0')))
    }
    return {items,result:step===1?'两份明细撤完都剩 800 股，后面的卖单还没成交。汇总没有写撤的是前面还是后面。':
      '全队都还排 '+shares(left.total)+'。前面撤时你成交 '+shares(left.filled)+'，后面撤时你成交 '+shares(right.filled)+'。'}
  },s=>s.finished,{resultOnChart:true})
}

/** @param {Experiment} state @param {()=>void} save @param {QueueArchive} [source] @param {boolean} [showDemo] */
function comparePools(state,save,source,showDemo=false) {
  const personal=fourReceipts(source)
  const receipts=personal?source.receipts:showDemo?Object.fromEntries(four.map(group=>[group,snapshot(queueStep(group,endStep(group)))])):null
  const origin=el('p','note',personal?'你的四张排队回单':'示范记录 · 四张课堂回单')
  const initial={revealed:0,scope:0,open:/** @type {'left'|'right'|null} */ (null),account:false,fee:false}
  const lab=experiment(state,save,initial,queueingGaps[4],(s,change)=>{
    if (!receipts) return {items:[link('learn/A28/2','回第 2 节补齐四张回单','review-link')],
      result:'四次排队尚未全部核完。先把成交和未成留在各自的回单，再看第二天。'}
    const shown=four.slice(0,s.revealed)
    const matching=shown.filter(group=>s.scope?tapeDay(group,4).sealed:receipts[group].filled>0)
    const fee=s.fee?5:0
    const left=queuePool(shown,fee,receipts),right=queuePool(matching,fee,receipts)
    const scopeName=i=>i?'收盘还封着的':personal?'我买到的':'示范买到的'
    const rightLabel=scopeName(s.scope)
    const pickScope=scope=>change({scope,open:null})
    const items=[origin,queueAverages({left,right,leftLabel:'全部碰过',rightLabel,open:s.open,account:s.account,
      onPick:side=>change({open:s.open===side?null:side})}),
      s.account?selectOne('右侧比较谁',[0,1],s.scope,pickScope,scopeName):switches('右侧比较谁',[0,1],s.scope,pickScope,scopeName)]
    if (s.revealed<4) items.push(action('next','揭'+groups[s.revealed]+'的次日开盘',()=>change({revealed:s.revealed+1},s.revealed===3?'account':'next'),true))
    else items.push(action('account',s.account?'换回按各自昨收比较':'换实际买入价对账',()=>change({account:!s.account,scope:0,open:null,fee:false})))
    if (s.account) items.push(switches('每次成交费用',[false,true],s.fee,fee=>change({fee}),v=>v?'每次成交扣 5 元':'先不扣费'))
    const shownMean=pool=>pool.mean==null?'没有样本':'平均 '+signed(pool.mean)+'%'
    const result=!s.revealed?'四张当日回单已核完。先揭一张次日开盘，再比较两组。':s.account?
      '实际买到 '+left.filled+' 笔。按买入 22 元对账，四份账户合计差 '+signed(left.total)+' 元。':
      '从各自昨收算，全部碰过'+shownMean(left)+'，'+rightLabel+shownMean(right)+'。'
    return {items,formula:s.account?'逐张算（实际卖价−买入价）×成交股数，再扣已成交的费用。甲、丁没成交，不加收益。':undefined,result}
  },s=>s.revealed===4&&s.account)
  if (receipts) lab.dataset.recordSource=personal?'personal':'demo'
  return lab
}

const indexes=[980,1000,1010]

/** @type {import('./story.js').Lab} */
function opposite(state,save) {
  const initial={level:980,buy:-1,locked:false,tail:-1,day:0,missing:false,sell:false,did:0}
  const branchName=tail=>'先选后续'+(tail?'二':'一')
  const choiceName=buy=>buy?'收盘后记下，明早买':'继续留现金'
  // 每个选择占两位，后续一和二各一位。沿用旧记录里的 did。
  const bit=(buy,tail)=>1<<(buy*2+tail)
  const nextBranch=(did,buy)=>[0,1].find(tail=>!(did&bit(buy,tail)))
  return experiment(state,save,initial,queueingGaps[5],(s,change)=>{
    const today=indexDiff(s.level)
    const bars=oppositeBars(s.tail,s.day)
    const trade=s.locked&&s.day>0&&!s.missing?oppositeTrade(s.buy===1,s.tail,s.day):undefined
    const ending=s.day===2&&s.tail===0?'回看时才知道，从这里开始又涨了一段。':undefined
    const items=[queueOpposite({bars,comparison:today,indexLevel:s.locked?undefined:s.level,ledger:trade,note:ending})]
    const status=buy=>['缺两路','走完一，缺二','走完二，缺一','两路已走完'][(s.did>>(2*buy))&3]
    const guide=next=>s.did===15?'四路已齐，往下做练习。':'买入'+status(1)+'。留现金'+status(0)+'。'+next
    const suggestedBuy=nextBranch(s.did,1)!==undefined?1:0
    const followBranch=s.buy>=0?nextBranch(s.did,s.buy):undefined
    const finishFocus=did=>{
      const tail=nextBranch(did,s.buy)
      return tail===undefined?'again':'后来哪一路'+tail
    }
    if (!s.locked) {
      items.push(switches('指数收在哪里',indexes,s.level,level=>change({level}),n=>'指数收 '+whole(n)))
      let next='点“指数收 980”继续。'
      if (s.level===980) {
        items.push(switches('收盘后先定选择',[1,0],s.buy,buy=>change({buy}),choiceName))
        next=s.did===0?'先选买入或留现金。':'接着点“'+choiceName(suggestedBuy)+'”。'
        if (s.buy>=0) {
          next='点“锁定选择，才看后来”。'
          items.push(action('seal','锁定选择，才看后来',()=>change({locked:true},'后来哪一路'+(followBranch??0)),true))
        }
      }
      return {items,formula:guide(next),
        result:'当天比指数多涨 '+today.difference+' 个百分点。'+(today.opposite?
          '指数跌、个股涨，方向相反。本金 3,000 元。若买，明早买 100 股，后天收盘卖清。每笔成交扣 5 元。':'这次方向不相反。')}
    }
    items.push(switches('后来哪一路',[0,1],s.tail,tail=>change({tail,day:0,missing:false,sell:false},'next'),branchName))
    if (s.tail>=0&&s.day<2) items.push(action('next','揭第 '+(s.day+1)+' 天',()=>{
      const day=s.day+1
      const did=day===2&&!s.missing?s.did|bit(s.buy,s.tail):s.did
      change({day,did,sell:false},day<2?'next':s.missing?'missing':finishFocus(did))
    },true))
    if (s.day>0) items.push(action('missing',s.missing?'放回足量成交的条件':'试试缺成交条件',()=>{
      const did=s.missing&&s.day===2?s.did|bit(s.buy,s.tail):s.did
      change({missing:!s.missing,sell:false,did},s.missing?(s.day===2?finishFocus(did):'next'):'missing')
    }))
    if (s.day>0&&!s.missing&&s.buy===0) items.push(action('sell','试着卖出',()=>change.answer({sell:true},'sell')))
    items.push(action('again','回到当天收盘',()=>change({locked:false,buy:-1,tail:-1,day:0,missing:false,sell:false},
      '收盘后先定选择'+(suggestedBuy?0:1))))
    if (s.tail<0) return {items,formula:guide('点“'+branchName(followBranch??0)+'”。'),result:s.buy?'已锁定买入。':'已锁定留现金。'}
    if (!s.day) return {items,formula:guide('点“揭第 1 天”。'),result:'后面的行情还没揭开。'}
    if (s.missing) return {items,formula:guide('点“放回足量成交的条件”。'),result:'缺少次日足量成交的条件。只核价格方向，实际股数和卖款待核。'}
    const next=s.day===1?'点“揭第 2 天”。':
      followBranch!==undefined?'点“'+branchName(followBranch)+'”。':'点“回到当天收盘”，再'+(s.buy?'选留现金。':'选买入。')
    const judgment=s.sell?judged(false,'','本次没有买入股票，不能填卖单。','sell'):undefined
    return {items,judgment,formula:guide(next),
      result:s.buy===1?s.day===2?'实际从 23 元买入，两笔共扣 10 元。比留现金'+(trade.delta>0?'多 ':'少 ')+yuan(Math.abs(trade.delta))+'。':
        '开盘 23 元买入，目前有 100 股，现金 '+yuan(trade.cash)+'。今天还不能卖。':'现金一直是 3,000 元。'}
  },s=>s.did===15)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const queueingLab={1:lookAtTape,2:enterQueue,3:sameSummary,4:comparePools,5:opposite}
