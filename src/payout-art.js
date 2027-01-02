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
    amount('分派后总股数','股',expected.shares,'把原有 100 股和新送的股相加。','先把每 10 股送的数量换成比例，再算总股数。'),
    amount('每股除权除息参考价','元',expected.ref,'原值减应收现金，再除以分派后的总股数。','先扣整笔应收权益里的现金，再除新总股数。')
  ]
}

/** @param {import('./experiment.js').Experiment} state @param {()=>void} save
 * @param {{cash?:boolean,shares?:boolean}} [learned] */
function openDistribution(state,save,learned={}) {
  const initial={open:false,plan:0,converted:false,late:false,...emptyEntry()}
  return experiment(state,save,initial,payoutGaps[1],(s,change)=>{
    const entitlementOnDate=entitlement(s.plan)
    if (!s.open) return {items:[payoutLedger({data:entitlement(2),stage:'prices'}),
      action('notice','翻开分派公告',()=>change({open:true},'分派哪种'+s.plan),true)],
      result:'昨天的收盘价是 21 元。公告说这次既发钱又送股。先把两件事分开试，再合起来看。'}
    const data=s.late?entitlement(s.plan,true):entitlementOnDate
    const {cash,stock,total,per,ratio,shares:count,ref}=data
    const cashLine='除息是把应收的钱从原来的股价里分出来。每股现金＝每 10 股派额 ÷ 10。'
    const stockLine='股票值＝股数 × 每股价格。'
    const dates='昨天收市登记，在册的有这次分红。今天除权息。哪天到账另看公告。'
    const task=labEntry(state,save,s,change,'entitlement',distributionWork(s.plan),'核对股数和参考价')
    const items=[payoutLedger({data,stage:s.late||task.ok?'complete':s.converted?'draft':'notice',late:s.late}),
      switches('分派哪种',[0,1,2],s.plan,plan=>change({plan,late:false,converted:false,...emptyEntry()}),i=>plans[i])]
    if (s.late) {
      items.push(action('old','换回登记日持有',()=>change({late:false},'late')))
      return {items,result:'今天才买的 100 股不在登记日名册。这次应收 0 元，没有新送股。按参考价买入共 '+yuan(stock)+'。'}
    }
    if (!s.converted) {
      const terms='每 10 股'+(per?'派 '+yuan(per*10):'不派钱')+'，'+(ratio?'送 '+money(ratio*10,1)+' 股':'不送股')+'。'
      items.push(note(dates+terms),action('convert','把每十股换成每股',()=>change({converted:true},'entitlement-0'),true))
      return {items,result:'原有 100 股，登记时共 2,100 元。先按每股算权益。'}
    }
    if (!task.ok) {
      items.push(learned.cash?more('回想除息怎样拆现金',cashLine):note(cashLine),
        learned.shares?more('回想股数怎样换成金额',stockLine):note(stockLine),task.form)
      const actual='每股派 '+yuan(per)+'，送股比例 '+pct(ratio*100)+'。除权把原来的股票价值分到送股后的总股数。2,100 元减应收 '+yuan(cash)+'，股票这边剩 '+yuan(2100-cash)+'。参考价＝（21 − 每股现金）÷（1 ＋ 送股比例）。'
      return {items,judgment:task.judgment,formula:actual,result:task.message||'把原有的股和新送的股合起来，再算每股参考价。'}
    }
    items.push(action('late','晚一天才买',()=>change({late:true},'old')),
      more('查看通用公式','参考价＝（前收−每股现金红利＋配股价格×流通股份变动比例）÷（1＋流通股份变动比例）。配股要另出钱认购，这题没有配股。'))
    const formula=shares(count)+' × '+money(ref)+' 元/股 ＝ '+yuan(stock)+'。再加应收 '+yuan(cash)+'。'
    return {items,judgment:task.judgment,formula,result:'按参考价算，股票值 '+yuan(stock)+'，应收现金 '+yuan(cash)+'。税前合计 '+yuan(total)+'。'}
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
      items.push(note((index>=2?'2025 年 ':'')+'3 月 10 日取得，3 月 20 日登记。持有算到交割前一天。'),
        switches('哪天转让交割',[0,1,2,3],s.cashIndex,cashIndex=>change({cashIndex,shown:false}),i=>spans[i]),
        action('net',s.shown?'盖住最终留下的钱':'再揭净额',()=>change({shown:!s.shown,opened:true})),
        action('shares','换成送股',()=>change({shares:true},'cash')))
    } else items.push(action('cash','换回现金分红',()=>change({shares:false},'shares')))
    const band=slip.portion===1?'不超过一个月，全额计入。':slip.portion?'超过一个月到一年，计一半。':'超过一年，暂免。'
    const formula=band+'计税基数 '+yuan(slip.base)+' × 计入 '+pct(slip.portion*100)+' × 税率 20% ＝ '+yuan(slip.tax)+'。'
    const paid=slip.tax?'在题给交割时补扣 '+yuan(slip.tax)+'。':'持有超过一年，这笔红利暂免。'
    const result=s.shares?'这次用利润送 20 股红股，持两个月。按每股面额 1 元计税，补扣 '+yuan(slip.tax)+'。送股分的是利润，转增要先查钱从哪里来。两种做法都会让股数变多，扣税办法却可能不同。':
      '最后持有日是 '+dividendDate(slip.last)+'。'+paid+(s.shown?'这笔现金最终留下 '+yuan(slip.net)+'。':'')
    return {items,formula,result}
  },s=>s.opened||s.shares)
}

