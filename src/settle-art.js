import {el} from './dom.js'
import {whole} from './numbers.js'
import {range} from './widgets.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {settleGaps} from './settle.js'
import {wallet,payment,marginGap,businessDay,nextBusinessDay,receiptDays,allocation} from './settle-math.js'
import {walletTicket,cashFolder,ruleNotice,stampedSlip,sourceSlip} from './settle-visuals.js'

/** @type {import('./story.js').Lab} */
function ticket(state,save) {
  const initial = {entry:'整股',budget:7,cash:7,broker:'甲',type:'限价',listed:true}
  /** @type {ReturnType<typeof range>} */
  let slider
  return experiment(state,save,initial,settleGaps[1],(sample,change,preview)=>{
    const {entry,budget,cash,broker,type,listed} = sample
    const order = wallet(sample)
    const fractional = entry==='按金额'
    if (!slider) {
      slider = range({label:'这次打算花多少美元？',min:0,max:40,step:1,value:budget,stepper:true,showValue:false,
        format:n=>n+' 美元',onInput:n=>preview({budget:n})})
      const done = ()=>change({budget:slider.input.valueAsNumber})
      slider.input.addEventListener('change',done)
      slider.node.addEventListener('click',e=>{
        if (e.target instanceof Element && e.target.closest('button')) done()
      })
    }
    slider.set(budget)
    const items = [
      row(switches('按股数买，还是按金额买？',['整股','按金额'],entry,v=>change({entry:v}),v=>v==='整股'?'按整股买':'按金额买零头'),
        switches('账户里有多少美元？',[7,40],cash,n=>change({cash:n}),n=>'账户里有 '+n+' 美元')),
      walletTicket(budget,order.quantity,fractional),slider.node]
    if (fractional) {
      items.push(switches('换一家券商，看看它收什么单',['甲','乙'],broker,b=>change({broker:b}),b=>b==='甲'?'看看券商甲收不收':'看看券商乙收不收'),
        row(switches('想不想写最高买价？',['市价','限价'],type,t=>change({type:t}),t=>t==='市价'?'不写最高买价':'写好最高买价'),
          action('list',listed?'换成一只券商不让买零头的股票':'换回溪湾纸业的股票',()=>change({listed:!listed}))))
    }
    const result = order.allowed ?
      (fractional ? '券商'+broker+'收这种碎股单。':'券商收这张买整股的单。')+
        '按 20 美元一股来算，能买 '+order.quantity+' 股，买完还剩 '+(cash-order.spent)+' 美元。' :
      order.reason+'。单子没送出去，账户里还有 '+cash+' 美元。'
    return {items,result}
  })
}

/** @type {import('./story.js').Lab} */
function cashPage(state,save) {
  const initial = {settled:20,qty:2,open:false,applied:false,kind:'现金账户',sold:false,account:'甲'}
  return experiment(state,save,initial,settleGaps[2],({settled,qty,open,applied,kind,sold,account=settled===0?'乙':'甲'},change)=>{
    const {need,missing,left} = payment(settled,qty)
    /** @type {HTMLElement[]} */
    const items = [switches('哪一种账户？',['现金账户','保证金账户'],kind,k=>change({kind:k}),
      k=>k==='现金账户'?'看不用借钱的账户':'看可以借钱的账户')]
    if (kind==='保证金账户') return {items,result:'这种账户可以按约定向券商借钱。想知道什么时候会借钱，先查看券商的规定。下一节可以试。'}
    items.push(cashFolder(account,settled,need,open,applied,()=>change({open:!open}),()=>change({applied:true,sold:false}),
      (name,cash)=>change({...initial,settled:cash,open:true,account:name},'folder-'+name)))
    if (!open) return {items,result:'这两个账户都写着可以买 20 美元。打开其中一个，看看钱已经到了多少。'}
    items.push(switches('换个已到账的金额再试',[20,15,0],settled,n=>change({settled:n,sold:false}),n=>'把已到账的钱改成 '+n+' 美元'),
      switches('这笔要买几股？',[2,1],qty,n=>change({qty:n,sold:false}),n=>'试买 '+n+' 股'))
    if (applied) items.push(action('same-day-sale',sold?'回到刚买完的时候':'试试今天就卖掉',()=>change({sold:!sold}),true))
    const formula = '每股 10 美元，买 '+qty+' 股要 '+need+' 美元。先用已经到账的钱。'
    const result = !applied ? '点买入按钮，看看这笔钱够不够当场付清。' :
      sold ? missing ? '买股票的钱还没付清，今天就卖可能犯规。等钱到了再卖。' :
        '买股票时钱已经付清，按这个例子，今天卖不会因为交收犯规。' :
      missing ? '买单用到了还在路上的钱，还差 '+missing+' 美元没有付清。这家模拟券商允许先买。' :
      '买股票的钱已经付清了，可以试着今天卖。已到账的钱还剩 '+left+' 美元。'
    return {items,formula,result}
  },s=>s.applied || s.kind==='保证金账户')
}

