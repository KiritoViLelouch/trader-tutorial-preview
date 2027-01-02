import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {numericInput} from './widgets.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {selectOne,more} from './chart-tools.js'
import {oneLater} from './chart-data.js'
import {revisit} from './revisit.js'
import {exitPaper,exitSchedule,exitQueue,exitSplit,exitReceipts} from './exit-visuals.js'
import {paths,basis,stop,date,compareSlip,sellQueue,buyPrice,lossAtLine} from './exit-math.js'
import {takeProfit,approach,fourSlips} from './exit-ledger.js'
import {exitsGaps} from './exits.js'

const price=n=>money(n)+' 元'
const signed=n=>money(n,2,true)+' 元'
const text=t=>el('p','note',t)
const fillLabel=(day,n)=>date(day)+'卖 '+price(n)
const trialRule='这里用沪市主板普通股票，假设当天有正常的涨跌幅限制。图里先开盘，再到最低价、最高价，最后收盘。重复的价格只走一次。光看四个价格，看不出真实的先后顺序。开盘时已经越过计划价，就按开盘价成交。其他时候，假设第一次碰到线就有人买走你要卖的股数。排队那一节单独算。写好计划以后，还要自己下单。'
const trial=()=>more('图里假设你能按什么价卖掉？',trialRule)
const commonAxis={min:43,max:53,ticks:[44,46,48,50,52]}
const initial={index:-1,sign:0}
/** @typedef {import('./chart-data.js').Day} Day
 * @typedef {Parameters<typeof exitPaper>[0]} View
 * @typedef {NonNullable<View['markers']>[number]} Marker
 * @typedef {NonNullable<View['lines']>[number]} Level */

/** @param {number} index @param {number} price @param {string} label @param {Marker['kind']} [kind] @returns {Marker} */
const sale=(index,price,label,kind='sale')=>({index,price,label,kind})
/** @param {number} price @param {string} label @param {Level['kind']} [kind] @returns {Level} */
const rule=(price,label,kind='today')=>({price,label,kind})

/** @param {Day[]} bars @param {typeof initial} s @param {Function} change
 * @param {Omit<View,'bars'>} [spec] */
function chart(bars,s,change,spec={}) {
  const shown=s.sign?[...bars,oneLater(bars.at(-1).close,s.sign)]:bars
  return exitPaper({bars:shown,selected:s.index<0?shown.length-1:s.index,onPick:index=>change({index}),...spec})
}
const another=(s,change)=>switches('看看下一天会怎样',[1,-1,0],s.sign,sign=>change({sign,index:-1}),
  n=>n===1?'下一天涨 1 元收盘':n===-1?'下一天跌 1 元收盘':'先不看下一天')
const ended=(bars,s)=>s.sign?'假设下一天收在 '+price(bars.at(-1).close+s.sign)+'。前面那笔买卖的结果不变。':''

