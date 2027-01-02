import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,switches} from './experiment.js'
import {more} from './chart-tools.js'
import {amount,feedback} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {closeBars} from './averages-math.js'
import {payoutGaps} from './payout.js'
import {entitlement,taxSlip,fillBars,fillValue,evidenceBars,testClaim,reboundBars,reboundTicket} from './payout-math.js'
import {payoutLedger,dividendDate,payoutCalendar,payoutChart,payoutFill,payoutEvidence,payoutRebound} from './payout-visuals.js'

const note=text=>el('p','note',text)
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const shares=n=>whole(n)+' 股'
const pct=n=>money(n,Number.isInteger(n)?0:2)+'%'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)
const plans=['只发钱','只送股','两样都分']

function distributionWork(plan) {
  const expected=entitlement(plan)
  return [
    amount('分红后你共有多少股','股',expected.shares,'把原来的 100 股和这次送的股数加起来。','公告写的是每 10 股送多少股。你有 100 股，把送的数量乘 10，加上原来的 100 股再填。'),
    amount('每股除权除息参考价','元',expected.ref,'从原来的总值里减去分到的现金，再除以分红后的总股数。','先从 2,100 元里减去分到的现金。再除以分红后的总股数，改好后重新核对。')
  ]
}

/** @param {import('./experiment.js').Experiment} state @param {()=>void} save
 * @param {{cash?:boolean,shares?:boolean}} [learned] */
function openDistribution(state,save,learned={}) {
  const initial={open:false,plan:0,converted:false,late:false,...emptyEntry()}
  return experiment(state,save,initial,payoutGaps[1],(s,change)=>{
    const entitlementOnDate=entitlement(s.plan)
    if (!s.open) return {items:[payoutLedger({lab:true,data:entitlement(2),stage:'prices'}),
      action('notice','看看公司怎么分红',()=>change({open:true},'想先试哪种分法'+s.plan),true)],
      result:'昨天的收盘价是 21 元。公告说这次既发钱又送股。先把两件事分开试，再合起来看。'}
    const data=s.late?entitlement(s.plan,true):entitlementOnDate
    const {cash,stock,total,per,ratio,shares:count,ref}=data
    const cashLine='除息是把应收的钱从原来的股价里分出来。每股分到的现金＝每 10 股发的钱 ÷ 10。'
    const stockLine='股票值＝股数 × 每股价格。'
    const dates='昨天收盘时，公司记下了哪些人有股票。他们能分到这次红利。今天调整参考价，钱和股票哪天到账还要看公告。'
    const task=labEntry(state,save,s,change,'entitlement',distributionWork(s.plan),'核对股数和参考价')
    const items=[payoutLedger({lab:true,data,stage:s.late||task.ok?'complete':s.converted?'draft':'notice',late:s.late}),
      switches('想先试哪种分法',[0,1,2],s.plan,plan=>change({plan,late:false,converted:false,...emptyEntry()}),i=>plans[i])]
    if (s.late) {
      items.push(action('old','换回昨天收盘时就持有的情况',()=>change({late:false},'late')))
      return {items,result:'你今天才买这 100 股，昨天登记时还没有。这次分不到钱，也收不到送的股票。按参考价买入要花 '+yuan(stock)+'。'}
    }
    if (!s.converted) {
      const terms='每 10 股'+(per?'派 '+yuan(per*10):'不派钱')+'，'+(ratio?'送 '+money(ratio*10,1)+' 股':'不送股')+'。'
      items.push(note(dates+terms),action('convert','算算每股能分到多少',()=>change({converted:true},'entitlement-0'),true))
      return {items,result:'昨天登记时，你的 100 股一共值 2,100 元。先算每股分多少钱、送多少股。'}
    }
    if (!task.ok) {
      items.push(learned.cash?more('除息时为什么要减去现金',cashLine):note(cashLine),
        learned.shares?more('知道股数，怎么算股票一共值多少钱',stockLine):note(stockLine),task.form)
      const actual='每股派 '+yuan(per)+'，送股比例 '+pct(ratio*100)+'。'+
        (ratio?'送股以后，股数多了。':'这次不送股，你还是有 100 股。')+
        '先从 2,100 元里减去能分到的现金 '+yuan(cash)+'，剩下的股票一共值 '+yuan(2100-cash)+'。参考价＝（21 − 每股现金）÷（1 ＋ 送股比例）。'
      return {items,judgment:task.judgment,formula:actual,result:task.message||(ratio?'把原来的股数和新送的股数加起来，再算每股参考价。':'股数没有变。先从昨天的每股收盘价里扣掉每股分到的现金。')}
    }
    items.push(action('late','晚一天才买',()=>change({late:true},'old')),
      more('查看通用公式','参考价＝（昨天的收盘价−每股现金红利＋配股价格×流通股份变动比例）÷（1＋流通股份变动比例）。配股要另出钱认购，这题没有配股。'))
    const formula=shares(count)+' × '+money(ref)+' 元/股 ＝ '+yuan(stock)+'。再加上分到的现金 '+yuan(cash)+'。'
    return {items,judgment:task.judgment,formula,result:'按参考价算，股票值 '+yuan(stock)+'，还能分到现金 '+yuan(cash)+'。税前合计 '+yuan(total)+'。'}
  },s=>s.submitted&&distributionWork(s.plan).every((task,i)=>feedback(task,s.values[i]??'').ok))
}

