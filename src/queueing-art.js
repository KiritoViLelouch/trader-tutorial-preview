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
  const paths=['整天都在涨停价','跌下来又回到涨停价','跌下来后没回到涨停价','','从低处涨到涨停价']
  const moments=['看开盘','再看 10:30','再看 11:00','看收盘']
  return experiment(state,save,initial,queueingGaps[1],(s,change)=>{
    const data=tapeDay(s.group,s.step)
    const last=data.prints.at(-1)
    const items=[queueTape({lab:true,data:s.book?data:{...data,sealed:null},folded:s.folded,showBook:s.book,step:s.step}),
      switches('换一种股价走势',[0,1,2,4],s.group,group=>change({group,step:1,seenSteps:1,folded:false,book:true}),i=>paths[i])]
    const known=Array.from({length:s.seenSteps},(_,i)=>i+1)
    if (s.seenSteps>1) {
      items.push(switches('回去看刚才哪一刻的成交',known,s.step,step=>change({step}),i=>['','开盘','10:30','11:00','收盘'][i]))
    }
    if (s.step===s.seenSteps&&s.step<4) items.push(action('next',moments[s.step],()=>change({
      step:s.step+1,seenSteps:s.step+1,seen:s.seen||s.step===3
    },s.step===3?'fold':'next'),true))
    if (s.step===4) items.push(row(action('fold',s.folded?'看一天里每次成交的价格':'把今天的成交画成一根日线',()=>change({folded:!s.folded})),
      action('book',s.book?'把排队买卖的单子盖住':'再看收盘时排队的单子',()=>change({book:!s.book}))),
      more('这四个例子没包括哪些情况？','没有成交，就画不出这样的日线。要是整天都在 20 元、一路下跌没涨停，或是最高只到 21 元，都没碰到 22 元的涨停价。'))
    const line=s.step===4&&data.prints.length===3?'上午 11 点以后就没有成交了。':last.time+'，'+yuan(last.price)+'。'
    if (s.step<4) {
      const book=s.step===1&&data.earlyQueue?'模拟盘口显示，10:00 还有买单排在 22 元。':
        data.earlyQueue&&last.price<22?'早上曾经封住涨停，现在又有人在更低的价格成交了。':'还没收盘，先看成交。'
      return {items,result:line+book}
    }
    const close=s.book?(data.sealed?'收盘还在涨停价，还有人排队买，所以封住了。':'到收盘时，没有封住涨停。'):
      data.bar.close<22?'收盘价低于涨停价，肯定没封住。现在看不到还有多少股在排队。':'收盘价正好是涨停价。看不到买单还排着多少，就不能确定封住了。点「再看收盘时排队的单子」核对。'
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

const events=['让你后面再排上 100 股','让你前面的人撤掉 200 股','看看第一笔卖单成交后轮到谁','再成交 100 股','最后再成交 100 股']

/** @param {QueueArchive} state @param {()=>void} save */
function enterQueue(state,save) {
  const receipts=state.receipts??={}
  const initial={group:0,steps:four.map(()=>-1),price:'',size:'',error:'',errorField:'',edge:-1,sell:false}
  return experiment(state,save,initial,queueingGaps[2],(s,change)=>{
    const group=s.group
    const step=s.steps[group]
    const copyToFourth=()=>action('copy','把甲当天的成交记录也给丁用',()=>{
      receipts[3]={...receipts[0]}
      change({group:3,steps:s.steps.map((current,i)=>i===3?endStep(3):current),error:'',sell:false},'edge')
    })
    if (s.edge>=0) {
      const row=settleQueue({ahead:600,mine:100,behind:200,front:s.edge>0?200:0,back:0,volume:s.edge===2?450:0})
      const items=[queueLine({lab:true,state:row,label:'假如轮到你时只剩 50 股',showCash:true,showReceipt:true})]
      if (s.edge<2) items.push(action('edge-next',s.edge===0?'先撤掉你前面的 200 股':'再成交 450 股',()=>change({edge:s.edge+1},
        s.edge===1?'back':'edge-next'),true))
      items.push(action('back','回去看四次排队的结果',()=>change({edge:-1},'edge')))
      return {items,result:s.edge===2?'排在你前面的单子成交完，轮到你时只剩 50 股。你付了 1,100 元，另外 50 股还在排队。':
        '这次单独试试只买到 50 股。甲、乙、丙、丁的记录都不会变。'}
    }
    /** @type {HTMLElement[]} */
    const items=[switches('这次想看谁排队',four,group,group=>change({group,error:'',sell:false}),i=>groups[i])]
    if (step<0) {
      const price=numericInput('每股最多肯出多少','元','queue-price')
      const size=numericInput('想买多少股','股','queue-size')
      const form=el('form','lab-entry')
      const submit=el('button','button-secondary','提交模拟买单，开始排队')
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
          description:'上午 10 点，你按涨停价排队买。下面可以看到排队的先后顺序。排了队也可能买不到。'},
        ()=>change({steps:s.steps.map((current,i)=>i===group?0:current),error:'',sell:false},'event'))
      }
      items.push(form)
      if (group===3&&receipts[0]&&s.steps[0]===endStep(0)) items.push(copyToFourth())
      return {items,judgment:s.error?judged(false,'',s.error,s.errorField):undefined,
        result:'甲、乙、丙是三个不同的日子。丁用的还是甲那一天的记录。每次都有 3,000 元。请填每股最多 22 元，买 100 股。'}
    }
    const row=queueStep(group,step)
    items.unshift(queueLine({lab:true,state:row,label:groups[group]+' · 上午 10 点以后排队的买单',showCash:true,showReceipt:true}))
    if (!row.done) items.push(action('event',events[step],()=>{
      const next=queueStep(group,step+1)
      if (next.done) receipts[group]=snapshot(next)
      change({steps:s.steps.map((current,i)=>i===group?step+1:current),sell:false},next.done?'edge':'event')
    },true))
    if (row.filled) items.push(action('sell','试试今天就卖掉',()=>change.answer({sell:true},'sell')))
    if (row.done) items.push(action('edge','试试轮到你时只剩 50 股',()=>change({edge:0},'edge-next')))
    const canCopy=row.done&&s.steps[3]<0&&four.slice(0,3).every(i=>receipts[i]&&s.steps[i]===endStep(i))
    if (canCopy) items.push(copyToFourth())
    const text='排在你前面的还剩 '+shares(row.ahead)+'。你实际成交 '+shares(row.filled)+'，花了 '+yuan(row.paid)+'。'
    return {items,judgment:s.sell?judged(false,'','今天刚买的这批普通 A 股，今天还不能卖。等下一个开市日再卖。','sell'):undefined,
      formula:row.event+'。你下单以后，按涨停价一共成交了 '+shares(row.volume)+'。账户里的现金一共还有 '+yuan(row.cash)+'。这里面有些钱还在排队买股票。收盘后，没买到的那部分钱就可以再用了。',
      result:text+(row.done?'这次排队的结果已经记下了。':'')+(canCopy?'丁和甲用的是同一天的记录。点「把甲当天的成交记录也给丁用」，就不用再排一次。':'')}
  },()=>fourReceipts(state))
}

