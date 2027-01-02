import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {conditionsGaps} from './conditions.js'
import {defendRule,trendRule,waitRule} from './conditions-math.js'
import {conditionsChart,conditionsCompare,conditionsOffset,conditionsRule} from './conditions-visuals.js'

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const shares=n=>whole(n)+' 股'
const paths=['甲段','乙段','丙段']
const entryModes=['一直拿着','卖掉一手，不买回来','先卖一手，收盘到 23 元或更高就准备买回']
const info=(label,value)=>({label,value})
const nDay=n=>'第 '+n+' 天'

/** @param {number} path @param {(path:number)=>void} choose */
function pathPicker(path,choose) {
  return selectOne('换一种后来的走势',[0,1,2],path,choose,n=>paths[n])
}

/** @param {number} day @param {()=>void} reveal */
function nextDay(day,reveal) {
  return action('reaction-next','看看'+nDay(day),reveal,true)
}

/** @param {string} yes @param {string} no @param {(answer:number)=>void} check */
function decisions(yes,no,check) {
  return row(action('reaction-yes',yes,()=>check(1)),action('reaction-no',no,()=>check(0)))
}

/** @type {import('./story.js').Lab} */
function followTrend(state,save) {
  const initial={buy:/** @type {boolean|null} */ (null),line:/** @type {21|22|null} */ (null),
    path:0,day:3,answer:-1,hiddenReceipt:false,complete:false}
  return experiment(state,save,initial,conditionsGaps[3],(s,change)=>{
    const {buy,line,path,day,answer,hiddenReceipt}=s
    const data=trendRule(buy===true,line??21,path,day)
    const close=data.bars.at(-1).close
    const paid=day>=4&&buy===true
    const exit=paid&&data.exit!=null&&!hiddenReceipt
    const expected=Number(data.triggered===true)
    const checked=answer===expected
    const ready=buy!==null&&(buy===false||line!==null)
    const rule=buy===false?'第 3 天：留现金。':'第 3 天：第 4 天收盘低于 '+yuan(line)+'，第 5 天开盘卖。否则第 6 天收盘卖。'
    const marks=paid?[{index:3,price:data.bars[3].open,label:'买入'}]:[]
    if (exit&&data.exitDay!=null) marks.push({index:data.exitDay-1,price:data.exit,label:'实际卖出'})
    const chart=conditionsChart({days:data.bars,marks,thresholds:line?[{price:line,label:'收盘低于这个价，就说明看错了'}]:[]})
    /** @type {HTMLElement[]} */
    const items=[chart]
    if (buy===null) {
      items.push(row(action('reaction-buy','连续两天收盘价都涨了，我试着买一手',()=>change({buy:true},'reaction-line-21')),
        action('reaction-cash','留现金',()=>change({buy:false},'reaction-next'))))
      return {items,result:'你只知道前三天的收盘价。连续两天收盘价都比前一天高，你要试着买吗？'}
    }
    if (!ready) {
      items.push(row(.../** @type {const} */ ([21,22]).map(price=>action('reaction-line-'+price,'收盘低于 '+yuan(price),
        ()=>change({line:price},'reaction-next')))))
      return {items,result:'第 4 天收盘低于多少钱，你就承认看错了？正好等于这个价不算。'}
    }
    const before=hiddenReceipt&&data.exitDay!=null?trendRule(true,line??21,path,data.exitDay-1):null
    const facts=before?[info('卖前现金',yuan(before.cash)),info('卖前持股',shares(before.shares)),info('现在的钱和股数','还得查')]:
      [info('现金',yuan(data.cash)),info('持股',shares(data.shares))]
    if (exit) facts.push(info(nDay(data.exitDay)+'卖出',yuan(data.exit)))
    items.push(conditionsRule({original:rule,readings:facts}),pathPicker(path,path=>change({path,day:3,answer:-1,hiddenReceipt:false})))
    if (day===3) {
      items.push(nextDay(4,()=>change({day:4},'reaction-yes')))
      return {items,result:buy?'第 4 天开盘买一手。这天收盘要是没跌到线下，就等第 6 天收盘再卖。':'你没买。到了第 4 天，也照样看看收盘价。'}
    }
    if (day===4) {
      items.push(decisions('第 5 天开盘要卖','第 5 天开盘不卖',answer=>change.answer({answer},answer?'reaction-yes':'reaction-no')))
      if (checked) items.push(nextDay(5,()=>change({day:5},'reaction-next')))
      items.push(action('rewrite-trend','改改条件再试一次',()=>change({buy:null,line:null,day:3,answer:-1},'reaction-buy')))
      const yes=!paid?'没有买入，仍留 3,000 元。':expected?'收盘低过认错线，按原约定第五天开盘卖。':
        close===line?'收盘价正好落在线上，没低过它，明早不卖。':'收盘价没跌到线下，明早不卖。'
      const judgment=answer<0?undefined:judged(checked,yes,!paid?'没有这批股票可卖。':
        close===line?'收盘价刚好等于你写的价格。再想想，你说的是低于，还是低于或等于？':'再比一比，第 4 天收盘价低于你在第 3 天写下的价格吗？',answer?'reaction-yes':'reaction-no')
      return {items,result:'第 4 天收盘 '+yuan(close)+'。'+(paid?'照原条件，明天早上有卖单吗？':'没有这批持股，明天早上有卖单吗？'),judgment}
    }
    if (day===5) items.push(nextDay(6,()=>change({day:6,complete:true},'rewrite-trend')))
    if (paid&&data.exit!=null) items.push(action('reaction-receipt',hiddenReceipt?'找回卖出的成交记录':'要是找不到卖出的成交记录呢',
      ()=>change({hiddenReceipt:!hiddenReceipt})))
    items.push(action('rewrite-trend','改改条件再试一次',()=>change({buy:null,line:null,day:3,answer:-1,hiddenReceipt:false},'reaction-buy')))
    if (!paid) return {items,result:'你没买，手里还有 3,000 元。和一直留着现金比，相差 0 元。'}
    if (hiddenReceipt) return {items,result:'找不到卖出的成交记录，还不能确定卖掉了没有。上面是卖之前的钱和股数。先查下过哪些单、成交了多少、还剩几股。查清以前别再卖。'}
    if (!exit) return {items,result:'还没卖出，按原约定等第 6 天收盘。'}
    const when=data.exitDay===5?'第 5 天开盘':'第 6 天收盘'
    return {items,result:when+'按 '+yuan(data.exit)+'卖出，比一直留现金 '+signed(data.diff)+'。',
      formula:'每股 22 元买入 100 股，买和卖各付 5 元。（'+money(data.exit)+' − 22）× 100 − 5 − 5 ＝ '+signed(data.diff)+'。'}
  },s=>s.complete)
}

