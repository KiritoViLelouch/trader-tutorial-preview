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
const trialRule='普通沪市主板正常限幅日。按开、低、高、收的顺序走，重复价合并。开盘跳过就用开盘价，否则假定第一次到线有足量买家，排队题另算。只凭四个价看不出这个顺序。纸上写了也要自己去报。'
const trial=()=>more('成交怎么假定？',trialRule)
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
const another=(s,change)=>switches('另看下一天',[1,-1,0],s.sign,sign=>change({sign,index:-1}),
  n=>n===1?'再高收 1 元':n===-1?'再低收 1 元':'盖回去')
const ended=(bars,s)=>s.sign?'另一天收 '+price(bars.at(-1).close+s.sign)+'，原账不动。':''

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
    const items=[switches('离买价的距离',[49,47,45],s.line,line=>change({...start,line,path:s.path,past:previous}),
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
      },true),action('first','走到第一次碰到',()=>change({...initial,revealed:true}))))
      const result=n?'第 '+n+' 天最低 '+price(bars[n-1].low)+'，还没碰到 '+price(s.line)+'。':
        '每股 50 元买了 100 股。先从买入日重开，走到 '+price(s.line)+'就卖一次。'
      return {items,result}
    }
    if (book.day&&!s.extra) items.push(action('one','只多看一天',()=>change({...initial,extra:true}),true))
    if (s.extra||!book.day) items.push(another(s,change))
    items.push(action('compare',s.count?'回到这一段':'比另外两段',()=>change({count:!s.count})))
    if (s.count) {
      const rows=paths.map(group=>stop(group,s.line))
      const hits=rows.filter(x=>x.day!=null).length
      const formula=rows.map((x,i)=>length[i]+(x.day?date(x.day):'还在手里')).join('，')+'。'
      return {items,formula,result:'三次各自重来。'+price(s.line)+'一共碰到 '+hits+' 次，每段只数第一次。'}
    }
    if (!book.day) return {items,result:'这段没碰线。'+book.left+' 股还在手里，最后一天收盘时市值 '+price(book.market)+'。没有卖单。'+ended(visible,s)}
    const formula=fillLabel(book.day,book.price)+'，亏 '+price(-book.net)+'。'
    const later=book.change>0?'高 ':'低 '
    return {items,formula,result:(s.extra?'次日收 '+price(book.next)+'，比卖价'+later+price(Math.abs(book.change))+'。':'停在第一次成交。')+ended(visible,s)}
  },s=>s.revealed)
}

const notes=['从 50 元少 1 元','从 50 元少 4%','含费共亏','比旧低再低 1 元','留两倍日内高低差','等满三天仍没收回']
const describe=(i,limit)=>i===2?'含费共亏 '+limit+' 元':notes[i]
function hint(i,limit) {
  return ['50 − 1，填元。','50 ×（1 − 4%），填元。','50 −（'+limit+' − 12）÷ 100，有零头向上进到分。',
    '取两个最低价中较低的，再减 1 元。','两天分别算最高减最低。取平均，乘 2，再从 50 元里扣掉。',
    '只看第 3 天收盘。还低于 50 元，就在下一交易日开盘走。填第几天。'][i]
}