const oversized=[
  {title:'试试撤掉你前面的 700 股',front:700,back:0,volume:0,reason:'你前面只有 600 股，没法撤掉 700 股。点「回到原来的明细」再看。'},
  {title:'试试撤掉你后面的 400 股',front:0,back:400,volume:0,reason:'你后面只有 300 股，没法撤掉 400 股。点「回到原来的明细」再看。'},
  {title:'撤单后试试再成交 900 股',front:200,back:0,volume:900,reason:'撤单后只剩 800 股。要成交 900 股，得先有新的买单。点「回到原来的明细」再看。'}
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
      items.push(switches('想试试哪种不可能发生的情况',[0,1,2],s.attempt,attempt=>change.answer({attempt}),i=>oversized[i].title),
        action('back','回到原来的明细',()=>change({invalid:false},'oversized')))
      if (s.attempt<0) return {items,result:'这次只检查哪里说不通。你刚才看的排队记录没有变。'}
      const {front,back,volume,reason}=oversized[s.attempt]
      const result=settleQueue({ahead:600,mine:100,behind:300,front,back,volume})
      return {items,judgment:judged(result!=null,'','这一步算不下去。','想试试哪种不可能发生的情况'+s.attempt),result:reason}
    }
    if (step===0) {
      items.push(queueLine({lab:true,state:left,label:'两种情况一开始排队的股数'}),
        switches('这次是谁撤单',[0,1],side,side=>change({side}),i=>i?'排在我后面的人撤单':'排在我前面的人撤单'),
        action('cancel','撤掉 200 股的买单',()=>change({step:1},'sell'),true))
      return {items,result:'开始时，同一个价格排着 1,000 股。下一张图会少 200 股，只看总数不知道是谁撤的。'}
    }
    items.push(queueCompare({lab:true,left,right,side,hidden:s.hidden,volume:step===2?volume:undefined,summary:false}))
    if (!s.hidden) items.push(switches('这次是谁撤单',[0,1],side,side=>change({side}),i=>i?'排在我后面的人撤单':'排在我前面的人撤单'),
      switches('接下来又有多少股卖给排队的人',[500,700],volume,volume=>change({volume,step:1}),v=>shares(v)))
    if (step===1) items.push(action('sell','看看卖出 '+shares(volume)+'会怎样',()=>change({step:2,finished:true},'details'),true))
    else {
      items.push(action('details',s.hidden?'展开两份明细':'盖住明细，只看我买到了多少股',()=>change({hidden:!s.hidden})))
      if (!s.hidden) items.push(action('oversized','试试撤单或成交的股数比排队的还多',()=>change({invalid:true,attempt:-1},'想试试哪种不可能发生的情况0')))
    }
    return {items,result:step===1?'两种情况下，撤单后都还排着 800 股。卖单还没来。只看总数，不知道撤单的人排在你前面还是后面。':
      '两种情况都还排着 '+shares(left.total)+'。你前面的人撤单，你买到 '+shares(left.filled)+'。你后面的人撤单，你买到 '+shares(right.filled)+'。'}
  },s=>s.finished,{resultOnChart:true})
}