const spans=['正好一个月','再多一天','正好一年','比一年多一天']

/** @type {import('./story.js').Lab} */
function holdDates(state,save) {
  const initial={cashIndex:0,shown:false,shares:false,opened:false}
  return experiment(state,save,initial,payoutGaps[2],(s,change)=>{
    const index=s.shares?4:s.cashIndex
    const slip=taxSlip(index)
    const items=[payoutCalendar({slip,index,net:s.shown&&!s.shares})]
    if (!s.shares) {
      items.push(note((index>=2?'2025 年 ':'')+'3 月 10 日买到股票，3 月 20 日登记分红。持有的天数算到卖出交割的前一天。'),
        switches('卖出后哪天交割',[0,1,2,3],s.cashIndex,cashIndex=>change({cashIndex,shown:false}),i=>spans[i]),
        action('net',s.shown?'先不看扣完税还剩多少':'看看扣完税还剩多少',()=>change({shown:!s.shown,opened:true})),
        action('shares','换成送股',()=>change({shares:true},'cash')))
    } else items.push(action('cash','换回现金分红',()=>change({shares:false},'shares')))
    const band=slip.portion===1?'持有不超过一个月，全部红利都要算税。':slip.portion?'持有超过一个月，最多一年。只拿一半红利来算税。':'持有超过一年，暂时不用交这笔税。'
    const formula=band+'分到的红利 '+yuan(slip.base)+' × 要算税的比例 '+pct(slip.portion*100)+' × 税率 20% ＝ '+yuan(slip.tax)+'。'
    const paid=slip.tax?'卖出交割时要补交 '+yuan(slip.tax)+'。':'你持有这批股票已经超过一年，这笔红利暂时不用交税。'
    const result=s.shares?'公司用利润送你 20 股，你拿了两个月。按每股 1 元的票面金额算，要补交 '+yuan(slip.tax)+'。送股分的是利润，转增要先查钱从哪里来。两种做法都会让股数变多，扣税办法却可能不同。':
      '算持有天数时，最后一天是 '+dividendDate(slip.last)+'。'+paid+(s.shown?'分到的钱扣完税还剩 '+yuan(slip.net)+'。':'')
    return {items,formula,result}
  },s=>s.opened||s.shares)
}

const reads=/** @type {const} */ (['reference','original','account'])
const readLabels=['看当天的涨跌幅','和原来的 21 元比','把股票和现金加起来']

/** @type {import('./story.js').Lab} */
function fillAccount(state,save) {
  const initial={mode:0,selected:0,tail:-1,sold:false,seen:1,closed:false}
  return experiment(state,save,initial,payoutGaps[3],(s,change)=>{
    const bars=fillBars(s.tail)
    const bar=bars[s.selected]
    const sold=s.sold&&s.selected===bars.length-1&&s.tail>=0
    const value=fillValue(bar,sold)
    const items=[payoutFill({bars,selected:s.selected,mode:reads[s.mode],value,sold,onPick:selected=>change({selected})}),
      switches('同一天，你想怎么算',[0,1,2],s.mode,mode=>change({mode,seen:s.seen|(1<<mode)}),i=>readLabels[i])]
    if (s.mode===1) items.splice(1,0,el('p','note','你选了和除权前的 21 元比。图上写的是当天的涨跌。看按钮下面，就知道收盘价回到 21 元了没有。'))
    if (s.seen===7) items.push(switches('接下来股价怎么走',[0,1,-1],s.tail,tail=>change({
      tail,selected:tail<0?0:3,sold:false
    }),i=>i<0?'回到除权日':i?'看看后面第二种走势':'看看后面第一种走势'))
    if (s.tail>=0&&s.selected===bars.length-1) items.push(action('sell',s.sold?'先不卖，按收盘价算值多少钱':'全部卖掉，看看扣完税费还剩多少',
      ()=>change({sold:!s.sold,mode:2,closed:true})))
    const baseline=s.selected===0?'除权除息这天，行情里写昨天收盘价的地方，改成了参考价。':'从第二天起，和前一天实际的收盘价比。'
    if (s.mode===0) return {items,formula:baseline,result:'这一天收盘价是 '+money(bar.close)+' 元，涨跌幅 '+signed(value.percent)+'%。'}
    const gap=value.full?'收盘价回到了原来的 21 元，这里算填满了。':'离除权前的 21 元还差 '+yuan(value.gap)+'。'
    if (s.mode===1) return {items,result:gap}
    const amount=sold?value.net:value.gross
    const fees=sold?'你拿了两个月。分到的 100 元和送的 25 股都要算税，每股按 1 元面额算。这次要扣税 '+yuan(value.tax)+'，卖出费 '+yuan(value.fee)+'。':
      '把股票现在值的钱和分到的现金加起来。股票还没卖掉，先不扣卖出的费用。'
    const comparison=amount===0?'和登记时的 2,100 元一样多。':
      '比登记时的 2,100 元'+(amount>0?'多 ':'少 ')+yuan(Math.abs(amount))+'。'
    return {items,formula:'125 股 × '+money(bar.close)+' 元/股 ＋ 100 元。'+fees,result:gap+comparison}
  },s=>s.closed)
}

