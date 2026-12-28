import {action,experiment,judged,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {screenGaps} from './screen.js'
import {clockSteps,dayRange,firstListing,listingRates,lottery,subscriptionError} from './screen-math.js'
import {screenClock,screenListing,screenStats,screenTickets} from './screen-visuals.js'

const range=[0,1,2]
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const shares=n=>whole(n)+' 股'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)
const subscribes=['8 月 12 日 · 周三','8 月 13 日 · 周四','8 月 14 日 · 周五','8 月 17 日 · 周一']
const issued=['031','032','033']
const cashChoices=[6000,5988,0]
const hitNames=['没中','中一个','中两个']
const cashNames=['钱正好','少 12 元','没留钱']
const subscribeNext=['周四查配号','周五看资金','周一看申报']

/** @type {import('./story.js').Lab} */
function payOnFriday(state,save) {
  const initial={stage:0,hits:1,cashChoice:0,seen:false,request:0}
  return experiment(state,save,initial,screenGaps[4],(s,change)=>{
    const stage=/** @type {0|1|2|3} */ (s.stage)
    const cash=s.hits===1?cashChoices[s.cashChoice]:s.hits*6000
    const won=lottery(s.hits,cash)
    const revealed=stage>=2
    const reported=stage===3
    const restriction=reported&&won.limited?'8 月 18 日至 2027 年 2 月 13 日，共 180 个自然日。':undefined
    const requested=s.request===2?2500:1500
    const invalid=subscriptionError(requested,s.request===1?0:1500,2000,s.request===3)
    const items=[screenTickets({date:subscribes[stage],stage,requested,
      numbers:stage===1?issued:undefined,winning:revealed?won.numbers:undefined,cash:revealed?cash:undefined,
      due:revealed?won.due:undefined,paid:revealed?won.paidShares:undefined,abandoned:revealed?won.missingShares:undefined,
      prior:reported?won.times:undefined,restriction})]
    if (stage===0) items.push(more('报单前查哪几项？',
      '沪市上午 9:30 至 11:30，深市从 9:15 起，下午都是 13:00 至 15:00。按发行价、每 500 股一份。同一人同一只用一个合格账户申购一次，深市要用有市值的账户。确认后不能撤。重复不叠加，超额度或上限先查回执。'))
    if (stage===0) {
      const cases=['周三申请 1,500 股','换成没有额度','试报 2,500 股','再报同一笔']
      items.push(selectOne('换申购回执',[0,1,2,3],s.request,request=>change.answer({request}),i=>cases[i]))
      if (invalid) return {items,result:'先核对已确认的回执。换回第一笔继续。',judgment:judged(false,'',invalid,'换申购回执')}
    }
    if (revealed) {
      items.push(selectOne('换中签结果',range,s.hits,hits=>change({hits}),n=>hitNames[n]))
      if (s.hits===1) items.push(switches('换周五可用资金',range,s.cashChoice,cashChoice=>change({cashChoice}),n=>cashNames[n]))
    }
    if (!reported) items.push(action('issue-pay-next',subscribeNext[stage],()=>change({stage:stage+1,seen:s.seen||stage===2},
      stage===2?'换中签结果':'issue-pay-next'),true))
    if (stage===0) return {items,result:'发行价 12 元，个人额度 1,500 股，公告上限 2,000 股。已确认，当天不用预交。'}
    if (stage===1) return {items,result:'每 500 股配一个号。本例申请多于发行量，会公布中签率并摇号。需求不足就按有效申购量配。'}
    if (stage===2) return {items,result:'中 '+s.hits+' 个号，应留 '+yuan(won.due)+'，还差 '+yuan(won.missing)+'。周五须备足，留意券商截止时间。',
      formula:won.numbers.length+' 个 × 500 股 × 12 元 ＝ '+yuan(won.due)}
    const consequence=won.limited?'此前已有 2 次，这次放弃 '+shares(won.missingShares)+'，12 个月内累计第 '+won.times+' 次。按人合并账户，期间网上新股、存托凭证、可转债和可交换债均不能申购。':
      s.hits?'这笔已足额，本次不计放弃。':'没中签，本次不计放弃。'
    return {items,result:'周一办理交收和申报，缴款期限仍是周五。'+consequence}
  },s=>s.seen)
}