const reads=/** @type {const} */ (['reference','original','account'])
const readLabels=['比参考价','看离原价多远','合上账户算钱']

/** @type {import('./story.js').Lab} */
function fillAccount(state,save) {
  const initial={mode:0,selected:0,tail:-1,sold:false,seen:1,closed:false}
  return experiment(state,save,initial,payoutGaps[3],(s,change)=>{
    const bars=fillBars(s.tail)
    const bar=bars[s.selected]
    const sold=s.sold&&s.selected===bars.length-1&&s.tail>=0
    const value=fillValue(bar,sold)
    const items=[payoutFill({bars,selected:s.selected,mode:reads[s.mode],value,sold,onPick:selected=>change({selected})}),
      switches('同一根怎么读',[0,1,2],s.mode,mode=>change({mode,seen:s.seen|(1<<mode)}),i=>readLabels[i])]
    if (s.seen===7) items.push(switches('再揭哪条后来',[0,1,-1],s.tail,tail=>change({
      tail,selected:tail<0?0:3,sold:false
    }),i=>i<0?'回到除权日':i?'揭开后续二':'揭开后续一'))
    if (s.tail>=0&&s.selected===bars.length-1) items.push(action('sell',s.sold?'盖起来，继续按收盘估值':'翻全卖回单，补税费',
      ()=>change({sold:!s.sold,mode:2,closed:true})))
    const baseline=s.selected===0?'除权息日，行情的前收栏改用参考价。':'后面按前一交易日的实际收盘价比较。'
    if (s.mode===0) return {items,formula:baseline,result:'这一天收 '+money(bar.close)+' 元，涨跌幅 '+signed(value.percent)+'%。'}
    const gap=value.full?'收盘回到 21 元，按本题叫填满。':'离除权前的 21 元还差 '+yuan(value.gap)+'。'
    if (s.mode===1) return {items,result:gap}
    const amount=sold?value.net:value.gross
    const fees=sold?'同一批持两个月，红利 100 元加上 25 股红股的每股 1 元面额，扣税 '+yuan(value.tax)+'，卖出费 '+yuan(value.fee)+'。':
      '股数和现金合并估值。未成交不扣卖出费。'
    const comparison=amount===0?'和登记时的 2,100 元一样多。':
      '比登记时的 2,100 元'+(amount>0?'多 ':'少 ')+yuan(Math.abs(amount))+'。'
    return {items,formula:'125 股 × '+money(bar.close)+' 元/股 ＋ 100 元。'+fees,result:gap+comparison}
  },s=>s.closed)
}

const announcements=['实卖 0 股','没有收到取消通知','只公布下月会议']
const described=[
  '当日减持结果：该股东当天实卖 0 股。','截至当天收市，公司未收到取消订单的通知。','公告只公布下月会议，没有给交易或订单消息。'
]