/** @type {import('./story.js').Lab} */
function distance(state,save) {
  const start={...initial,line:49,path:2,revealed:false,extra:false,count:false,past:null,day:0}
  return experiment(state,save,start,exitsGaps[1],(s,change)=>{
    const bars=paths[s.path]
    const book=stop(bars,s.line)
    const n=s.revealed&&book.day?book.day+Number(s.extra):s.revealed?bars.length:(s.day??0)
    const length=['短段','中段','长段']
    const previous=s.revealed&&book.day?{day:book.day,price:book.price}:s.past
    /** @type {HTMLElement[]} */
    const items=[switches('跌到比买价低多少元就卖',[49,47,45],s.line,line=>change({...start,line,path:s.path,past:previous}),
      p=>'离买价 '+(50-p)+' 元')]
    /** @type {Marker[]} */
    const markers=[]
    if (s.past) markers.push(sale(s.past.day,s.past.price,'上次 '+date(s.past.day),'past'))
    if (s.revealed&&book.day) markers.push(sale(book.day,book.price,'本次 '+date(book.day)))
    if (s.extra) markers.push(sale(n,book.next,'次日收','close'))
    const visible=[basis[1],...bars.slice(0,n)]
    items.push(chart(visible,s,change,{axis:commonAxis,lines:[rule(s.line,'计划')],markers,cover:s.sign?0:bars.length-n,rules:trialRule,
      mutedAfter:s.revealed&&book.day?book.day:undefined}),
      switches('选一段',[0,1,2],s.path,path=>change({...start,path,line:s.line}),i=>length[i]))
    if (!s.revealed) {
      const day=n+1
      items.push(row(action('day','看第 '+day+' 天',()=>{
        change({...initial,day,revealed:day===book.day||day>=bars.length})
      },true),action('first','看到第一次碰到线的那天',()=>change({...initial,revealed:true}))))
      const result=n?'第 '+n+' 天最低 '+price(bars[n-1].low)+'，还没碰到 '+price(s.line)+'。':
        '每股 50 元买了 100 股。从买入那天重新看，股价第一次跌到 '+price(s.line)+'就卖掉。'
      return {items,result}
    }
    if (book.day&&!s.extra) items.push(action('one','再看一天的收盘价',()=>change({...initial,extra:true}),true))
    if (s.extra||!book.day) items.push(another(s,change))
    items.push(action('compare',s.count?'回到这一段':'和另外两段走势比一比',()=>change({count:!s.count})))
    if (s.count) {
      const rows=paths.map(group=>stop(group,s.line))
      const hits=rows.filter(x=>x.day!=null).length
      const formula=rows.map((x,i)=>length[i]+(x.day?date(x.day):'还在手里')).join('，')+'。'
      return {items,formula,result:'每段都从买入那天开始算。'+price(s.line)+'一共碰到 '+hits+' 次，每段只数第一次。'}
    }
    if (!book.day) return {items,result:'这段没碰线。'+book.left+' 股还在手里，最后一天收盘时市值 '+price(book.market)+'。没有卖单。'+ended(visible,s)}
    const formula=fillLabel(book.day,book.price)+'，亏 '+price(-book.net)+'。'
    const later=book.change>0?'高 ':'低 '
    return {items,formula,result:(s.extra?'次日收 '+price(book.next)+'，比卖价'+later+price(Math.abs(book.change))+'。':'第一次碰到线就卖掉了。再看一天，比较收盘价和卖价。')+ended(visible,s)}
  },s=>s.revealed)
}

const notes=['比买价 50 元低 1 元','比买价 50 元低 4%','算上费用一共亏','比前两天的最低价再低 1 元','把两天的平均高低价差乘 2','等三天还没涨回买价就卖']
const describe=(i,limit)=>i===2?'算上费用一共亏 '+limit+' 元':notes[i]
function hint(i,limit) {
  return ['50 − 1，填元。','50 ×（1 − 4%），填元。','50 −（'+limit+' − 12）÷ 100，有零头向上进到分。',
    '取两个最低价中较低的，再减 1 元。','两天分别算最高减最低。取平均，乘 2，再从 50 元里扣掉。',
    '看第 3 天的收盘价。如果还低于 50 元，就在下个交易日开盘时卖掉。填第几天卖。'][i]
}