// 只根据纸条正面和填写的数字提示，不提前揭卖点。
function explainSlip(rule,limit,value) {
  if (rule===2) {
    if (value>=buyPrice) return '两单费用以外还要留出亏损的价差。线价应低于买价。'
    const {gap,fees,loss}=lossAtLine(value)
    if (gap===limit) return '价差已用满 '+limit+' 元。两张单再花 '+fees+' 元，共亏 '+loss+' 元。先给费用留钱。'
    const compare=loss>limit?'超出 '+whole(loss-limit)+' 元。先留费用，再算每股能亏多少。':
      '低于纸条上的 '+limit+' 元。题目要算正好用到这个数的线价。'
    return '按线卖，价差亏 '+whole(gap)+' 元，加两笔费 '+fees+' 元，共亏 '+whole(loss)+' 元。'+compare
  }
  if (rule===0) return '少 1 元指每股比买价低 1 元，先不用扣手续费。'
  if (rule===1) return '4% 要乘买价，先算每股能少几元。'
  if (rule===3) return '先比两天的最低价，从更低的那个数再往下量。'
  if (rule===4) return '每天先用自己的最高减最低，再把两天的差取平均。'
  return '等第 3 天收完，才知道下一个交易日要不要卖。填开盘的日号。'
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
    const items=[selectOne('换一张纸条',choose,s.rule,next=>{
      if (next===-1) change({...initial,front:true,draft:'',later:false},'slip')
      else change({...start,rule:next,pair:s.pair})
    },n=>n===-1?'重写纸条':describe(n,n===2?s.limit:300))]
    if (s.rule===2) items.push(switches('含费额度',[300,312,12],s.limit,limit=>{
      const opened=!s.front&&limit!==12
      change({...initial,limit,front:!opened,draft:'',error:'',later:false})
    },v=>v+' 元'))
    if (s.rule===3||s.rule===4) items.push(action('missing',s.missing?'补回前一天':'拿走前一天',
      ()=>change({...initial,missing:!s.missing,front:true,draft:'',error:'',later:false})))
    if (time) items.push(action('recover',s.recovered?'换回原来的第 3 天':'第 3 天正好收回买价',
      ()=>change({...initial,recovered:!s.recovered,later:false})))
    const prior=s.missing?basis.slice(1):basis
    if (s.front) {
      items.push(chart(prior,s,change,{axis:commonAxis,cover:8,rules:trialRule}))
      if (!plan) return {items,result:s.missing?'缺前一天的高低，不拿以后的价格倒填。':'额度不比两笔费用多，价差没有余地。'}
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
      items.push(text(hint(s.rule,s.limit)),row(node,action('reverse','翻面查卖点',check,true)))
      const judgment=s.error && /^\d+(?:\.\d{1,2})?$/.test(s.draft.trim().normalize('NFKC')) ?
        judged(false,'',s.rule===2?'核对总损失。':'再算一次。','slip') : undefined
      return {items,judgment,formula:s.rule===3||s.rule===4?'前一天高 50、低 47 元，买入日高 50、低 48 元。':'买入 100 股付 5,006 元，每张成交单收 6 元。',
        result:judgment?explainSlip(s.rule,s.limit,Number(s.draft.trim().normalize('NFKC'))):s.error||'只用买入时已知的条件。先写价或日，再看后来的记录。'}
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
      items.push(exitSchedule({days:plan.bars.map(b=>b.label),tracks:[s.pair,record]}),
        action('forget','收起上张纸条',()=>change({pair:null})))
    } else items.push(action('pin','钉住这张，另选一张',()=>change({...start,pair:record,rule:(s.rule+1)%6})))
    const judgment=!s.later && Number(s.draft.trim().normalize('NFKC'))===plan.line ? judged(true,'和纸条约定相符。','') : undefined
    if (!plan.day) return {items,judgment,result:'第 3 天收回 50.00 元。条件没触发，100 股还在手里。'+ended(shown,s)}
    const formula=(time?'第 3 天仍收在 50 元下。':'给价差留 '+price(lossAtLine(plan.line).gap)+'。')+
      fillLabel(plan.day,plan.price)+'，到手 '+price(plan.received)+'。'
    return {items,judgment,formula,result:'两单共付 '+price(plan.fees)+'。净盈亏 '+signed(plan.net)+'。'+
      (s.later?'下一天收盘 '+price(plan.next)+'。':'')+ended(shown,s)}
  },s=>!s.front)
}

function ordinaryRules() {
  const t=text('普通 A 股今天新买的当天不能卖。')
  t.append(' ',revisit({id:'A3',part:1,label:'查可卖日'},'第 16 章第 3 节'),
    '。跌停时同价排在前面的人先成交，申报只在当天有效。 ',
    revisit({id:'A4',part:3,label:'查排队顺序'},'第 16 章第 3 节'))
  return more('普通 A 股',t)
}

