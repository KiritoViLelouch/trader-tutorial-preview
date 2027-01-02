import {el} from './dom.js'
import {money} from './numbers.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {action,experiment,row,switches} from './experiment.js'
import {confirmTrade} from './dialog.js'
import {more,selectOne} from './chart-tools.js'
import {lockedHolding,lockedAllocation,lockedReentry,lockedSwap,lockedReserve} from './locked-visuals.js'
import {lockedGaps} from './locked.js'
import {accounts,fee,quotes,atPrice,sellToday,halfVsAll,buyOnce,cashDifference,cashGap,journey} from './locked-math.js'

// 情景旧稿也用到原有的选项，这里只改动手图的显示名称。
const plans=['持有','卖 100 股，等股价更低再买回','卖 100 股，留下现金','全卖掉，换成 200 股备选股','全卖掉，留下现金']
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const relative=n=>n===0?'一样多':(n>0?'多 ':'少 ')+yuan(Math.abs(n))
const old=accounts[0]
const trial='这里用模拟数据。假设按图上的价格买或卖，都有人愿意和你交易，一张单就能全部成交。图里的成交量不能告诉你自己的单子能不能成交。'
const sale=n=>({label:'卖出 '+n+' 股',amount:n*old.price,fee})
const note=t=>el('p','note',t)
const receipt=()=>more('看看当初买入时花了多少钱','50 × 200 ＋ 6 ＝ 10,006 元，加上现金 206 元，起初共 10,212 元。今天 9,206 元，比当初少 1,006 元。买入时的费用已经付过了，不再扣一次。')
const branches=['原来的股票后来涨了','原来的股票后来跌了']
const basis=['和今天的价格比','和当初的买价比']
const dates=['今天','明天开盘','最后一天收盘']
const accountItems=['看看现金','看看还剩多少股','看看付了多少费用']
function accountBook() {
  const body=el('div','')
  const panel=more('把这一步的账摊开',body)
  return (cash,shares,fees)=>{
    body.replaceChildren(...[cash,shares,fees].map((text,i)=>{
      const entry=note('')
      entry.append(el('strong','',accountItems[i]+'　'),text)
      return entry
    }))
    return panel
  }
}
function inspect(items,s,change,cash,shares,fees) {
  items.push(switches('查这笔账',[0,1,2],s.audit,k=>change({audit:s.audit===k?-1:k}),i=>accountItems[i]))
  if (s.audit>=0) items.push(note([cash,shares,fees][s.audit]))
}

/** @type {import('./story.js').Lab} */
const holding=(state,save)=>{
  const audit=accountBook()
  return experiment(state,save,
  {date:0,path:0,open:false,basis:0,missing:false,reachedClose:false},lockedGaps[1],(s,change)=>{
    const {stock}=quotes(0,s.path)
    const walked=s.reachedClose||s.date===2||s.open||s.missing||(s.reachedClose==null&&state.tried)
    const price=s.missing?null:[old.price,stock[1].open,stock[2].close][s.date]
    const {marketValue,total}=atPrice(old.cash,old.shares,price)
    const origin=s.open&&s.basis===1?old.oldPrice:old.price
    const basisLine=s.open?{label:origin===old.price?'今天':'当初的买价',price:origin}:undefined
    /** @type {HTMLElement[]} */
    const items=[lockedHolding({cash:old.cash,shares:old.shares,price,marketValue,total,
      priceLabel:dates[s.date],basis:basisLine,bars:s.missing?[]:stock.slice(0,s.date===2?3:1),selected:s.date===2?2:0}),
      switches('看哪一刻',walked||s.date===1?[0,1,2]:[0,1],s.missing?-1:s.date,
        date=>change({date,missing:false,reachedClose:!!walked||date===2}),i=>dates[i])]
    if (walked) {
      if (s.date>0) items.push(action('next-path','换一种后来的走势',()=>change({path:1-s.path,missing:false})))
      items.push(row(action('ticket',s.open?'收起当初的买入记录':'翻开当初的买入记录',()=>change({open:!s.open,basis:s.open?0:1})),
        action('missing',s.missing?'把股价放回来':'看看没有报价时怎么算',()=>change({missing:!s.missing}))))
    }
    if (s.open) items.push(switches('想从哪一天开始比',[0,1],s.basis,basis=>change({basis}),i=>basis[i]))
    items.push(audit('手里还有 206 元现金。','没有交易，仍是 200 股。','这一节只看价格，不计费用。'))
    if (price==null) return {items,result:'没有报价，就不知道这些股票值多少钱。手里的现金还是 206 元，不能把股价当作 0 元来算。'}
    const delta=(price-origin)*old.shares
    const result=s.date===0?'今天还有 200 股，值 9,000 元。':'同样是 200 股。'
    return {items,formula:'200 × '+money(price)+' ＋ 206 ＝ '+yuan(total)+'。每股涨跌 1 元，200 股的总价就跟着涨跌 200 元。',
      result:result+(s.date===2?'这几天总值比今天'+relative(total-9206)+'。':'')+
        (s.open?'每股按 '+money(origin)+' 元作起点，200 股的市值'+(s.basis?'比买入时':'比今天')+relative(delta)+'。':'')}
  },s=>s.date===2&&!s.missing)
}