// 只根据纸条正面和填写的数字提示，不提前揭卖点。
function explainSlip(rule,limit,value) {
  if (rule===2) {
    if (value>=buyPrice) return '计划卖价要比买价低。先扣掉两笔费用，剩下的钱才是股价下跌时能亏的金额。'
    const {gap,fees,loss}=lossAtLine(value)
    if (gap===limit) return '价差已用满 '+limit+' 元。两张单再花 '+fees+' 元，共亏 '+loss+' 元。先减去两笔费用，再算卖价。'
    const compare=loss>limit?'超出 '+whole(loss-limit)+' 元。先留费用，再算每股能亏多少。':
      '低于纸条上的 '+limit+' 元。请算一下，按什么价格卖，才会刚好亏这么多钱？'
    return '按线卖，价差亏 '+whole(gap)+' 元，加两笔费 '+fees+' 元，共亏 '+whole(loss)+' 元。'+compare
  }
  if (rule===0) return '少 1 元指每股比买价低 1 元，先不用扣手续费。'
  if (rule===1) return '4% 要乘买价，先算每股能少几元。'
  if (rule===3) return '先比两天的最低价，从更低的那个数再往下量。'
  if (rule===4) return '每天先用自己的最高减最低，再把两天的差取平均。'
  return '要等第 3 天收盘，才知道下个交易日要不要卖。请填第几天开盘卖出。'
}

/** @type {import('./story.js').Lab} */
function reasons(state,save) {
  const start={...initial,rule:0,limit:300,recovered:false,missing:false,draft:'',front:true,error:'',pair:null,later:false}
  return experiment(state,save,start,exitsGaps[2],(s,change)=>{
    const name=describe(s.rule,s.limit),time=s.rule===5
    const plan=compareSlip(s.rule,s.limit,s.recovered,s.missing)
    const choose=[0,1,2,3,4,5]
    if (!s.front) choose.push(-1)
    /** @type {HTMLElement[]} */
    const items=[selectOne('换一种卖出计划',choose,s.rule,next=>{
      if (next===-1) change({...initial,front:true,draft:'',later:false},'slip')
      else change({...start,rule:next,pair:s.pair})
    },n=>n===-1?'重新填计划':describe(n,n===2?s.limit:300))]
    if (s.rule===2) items.push(switches('算上费用，最多能亏多少',[300,312,12],s.limit,limit=>{
      const opened=!s.front&&limit!==12
      change({...initial,limit,front:!opened,draft:'',error:'',later:false})
    },v=>v+' 元'))
    if (s.rule===3||s.rule===4) items.push(action('missing',s.missing?'把前一天的价格放回来':'试试看不到前一天的价格',
      ()=>change({...initial,missing:!s.missing,front:true,draft:'',error:'',later:false})))
    if (time) items.push(action('recover',s.recovered?'换回原来的第 3 天':'第 3 天正好收回买价',
      ()=>change({...initial,recovered:!s.recovered,later:false})))
    const prior=s.missing?basis.slice(1):basis
    if (s.front) {
      items.push(chart(prior,s,change,{axis:commonAxis,cover:8,rules:trialRule}))
      if (!plan) return {items,result:s.missing?'不知道前一天的最高价和最低价，算不出计划价。点「把前一天的价格放回来」，不能拿后来的价格补。':'两笔费用已经用完了能亏的钱。选一个比两笔费用合计更大的数，再算一次。'}
      const {node,input}=numericInput(time?'开盘日':'计划价',time?'天':'元','slip')
      input.value=s.draft
      input.dataset.focus='slip'
      input.oninput=()=>{
        state.sample={...s,draft:input.value,error:''}
        save()
      }
      const check=()=>{
        const value=input.value.trim().normalize('NFKC')
        const valid=/^\d+(?:\.\d{1,2})?$/.test(value)
        if (!valid||Number(value)!==plan.line) {
          change.answer({draft:input.value,error:!valid?'先填一个有效数字。':'再算一次。'},'slip')
          return
        }
        change.answer({...initial,draft:input.value,front:false,error:''})
      }
      input.onkeydown=e=>{if (e.key==='Enter') {e.preventDefault();check()}}
      items.push(text(hint(s.rule,s.limit)),row(node,action('reverse','翻过来看看哪天卖、卖多少钱',check,true)))
      const judgment=s.error && /^\d+(?:\.\d{1,2})?$/.test(s.draft.trim().normalize('NFKC')) ?
        judged(false,'',s.rule===2?'总共亏的钱没算对。':'再算一次。','slip') : undefined
      return {items,judgment,formula:s.rule===3||s.rule===4?'前一天高 50、低 47 元，买入日高 50、低 48 元。':'买入 100 股付 5,006 元，每张成交单收 6 元。',
        result:judgment?explainSlip(s.rule,s.limit,Number(s.draft.trim().normalize('NFKC'))):s.error||'只用买入时就知道的条件，先填卖价或第几天卖，再翻过来看后来发生了什么。'}
    }
    const count=plan.day?plan.day+Number(s.later):3
    const shown=plan.bars.slice(0,count)
    const markers=plan.day?[sale(plan.day-1,plan.price,date(plan.day)+'卖')]:[]
    if (s.later) markers.push(sale(count-1,plan.next,'下一天收盘','close'))
    items.push(chart(shown,s,change,{axis:commonAxis,cover:s.sign?0:Math.max(0,(plan.day??2)+1-count),rules:trialRule,
      lines:time?[]:[rule(plan.line,'计划')],markers,mutedAfter:plan.day?plan.day-1:undefined}))
    if (plan.day&&!s.later) items.push(action('next','查下一天收盘',()=>change({...initial,later:true})))
    if (s.later||!plan.day) items.push(another(s,change))
    const record={label:name,stop:plan.day?plan.day-1:undefined,price:plan.price??undefined,through:(plan.day??3)-1}
    if (s.pair) {
      items.push(text('两张计划从同一天开始，看的是同一段股价。各看哪一天该卖、能卖多少钱，卖出的日子可以不同。'),exitSchedule({days:plan.bars.map(b=>b.label),tracks:[s.pair,record]}),
        action('forget','收起上一张计划',()=>change({pair:null})))
    } else items.push(action('pin','留下这张计划，再选一张比较',()=>change({...start,pair:record,rule:(s.rule+1)%6})))
    const judgment=!s.later && Number(s.draft.trim().normalize('NFKC'))===plan.line ? judged(true,'你算的结果和计划一致。','') : undefined
    if (!plan.day) return {items,judgment,result:'第 3 天收盘价回到 50.00 元，没到要卖的时候。100 股还在手里。'+ended(shown,s)}
    const formula=(time?'第 3 天仍收在 50 元下。':'给价差留 '+price(lossAtLine(plan.line).gap)+'。')+
      fillLabel(plan.day,plan.price)+'，到手 '+price(plan.received)+'。'
    return {items,judgment,formula,result:'买和卖两次一共付了 '+price(plan.fees)+'的费用。扣完费用，盈亏是 '+signed(plan.net)+'。'+
      (s.later?'下一天收盘 '+price(plan.next)+'。':'')+ended(shown,s)}
  },s=>!s.front)
}