/** @type {import('./story.js').Lab} */
function waiting(state,save) {
  const start={...initial,fresh:null,mode:null,later:0,bids:0,again:null}
  return experiment(state,save,start,exitsGaps[3],(s,change)=>{
    /** @type {HTMLElement[]} */
    const items=[switches('持有来源',[false,true],s.fresh,fresh=>change({...start,fresh}),
      v=>v?'今天刚买 100 股':'早就持有 100 股'),ordinaryRules()]
    if (s.fresh==null) return {items,result:'点一次持有来源，查今天到过 48 元时能卖几股。买卖每单各 6 元。'}
    const record=sellQueue(s.fresh,s.mode,s.bids,s.again)
    const active=s.mode==='queue'&&s.again==null
    const sold=record.price!=null
    const bar=record.bars.length-1
    const markers=[sale(0,48,'碰线','trigger')]
    if (sold&&bar>0) markers.push(sale(bar,record.price,'成交'))
    items.push(exitQueue({held:record.left,sellable:sold?undefined:active?undefined:record.available,
      ahead:active?200:undefined,cleared:active?Math.min(s.bids,200):0,bought:active?s.bids:undefined,
      sold:sold?100:undefined,status:sold?'已拿到回单':active?'单子已报，等买方':'今天刚买，可卖 0 股'}),
      chart(record.bars,s,change,{lines:[rule(48,'计划')],markers}))
    if (s.fresh) items.push(switches('次日买量',[0,200,300],s.mode?s.later:null,
      later=>change({...initial,mode:later?'queue':'open',later,bids:0,again:null}),
      n=>n?'跌停后买 '+n+' 股':'开盘有人接'))
    if (s.fresh&&!s.mode) return {items,result:'今天碰线但可卖 0 股。收回 50 元，约定仍在。次日最低可到的价叫跌停价。'}
    if (active&&!sold) {
      const formula='昨收 50 元 × 90% ＝ 45 元。先成交的 100 股在你排队之前。'
      if (s.bids<s.later) {
        items.push(action('clear',s.bids<200?'划去前面 100 股':'轮到我这 100 股',()=>change({...initial,bids:s.bids+100}),true))
        return {items,formula,result:'后来会买 '+s.later+' 股，已走了 '+s.bids+' 股。前面还有 '+record.ahead+' 股。'+
          (record.ahead===0?'下一笔才轮到你。':'现在还没卖出。')}
      }
      items.push(switches('旧单到期',[43,48],null,again=>change({...initial,again}),n=>n===43?'再下一天重新报，低开':'再下一天重新报，回升'))
      return {items,formula,result:'收盘仍有 100 股，按 45 元值 '+price(record.market)+'。这张单到期，没扣卖费。实际成交价先空着。'}
    }
    items.push(another(s,change))
    const formula=(s.fresh?'':'可卖 100 股。')+record.bars[bar].label+'卖在 '+price(record.price)+(record.gap?'，比计划低 '+price(record.gap)+'。':'，和计划一样。')
    return {items,formula,result:'按线亏 212 元，实际亏 '+price(-record.net)+(record.extra?'，多亏 '+price(record.extra):'，和计划一样')+'。'+ended(record.bars,s)}
  },s=>s.fresh!=null&&(!s.fresh||s.mode==='open'||s.bids>=200&&s.bids===s.later))
}