const listingDates=['8 月 23 日 · 上市前一天','8 月 24 日 · 上市日收盘','8 月 25 日 · 第二天开盘']
const listingNext=['看上市日收盘','看第二天开盘']
const owners=['网上中签已到账','开盘成交买入']
const firstBars=[
  {label:'8 月 24 日',open:15,high:16,low:13,close:14,volume:50},
  {label:'8 月 24 日',open:15,high:15,low:11,close:11,volume:50}
]
const years=[2023,2024,2025]

/** @type {import('./story.js').Lab} */
function listingAccount(state,save) {
  const initial={group:0,bought:false,step:0,view:'account',year:2025,vsOpen:false,seen:false}
  return experiment(state,save,initial,screenGaps[5],(s,change)=>{
    if (s.view==='years') {
      const stock=listingRates(s.year,s.vsOpen)
      const basis=s.vsOpen?'低于开盘价':'低于发行价'
      const items=[screenStats({year:s.year,below:stock.count,total:stock.total,percent:stock.percent,basis}),
        switches('换真实年份',years,s.year,year=>change({year,vsOpen:false}),year=>year+' 年')]
      if (s.year===2025) items.push(switches('首日收盘和谁比',[false,true],s.vsOpen,vsOpen=>change({vsOpen}),
        open=>open?'比开盘价':'比发行价'))
      items.push(action('issue-listing-back','回模拟持仓',()=>change({view:'account'},'issue-listing-years')))
      return {items,result:'真实沪深样本，只算有记录的股票。这里比较首日收盘价，年度环境和规则有差别。'}
    }
    if (s.view==='sixth') {
      const {low,high}=dayRange()
      return {items:[screenListing({date:'8 月 31 日 · 上市第 6 个交易日'}),
        action('issue-listing-back','回模拟持仓',()=>change({view:'account'},'issue-listing-sixth'))],
      result:'本例沪主板，昨收 20 元，上下限 '+yuan(low)+' 和 '+yuan(high)+'。「次新」没有统一天数。'}
    }
    const view=firstListing(s.group,s.bought,s.step)
    const final=s.step===2
    const bars=s.step?[firstBars[s.group]]:[]
    if (final&&view.price!=null) {
      const open=view.price
      bars.push({label:'8 月 25 日开盘',open,high:open,low:open,close:open,volume:undefined})
    }
    const basis=final?'第二天开盘':'上市日收盘'
    const items=[screenListing({bars,date:listingDates[s.step],basis,source:owners[Number(s.bought)],
      cost:s.bought&&!s.step?undefined:view.cost,quote:view.price??undefined,
      available:view.sellable,held:view.shares,change:view.diff??undefined,
      reference:s.step?{issue:12,opening:15}:undefined}),
      switches('换持仓来源',[false,true],s.bought,bought=>change({bought}),bought=>owners[Number(bought)]),
      selectOne('换模拟走势',[0,1],s.group,group=>change({group}),n=>n===0?'甲组走势':'乙组走势')]
    if (!final) items.push(action('issue-listing-next',listingNext[s.step],()=>change({step:s.step+1,seen:true},
      s.step===1?'issue-listing-years':'issue-listing-next'),true))
    if (s.step>0) {
      items.push(row(action('issue-listing-years','看真实年份',()=>change({view:'years'},'换真实年份'+(s.year-2023))),
        action('issue-listing-sixth','第六天还算新吗',()=>change({view:'sixth'},'issue-listing-back'))))
    }
    if (s.step===0) return {items,result:s.bought?'尚未上市，开盘买入的这批还不存在。':'已登记到账，但尚未上市，今天可卖 0 股。'}
    const priceType=s.bought?'开盘价':'发行价'
    const difference=final?'次日开盘卖出的毛差':'账面差'
    const note=final?'按题给开盘价成交，费用暂不计。':
      (view.below?'首日收盘低于发行价。':'首日收盘没有低于发行价。')+'可报卖也要在交易时段、有对手才成交。'
    return {items,result:'从'+priceType+'算，'+difference+' '+signed(view.diff)+' 元。今天可报卖 '+shares(view.sellable)+'。'+note}
  },s=>s.seen)
}

const clockNames=['上行','下行','临近收盘']
const clockLast=[5,3,2]
const cutoffLabels=['主板','科创板','创业板']
const thresholds=[-60,-30,30,60]