/** @type {import('./story.js').Lab} */
function sellSome(state,save) {
  const initial={mode:/** @type {-1|0|1|2} */ (-1),path:0,day:3,answer:-1,offset:false,complete:false}
  return experiment(state,save,initial,conditionsGaps[4],(s,change)=>{
    const {mode,path,day,answer,offset}=s
    const data=defendRule(mode===-1?0:mode,path,day)
    const close=data.bars.at(-1).close
    const final=day===6
    const marks=day>=4&&mode>0?[{index:3,price:data.bars[3].open,label:'卖 100 股'}]:[]
    if (data.buyBack!=null) marks.push({index:4,price:data.buyBack,label:'买回 100 股'})
    const chart=conditionsChart({days:data.bars,marks,thresholds:mode===2?[{price:23,label:'收盘到这个价就准备买回'}]:[]})
    if (mode===-1) return {items:[chart,conditionsOffset({held:200}),
      row(.../** @type {const} */ ([0,1,2]).map(mode=>action('reaction-mode-'+mode,entryModes[mode],
        ()=>change({mode},'reaction-next'))))],result:'你有 200 股。100 股一直拿着，另外 100 股你准备怎么做？'}

    const rule=mode===0?'第 3 天：一直拿着。':mode===1?'第 3 天：第 4 天开盘只卖一手，不买回。':
      '第 3 天：第 4 天开盘卖一手。当天收盘到 23 元或更高，第 5 天开盘买回。'
    const facts=[info('现金',yuan(data.cash)),info('持有',shares(data.shares))]
    if (data.buyBack!=null) facts.push(info('买回价',yuan(data.buyBack)))
    const items=[final?conditionsOffset({held:data.shares,quote:close,cancelled:offset}):chart,
      conditionsRule({original:rule,readings:facts}),pathPicker(path,path=>change({path,day:3,answer:-1,offset:false}))]
    if (day===3) {
      items.push(nextDay(4,()=>change({day:4},'reaction-yes')))
      return {items,result:'照写下的做法，先看第 4 天开盘和收盘。'}
    }
    if (day===4) {
      const expected=Number(data.triggered===true)
      const checked=answer===expected
      items.push(decisions('第 5 天开盘买回来','第 5 天开盘不买回来',answer=>change.answer({answer},answer?'reaction-yes':'reaction-no')))
      if (checked) items.push(nextDay(5,()=>change({day:5},'reaction-next')))
      const why=mode===2?(close>=23?'收盘价到了 23 元，按你写的条件，明天开盘就买回来。':'收盘还没到 23 元，继续等。'):'你写的做法没有买回这一步。'
      const judgment=answer<0?undefined:judged(checked,why,mode===2?'只用第 4 天收盘与 23 元比，到 23 元也算。':'再看看你在第 3 天写的条件里，有没有买回来这一步。',answer?'reaction-yes':'reaction-no')
      return {items,result:'第 4 天收盘 '+yuan(close)+'。按原条件，第 5 天开盘买回吗？',judgment}
    }
    if (!final) {
      items.push(nextDay(6,()=>change({day:6,complete:true},'offset-holdings')))
      return {items,result:data.buyBack==null?(mode>0?'还持有 100 股，现金 '+yuan(data.cash)+'。':'一直持有原来的 200 股。'):
        '已按 '+yuan(data.buyBack)+'买回一手，现金 '+yuan(data.cash)+'。'}
    }
    items.push(row(action('offset-holdings',offset?'把两个账户都有的 100 股也列出来':'先划掉两个账户都有的 100 股',()=>change({offset:!offset})),
      action('rewrite-defend','换个做法再试一次',()=>change({mode:-1,day:3,answer:-1,offset:false},'reaction-mode-0'))))
    return {items,result:'第 6 天按同一个收盘价 '+yuan(close)+'算，和一直拿着 200 股比相差 '+signed(data.diff)+'。'}
  },s=>s.complete)
}