function ordinaryRules() {
  const t=text('普通 A 股今天新买的当天不能卖。')
  t.append(' ',revisit({id:'A3',part:1,label:'看看哪天能卖'},'第 16 章第 3 节'),
    '。跌停时同价排在前面的人先成交，申报只在当天有效。 ',
    revisit({id:'A4',part:3,label:'查排队顺序'},'第 16 章第 3 节'))
  return more('普通 A 股',t)
}

/** @type {import('./story.js').Lab} */
function waiting(state,save) {
  const start={...initial,fresh:null,mode:null,later:0,bids:0,again:null}
  return experiment(state,save,start,exitsGaps[3],(s,change)=>{
    /** @type {HTMLElement[]} */
    const items=[switches('这 100 股是什么时候买的',[false,true],s.fresh,fresh=>change({...start,fresh}),
      v=>v?'今天刚买 100 股':'以前就买了 100 股'),ordinaryRules()]
    if (s.fresh==null) return {items,result:'先选这 100 股是哪天买的，看看今天跌到 48 元时能卖几股。买和卖每单各收 6 元。'}
    const record=sellQueue(s.fresh,s.mode,s.bids,s.again)
    const active=s.mode==='queue'&&s.again==null
    const sold=record.price!=null
    const bar=record.bars.length-1
    const markers=[sale(0,48,'碰线','trigger')]
    if (sold&&bar>0) markers.push(sale(bar,record.price,'成交'))
    items.push(exitQueue({held:record.left,sellable:sold?undefined:active?undefined:record.available,
      ahead:active?200:undefined,cleared:active?Math.min(s.bids,200):0,bought:active?s.bids:undefined,
      sold:sold?100:undefined,status:sold?'已经卖掉了':active?'卖单已经交了，还在等人买':'今天刚买，今天还不能卖'}),
      chart(record.bars,s,change,{lines:[rule(48,'计划')],markers}))
    if (s.fresh) items.push(switches('第二天有人要买多少股',[0,200,300],s.mode?s.later:null,
      later=>change({...initial,mode:later?'queue':'open',later,bids:0,again:null}),
      n=>n?'跌停以后有人要买 '+n+' 股':'开盘就有人买'))
    if (s.fresh&&!s.mode) return {items,result:'今天虽然碰到线，这 100 股今天刚买，还不能卖。收盘价回到 50 元，明天仍按计划办。明天允许跌到的最低价叫跌停价。'}
    if (active&&!sold) {
      const formula='昨天收盘价 50 元 × 90% ＝ 45 元。排在你前面的 100 股会先卖掉。'
      if (s.bids<s.later) {
        items.push(action('clear',s.bids<200?'先让前面的 100 股成交':'轮到我这 100 股',()=>change({...initial,bids:s.bids+100}),true))
        return {items,formula,result:'后来有人要买 '+s.later+' 股，其中已经成交 '+s.bids+' 股。前面还有 '+record.ahead+' 股。'+
          (record.ahead===0?'下一笔才轮到你。':'现在还没卖出。')}
      }
      items.push(switches('当天没卖掉，第二天再下单',[43,48],null,again=>change({...initial,again}),n=>n===43?'再下一天开盘价更低，重新下单':'再下一天价格回升，重新下单'))
      return {items,formula,result:'收盘仍有 100 股，按 45 元值 '+price(record.market)+'。这张卖单收盘后就失效了。还没卖掉，所以没有成交价，也没扣卖出的费用。'}
    }
    items.push(another(s,change))
    const formula=(s.fresh?'':'可卖 100 股。')+record.bars[bar].label+'卖在 '+price(record.price)+(record.gap?'，比计划低 '+price(record.gap)+'。':'，和计划一样。')
    return {items,formula,result:'按线亏 212 元，实际亏 '+price(-record.net)+(record.extra?'，多亏 '+price(record.extra):'，和计划一样')+'。'+ended(record.bars,s)}
  },s=>s.fresh!=null&&(!s.fresh||s.mode==='open'||s.bids>=200&&s.bids===s.later))
}

