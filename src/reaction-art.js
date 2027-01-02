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
const entryModes=['一直留','先卖','先卖再等收回']
const info=(label,value)=>({label,value})
const nDay=n=>'第 '+n+' 天'

/** @param {number} path @param {(path:number)=>void} choose */
function pathPicker(path,choose) {
  return selectOne('换一段后续',[0,1,2],path,choose,n=>paths[n])
}

/** @param {number} day @param {()=>void} reveal */
function nextDay(day,reveal) {
  return action('reaction-next','揭开'+nDay(day),reveal,true)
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
    const chart=conditionsChart({days:data.bars,marks,thresholds:line?[{price:line,label:'认错参考'}]:[]})
    /** @type {HTMLElement[]} */
    const items=[chart]
    if (buy===null) {
      items.push(row(action('reaction-buy','连续两次收高才试',()=>change({buy:true},'reaction-line-21')),
        action('reaction-cash','留现金',()=>change({buy:false},'reaction-next'))))
      return {items,result:'目前只看到三个收盘。先定要不要用两次连续收高来试买。'}
    }
    if (!ready) {
      items.push(row(.../** @type {const} */ ([21,22]).map(price=>action('reaction-line-'+price,'收盘低于 '+yuan(price),
        ()=>change({line:price},'reaction-next')))))
      return {items,result:'先写第 4 天的认错线。要低过它，刚好相等不算。'}
    }
    const before=hiddenReceipt&&data.exitDay!=null?trendRule(true,line??21,path,data.exitDay-1):null
    const facts=before?[info('卖前现金',yuan(before.cash)),info('卖前持股',shares(before.shares)),info('现在的钱和股','待核')]:
      [info('现金',yuan(data.cash)),info('持股',shares(data.shares))]
    if (exit) facts.push(info(nDay(data.exitDay)+'卖出',yuan(data.exit)))
    items.push(conditionsRule({original:rule,readings:facts}),pathPicker(path,path=>change({path,day:3,answer:-1,hiddenReceipt:false})))
    if (day===3) {
      items.push(nextDay(4,()=>change({day:4},'reaction-yes')))
      return {items,result:buy?'第 4 天开盘买一手。若当天没触发，等到第 6 天收盘卖。':'留现金，第四天依旧照常核对。'}
    }
    if (day===4) {
      items.push(decisions('第五天开盘有卖单','第五天开盘没有卖单',answer=>change.answer({answer},answer?'reaction-yes':'reaction-no')))
      if (checked) items.push(nextDay(5,()=>change({day:5},'reaction-next')))
      items.push(action('rewrite-trend','改条件重走',()=>change({buy:null,line:null,day:3,answer:-1},'reaction-buy')))
      const yes=!paid?'没有买入，仍留 3,000 元。':expected?'收盘低过认错线，按原约定第五天开盘卖。':
        close===line?'收盘刚好等于认错线，没触发。':'收盘没有低过认错线，没触发。'
      const judgment=answer<0?undefined:judged(checked,yes,!paid?'没有这批股票可卖。':
        close===line?'刚好等于认错线不算低过。':'用第四天收盘价跟第 3 天写的线比。',answer?'reaction-yes':'reaction-no')
      return {items,result:'第 4 天收盘 '+yuan(close)+'。'+(paid?'照原条件，明天早上有卖单吗？':'没有这批持股，明天早上有卖单吗？'),judgment}
    }
    if (day===5) items.push(nextDay(6,()=>change({day:6,complete:true},'rewrite-trend')))
    if (paid&&data.exit!=null) items.push(action('reaction-receipt',hiddenReceipt?'放回卖出回单':'试缺卖出回单',
      ()=>change({hiddenReceipt:!hiddenReceipt})))
    items.push(action('rewrite-trend','改条件重走',()=>change({buy:null,line:null,day:3,answer:-1,hiddenReceipt:false},'reaction-buy')))
    if (!paid) return {items,result:'一直留现金 3,000 元。和不动相比 0 元。'}
    if (hiddenReceipt) return {items,result:'缺卖出回单。上面是卖前最后确认的余额。先查委托、成交和余股，查清前别再卖。'}
    if (!exit) return {items,result:'还没卖出，按原约定等第 6 天收盘。'}
    const when=data.exitDay===5?'第 5 天开盘':'第 6 天收盘'
    return {items,result:when+'按 '+yuan(data.exit)+'卖出，比一直留现金 '+signed(data.diff)+'。'}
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
    const chart=conditionsChart({days:data.bars,marks,thresholds:mode===2?[{price:23,label:'买回参考'}]:[]})
    if (mode===-1) return {items:[chart,conditionsOffset({held:200}),
      row(.../** @type {const} */ ([0,1,2]).map(mode=>action('reaction-mode-'+mode,entryModes[mode],
        ()=>change({mode},'reaction-next'))))],result:'原有 200 股。留一手作底，另一手怎么处理先写下来。'}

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
      items.push(decisions('第五天开盘买回','第五天开盘不买回',answer=>change.answer({answer},answer?'reaction-yes':'reaction-no')))
      if (checked) items.push(nextDay(5,()=>change({day:5},'reaction-next')))
      const why=mode===2?(close>=23?'收盘到 23 元就够，按原条件买回。':'收盘还没到 23 元，继续等。'):'你写的做法没有买回这一步。'
      const judgment=answer<0?undefined:judged(checked,why,mode===2?'只用第 4 天收盘与 23 元比，到 23 元也算。':'按第 3 天写下的做法核对。',answer?'reaction-yes':'reaction-no')
      return {items,result:'第 4 天收盘 '+yuan(close)+'。按原条件，第 5 天开盘买回吗？',judgment}
    }
    if (!final) {
      items.push(nextDay(6,()=>change({day:6,complete:true},'offset-holdings')))
      return {items,result:data.buyBack==null?(mode>0?'还持有 100 股，现金 '+yuan(data.cash)+'。':'一直持有原来的 200 股。'):
        '已按 '+yuan(data.buyBack)+'买回一手，现金 '+yuan(data.cash)+'。'}
    }
    items.push(row(action('offset-holdings',offset?'展开两边共有的一手':'划去两边共有的一手',()=>change({offset:!offset})),
      action('rewrite-defend','换个做法重走',()=>change({mode:-1,day:3,answer:-1,offset:false},'reaction-mode-0'))))
    return {items,result:'第 6 天按同一个收盘价 '+yuan(close)+'估值，比一直拿着 '+signed(data.diff)+'。'}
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
    if (!agreed) return {items:[chart,action('agree-wait','写下等一天的规则',()=>change({agreed:true},'reaction-next'),true)],
      result:'两边都从 5,000 元开始。一边等待，一边在第 6 天开盘试买一手。'}
    const pathSwitch=pathPicker(path,path=>change({path,day:5,answer:-1,details:false}))
    if (day===5) return {items:[chart,conditionsRule({original:waitText}),pathSwitch,nextDay(6,()=>change({day:6},'reaction-yes'))],
      result:'第 6 天收盘一旦越过原区间，就重看等待的判断。'}
    if (day===6) {
      const expected=Number(data.triggered===true)
      const checked=answer===expected
      const readings=[info('等待现金','5,000 元'),info('试买后账户',yuan(data.cash)+'、'+shares(data.shares))]
      const items=[chart,conditionsRule({original:waitText,readings}),pathSwitch,
        decisions('要重新看','今天继续等',answer=>change.answer({answer},answer?'reaction-yes':'reaction-no'))]
      if (checked) items.push(nextDay(7,()=>change({day:7,complete:true},'wait-details')))
      const why=expected?(close>40.2?'收盘越过 40.20 元这一端，要重看。':'收盘越过 39.80 元这一端，要重看。'):
        '收盘仍在原区间。下一天收盘再查。'
      const judgment=answer<0?undefined:judged(checked,why,'看第 6 天收盘落在哪里。39.80 和 40.20 元仍算区间内。',answer?'reaction-yes':'reaction-no')
      return {items,result:'第 6 天收盘 '+yuan(close)+'。现在要不要重看原来那条判断？',judgment}
    }
    const compare=details?conditionsCompare({left:{label:'试买的两笔',rows:[info('毛差',signed(data.gross)),info('两笔费用','10 元'),
      info('净差',signed(data.diff))]},right:{label:'等待的账户',rows:[info('没有交易','费用 0 元')]}}):
      conditionsCompare({left:{label:'今天试一手',rows:[info('期末现金',yuan(data.cash))]},
        right:{label:'今天不动',rows:[info('期末现金','5,000 元')]},delta:data.diff})
    return {items:[compare,pathSwitch,action('wait-details',details?'回两份账户':'差在哪',()=>change({details:!details}))],
      result:details?'试买和卖出各扣 5 元。原来选择等待的账户没有补填订单。':
        '等待留下 5,000 元，试买账户 '+yuan(data.cash)+'，试买比等待 '+signed(data.diff)+'。'}
  },s=>s.complete)
}

export const reactionLab={3:followTrend,4:sellSome,5:waitOrBuy}