const waitText='第 5 天：第 6 天收盘仍在 39.80 至 40.20 元（含两端）就等，越过就重看。'
const band={from:0,to:4,low:39.8,high:40.2}

/** @type {import('./story.js').Lab} */
function waitOrBuy(state,save) {
  const initial={agreed:false,path:0,day:5,answer:-1,details:false,complete:false}
  return experiment(state,save,initial,conditionsGaps[5],(s,change)=>{
    const {agreed,path,day,answer,details}=s
    const data=waitRule(path,day)
    const close=data.bars.at(-1).close
    const chart=conditionsChart({days:data.bars,range:band})
    if (!agreed) return {items:[chart,action('agree-wait','写好等一天后再看的条件',()=>change({agreed:true},'reaction-next'),true)],
      result:'两边都从 5,000 元开始。一边等待，一边在第 6 天开盘试买一手。'}
    const pathSwitch=pathPicker(path,path=>change({path,day:5,answer:-1,details:false}))
    if (day===5) return {items:[chart,conditionsRule({original:waitText}),pathSwitch,nextDay(6,()=>change({day:6},'reaction-yes'))],
      result:'第 6 天收盘低于 39.80 元或高于 40.20 元，就再想想还要不要等。'}
    if (day===6) {
      const expected=Number(data.triggered===true)
      const checked=answer===expected
      const readings=[info('没买，手里还有','5,000 元'),info('试买后账户',yuan(data.cash)+'、'+shares(data.shares))]
      const items=[chart,conditionsRule({original:waitText,readings}),pathSwitch,
        decisions('现在就重新考虑','今天继续等',answer=>change.answer({answer},answer?'reaction-yes':'reaction-no'))]
      if (checked) items.push(nextDay(7,()=>change({day:7,complete:true},'wait-details')))
      const why=expected?(close>40.2?'收盘价高过了 40.20 元，得重新考虑了。':'收盘价低过了 39.80 元，得重新考虑了。'):
        '收盘价还在你写的范围里。再等一天，明天收盘再看。'
      const judgment=answer<0?undefined:judged(checked,why,'看第 6 天收盘落在哪里。39.80 和 40.20 元仍算区间内。',answer?'reaction-yes':'reaction-no')
      return {items,result:'第 6 天收盘 '+yuan(close)+'。现在要不要重看原来那条判断？',judgment}
    }
    const compare=details?conditionsCompare({left:{label:'试着买一手又卖掉',rows:[info('没扣费时差多少',signed(data.gross)),info('一买一卖的费用','10 元'),
      info('扣完费后差多少',signed(data.diff))]},right:{label:'等待的账户',rows:[info('没有交易','费用 0 元')]}}):
      conditionsCompare({left:{label:'今天试一手',rows:[info('最后剩下的现金',yuan(data.cash))]},
        right:{label:'今天不动',rows:[info('最后剩下的现金','5,000 元')]},delta:data.diff})
    return {items:[compare,pathSwitch,action('wait-details',details?'回去比较两个账户':'看看钱差在哪里',()=>change({details:!details}))],
      result:details?'买进和卖出各花 5 元。选择等待的账户从头到尾都没下单。':
        '一直等的账户还有 5,000 元。试着买过一手的账户还剩 '+yuan(data.cash)+'。两个账户相差 '+signed(data.diff)+'。'}
  },s=>s.complete)
}

export const reactionLab={3:followTrend,4:sellSome,5:waitOrBuy}