const announcements=['一股也没有卖','没有收到取消通知','只公布下月会议']
const described=[
  '当日减持结果：该股东当天一股也没有卖。','截至当天收市，公司未收到取消订单的通知。','公告只公布下月会议，没有给交易或订单消息。'
]

/** @type {import('./story.js').Lab} */
function evidenceOnly(state,save) {
  const initial={shape:0,part:-1,small:false,doc:-1,tail:-1,used:0}
  return experiment(state,save,initial,payoutGaps[4],(s,change)=>{
    const bars=evidenceBars(s.shape,s.small,s.tail)
    const traded=bars[0].volume
    const checks=testClaim(traded,s.doc)
    const threshold=24
    const material=s.part===2?(s.tail<0?'等明天收盘，再看这句话对不对。':'原来有人这样说。')+'“明天的收盘价会低于 '+yuan(threshold)+'。”':
      s.part===1&&s.doc>=0?described[s.doc]:undefined
    const items=[payoutEvidence({bars,checks:s.part>=0?checks:undefined,note:material,selected:s.part===2&&s.tail>=0?1:0,
      part:s.part===0?'volume':s.part===2?'close':undefined}),
      switches('今天的股价怎么走',[0,1],s.shape,shape=>change({shape}),i=>i?'先跌下去又涨回来':'先涨上去又跌回来'),
      switches('先查什么',[0,1,2],s.part,part=>change({part,used:s.used|(1<<part)}),
        i=>['看今天成交了多少股','读一条公告','看明天的收盘价'][i])]
    if (s.part===0) items.push(switches('全天成交量',[false,true],s.small,small=>change({small}),few=>few?'改成 400 股':'恢复 2,000 股'))
    if (s.part===1) items.push(switches('看哪份模拟公告',[-1,0,1,2],s.doc,doc=>change({doc}),i=>i<0?'没有公告':announcements[i]))
    if (s.part===2) items.push(switches('想看明天哪种走势',[0,1,-1],s.tail,tail=>change({tail}),
      i=>i<0?'先不看明天':'看明天的走势'+(i?'二':'一')))
    const reasons=[]
    if (!checks.a) reasons.push(traded<500?'甲说那位股东卖了 500 股，可是今天整个市场才成交了 '+shares(traded)+'，所以甲说的情况不可能发生。':'公告说这位股东一股都没卖。甲说他卖了 500 股，这就对不上了。')
    if (!checks.b) reasons.push('到收盘时，公司还没收到取消通知。所以乙说的情况也对不上。')
    const close=bars[1]?.close
    const tomorrow=close==null?undefined:'明天收盘 '+money(close)+' 元，'+
      (close<threshold?'低于 '+yuan(threshold)+'，符合。':'不低于 '+yuan(threshold)+'，不符合。')
    const formula=s.part===0?'昨天 800 股，今天 '+shares(traded)+'，是昨天的 '+money(traded/800)+' 倍。':
      s.part===2?tomorrow:undefined
    return {items,formula,result:s.part<0?'甲说指定股东卖了 500 股。乙说公司已收到取消通知，其他人至少卖了 100 股。':
      (reasons.join('')||'按今天查到的记录，两种说法都还有可能。')+'现在还说得通的有 '+checks.count+' 句。'+
      (s.part===2?'收盘价不能证明谁卖了股。':'')}
  },s=>s.used===7&&s.tail>=0)
}