const old = '仍在过渡'
const current = '已切换'
const noticeChoice = {'仍在过渡':'打开还用旧规定的通知','已切换':'打开已经用新规定的通知','未说明':'打开没写明用哪一套的通知'}
const noticeData = {'两项齐全':'看数字都写全的通知','缺净值':'看看没写你有多少钱的通知','缺要求':'看看没写券商要多少钱的通知'}

/** @type {import('./story.js').Lab} */
function notice(state,save) {
  const initial = {mode:old,oldValue:24000,when:'收盘',info:'两项齐全'}
  return experiment(state,save,initial,settleGaps[3],({mode,oldValue,when,info},change)=>{
    const choices = switches('打开 2026 年 12 月的券商通知',[old,current,'未说明'],mode,m=>change({mode:m}),m=>noticeChoice[m])
    if (mode==='未说明') return {items:[choices,ruleNotice(mode,'',null,null,null)],
      result:'这封 2026 年 12 月的通知没说你用哪套规定。点下面的问句，复制后拿去问券商。'}
    const previous = mode===old
    const equity = previous ? oldValue : info==='缺净值' ? null : 2900
    const need = previous ? 25000 : info==='缺要求' ? null : when==='收盘'?2500:3000
    const gap = marginGap(mode,equity,need)
    const items = [choices,ruleNotice(mode,previous?'已认定':when,equity,need,gap)]
    if (previous) {
      items.push(switches('账户里你自己的钱',[24000,25000],oldValue,v=>change({oldValue:v}),v=>'试试自己有 '+whole(v)+' 美元'))
      return {items,formula:'这个账户用旧规定。券商已经按它当天买卖的次数，把它列入典型日内交易者（PDT）。这里要查账户里有没有 25,000 美元自有资金。',
        result:'这家券商在 2026 年 12 月还用旧规定。'+(gap?'差 '+whole(gap)+' 美元。':'账户里的钱刚好够券商要求的数，单子还要等成交。')}
    }
    items.push(row(action('when',when==='收盘'?'看看上午的钱够不够':'看看收盘时的钱够不够',()=>change({when:when==='收盘'?'上午':'收盘'})),
      ...['两项齐全','缺净值','缺要求'].map((kind,i)=>{
        const item = action('given'+i,noticeData[kind],()=>change({info:kind}))
        item.setAttribute('aria-pressed',String(kind===info))
        return item
      })))
    const result = gap==null?'通知里的数字没写全，先不能算。请问券商。':gap?'上午多买以后，账户里的自有资金还差 '+gap+' 美元。券商要不要你补钱，要看它另外发的通知。':
      '收盘时自有资金够了，差 0 美元。上午要是不够，券商还是会单独算。'
    return {items,formula:'日内保证金，是白天还拿着股票时，券商要求你用自己的钱撑住的金额。',
      result:'这家券商在 2026 年 12 月已经换了新规定。'+result}
  })
}

const receipts = [
  {label:'看星期五卖出',day:18,time:'10:00',side:'卖方'}, {label:'看星期一买入',day:14,time:'10:00',side:'买方'},
  {label:'看假日以前卖出',day:24,time:'10:00',side:'卖方'}, {label:'看星期一夜盘卖出',day:14,time:'21:30',side:'卖方'},
  {label:'看星期日夜盘卖出',day:20,time:'21:30',side:'卖方'}]
const steps = (day,end)=>Array.from({length:end-day},(_,i)=>day+i+1)

/** @type {import('./story.js').Lab} */
function receipt(state,save) {
  const initial = {example:0,side:'卖方',filled:true,first:false,last:false,wrong:0}
  return experiment(state,save,initial,settleGaps[4],({example,side,filled,first,last,wrong},change)=>{
    const {day,time} = receipts[example]
    const asset = side==='卖方'?'卖股票的钱':'买到的股票'
    const clock = day+'日 '+time
    const dates = receiptDays(day,time==='10:00'?600:1290,filled)
    const items = [
      switches('选一张十二月的成交单',receipts.map((_,i)=>i),example,i=>change({...initial,example:i,side:receipts[i].side}),i=>receipts[i].label),
      stampedSlip(clock,asset,first?dates?.trade??null:null,last?dates?.due??null:null),
      row(switches('这张单是买入还是卖出？',['买方','卖方'],side,s=>change({side:s}),s=>s==='买方'?'看买到的股票哪天到':'看卖股票的钱哪天到'),
        action('fill',filled?'试试这笔没有成交':'再看已经成交的情况',()=>change({filled:!filled,first:false,last:false,wrong:0})))]
    if (!dates) return {items,result:filled?'现在还不能确定算哪一天成交，先查看券商给的确认记录。':'这笔单子没有成交，先不要盖章。'}
    const {trade,due} = dates
    if (!first) {
      const choices = [day,nextBusinessDay(day)]
      items.push(switches('选哪天成交，盖第一枚章',choices,wrong,d=>change.answer({first:d===trade,wrong:d===trade?0:d}),d=>d+' 日'))
      const prompt = time==='21:30'?'这笔在夜盘成交，按下一个交易日算。':'这笔在平常开市时段成交，按当天算。'
      const judgment = wrong ? judged(false,'','成交日期盖错了。','选哪天成交，盖第一枚章'+choices.indexOf(wrong)) : undefined
      const result = wrong ? '钟上是 '+clock+'，但这笔按 '+trade+' 日成交。'+prompt : '先点成交算在哪一天，盖第一枚章。'
      return {items,result,judgment}
    }
    if (!last) {
      const days = steps(trade,due)
      const result = wrong?'这笔要跳过 '+wrong+' 日，'+(wrong===25?'节假日不办交收。':'周末不办交收。'):'这笔按 '+trade+' 日成交。再点下一个能办交收的日子，盖第二枚章。'
      items.push(switches('选哪天交清，盖第二枚章',days,wrong,d=>change.answer({last:d===due,wrong:d===due?0:d}),
        d=>d+' 日'+(businessDay(d)?'':d===25?'（节假日）':'（周末）')))
      const judgment = judged(!wrong,'你选对了成交算在哪一天。','这一天不能交钱和交股票。',wrong?'选哪天交清，盖第二枚章'+days.indexOf(wrong):undefined)
      return {items,result,judgment}
    }
    return {items,judgment:judged(true,'你也选对了交清的日期。',''),result:'纽约时间 '+clock+' 成交，算作 '+trade+' 日的交易。'+asset+'预计 '+due+' 日到。'}
  },s=>s.last)
}

