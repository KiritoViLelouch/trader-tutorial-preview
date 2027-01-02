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
const cashNames=['钱刚好够','少 12 元','没留钱']
const subscribeNext=['周四看看分到了哪些号','周五查有没有中签、要留多少钱','周一看看交款结果']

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
    if (stage===0) items.push(more('申请以前要查什么？',
      '上午，沪市从 9 点半开始，深市从 9 点 15 分开始，都到 11 点半。下午都是 1 点到 3 点。按发行价申请，每 500 股一份。同一只新股，每人只能用一个符合条件的账户申请一次。在深市，要用持有合格股票的账户。确认以后不能撤回。重复申请不会多给你配号。超过额度或上限，要查券商的确认消息。'))
    if (stage===0) {
      const cases=['周三申请 1,500 股','假如我没有申购额度','试着申请 2,500 股','把同一笔再申请一次']
      items.push(selectOne('想试哪种申请',[0,1,2,3],s.request,request=>change.answer({request}),i=>cases[i]))
      if (invalid) return {items,result:'点「周三申请 1,500 股」，换回已经确认的那笔再继续。',judgment:judged(false,'',invalid,'想试哪种申请')}
    }
    if (revealed) {
      items.push(selectOne('换中签结果',range,s.hits,hits=>change({hits}),n=>hitNames[n]))
      if (s.hits===1) items.push(switches('周五账户里有多少钱能用',range,s.cashChoice,cashChoice=>change({cashChoice}),n=>cashNames[n]))
    }
    if (!reported) items.push(action('issue-pay-next',subscribeNext[stage],()=>change({stage:stage+1,seen:s.seen||stage===2},
      stage===2?'换中签结果':'issue-pay-next'),true))
    if (stage===0) return {items,result:'每股发行价是 12 元。你能申请 1,500 股，公告规定每人最多申请 2,000 股。你这笔已经确认了，今天不用先交钱。这个例子里，周四查分到的号，周五查中签结果。'}
    if (stage===1) return {items,result:'周四只知道分到了哪些号，周五才公布中签结果。每申请 500 股就分到一个号。这次大家想买的比公司发行的多，所以会公布中签率，再摇号决定谁能买。如果申请的数量不够，就按有效申请的股数来分。'}
    if (stage===2) {
      const balance=won.missing?'还差 '+yuan(won.missing)+'。':'账户里的钱刚好够。'
      const result=s.hits?'中 '+s.hits+' 个号，得留出 '+yuan(won.due)+'。'+balance+
        '周五要把钱备齐。别忘了查券商规定几点以前就要备好。':'这次没有中签，周五不用为这笔申请交钱。'
      const hint=s.hits===1?'':'想试试少放 12 元，先在「换中签结果」里选「中一个」，再点「少 12 元」。'
      return {items,result:result+hint,formula:won.numbers.length+' 个 × 500 股 × 12 元 ＝ '+yuan(won.due)}
    }
    const consequence=won.limited?'你以前已经放弃过两次，这次又放弃了 '+shares(won.missingShares)+'，12 个月内累计第 '+won.times+' 次。你名下所有账户的次数要合起来算。限制期间，你不能在网上申购新股、存托凭证、可转债和可交换债。':
      s.hits?'你留的钱够了。这一次没有放弃认购。':'你没有中签，不用交钱，也不算放弃。'
    return {items,result:s.hits?'周一才办后面的交收和申报手续。你交钱的期限仍是周五。'+consequence:consequence}
  },s=>s.seen)
}