/** @type {import('./story.js').Lab} */
function evidenceOnly(state,save) {
  const initial={shape:0,part:-1,small:false,doc:-1,tail:-1,used:0}
  return experiment(state,save,initial,payoutGaps[4],(s,change)=>{
    const bars=evidenceBars(s.shape,s.small,s.tail)
    const traded=bars[0].volume
    const checks=testClaim(traded,s.doc)
    const threshold=24
    const material=s.part===2?(s.tail<0?'待核对':'原说法')+' · 明天收盘低于 '+yuan(threshold)+'。':
      s.part===1&&s.doc>=0?described[s.doc]:undefined
    const items=[payoutEvidence({bars,checks:s.part>=0?checks:undefined,note:material,selected:s.part===2&&s.tail>=0?1:0,
      part:s.part===0?'volume':s.part===2?'close':undefined}),
      switches('两种当天形状',[0,1],s.shape,shape=>change({shape}),i=>i?'探低后收回':'冲高后退回'),
      switches('先查什么',[0,1,2],s.part,part=>change({part,used:s.used|(1<<part)}),
        i=>['查当日量','读一条公告','看明天收盘'][i])]
    if (s.part===0) items.push(switches('全天成交量',[false,true],s.small,small=>change({small}),few=>few?'改成 400 股':'恢复 2,000 股'))
    if (s.part===1) items.push(switches('看哪份模拟公告',[-1,0,1,2],s.doc,doc=>change({doc}),i=>i<0?'没有公告':announcements[i]))
    if (s.part===2) items.push(switches('揭哪一种次日',[0,1,-1],s.tail,tail=>change({tail}),
      i=>i<0?'盖住次日':'揭次日'+(i?'二':'一')))
    const reasons=[]
    if (!checks.a) reasons.push(traded<500?'甲说卖 500 股，全场只有 '+shares(traded)+'，已排除。':'减持结果是实卖 0 股，甲已排除。')
    if (!checks.b) reasons.push('公司截至收市没收到取消通知，乙已排除。')
    const close=bars[1]?.close
    const tomorrow=close==null?undefined:'明天收盘 '+money(close)+' 元，'+
      (close<threshold?'低于 '+yuan(threshold)+'，符合。':'不低于 '+yuan(threshold)+'，不符合。')
    const formula=s.part===0?'昨天 800 股，今天 '+shares(traded)+'，是昨天的 '+money(traded/800)+' 倍。':
      s.part===2?tomorrow:undefined
    return {items,formula,result:s.part<0?'甲说指定股东卖了 500 股。乙说公司已收到取消通知，其他人至少卖了 100 股。':
      (reasons.join('')||'今天的材料还排除不了这两句。')+'目前仍可能 '+checks.count+' 句。'+
      (s.part===2?'收盘价不能证明谁卖了股。':'')}
  },s=>s.used===7&&s.tail>=0)
}

const roots=/** @type {const} */ (['previous','original','receipt'])
const comparators=['比前一天','比急跌前','查实际回单']
const examples=[[20,21,22],[20,19,18],[20,20,20]]

/** @type {import('./story.js').Lab} */
function rebound(state,save) {
  const initial={tail:-1,compare:0,order:-1,receipt:true,examples:false,example:0,paths:0}
  return experiment(state,save,initial,payoutGaps[5],(s,change)=>{
    if (s.examples) {
      const prices=examples[s.example]
      return {items:[payoutChart({bars:closeBars(prices),title:'独立比较例子',reads:['close','change']}),
        switches('另看什么形状',[0,1,2],s.example,example=>change({example}),i=>['一路涨','一路跌','一路平'][i]),
        action('back','回原来的回单',()=>change({examples:false},'example'))],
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
      items.push(action('third','再看第三天',()=>change({tail:-2},'比较起点0'),true))
      return {items,result:'先看到两天急跌。自己的成交还没有核到。'}
    }
    items.push(switches('比较起点',[0,1,2],s.compare,compare=>change({compare}),i=>comparators[i]))
    if (s.compare===2) {
      items.push(action('receipt',known?'试试缺了成交回单':'放回成交回单',()=>change({receipt:!known})))
      if (known) items.push(switches('次日开盘是否重报',[1,0],s.order,order=>change({
        order,paths:s.tail<0?s.paths:s.paths|(1<<(order*2+s.tail))
      }),i=>i?'第 3 天开盘重报':'不报'))
    }
    if (chosen) items.push(switches('再揭哪条后续',[0,1,-2],s.tail,tail=>change({
      tail,paths:tail<0?s.paths:s.paths|(1<<(s.order*2+tail))
    }),i=>i<0?'盖回第三天':i?'揭开后续二':'揭开后续一'))
    if (s.paths===15) items.push(action('example','另试纯涨、纯跌和全平',()=>change({examples:true})))
    if (s.compare===2) {
      if (!known) return {items,result:'缺成交回单。是否卖出、持股和卖款都待核。'}
      const formula='第 2 天排在 500 股之后，无人撤单。只成交队首 200 股，你这笔收市作废。'
      return {items,formula,result:!chosen?'回到第三天开盘，这时有买方。要不要重报？':
        sold?'已在第 3 天开盘按 17 元卖清，实际拿到 '+yuan(ticket.cash)+'。后来的涨跌不再改变卖款。':
          '这次没有重报。实际还拿着 '+shares(ticket.shares)+'，按现在的收盘价估值 '+yuan(ticket.total)+'。'}
    }
    const from=s.compare===0?row.previous:20
    const point=s.compare===0?'前一交易日':'急跌前'
    const percent=Math.round((row.close-from)/from*10000)/100
    const diff=Math.round((row.close-from)*100)/100
    const distance=diff===0?'和'+point+'一样。':'比'+point+(diff>0?'高 ':'低 ')+yuan(Math.abs(diff))+'。'
    return {items,formula:'比较起点 '+money(from)+' 元，当前收盘 '+money(row.close)+' 元。',
      result:distance+'变动 '+signed(percent)+'%。价格变化不能替代成交回单。'}
  },s=>s.paths===15)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const payoutLab={1:openDistribution,2:holdDates,3:fillAccount,4:evidenceOnly,5:rebound}