/** @param {Experiment} state @param {()=>void} save @param {QueueArchive} [source] @param {boolean} [showDemo] */
function comparePools(state,save,source,showDemo=false) {
  const personal=fourReceipts(source)
  const receipts=personal?source.receipts:showDemo?Object.fromEntries(four.map(group=>[group,snapshot(queueStep(group,endStep(group)))])):null
  const origin=el('p','note',personal?'你排了四次队，每次买到多少股':'示范记录 · 四次排队的结果')
  const initial={revealed:0,scope:0,open:/** @type {'left'|'right'|null} */ (null),account:false,fee:false}
  const lab=experiment(state,save,initial,queueingGaps[4],(s,change)=>{
    if (!receipts) return {items:[link('learn/A28/2','回第 2 节做完四次排队','review-link')],
      result:'还有几次没排完。先回第 2 节看清楚哪几次买到了，再看第二天的开盘价。'}
    const shown=four.slice(0,s.revealed)
    const matching=shown.filter(group=>s.scope?tapeDay(group,4).sealed:receipts[group].filled>0)
    const fee=s.fee?5:0
    const left=queuePool(shown,fee,receipts),right=queuePool(matching,fee,receipts)
    const scopeName=i=>i?'收盘还封在涨停价的':personal?'我买到的':'示范买到的'
    const rightLabel=scopeName(s.scope)
    const pickScope=scope=>change({scope,open:null})
    const items=[origin,queueAverages({left,right,leftLabel:'碰到过涨停价的股票',rightLabel,open:s.open,account:s.account,
      onPick:side=>change({open:s.open===side?null:side})}),
      s.account?selectOne('右边想看哪组股票',[0,1],s.scope,pickScope,scopeName):switches('右边想看哪组股票',[0,1],s.scope,pickScope,scopeName)]
    if (s.revealed<4) items.push(action('next','看'+groups[s.revealed]+'第二天的开盘价',()=>change({revealed:s.revealed+1},s.revealed===3?'account':'next'),true))
    else items.push(action('account',s.account?'换回和各自昨天的收盘价比':'用我买到的价钱算盈亏',()=>change({account:!s.account,scope:0,open:null,fee:false})))
    if (s.account) items.push(switches('每次成交费用',[false,true],s.fee,fee=>change({fee}),v=>v?'每次成交扣 5 元':'先不扣费'))
    const shownMean=pool=>pool.mean==null?'还没有股票可以算':'平均 '+signed(pool.mean)+'%'
    const result=!s.revealed?'四次排队的结果都齐了。先点「看甲第二天的开盘价」，再比较两组股票。':s.account?
      '实际买到 '+left.filled+' 笔。按每股买入价 22 元算，四个账户合起来的盈亏是 '+signed(left.total)+' 元。':
      '跟每只股票昨天的收盘价比，碰到过涨停价的股票'+shownMean(left)+'，'+rightLabel+shownMean(right)+'。'
    return {items,formula:s.account?'点左边的「碰到过涨停价的股票」就能看到每一笔。这里假设按第二天开盘价卖出。每笔盈亏＝（卖价 − 买价）× 成交股数 − 买卖两次的费用。甲和丁没有买到，不算盈亏。':undefined,result}
  },s=>s.revealed===4&&s.account)
  if (receipts) lab.dataset.recordSource=personal?'personal':'demo'
  return lab
}