const methods=['到 54 元一次卖完','留一份，等到 58 元再卖','从最高收盘价回落 2 元就卖']
const roads=['接着上涨','到 54 元后，下一天开盘就跌了','只涨一点就回落']
/** @param {ReturnType<typeof takeProfit>} ledger */
function portions(ledger,method) {
  /** @type {Parameters<typeof exitSplit>[0]['lots'][number][]} */
  const lots=[]
  for (const slip of ledger.slips) lots.push({label:date(slip.day)+(slip.shares===200?'合卖':'卖'),shares:slip.shares,state:'sold',
    price:slip.price,proceeds:slip.amount})
  for (let left=ledger.left;left>0;left-=100) lots.push({shares:100,state:'held',
    price:method===2?undefined:method===1&&left===100?58:54})
  return exitSplit({lots,cash:ledger.received,remaining:ledger.left})
}

/** @type {import('./story.js').Lab} */
function profits(state,save) {
  const start={...initial,route:0,method:0,n:0,prepared:false}
  return experiment(state,save,start,exitsGaps[4],(s,change)=>{
    const ledger=takeProfit(s.route,s.method,s.n)
    const {bars,diary,slips,left,fees,net,missed}=ledger
    const holding=!!left
    const latest=diary.at(-1)
    const current=s.n+1
    const trailing=s.method===2
    const finalDay=current===5
    const next=latest?.tomorrow??48
    const seen=[basis[1],...bars]
    /** @type {Level[]} */
    const lines=[]
    let prompt=''
    if (holding&&s.prepared) {
      if (finalDay) prompt='第 5 天开盘把余下 '+left+' 股一次卖清。'
      else if (trailing) {
        lines.push(rule(next,'今天的卖价已经定好'))
        prompt=date(current)+'开盘前的线在 '+price(next)+'。等今天收盘，才定明天的线。'
      } else {
        if (left===200) lines.push(rule(54,'第一处'))
        if (s.method===1) lines.push(rule(58,'第二处'))
        prompt=date(current)+'，如果开盘价高过目标价，就按开盘价卖。否则，等股价第一次到目标价时再卖。'
      }
    } else if (trailing&&latest) {
      if (latest.today!=null) lines.push(rule(latest.today,'今天用的线'))
      if (latest.tomorrow!=null) lines.push(rule(latest.tomorrow,'明天才用','tomorrow'))
    }
    const markers=slips.map(t=>sale(t.day,t.price,date(t.day)+'卖 '+t.shares+' 股'))
    /** @type {HTMLElement[]} */
    const items=[selectOne('卖法',[0,1,2],s.method,method=>change({...start,method,route:s.route}),n=>methods[n]),
      switches('换一种后来的走势',[0,1,2],s.route,route=>change({...start,route,method:s.method}),n=>roads[n]),
      chart(seen,s,change,{axis:{min:45,max:62,ticks:[46,50,54,58,62]},cover:s.sign?0:5-s.n,lines,markers}),
      portions(ledger,s.method),trial()]
    const today=slips.filter(t=>t.day===s.n)
    const notice=today.length?date(s.n)+'卖 '+today.reduce((sum,t)=>sum+t.shares,0)+' 股，手里还剩 '+left+' 股。':''
    if (holding) {
      const label=s.prepared?'看看'+date(current)+'的走势':finalDay?'看看最后一天约好怎么卖':'先查'+date(current)+'的卖出条件'
      items.push(action('forward',label,()=>change({...initial,n:s.n+Number(s.prepared),prepared:!s.prepared}),true))
      const formula=trailing?'一开始把线画在 48 元。每天收盘以后，把收盘价减去 2 元，和原来的线比，选较高的那个价作明天的线。':'没到目标价的股票，第 5 天开盘时一次卖完。'
      return {items,formula,result:prompt||notice||(s.n?date(s.n)+'还没卖，按收盘看市值 '+price(bars.at(-1).close*left)+'。':
        '买入付 10,006.00 元，每张成交单费 6 元。第一天的计划先写好。')}
    }
    if (s.n<5) items.push(action('later','看看卖完以后的走势',()=>change({...initial,n:5})))
    else items.push(another(s,change))
    const formula=notice+(missed?'开盘价已经比线低，所以少收了 '+price(missed)+'。':'')+'共付费 '+price(fees)+'。'
    return {items,formula,result:'比买入付出的 10,006.00 元'+(net<0?'少 ':'多 ')+price(Math.abs(net))+'。'+ended(seen,s)}
  },s=>takeProfit(s.route,s.method,s.n).left===0)
}