const roots=/** @type {const} */ (['previous','original','receipt'])
const comparators=['和前一天的收盘价比','和急跌前的收盘价比','查查自己的单子有没有成交']
const examples=[[20,21,22],[20,19,18],[20,20,20]]

/** @type {import('./story.js').Lab} */
function rebound(state,save) {
  const initial={tail:-1,compare:0,order:-1,receipt:true,examples:false,example:0,paths:0}
  return experiment(state,save,initial,payoutGaps[5],(s,change)=>{
    if (s.examples) {
      const prices=examples[s.example]
      return {items:[payoutChart({bars:closeBars(prices),title:'换一段股价试试',reads:['close','change']}),
        switches('换一种走势',[0,1,2],s.example,example=>change({example}),i=>['一路涨','一路跌','每天都不涨不跌'][i]),
        action('back','回去看刚才的成交记录',()=>change({examples:false},'example'))],
        result:prices[2]>prices[1]?'今天收盘高过昨天。单靠这一句仍不能认定是谁控制了价格。':
          '今天收盘没有高过昨天。单靠这一句仍不能认定是谁控制了价格。'}
    }
    const bars=reboundBars(s.tail)
    const row=bars.at(-1)
    const known=s.receipt
    const chosen=s.order>=0
    const sold=s.order===1
    const ticket=s.compare===2&&(!known||chosen)?reboundTicket(sold,s.tail,known):undefined
    const items=[payoutRebound({bars,ticket,selected:bars.length-1,compare:roots[s.compare],sold:!!(ticket&&sold&&known)})]
    if (s.tail===-1) {
      items.push(action('third','再看第三天',()=>change({tail:-2},'用哪个价格来比0'),true))
      return {items,result:'前两天股价跌得很快。你还没查到自己的卖单有没有成交。'}
    }
    if (s.compare===1) items.push(el('p','note','你选了和急跌前的 20 元比。图上写的是当天的涨跌，按钮下面写的是从急跌前到现在的变化。'))
    items.push(switches('用哪个价格来比',[0,1,2],s.compare,compare=>change({compare}),i=>comparators[i]))
    if (s.compare===2) {
      items.push(action('receipt',known?'拿走成交记录，看看还能知道什么':'放回成交记录',()=>change({receipt:!known})))
      if (known) items.push(switches('第 3 天开盘时，还要再挂一张卖单吗',[1,0],s.order,order=>change({
        order,paths:s.tail<0?s.paths:s.paths|(1<<(order*2+s.tail))
      }),i=>i?'第 3 天开盘时再挂一次卖单':'不再挂单'))
    }
    if (chosen) items.push(switches('想看后面哪一种走势',[0,1,-2],s.tail,tail=>change({
      tail,paths:tail<0?s.paths:s.paths|(1<<(s.order*2+tail))
    }),i=>i<0?'回到第 3 天':i?'看看后面第二种走势':'看看后面第一种走势'))
    if (s.paths===15) items.push(action('example','换一段每天都涨、都跌或都不变的股价',()=>change({examples:true})))
    if (s.compare===2) {
      if (!known) return {items,result:'没有成交记录，不知道卖掉了没有，也不知道还剩几股、收了多少钱。点「放回成交记录」再看。'}
      const formula='第 2 天，排在你前面的 500 股没有人撤单。全天只成交了最前面的 200 股。收盘时还没轮到你，这张单子就失效了。'
      return {items,formula,result:!chosen?'第 3 天开盘时有人肯买了。你要再挂一次卖单吗？':
        sold?'第 3 天开盘时，你按每股 17 元卖掉了 100 股。还没扣税费，卖出的金额是 '+yuan(ticket.cash)+'。后来股价再怎么变，这笔卖出的金额都不会变。':
          '这次你没有再挂卖单，手里还有 '+shares(ticket.shares)+'，按现在的收盘价算值 '+yuan(ticket.total)+'。'}
    }
    const from=s.compare===0?row.previous:20
    const point=s.compare===0?'前一交易日':'急跌前'
    const percent=Math.round((row.close-from)/from*10000)/100
    const diff=Math.round((row.close-from)*100)/100
    const distance=diff===0?'和'+point+'一样。':'比'+point+(diff>0?'高 ':'低 ')+yuan(Math.abs(diff))+'。'
    return {items,formula:'最开始用来比的价格是 '+money(from)+' 元，现在的收盘价是 '+money(row.close)+' 元。',
      result:distance+'变动 '+signed(percent)+'%。只看股价，查不到自己的单子有没有成交。'}
  },s=>s.paths===15)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const payoutLab={1:openDistribution,2:holdDates,3:fillAccount,4:evidenceOnly,5:rebound}