/** @type {import('./story.js').Lab} */
function haltClock(state,save) {
  const initial={group:0,step:-1,high:false,view:'clock',board:0,lastPauseOver:false,choice:'',seen:0}
  return experiment(state,save,initial,screenGaps[6],(s,change)=>{
    if (s.view==='sixth') {
      const {low,high}=dayRange(20,s.board!==0)
      const items=[screenClock({floor:low,ceiling:high}),
        switches('换第六天板块',range,s.board,board=>change({board}),n=>cutoffLabels[n]),
        action('issue-clock-back','回前五天时钟',()=>change({view:'clock'},'issue-clock-sixth'))]
      return {items,result:'8 月 31 日是第 6 个交易日。昨收 20 元，限幅 '+(s.board===0?10:20)+'%。下限 '+yuan(low)+'，上限 '+yuan(high)+'。'}
    }
    const prints=s.step<0?[]:clockSteps(s.group,s.step,s.high)
    const last=prints.at(-1)
    const opening=prints[0]?.price
    const paused=!!last?.resume&&!s.lastPauseOver
    const marks=opening==null?[]:thresholds.map(level=>({label:signed(level)+'%',price:opening*(100+level)/100,
      touched:prints.some(print=>!!print.resume&&print.percent===level)}))
    const items=[screenClock({prints,opening,marks,pausedUntil:paused?last.resume:undefined,halted:paused}),
      selectOne('换一段成交时钟',range,s.group,group=>change({group,step:-1,high:false,lastPauseOver:false,choice:''}),n=>clockNames[n])]
    if (paused) items.push(row(action('issue-clock-sell','现在卖出成交',()=>change.answer({choice:'now'},'issue-clock-sell')),
      action('issue-clock-wait','等复牌',()=>{
        const ends=s.step===clockLast[s.group]
        const done=ends||s.group===2
        const seen=done?s.seen|(1<<s.group):s.seen
        change.answer({step:ends?s.step:s.step+1,lastPauseOver:ends,choice:'wait',seen},
          seen===7?'issue-clock-sixth':done?'换一段成交时钟':'issue-clock-next')
      },true)))
    if (!paused&&s.step<clockLast[s.group]) items.push(action('issue-clock-next',s.step<0?'看 9:25 开盘':'看下一笔成交',
      ()=>change({step:s.step+1,choice:''},'issue-clock-next'),true))
    if (s.group===0&&s.step===3) items.push(action('issue-clock-replay',s.high?'换回原复牌记录':'看另一份复牌记录',
      ()=>change({high:!s.high,choice:''},'issue-clock-replay')))
    if (s.seen===7) items.push(action('issue-clock-sixth','换到上市第六天',()=>change({view:'sixth'},'换第六天板块0')))
    if (!last) return {items,result:'尚未开盘，还没有能拿来比较的今天开盘价。'}
    if (s.step===0) return {items,result:'开盘 '+yuan(opening)+'。头五天没有日涨跌幅限制，但从今天开盘算，首次达到每一档会临停。'}
    const position=last.time+' 成交 '+yuan(last.price)+'，相对今天开盘 '+signed(last.percent)+'%。'
    const resumed=prints.at(-2)?.resume===last.time
    const status=paused?'首次到这一档，暂停至 '+last.resume+'，共 '+last.minutes+' 分钟。可申报、可撤单，暂不撮合。':
      s.lastPauseOver?'到 '+last.resume+' 已结束这次临停，本段还没有新的成交记录。':
      resumed?(s.group===2?'复牌集合竞价后进入收盘集合竞价。':'这是给定的复牌成交，停前价不能保证。'):
      last.repeat?'这一档今天已经停过，继续交易。':'这一笔没有触发临停。'
    const judgment=s.choice?judged(s.choice==='wait','等实际复牌记录，停前价格不能保证。',
      '现在只能提交或撤回申报，暂停期间没有撮合。','issue-clock-sell'):undefined
    const next=clockNames.find((_,i)=>!(s.seen&(1<<i)))
    const guide=next&&s.step===clockLast[s.group]&&!paused?' 再看“'+next+'”。':''
    return {items,result:position+status+guide,judgment}
  },s=>s.seen===7)
}

export const issueLab={4:payOnFriday,5:listingAccount,6:haltClock}