const pledges=['到 48 元就尝试卖','没卖掉就记下还剩多少股，下次能卖时再下单','算到第 2 天开盘，别忘了扣费用。还没卖掉的，就记作这笔买卖还没结束']
/** @type {import('./story.js').Lab} */
function evidence(state,save) {
  const start={...initial,signed:0,face:'plan',fourth:false,selected:-1,plus:false,wait:false,removed:false,seenMoney:false}
  return experiment(state,save,start,exitsGaps[5],(s,change)=>{
    /** @type {HTMLElement[]} */
    /** @type {HTMLElement[]} */
    const items=[]
    const ready=s.signed===3
    const included=ready&&s.fourth&&!s.removed
    const {records,summary}=fourSlips(s.plus,s.wait,included?4:3)
    const chosen=ready&&s.selected>=0?records[s.selected]:null
    const observed=chosen?[...approach,...chosen.bars.slice(0,chosen.day)]:approach
    const markers=chosen?[sale(observed.length-1,chosen.price,'成交')]:[]
    items.push(chart(observed,s,change,{axis:{min:43,max:55,ticks:[44,47,50,53]},
      channel:{from:0,to:5,lower:[45,50],upper:[48,53]},markers,lines:[rule(48,'计划')],cover:chosen?0:2}))
    if (!ready) {
      for (let i=0;i<s.signed;i++) items.push(text('✓ '+pledges[i]))
      items.push(action('agree','签下第 '+(s.signed+1)+' 行',()=>change({signed:s.signed+1}),true))
      return {items,formula:'四笔分开算。每次手里都有以前按每股 50 元买的 100 股。每成交一单收 6 元。',result:pledges[s.signed]+'。'}
    }
    const cards=records.map((record,i)=>({label:'第 '+(i+1)+' 笔',net:record.net,followed:record.followed,
      detail:i!==3?'第一天低到 49 元，没触发。第二天按时在开盘卖。':
        s.wait?'这次开盘价是 45 元，明明有人买，却等到第二天才卖。就算少亏了，也不能算按计划做了。':
          '前面那段上涨已经结束。第一天开盘就是 45 元，比计划的 48 元低。有人买，就按计划在开盘时卖掉了。'}))
    const face=/** @type {'plan'|'money'|'both'} */(s.face)
    items.push(exitReceipts({cards,face,selected:s.selected,onPick:selected=>change({...initial,selected})}),
      switches('这次想看买卖记录的哪一面',s.seenMoney?['plan','money','both']:['plan','money'],s.face,
        face=>change({face,seenMoney:s.seenMoney||face==='money'}),v=>v==='plan'?'做到了吗':v==='money'?'赚了吗':'一起看做法和盈亏'))
    if (!included) {
      items.push(action('fourth',s.fourth?'放回第 4 张':'翻开第 4 张',()=>change({...initial,fourth:true,removed:false,selected:3}),true))
      return {items,result:'还少一笔，不能一起算。点「'+(s.fourth?'放回第 4 张':'翻开第 4 张')+'」，再逐笔看当时怎么做的。'}
    }
    const edits=['换个卖价试试',s.plus?'前三笔换回原来的卖价':'前三笔各多卖 1 元',
      s.wait?'回到原计划':'看看第 4 笔故意晚卖会怎样','拿走第 4 张记录']
    items.push(selectOne('换个卖价试试',edits,edits[0],choice=>{
      if (choice===edits[1]) change({...initial,plus:!s.plus,selected:0})
      if (choice===edits[2]) change({...initial,wait:!s.wait,selected:3})
      if (choice===edits[3]) change({...initial,removed:true,selected:-1})
    }))
    if (chosen) items.push(another(s,change))
    const plan='照做 '+summary.followed+' 笔。'
    const total='胜率 '+whole(summary.rate)+'%，合计 '+signed(summary.total)+'，平均 '+signed(summary.average)+'。'
    const formula=(s.wait?'单独的反例。':'')+(chosen?'第 '+(s.selected+1)+' 笔，'+fillLabel(chosen.day,chosen.price)+'。':'')
    return {items,formula,result:(face==='plan'?plan+'再点「赚了吗」，看看这几笔买卖的盈亏。':face==='money'?total:plan+total)+ended(observed,s)}
  },s=>s.fourth&&s.seenMoney)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const exitsLab={1:distance,2:reasons,3:waiting,4:profits,5:evidence}