const indexes=[980,1000,1010]

/** @type {import('./story.js').Lab} */
function opposite(state,save) {
  const initial={level:980,buy:-1,locked:false,tail:-1,day:0,missing:false,sell:false,did:0}
  const branchName=tail=>'看后面的走势'+(tail?'二':'一')
  const choiceName=buy=>buy?'决定明天开盘时买入':'继续留现金'
  // 每个选择占两位，后续一和二各一位。沿用旧记录里的 did。
  const bit=(buy,tail)=>1<<(buy*2+tail)
  const nextBranch=(did,buy)=>[0,1].find(tail=>!(did&bit(buy,tail)))
  return experiment(state,save,initial,queueingGaps[5],(s,change)=>{
    const today=indexDiff(s.level)
    const bars=oppositeBars(s.tail,s.day)
    const trade=s.locked&&s.day>0&&!s.missing?oppositeTrade(s.buy===1,s.tail,s.day):undefined
    const ending=s.day===2&&s.tail===0?'回看时才知道，从这里开始又涨了一段。':undefined
    const items=[queueOpposite({lab:true,bars,comparison:today,indexLevel:s.locked?undefined:s.level,ledger:trade,note:ending})]
    const status=buy=>['，两种走势都还没看','，还没看第二种走势','，还没看第一种走势','，两种走势都看完了'][(s.did>>(2*buy))&3]
    const guide=next=>s.did===15?'买入和留现金，两种走势都试过了。接着做下面的练习。':'买入'+status(1)+'。留现金'+status(0)+'。'+next
    const suggestedBuy=nextBranch(s.did,1)!==undefined?1:0
    const followBranch=s.buy>=0?nextBranch(s.did,s.buy):undefined
    const finishFocus=did=>{
      const tail=nextBranch(did,s.buy)
      return tail===undefined?'again':'想看后来哪种走势'+tail
    }
    if (!s.locked) {
      items.push(switches('指数收在多少点',indexes,s.level,level=>change({level}),n=>'指数收 '+whole(n)))
      let next='点“指数收 980”继续。'
      if (s.level===980) {
        items.push(switches('收盘后，你决定明天怎么买',[1,0],s.buy,buy=>change({buy}),choiceName))
        next=s.did===0?'先选买入或留现金。':'接着点“'+choiceName(suggestedBuy)+'”。'
        if (s.buy>=0) {
          next='点“记下我的选择，再看后来怎么走”。'
          items.push(action('seal','记下我的选择，再看后来怎么走',()=>change({locked:true},'想看后来哪种走势'+(followBranch??0)),true))
        }
      }
      return {items,formula:guide(next),
        result:'这只股票当天比指数多涨了 '+today.difference+' 个百分点。'+(today.opposite?
          '指数跌了，这只股票却涨了。你有 3,000 元。如果决定买，明天开盘买 100 股，后天收盘全部卖掉。每次成交扣 5 元。':'这一次，没有出现指数下跌、股票上涨的情况。')}
    }
    items.push(switches('想看后来哪种走势',[0,1],s.tail,tail=>change({tail,day:0,missing:false,sell:false},'next'),branchName))
    if (s.tail>=0&&s.day<2) items.push(action('next','看第 '+(s.day+1)+' 天',()=>{
      const day=s.day+1
      const did=day===2&&!s.missing?s.did|bit(s.buy,s.tail):s.did
      change({day,did,sell:false},day<2?'next':s.missing?'missing':finishFocus(did))
    },true))
    if (s.day>0) items.push(action('missing',s.missing?'换回买单和卖单都够的情况':'拿掉买卖双方愿意成交的股数',()=>{
      const did=s.missing&&s.day===2?s.did|bit(s.buy,s.tail):s.did
      change({missing:!s.missing,sell:false,did},s.missing?(s.day===2?finishFocus(did):'next'):'missing')
    }))
    if (s.day>0&&!s.missing&&s.buy===0) items.push(action('sell','试着卖出',()=>change.answer({sell:true},'sell')))
    items.push(action('again','回到当天收盘',()=>change({locked:false,buy:-1,tail:-1,day:0,missing:false,sell:false},
      '收盘后，你决定明天怎么买'+(suggestedBuy?0:1))))
    if (s.tail<0) return {items,formula:guide('点“'+branchName(followBranch??0)+'”。'),result:s.buy?'你决定明天买入。':'你决定先留着现金。'}
    if (!s.day) return {items,formula:guide('点“看第 1 天”。'),result:'你还没看后面的价格。'}
    if (s.missing) return {items,formula:guide('点“换回买单和卖单都够的情况”。'),result:'不知道第二天有多少人愿意买卖，只看得出价格涨跌。你买到了几股、卖了多少钱，都还算不出来。'}
    const next=s.day===1?'点“看第 2 天”。':
      followBranch!==undefined?'点“'+branchName(followBranch)+'”。':'点“回到当天收盘”，再'+(s.buy?'选留现金。':'选买入。')
    const judgment=s.sell?judged(false,'','你没有买入股票，手里没股可卖。点「回到当天收盘」，换成明天买入再试。','sell'):undefined
    return {items,judgment,formula:guide(next),
      result:s.buy===1?s.day===2?'你按每股 23 元买入。买、卖两笔一共扣了 10 元。和一直留着现金相比，'+(trade.delta>0?'多 ':'少 ')+yuan(Math.abs(trade.delta))+'。':
        '你在开盘时按每股 23 元买了 100 股，现金还剩'+yuan(trade.cash)+'。今天还不能卖。':'现金一直是 3,000 元。'}
  },s=>s.did===15)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const queueingLab={1:lookAtTape,2:enterQueue,3:sameSummary,4:comparePools,5:opposite}