const salePlans=[0,2,4]
const sellLabels=['两份都留下','卖一份留一份','两份一起卖']

/** @type {import('./story.js').Lab} */
const allocation=(state,save)=>{
  const audit=accountBook()
  return experiment(state,save,
  {plan:-1,path:-1,lower:false,missed:false},lockedGaps[2],(s,change)=>{
    const chosen=s.plan>=0
    const slip=sellToday(old,chosen&&!s.missed?s.plan:0)
    const end=chosen&&s.path>=0
    const price=end?quotes(0,s.path).stock[2].close-Number(s.lower):old.price
    const {total}=atPrice(slip.cash,slip.shares,price)
    function decide(plan) {
      const set=()=>change({plan,path:-1,lower:false,missed:false})
      if (!plan) set()
      else confirmTrade({side:'sell',quantity:sellToday(old,plan).wanted,price:old.price,name:'原股',fee,
        description:trial+'点取消，就回到刚才的结果。'},set)
    }
    /** @type {HTMLElement[]} */
    const items=[lockedAllocation({lab:true,cash:slip.cash,shares:slip.shares,total,
      receipt:slip.sold?sale(slip.sold):undefined,
      reference:{label:end?'如果一直没卖':'今天卖出以前',total:atPrice(old.cash,old.shares,price).total}}),
      switches('这两份股票怎么处理',salePlans,s.missed?-1:s.plan,decide,n=>sellLabels[salePlans.indexOf(n)])]
    if (chosen) {
      items.push(switches('看最后一天',[0,1],s.path,path=>change({path,lower:false}),i=>branches[i]))
      if (end) {
        items.push(action('cut',s.lower?'恢复最后一天收盘价':'再差 1 元会怎样',()=>change({lower:!s.lower})))
      }
      if ((end||s.missed)&&s.plan) items.push(action('failure',s.missed?'回到成交的例子':'看看没卖掉会怎样',()=>change({missed:!s.missed})))
      items.push(audit('原来的现金有 206 元，卖掉股票扣完费用又收到 '+yuan(slip.received)+'。','200 − '+slip.sold+' ＝ '+slip.shares+' 股。',
        '今天成交 '+slip.tickets+' 单，付 '+yuan(slip.tickets*fee)+'。'+(slip.sold===200?'全卖掉以后，比当初少了 1,012 元。':'')))
    }
    items.push(receipt())
    const effect=slip.shares?'每股涨跌 1 元，账户总值就跟着涨跌 '+yuan(slip.shares)+'。':'股票已经全部卖完，股价再变也不影响账户总值。'
    const compare=end&&slip.sold?'同样收在 '+yuan(price)+'，留一半比全卖'+relative(halfVsAll(old,price))+'。':''
    return {items,formula:chosen?(end?'最后一天收盘 ':'现价 ')+money(price)+' × '+slip.shares+' ＋ '+money(slip.cash,0)+' ＝ '+yuan(total)+'。'+
      (end?'比今天 '+yuan(slip.start)+relative(total-slip.start)+'。':'')+(s.lower?slip.shares?'比刚才少 '+yuan(slip.shares)+'。':'和刚才一样。':''):'每份 100 股。选一种做法，卖出前要确认。',
      result:(s.missed?'没成交，不扣费。':'')+'其中可用现金 '+yuan(slip.cash)+'，还留 '+slip.shares+' 股。'+effect+compare}
  },s=>s.path>=0)
}