const methods=['到 54 一次卖完','留一份给 58','按最高收盘退 2 元']
const roads=['接着上涨','到 54 后跳低','只涨一点就回落']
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
        lines.push(rule(next,'今天已定'))
        prompt=date(current)+'开盘前的线在 '+price(next)+'。收盘才定明天的线。'
      } else {
        if (left===200) lines.push(rule(54,'第一处'))
        if (s.method===1) lines.push(rule(58,'第二处'))
        prompt=date(current)+'，开盘已经高过目标就按开盘价，否则首次到价就卖。'
      }
    } else if (trailing&&latest) {
      if (latest.today!=null) lines.push(rule(latest.today,'今天用的线'))
      if (latest.tomorrow!=null) lines.push(rule(latest.tomorrow,'明天才用','tomorrow'))
    }
    const markers=slips.map(t=>sale(t.day,t.price,date(t.day)+'卖 '+t.shares+' 股'))
    /** @type {HTMLElement[]} */
    const items=[selectOne('卖法',[0,1,2],s.method,method=>change({...start,method,route:s.route}),n=>methods[n]),
      switches('再走一段',[0,1,2],s.route,route=>change({...start,route,method:s.method}),n=>roads[n]),
      chart(seen,s,change,{axis:{min:45,max:62,ticks:[46,50,54,58,62]},cover:s.sign?0:5-s.n,lines,markers}),
      portions(ledger,s.method),trial()]
    const today=slips.filter(t=>t.day===s.n)
    const notice=today.length?date(s.n)+'卖 '+today.reduce((sum,t)=>sum+t.shares,0)+' 股，手里还剩 '+left+' 股。':''
    if (holding) {
      const label=s.prepared?'揭'+date(current):finalDay?'查最后一天约定':'先查'+date(current)+'的线'
      items.push(action('forward',label,()=>change({...initial,n:s.n+Number(s.prepared),prepared:!s.prepared}),true))
      const formula=trailing?'初线 48 元，以后取旧线与今日收盘减 2 元中较高的一个。':'没到价的余股，第 5 天开盘一笔卖清。'
      return {items,formula,result:prompt||notice||(s.n?date(s.n)+'还没卖，按收盘看市值 '+price(bars.at(-1).close*left)+'。':
        '买入付 10,006.00 元，每张成交单费 6 元。第一天的计划先写好。')}
    }
    if (s.n<5) items.push(action('later','只看卖后的记录',()=>change({...initial,n:5})))
    else items.push(another(s,change))
    const formula=notice+(missed?'开盘低过线，少收 '+price(missed)+'。':'')+'共付费 '+price(fees)+'。'
    return {items,formula,result:'比买入付出的 10,006.00 元'+(net<0?'少 ':'多 ')+price(Math.abs(net))+'。'+ended(seen,s)}
  },s=>takeProfit(s.route,s.method,s.n).left===0)
}

const pledges=['到 48 元就尝试卖','没卖成记下余股，下一可卖时再报','到第 2 天开盘结束，核费。没成交只记未完']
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
      return {items,formula:'四笔各从 50 元买入 100 股旧股算，一张成交单收 6 元。',result:pledges[s.signed]+'。'}
    }
    const cards=records.map((record,i)=>({label:'第 '+(i+1)+' 笔',net:record.net,followed:record.followed,
      detail:i!==3?'第一天低到 49 元，没触发。第二天按时在开盘卖。':
        s.wait?'反例里开在 45 元，有人接却等到次日才卖。少亏也不能补上纪律的勾。':
          '旧通道停在前段。第一天直接开在 45 元，低过 48 元。有买家就按约卖了。'}))
    const face=/** @type {'plan'|'money'|'both'} */(s.face)
    items.push(exitReceipts({cards,face,selected:s.selected,onPick:selected=>change({...initial,selected})}),
      switches('翻回单',s.seenMoney?['plan','money','both']:['plan','money'],s.face,
        face=>change({face,seenMoney:s.seenMoney||face==='money'}),v=>v==='plan'?'做到了吗':v==='money'?'赚了吗':'两面一起查'))
    if (!included) {
      items.push(action('fourth',s.fourth?'放回第 4 张':'翻开第 4 张',()=>change({...initial,fourth:true,removed:false,selected:3}),true))
      return {items,result:'少一笔，先不算总评。点回单对照当时的做法。'}
    }
    const edits=['试改回单',s.plus?'换回原来三张':'前三笔各多卖 1 元',
      s.wait?'回到原计划':'另看第 4 笔故意等','抽走第 4 张']
    items.push(selectOne('试改回单',edits,edits[0],choice=>{
      if (choice===edits[1]) change({...initial,plus:!s.plus,selected:0})
      if (choice===edits[2]) change({...initial,wait:!s.wait,selected:3})
      if (choice===edits[3]) change({...initial,removed:true,selected:-1})
    }))
    if (chosen) items.push(another(s,change))
    const plan='照做 '+summary.followed+' 笔。'
    const total='胜率 '+whole(summary.rate)+'%，合计 '+signed(summary.total)+'，平均 '+signed(summary.average)+'。'
    const formula=(s.wait?'单独的反例。':'')+(chosen?'第 '+(s.selected+1)+' 笔，'+fillLabel(chosen.day,chosen.price)+'。':'')
    return {items,formula,result:(face==='plan'?plan+'再翻到盈亏那面。':face==='money'?total:plan+total)+ended(observed,s)}
  },s=>s.fourth&&s.seenMoney)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const exitsLab={1:distance,2:reasons,3:waiting,4:profits,5:evidence}
