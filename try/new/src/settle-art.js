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
      slider = range({label:'想花多少',min:0,max:40,step:1,value:budget,stepper:true,showValue:false,
        format:n=>n+' 美元',onInput:n=>preview({budget:n})})
      const done = ()=>change({budget:slider.input.valueAsNumber})
      slider.input.addEventListener('change',done)
      slider.node.addEventListener('click',e=>{
        if (e.target instanceof Element && e.target.closest('button')) done()
      })
    }
    slider.set(budget)
    const items = [
      row(switches('下单入口',['整股','按金额'],entry,v=>change({entry:v})),
        switches('现金余额，美元',[7,40],cash,n=>change({cash:n}),n=>'余额 '+n)),
      walletTicket(budget,order.quantity,fractional),slider.node]
    if (fractional) {
      items.push(switches('券商碎股说明',['甲','乙'],broker,b=>change({broker:b}),b=>b==='甲'?'甲只接市价':'乙两种都接'),
        row(switches('试哪种单',['市价','限价'],type,t=>change({type:t})),
          action('list',listed?'换名单外股票':'换回溪湾纸业',()=>change({listed:!listed}))))
    }
    const result = order.allowed ?
      (fractional ? broker+'的'+type+'单':'整股单')+'可报，按每股 20 美元算 '+order.quantity+' 股，余 '+(cash-order.spent)+' 美元。' :
      order.reason+'。未发单，余额仍有 '+cash+' 美元。'
    return {items,result}
  })
}

/** @type {import('./story.js').Lab} */
function cashPage(state,save) {
  const initial = {settled:20,qty:2,open:false,applied:false,kind:'现金账户'}
  return experiment(state,save,initial,settleGaps[2],({settled,qty,open,applied,kind},change)=>{
    const {need,missing,left} = payment(settled,qty)
    /** @type {HTMLElement[]} */
    const items = [switches('账户类型',['现金账户','保证金账户'],kind,k=>change({kind:k}))]
    if (kind==='保证金账户') return {items,result:'保证金账户（Margin Account）可以按约定向券商借钱。先查适用规则，下一节看通知。'}
    items.push(cashFolder(settled,need,open,applied,()=>change({open:!open}),()=>change({applied:true})))
    if (!open) return {items,result:'先翻开“可买 20 美元”，看看钱到手了吗。'}
    items.push(switches('已交收美元',[20,15,0],settled,n=>change({settled:n}),n=>'已到 '+n),
      switches('买几股',[2,1],qty,n=>change({qty:n}),n=>'买 '+n+' 股'))
    const formula = qty+' × 10 ＝ '+need+' 美元。已交收款优先。'
    const result = !applied ? '点已交收那一栏，试试能不能付清。' :
      missing ? '还差 '+missing+' 美元已交收款。若券商不接受待到账款，买单不发。' :
      '这笔已付清，可以试卖。已交收款还剩 '+left+' 美元。'
    return {items,formula,result}
  },s=>s.applied || s.kind==='保证金账户')
}

const old = '仍在过渡'
const current = '已切换'

/** @type {import('./story.js').Lab} */
function notice(state,save) {
  const initial = {mode:old,oldValue:24000,when:'收盘',info:'两项齐全'}
  return experiment(state,save,initial,settleGaps[3],({mode,oldValue,when,info},change)=>{
    const choices = switches('2026 年 12 月的券商通知',[old,current,'未说明'],mode,m=>change({mode:m}))
    if (mode==='未说明') return {items:[choices,ruleNotice(mode,'',null,null,null)],
      result:'2026 年 12 月，信息不足。点选问句，复制后向券商确认。'}
    const previous = mode===old
    const equity = previous ? oldValue : info==='缺净值' ? null : 2900
    const need = previous ? 25000 : info==='缺要求' ? null : when==='收盘'?2500:3000
    const gap = marginGap(mode,equity,need)
    const items = [choices,ruleNotice(mode,previous?'已认定':when,equity,need,gap)]
    if (previous) {
      items.push(switches('净值',[24000,25000],oldValue,v=>change({oldValue:v}),v=>'净值 '+whole(v)))
      return {items,formula:'旧制。这户已因当天买卖被认定为典型日内交易者（PDT），只比固定门槛。',
        result:'2026 年 12 月，这家仍按旧制。'+(gap?'差 '+whole(gap)+' 美元。':'刚好够门槛，不保证成交。')}
    }
    items.push(row(action('when',when==='收盘'?'翻回上午':'看收盘',()=>change({when:when==='收盘'?'上午':'收盘'})),
      ...['两项齐全','缺净值','缺要求'].map((kind,i)=>{
        const item = action('given'+i,kind,()=>change({info:kind}))
        item.setAttribute('aria-pressed',String(kind===info))
        return item
      })))
    const result = gap==null?'缺数据不算，先向券商确认。':gap?'上午多买后差 '+gap+' 美元，实际追缴另查通知。':
      '收盘缺口 0 美元，不能抹掉上午的不足。'
    return {items,formula:'日内保证金（Intraday Margin）是盘中持仓需要的自有资金。',
      result:'2026 年 12 月，已切换。'+result}
  })
}

const receipts = [
  {label:'周五',day:18,time:'10:00',side:'卖方'}, {label:'周一',day:14,time:'10:00',side:'买方'},
  {label:'假日前',day:24,time:'10:00',side:'卖方'}, {label:'周一夜',day:14,time:'21:30',side:'卖方'},
  {label:'周日夜',day:20,time:'21:30',side:'卖方'}]