const openings=[42,44.95,44.88,45,48]
const openLabels=['开盘价 42 元','比卖价低 5 分','比卖价低 12 分','开盘价 45 元','开盘价 48 元']

/** @type {import('./story.js').Lab} */
const reentry=(state,save)=>experiment(state,save,
  {fresh:false,opening:-1,end:false,audit:-1},lockedGaps[3],(s,change)=>{
    const slip=sellToday(old,1,s.fresh)
    const opening=openings[s.opening]
    const order=!s.fresh&&opening!=null?buyOnce(slip,opening):undefined
    const path=opening===42?1:opening===48?0:-1
    const last=s.end&&order&&path>=0?journey(0,1,path):null
    const gap=order?cashDifference(order):null
    const cutoff=order?money(opening)+' 元开盘':'明天的开盘价是多少'
    const cash=order?.cash??slip.cash
    const shares=order?.shares??slip.shares
    /** @type {HTMLElement[]} */
    const items=[lockedReentry({cash,shares,total:last?.final.total,
      sell:slip.sold?sale(100):{label:'今天没有能卖的股票',detail:'没卖掉'},
      buy:slip.sold?order?.bought?{label:cutoff,amount:opening*100,fee}:{label:cutoff,detail:order?'没有买入':'只试一次'}:undefined,
      reference:{label:'没动',shares:200,cash:gap==null?undefined:206,total:last?.final.reference},
      bars:last?.stock,selected:2})]
    if (!s.fresh) {
      items.push(switches('换一个明天的开盘价',[0,1,2,3,4],s.opening,opening=>change({opening,end:false}),i=>openLabels[i]))
      if (order&&path>=0) items.push(action('close',last?'回到明天开盘时':order.bought?'看看这几天一共少了多少钱':'到最后一天再比',()=>change({end:!s.end}),true))
    }
    items.push(action('fresh',s.fresh?'换回以前买的股票':'假设 200 股都是今天买的',()=>change({fresh:!s.fresh,opening:-1,end:false,audit:-1})))
    inspect(items,s,change,s.fresh?'现金 206 元没动。':'卖后 4,700 元。买入支出 '+yuan(order?.spent??0)+'，剩 '+yuan(cash)+'。',
      '200 − '+slip.sold+' ＋ '+(order?.bought??0)+' ＝ '+shares+' 股。','新增成交 '+(order?.tickets??slip.tickets)+' 单，收费 '+yuan(order?.fees??slip.tickets*fee)+'。')
    items.push(more('今天买的能卖吗？','今天才买的普通 A 股，今天还不能卖。图里卖的是以前买的股票。'))
    if (s.fresh) return {items,result:'200 股都是今天买的，今天不能卖。所以没卖出那 100 股，也没有买回，现金还是 206 元。'}
    if (!order) return {items,result:'卖后现金 4,700 元，只剩 100 股。等明天开盘，低于 45 元且钱够才买回。'}
    const why=order.shortage?'买入还差 '+yuan(order.shortage)+'。':'开盘价没有比卖价低。'
    const result=gap==null?why+'你没买回来，比一直拿着少了 100 股。'+(last?'和同一天一直拿着的账户比，总共少了 '+yuan(-last.final.againstHolding)+'。':path<0?'两边的股数不同，只比现金看不出谁的钱多。':'两边的股数不同，只比现金看不出谁的钱多。点「到最后一天再比」。'):
      '买回来了。两边都是 200 股，'+(gap===0?'现金和一直拿着时一样多':'手里的现金比一直拿着时'+relative(gap))+'。'
    const formula=gap==null?'没有买回，不用再付一次费用。':'（45 − '+money(opening)+'）× 100 − 12 ＝ '+signed(gap)+'。'
    return {items,formula,result:result+(last?'最后一天收 '+money(last.stock[2].close)+' 元，从今天起总值'+relative(last.final.fromToday)+'。':
      (path<0?'这张记录只写到明天开盘。想看到最后一天，选「开盘价 42 元」或「开盘价 48 元」。':''))}
  },s=>s.fresh||s.opening>=0)