const fromSale = '可用待收款'
const original = '原有现金足够'
const refused = '不接待收款'
const cashLabels = {'可用待收款':'试试可以先用没到账的钱','原有现金足够':'试试原来就有够用的现金','不接待收款':'试试券商不收没到账的钱'}

/** @type {import('./story.js').Lab} */
function source(state,save) {
  const start = {mode:fromSale,step:0}
  return experiment(state,save,start,settleGaps[5],({mode,step},change)=>{
    const cash = mode===original?20:0
    const funds = allocation(cash,step?20:0,14,step>=2?20:0,mode!==refused)
    const day = step===5?15:14
    const sold = step>=4
    const paid = funds.paidDay!=null && funds.paidDay<=day
    const source = cash?'原来已经到账的 20':step?'卖甲的 20':''
    const assigned = funds.cost ? paid?'买乙的钱已经付清了':'这笔钱要拿来付乙，还没到':''
    const next = (n,t)=>action('step'+n,t,()=>change({step:n}))
    const items = [
      switches('换一种情况再试',[fromSale,original,refused],mode,m=>change({mode:m,step:0}),m=>cashLabels[m]),
      sourceSlip(day,source,assigned,sold?22:mode===refused?0:funds.free,sold?'卖乙的钱还没到：':'还没拿去买股票的钱：')]
    items.push(el('p','note','这次是纽约 '+day+' 日的正常交易时段，悉尼已经到了 '+(day+1)+' 日。要看哪天交清，先看成交单上记的是纽约哪一天。'))
    if (!step) {
      items.push(next(1,'先卖掉一股甲'))
      return {items,result:'周一。手里 1 股甲已付清，账户里另外有已经到账的 '+cash+' 美元。先卖甲，得 20 美元。'}
    }
    if (step===1) {
      items.push(next(2,'买两股乙'))
      return {items,result:'卖甲的 20 美元还在路上。账户里已经到账、能用的还有 '+cash+' 美元。每股 10 美元，试买 2 股乙。'}
    }
    if (funds.short) return {items,result:'还差 '+funds.short+' 美元已经到账的钱，买乙的单没送出。卖甲的钱也还没到。'}
    const formula = '买乙的 20 美元用的是'+(cash?'原来就到账的现金':'卖甲的钱')+'。买乙的钱'+(paid?'已经':'还没有')+'付清。'
    if (step===2) {
      items.push(row(next(cash?4:3,'试试今天就卖乙'),next(5,'等卖甲的钱到账再卖乙')))
      return {items,formula,result:'为比较两天的结果，两次都按 11 美元卖。真的下单，等到第二天不一定还是这个价。'}
    }
    if (step===3) {
      items.push(next(4,'试试照卖，看看会怎样'),next(2,'回到刚买完乙的时候'))
      return {items,formula,result:'卖甲的钱还没到，买乙的钱也没付清。今天卖掉乙，可能算善意违规。'}
    }
    items.push(next(2,'回到刚买完乙的时候'))
    const result = '卖出两股乙，一共是 2 × 11 ＝ 22 美元，'+nextBusinessDay(day)+' 日才能到账。'+
      (paid?'这次卖乙的时候已经付清，不算善意违规。'+(cash?'卖甲的钱另算。':'已经到账、还没用的钱仍是 0 美元。'):
        '虽然卖掉赚了钱，这一次还是可能违规。以后你可能要先有到账的钱才能买。查看券商给这个账户发的通知。')
    return {items,formula,result}
  },s=>s.step>=2)
}

/** @type {Record<number,import('./story.js').Lab>} */
const experiments = {1:ticket,2:cashPage,3:notice,4:receipt,5:source}
export function settleLab(part,state,save) {
  const lab = experiments[part](state,save)
  lab.classList.add('settle-controls')
  return lab
}