const steps = (day,end)=>Array.from({length:end-day},(_,i)=>day+i+1)

/** @type {import('./story.js').Lab} */
function receipt(state,save) {
  const initial = {example:0,side:'卖方',filled:true,first:false,last:false,wrong:0}
  return experiment(state,save,initial,settleGaps[4],({example,side,filled,first,last,wrong},change)=>{
    const {day,time} = receipts[example]
    const asset = side==='卖方'?'卖款':'股票'
    const clock = day+'日 '+time
    const dates = receiptDays(day,time==='10:00'?600:1290,filled)
    const items = [
      switches('十二月回单',receipts.map((_,i)=>i),example,i=>change({...initial,example:i,side:receipts[i].side}),i=>receipts[i].label),
      stampedSlip(clock,asset,first?dates?.trade??null:null,last?dates?.due??null:null),
      row(switches('交易方向',['买方','卖方'],side,s=>change({side:s})),
        action('fill',filled?'试未成交':'恢复成交',()=>change({filled:!filled,first:false,last:false,wrong:0})))]
    if (!dates) return {items,result:filled?'归属不明，先查券商确认书。':'没有成交，两个章都不盖。'}
    const {trade,due} = dates
    if (!first) {
      const choices = [day,nextBusinessDay(day)]
      items.push(switches('盖交易日',choices,wrong,d=>change.answer({first:d===trade,wrong:d===trade?0:d}),d=>d+' 日'))
      const prompt = time==='21:30'?'本题的晚间夜盘算下一个交易日。':'这笔在常规时段，算成交当天。'
      const judgment = wrong ? judged(false,'','交易日盖错了。','盖交易日'+choices.indexOf(wrong)) : undefined
      const result = wrong ? '时钟 '+clock+'，回单归 '+trade+' 日。'+prompt : '先选交易日，盖第一枚章。'
      return {items,result,judgment}
    }
    if (!last) {
      const days = steps(trade,due)
      const result = wrong?'跳过 '+wrong+' 日，'+(wrong===25?'假日不交收。':'周末不计数。'):'交易日 '+trade+' 日。再点下一个交收营业日，盖交收章。'
      items.push(switches('盖交收日',days,wrong,d=>change.answer({last:d===due,wrong:d===due?0:d}),
        d=>d+' 日'+(businessDay(d)?'':d===25?' 假':' 休')))
      const judgment = judged(!wrong,'交易日对了。','这天不交收。',wrong?'盖交收日'+days.indexOf(wrong):undefined)
      return {items,result,judgment}
    }
    return {items,judgment:judged(true,'交收日也对了。',''),result:'美东 '+clock+' 成交。回单算 '+trade+' 日，'+asset+'预计 '+due+' 日正式交付。'}
  },s=>s.last)
}

const fromSale = '可用待收款'
const original = '原有现金足够'
const refused = '不接待收款'

/** @type {import('./story.js').Lab} */
function source(state,save) {
  const start = {mode:fromSale,step:0}
  return experiment(state,save,start,settleGaps[5],({mode,step},change)=>{
    const cash = mode===original?20:0
    const funds = allocation(cash,step?20:0,14,step>=2?20:0,mode!==refused)
    const day = step===5?15:14
    const sold = step>=4
    const paid = funds.paidDay!=null && funds.paidDay<=day
    const source = cash?'原有现金 20':step?'甲卖款 20':''
    const assigned = funds.cost ? paid?'已付清乙':'等着付乙':''
    const next = (n,t)=>action('step'+n,t,()=>change({step:n}))
    const items = [
      switches('重新开始的条件',[fromSale,original,refused],mode,m=>change({mode:m,step:0})),
      sourceSlip(day,source,assigned,sold?22:mode===refused?0:funds.free,sold?'乙卖款待收':'未占用买力')]
    items.push(el('p','note','本例美东 '+day+' 日常规时段，悉尼已是 '+(day+1)+' 日。交收看回单的美东日期。'))
    if (!step) {
      items.push(next(1,'卖甲'))
      return {items,result:'周一。手里 1 股甲已付清，另有已交收现金 '+cash+' 美元。先卖甲，得 20 美元。'}
    }
    if (step===1) {
      items.push(next(2,'买乙'))
      return {items,result:'甲款 20 美元待收，已交收闲钱 '+cash+' 美元。每股 10 美元，试买 2 股乙。'}
    }
    if (funds.short) return {items,result:'还差 '+funds.short+' 美元已交收款，买单不发。甲款仍待收。'}
    const formula = '乙的 20 美元来自'+(cash?'原有已交收现金':'甲卖款')+'，'+(paid?'已':'未')+'付清。'
    if (step===2) {
      items.push(row(next(cash?4:3,'今天卖乙'),next(5,'等到交收确认再卖')))
      return {items,formula,result:'卖价都设为 11 美元，只比较时间。实际不会保证等到这个价。'}
    }
    if (step===3) {
      items.push(next(4,'假设已成交，看后果'),next(2,'回到买乙后'))
      return {items,formula,result:'警告。甲款未交收，今天就卖乙可能构成善意违规。'}
    }
    items.push(next(2,'回到买乙后'))
    const result = '卖乙得 2 × 11 ＝ 22 美元，'+nextBusinessDay(day)+' 日交收。'+
      (paid?'不触发本例违规。'+(cash?'甲款另算。':'已交收闲钱仍是 0 美元。'):
        '仍有违规风险。即使赚钱，以后也可能被要求先备足已交收款，查账户通知和券商限制。')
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