/** @type {import('./story.js').Lab} */
const swap=(state,save)=>{
  const audit=accountBook()
  return experiment(state,save,
  {stage:0,path:1,other:0,open:40},lockedGaps[4],(s,change)=>{
    const sold=s.stage>0
    const attempted=s.stage>=2
    const end=s.stage>=3
    const {stock,alternative,final}=journey(0,3,s.path,{other:s.other})
    const slip=sellToday(old,sold?3:0)
    const order=attempted?buyOnce(slip,s.open):null
    const cash=order?.cash??slip.cash
    const shares=order?.shares??slip.shares
    const newShares=!!order?.bought
    const test=s.open===46&&attempted
    const buy=open=>{
      const apply=()=>change({open,stage:2,path:1,other:0},open===40?'reveal':'return')
      if (buyOnce(slip,open).shortage) apply()
      else confirmTrade({side:'buy',price:open,quantity:200,fee,name:'备选股',description:trial},apply)
    }
    /** @type {HTMLElement[]} */
    const items=[lockedSwap({originalLabel:'原来的股票',cash,shares,holding:newShares?'手里的备选股':'手里原来的股票',total:end?final.total:undefined,
      original:stock.slice(0,end?3:1),candidate:test?[]:alternative.slice(0,end?3:1),
      candidateQuote:attempted&&!end?{label:test?'换一个开盘价试试':'明天开盘',price:s.open}:undefined,
      receipt:newShares?{label:'买入 200 股',amount:8000,fee}:sold?sale(200):undefined,
      reference:{label:'假如没换股',shares:200,detail:'原来的股票一直留着，还有 206 元现金。'}})]
    if (!sold) items.push(action('sell','先卖掉原来的股票',()=>confirmTrade({side:'sell',price:45,quantity:200,fee,name:'原股',description:trial},
      ()=>change({stage:1},'buy')),true))
    else if (!attempted||test) items.push(action('buy','按每股 40 元买 200 股备选股',()=>buy(40),true))
    else if (!end) items.push(action('reveal','看两只最后一天的收盘价',()=>change({stage:3},'other'),true))
    else {
      items.push(action('other','换一种备选股走势',()=>change({other:1-s.other,stage:Math.max(4,s.stage)})))
      if (s.stage>=4) items.push(action('stock','换一种原股走势',()=>change({path:1-s.path,stage:5})))
    }
    if (end) items.push(action('check','把备选股的开盘价改成 46 元',()=>buy(46)))
    if (sold) items.push(action('return','回到今天重新试一次',()=>change({stage:0,open:40})))
    items.push(audit((end?'最后一天，如果没换股票，账户总值是 206 ＋ 200 × '+stock[2].close+' ＝ '+yuan(final.reference)+'。':'')+
      (newShares?'换了股票，买 200 股备选股花了 8,000 元，再付 6 元费用。用卖完原股后的现金减掉这笔开销，9,200 − 8,006 ＝ 1,194 元。':'现金 '+yuan(cash)+'。'),
      '原股 '+slip.shares+' 股，备选股 '+(order?.alternative??0)+' 股。','从今天起成交 '+(order?.tickets??slip.tickets)+' 单，共付 '+yuan(order?.fees??slip.tickets*fee)+'。'))
    if (!sold) return {items,result:'今天有 200 股原股，现金 206 元。先卖，等到账再看能不能换。'}
    if (!order) return {items,result:'开头问，连一手都买不起会怎样？那就一股也买不到，钱还在账户里。这张图换个例子。卖完有 9,200 元，买一手够了。这道练习要买两手，也就是 200 股。先按每股 40 元买，看到最后一天再试 46 元，看看两手还能不能一次买齐。'}
    if (order.shortage) return {items,formula:'46 × 200 ＋ 6 ＝ 9,206 元。',result:'这张单没买成。买一手 100 股，钱够。这张单要一次买 200 股，每股 46 元，光买股票就要 9,200 元。付费用还差 6 元，单子不会自动改成一手。现在手里有 9,200 元现金，两只股票都没有了。'}
    if (!end) return {items,formula:'40 × 200 ＋ 6 ＝ 8,006 元。',result:'换完以后还剩 1,194 元现金。点「看两只最后一天的收盘价」，在同一天比两份账。'}
    return {items,formula:'换后 1,194 ＋ 200 × '+alternative[2].close+' ＝ '+yuan(final.total)+'。',
      result:'换了股票的账户，最后一天比今天'+relative(final.fromToday)+'。和最后一天没换股票的账户比，'+relative(final.againstHolding)+'。'}
  },s=>s.stage>=3)
}