const listingDates=['8 月 23 日 · 上市前一天','8 月 24 日 · 上市日收盘','8 月 25 日 · 第二天开盘']
const listingNext=['看上市日收盘','看第二天开盘']
const owners=['网上抽中，股票已经到账','开盘时自己买到']
const firstBars=[
  {label:'24 日',open:15,high:16,low:13,close:14,volume:50},
  {label:'24 日',open:15,high:15,low:11,close:11,volume:50}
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
        switches('换一年看记录',years,s.year,year=>change({year,vsOpen:false}),year=>year+' 年')]
      if (s.year===2025) items.push(switches('把上市第一天的收盘价和哪个价格比',[false,true],s.vsOpen,vsOpen=>change({vsOpen}),
        open=>open?'比开盘价':'比发行价'))
      items.push(action('issue-listing-back','回去看模拟账户里的股票',()=>change({view:'account'},'issue-listing-years')))
      return {items,result:'这些是沪深市场过去的记录。原始表格、重复记录和上市第一天的收盘价还要核实。这里只用它们练习换个起点来比较。'}
    }
    if (s.view==='sixth') {
      const {low,high}=dayRange()
      return {items:[screenListing({date:'8 月 31 日 · 上市第 6 个交易日'}),
        action('issue-listing-back','回去看模拟账户里的股票',()=>change({view:'account'},'issue-listing-sixth'))],
      result:'这里举沪市主板的例子。昨天收在 20 元，今天最低和最高能到 '+yuan(low)+' 和 '+yuan(high)+'。上市几天以内叫「次新股」，大家没有统一的说法。'}
    }
    const view=firstListing(s.group,s.bought,s.step)
    const final=s.step===2
    const bars=s.step?[firstBars[s.group]]:[]
    if (final&&view.price!=null) {
      const open=view.price
      bars.push({label:'25 日',open,high:open,low:open,close:open,volume:undefined})
    }
    const basis=final?'第二天开盘':'上市日收盘'
    const items=[screenListing({bars,date:listingDates[s.step],basis,source:owners[Number(s.bought)],
      cost:s.bought&&!s.step?undefined:view.cost,quote:view.price??undefined,
      available:view.sellable,held:view.shares,change:view.diff??undefined,
      reference:s.step?{issue:12,opening:15}:undefined}),
      switches('这些股票是怎么买到的',[false,true],s.bought,bought=>change({bought}),bought=>owners[Number(bought)]),
      selectOne('换模拟走势',[0,1],s.group,group=>change({group}),n=>n===0?'甲组走势':'乙组走势')]
    if (!final) items.push(action('issue-listing-next',listingNext[s.step],()=>change({step:s.step+1,seen:true},
      s.step===1?'issue-listing-years':'issue-listing-next'),true))
    if (s.step>0) {
      items.push(row(action('issue-listing-years','看看以前各年的记录',()=>change({view:'years'},'换一年看记录'+(s.year-2023))),
        action('issue-listing-sixth','第六天还算新吗',()=>change({view:'sixth'},'issue-listing-back'))))
    }
    if (s.step===0) return {items,result:s.bought?'股票还没上市，要等开盘后才能自己买。':'抽中的股票已经到账。还没上市，今天一股也不能卖。'}
    const priceType=s.bought?'开盘价':'发行价'
    const difference=final?'第二天开盘卖掉，不扣费用的盈亏是':'这批股票现在的账面盈亏是'
    const note=final?'假设按图里的开盘价卖掉，先不算费用。':
      (view.below?'首日收盘低于发行价。':'首日收盘没有低于发行价。')+'能挂卖单，仍然要等到可以交易的时候，有人愿意买才卖得掉。'
    return {items,result:'从'+priceType+'算，'+difference+' '+signed(view.diff)+' 元。今天能挂单卖出 '+shares(view.sellable)+'。'+note}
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
        switches('想看哪个板块的第六天',range,s.board,board=>change({board}),n=>cutoffLabels[n]),
        action('issue-clock-back','回到上市前五天的成交记录',()=>change({view:'clock'},'issue-clock-sixth'))]
      return {items,result:'8 月 31 日是第 6 个交易日。昨收 20 元，限幅 '+(s.board===0?10:20)+'%。下限 '+yuan(low)+'，上限 '+yuan(high)+'。'}
    }
    const prints=s.step<0?[]:clockSteps(s.group,s.step,s.high)
    const last=prints.at(-1)
    const opening=prints[0]?.price
    const paused=!!last?.resume&&!s.lastPauseOver
    const marks=opening==null?[]:thresholds.map(level=>({label:signed(level)+'%',price:opening*(100+level)/100,
      touched:prints.some(print=>!!print.resume&&print.percent===level)}))
    const items=[screenClock({prints,opening,marks,pausedUntil:paused?last.resume:undefined,halted:paused}),
      selectOne('换一种成交过程',range,s.group,group=>change({group,step:-1,high:false,lastPauseOver:false,choice:''}),n=>clockNames[n])]
    if (paused) items.push(row(action('issue-clock-sell','试试现在就卖掉',()=>change.answer({choice:'now'},'issue-clock-sell')),
      action('issue-clock-wait','等恢复交易',()=>{
        const ends=s.step===clockLast[s.group]
        const done=ends||s.group===2
        const seen=done?s.seen|(1<<s.group):s.seen
        change.answer({step:ends?s.step:s.step+1,lastPauseOver:ends,choice:'wait',seen},
          seen===7?'issue-clock-sixth':done?'换一种成交过程':'issue-clock-next')
      },true)))
    if (!paused&&s.step<clockLast[s.group]) items.push(action('issue-clock-next',s.step<0?'看 9:25 开盘':'看下一笔成交',
      ()=>change({step:s.step+1,choice:''},'issue-clock-next'),true))
    if (s.group===0&&s.step===3) items.push(action('issue-clock-replay',s.high?'换回刚才恢复交易时的价格':'看看恢复交易时的另一种价格',
      ()=>change({high:!s.high,choice:''},'issue-clock-replay')))
    if (s.seen===7) items.push(action('issue-clock-sixth','换到上市第六天',()=>change({view:'sixth'},'想看哪个板块的第六天0')))
    if (!last) return {items,result:'今天还没开盘。等开盘价出来，才知道后来涨了或跌了多少。'}
    if (s.step===0) return {items,result:'开盘 '+yuan(opening)+'。上市头五天不设每天的涨跌幅限制。和今天的开盘价比，涨跌幅第一次达到每一档，都会暂停交易一会儿。'}
    const position=last.time+' 成交 '+yuan(last.price)+'，相对今天开盘 '+signed(last.percent)+'%。'
    const resumed=prints.at(-2)?.resume===last.time
    const status=paused?'今天第一次到这一档，暂停交易到 '+last.resume+'，共 '+last.minutes+' 分钟。现在可以下单、撤单，还不能成交。':
      s.lastPauseOver?'到 '+last.resume+' 这次暂停已经结束，目前还没有新的成交。':
      resumed?(s.group===2?'恢复交易时，先用集合竞价撮合一次，接着就进入收盘集合竞价。':'这是恢复交易后的一笔模拟成交。价格不一定和暂停前一样。'):
      last.repeat?'今天已经因为到了这一档停过一次了。这次继续交易。':'这笔成交没达到暂停交易的条件。'
    const judgment=s.choice?judged(s.choice==='wait','等恢复交易以后，再看实际成交价。它不一定和暂停以前一样。',
      '现在还在暂停交易，可以挂单或撤单，却卖不掉。点「等恢复交易」，再看成交价。','issue-clock-sell'):undefined
    const next=clockNames.find((_,i)=>!(s.seen&(1<<i)))
    const guide=next&&s.step===clockLast[s.group]&&!paused?' 再看“'+next+'”。':''
    return {items,result:position+status+guide,judgment}
  },s=>s.seen===7)
}

export const issueLab={4:payOnFriday,5:listingAccount,6:haltClock}