function requested(raw) {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(raw.trim().replaceAll(',',''))) return null
  const value=readAmount(raw)
  return Number.isFinite(value)?value:null
}

/** @type {import('./story.js').Lab} */
const reserve=(state,save)=>{
  // 重算保留同一个输入框，避免手机每敲一位就收起键盘。
  const field=numericInput('明早至少留','元','reserve')
  field.input.dataset.focus='reserve'
  field.input.maxLength=14
  const amount=row(field.node,el('div',''))
  amount.setAttribute('role','group')
  amount.setAttribute('aria-label','明早至少留多少钱')
  const audit=accountBook()
  return experiment(state,save,
  {plan:-1,path:-1,oldPrice:50,open:false,raw:''},lockedGaps[5],(s,change)=>{
    const need=requested(s.raw)
    const plan=selectOne('选一种做法',[-1,0,1,2,3,4],s.plan,plan=>change({plan,open:false}),
      i=>i<0?'先选一种做法':plans[i])
    /** @type {HTMLElement[]} */
    const items=[plan]
    if (s.plan<0) return {items,result:'今天原股 200 股，每股 45 元，另有 206 元。要留多少现金由你定。'}
    if (field.input.value!==s.raw) field.input.value=s.raw
    field.input.oninput=()=>change({raw:field.input.value},'reserve')
    const presets=switches('试一个金额',[0,1000,5000],need,n=>change({raw:String(n)}),yuan)
    amount.lastElementChild.replaceWith(presets)
    items.push(amount)
    items.push(switches('后来股价怎么走',[0,1],s.path,path=>change({path}),i=>branches[i]))
    const invalid=need==null&&!!s.raw.trim()
    const message=invalid?'请填非负金额，最多九位整数、两位小数。':'先填明早至少要留多少钱，才知道现金够不够。'
    if (s.path<0) return {items,result:need==null?message:'想留 '+yuan(need)+'。选原来的股票后来涨了还是跌了，看看现金够不够。'}
    const {slip,order,final,stock,alternative}=journey(0,s.plan,s.path,{oldPrice:s.oldPrice})
    const shortfall=cashGap(order.cash,need)
    items.splice(1,0,lockedReserve({cash:order.cash,need,shortfall:shortfall??undefined,shares:order.shares,
      asset:order.alternative?'手里的备选股':'手里原来的股票',total:final.total,basis:s.open?{label:'最初买价',price:s.oldPrice}:undefined}))
    items.push(action('basis',s.open?'收起当初的买入记录':'翻开当初的买入记录',()=>change({open:!s.open})))
    if (s.open) items.push(switches('只改第一次买入的价格',[50,52],s.oldPrice,oldPrice=>change({oldPrice}),yuan))
    items.push(audit('卖后 '+yuan(slip.cash)+'，明早买入支出 '+yuan(order.spent)+'。','还拿着原股 '+order.stock+' 股、备选股 '+order.alternative+' 股。',
      '今天起共成交 '+order.tickets+' 单，付 '+yuan(order.fees)+'。第一次买股票的费用已经付过。'))
    const cash=shortfall==null?message:shortfall?'明天现金差 '+yuan(shortfall)+'。':'明天现金够。'
    const history=s.open?'比当初的 '+yuan(slip.principal)+relative(final.fromPurchase)+'。'+(s.oldPrice===52?'当初为这 200 股付的钱也多了 400 元。':''):''
    return {items,result:cash+'最后一天比今天 9,206 元'+relative(final.fromToday)+'。'+history,
      formula:'原股明天开盘 '+money(stock[1].open)+' 元，最后一天收盘 '+money(stock[2].close)+' 元。'+
        (s.plan===3?'备选股明天开盘 40.00 元，最后一天收盘 '+money(alternative[2].close)+' 元。':'')+
        (s.plan===1?(order.bought?'买回了 100 股。':'开盘价没有低于卖价，所以没买回。'):'')}
  },s=>s.plan>=0&&s.path>=0&&requested(s.raw)!=null)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const lockedLab={1:holding,2:allocation,3:reentry,4:swap,5:reserve}
