import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {ipos,ipoResult,allocation,unlock,counter,month,recovery} from './delisting-math.js'
import {delistingIPO,delistingAlloc,delistingLock,delistingCounters,delistingSlip} from './delisting-visuals.js'
import {delistingGaps} from './delisting.js'
import {thinLab} from './thin-art.js'

const price=n=>money(n)+' 美元'
const gain=n=>money(n,2,true)+' 美元'
const signedPct=n=>money(n,2,true)+'%'
const shares=n=>whole(n)+' 股'
const field=(label,value)=>({label,value})
const positions=['分到发行股','开盘成交','收盘成交']
const timings=/** @type {(0|1|2)[]} */ ([0,1,2])

/** @type {import('./story.js').Lab} */
function firstDay(state,save) {
  const initial={company:-1,timing:/** @type {0|1|2|null} */ (null),percent:false,done:false}
  return experiment(state,save,initial,delistingGaps[1],(s,change)=>{
    const companies=ipos.map((_,i)=>i)
    const choose=selectOne('选哪家公司',[-1,...companies],s.company,company=>change({company,timing:null,percent:false},'我的买价0'),
      i=>i<0?'选一家公司':ipos[i].name)
    choose.options[0].disabled=true
    if (s.company<0) return {items:[delistingSlip({title:'两张首日题表，行情待核',fields:[]}),choose],result:'先选一家公司，再挑自己拿到的价格。'}
    const ipo=ipos[s.company]
    const source=s.timing==null?null:ipoResult(s.company,s.timing)
    const result=source?(s.timing===0?'假设分到。':'')+'我付 '+price(source.price)+'，收盘 '+price(source.close)+'。'+
      (s.percent?'收益率 '+signedPct(source.pct)+'。':'相差 '+gain(source.diff)+'。')+
      (s.timing===2?'刚买，尚未经历以后的涨跌。':''):'选分到、开盘或收盘。算的是同一股在这天收盘的结果。'
    const items=/** @type {HTMLElement[]} */ ([source?delistingIPO({ipo,timing:s.timing,result:source,percent:s.percent}):
      delistingSlip({title:ipo.name+'（'+ipo.symbol+'）',fields:[field('首日美东日期',ipo.date)]}),choose,
    switches('我的买价',timings,s.timing,timing=>change({timing,done:true}),i=>positions[i])])
    if (source) items.push(action('ipo-percent',s.percent?'换回金额':'换成百分比',()=>change({percent:!s.percent})))
    return {items,result,formula:source?(s.percent?'收益率＝（收盘 − 实付）÷ 实付。':'差额＝收盘 − 实付。每人按 1 股，不计费。'):undefined}
  },s=>s.done)
}

const researchViews=['从发行价算起','从首日收盘算起','与同期市场比较']
const counts=/** @type {(0|2)[]} */ ([0,2])
/** @param {import('./experiment.js').Experiment} state @param {()=>void} save @param {boolean} [learned] */
function allocationAndLock(state,save,learned=false) {
  const initial={stage:'allocate',shares:/** @type {0|2|null} */ (null),topUp:/** @type {boolean|null} */ (null),
    expired:false,sold:/** @type {number|null} */ (null),shown:false,quote:13,research:0,done:false}
  return experiment(state,save,initial,delistingGaps[2],(s,change)=>{
    if (s.stage==='allocate') {
      const filled=s.shares==null?null:allocation(s.shares,Boolean(s.topUp))
      const choices=s.topUp!=null&&filled?[field('股款',price(filled.cost)),field('含费共付',price(filled.paid))]:undefined
      const items=/** @type {HTMLElement[]} */ ([delistingAlloc(filled?(choices&&s.topUp?{fields:choices}:{got:filled.shares,need:filled.missing}):
        {total:100,institution:90,channel:10}),
        switches('实际分到',counts,s.shares,shares=>change({shares,topUp:null},'allocation-buy'),n=>n?'只分两股':'分到零股')])
      if (filled) items.push(action('allocation-buy','按 12 美元补买',()=>change({topUp:true})),
        action('allocation-keep','不追，留分到的',()=>change({topUp:false})),
        action('allocation-lock','翻到仓里的旧股',()=>change({stage:'lock'},'lock-unlock'),true))
      const hint=learned?el('p','note','这里先查承销分配，不能把沪市申购资格搬来。'):null
      if (hint) {
        hint.append(link('learn/A29/1','回看 A29','review-link'))
        items.push(hint)
      }
      return {items,result:!filled?'想要 20 股。你所在渠道有 10 股，还得与别人分。':
        '我拿到 '+shares(filled.shares)+'，还差 '+shares(filled.missing)+'。'+(s.topUp===true?
          '另外买 '+shares(filled.added)+'，股款 '+price(filled.cost)+'，含费 '+price(filled.paid)+'。':
          s.topUp===false?'没追买剩下的。':''),
      formula:s.topUp===true?'分到的每股 10 美元，补买每股 12 美元。总计另收 1 美元。':undefined}
    }
    if (s.stage==='research') {
      const results=[field('自发行价的平均持有收益','+36.3%'),field('自首日收盘的平均持有收益','+19.1%'),
        field('自首日收盘，较同期市值加权市场','低 20.5 个百分点')]
      const source=el('a','text-link','Ritter 原表 16f A、B')
      source.href='https://site.warrington.ufl.edu/ritter/files/IPOs-long-run-returns-on-IPOs.pdf'
      const note=el('p','note','2026 年 12 月 2 日表。美国 1980 至 2024 年上市的 9,253 家经营公司，排除发行价低于 5 美元、特殊目的收购公司等。含股息，到三周年、退市或 2025 年底中最先的一项为止。末两届未满三年，未计个人费用和税后结果。两种起点的平均数不能相减来算某个人首日所得。')
      note.append(source)
      return {items:[delistingSlip({title:'Ritter 长样本 · 原表 16f',fields:[results[s.research]]}),
        selectOne('研究从哪里量',[0,1,2],s.research,research=>change({research}),i=>researchViews[i]),
        more('看样本和截止时间',note),
        action('allocation-back','回到旧股记录',()=>change({stage:'lock'},'lock-actual'))],
      result:'这里是一段历史样本的平均，不拿它预测这只股票。'}
    }
    const box=unlock(s.expired,s.sold??0)
    const actual=s.sold!=null
    const items=/** @type {HTMLElement[]} */ ([delistingLock({held:actual?undefined:60,eligible:box.available,sold:actual?box.filled:undefined,
      remaining:actual?box.held:undefined,quote:s.shown?s.quote:undefined,
      fields:s.expired?undefined:[field('模拟锁定约定','90 天内暂不卖')]})])
    if (!s.expired) {
      items.push(action('lock-unlock','约定到期',()=>change({expired:true},'lock-actual'),true),
        action('allocation-back','回到分配清单',()=>change({stage:'allocate'},'实际分到0')))
      return {items,result:'旧股 60 股，约定没到期，今天能卖 0 股。'}
    }
    const sold=selectOne('实际卖掉多少',[null,0,20],s.sold,sold=>change({sold,shown:false,quote:sold?9:13},'lock-quote'),
      n=>n==null?'查实际卖出':n?'有人卖掉 20 股':'没人卖')
    sold.options[0].disabled=true
    items.push(sold)
    if (actual&&!s.shown) items.push(action('lock-quote','翻后来给的价格',()=>change({shown:true,done:true},'lock-switch'),true))
    if (s.shown) items.push(action('lock-switch','互换后来价',()=>change({quote:s.quote===13?9:13})),
      action('lock-study','拉长到几年',()=>change({stage:'research'},'研究从哪里量')))
    items.push(action('allocation-back','回到分配清单',()=>change({stage:'allocate'},'实际分到0')))
    return {items,result:'本次解锁 '+shares(box.available)+'。'+(actual?'已经卖 '+shares(box.filled)+'，还剩 '+shares(box.held)+'。':
      '还要单独查有没有卖出记录。')+(s.shown?'后来价 '+price(s.quote)+'，和有没有人卖分开看。':''),
      formula:actual?'只到了能卖的时间，发行在外的总股数不因此改变。':undefined}
  },s=>s.done)
}

const markets=/** @type {('nasdaq'|'nyse')[]} */ (['nasdaq','nyse'])
const marketName=which=>which==='nasdaq'?'纳斯达克':'纽交所'
const closes=[.99,1,1.58]

/** @type {import('./story.js').Lab} */
function lowPriceDays(state,save) {
  const initial={stage:'counter',last:1,shown:false,split:false,market:markets[0],step:0,review:-1,done:false,warmup:'price',warmAnswer:-1}
  return experiment(state,save,initial,delistingGaps[3],(s,change)=>{
    // 旧进度没有 warmup，直接回原来查看的计数器或通知。
    if (s.warmup==='price'||s.warmup==='predict') {
      const changed=s.warmup==='predict'
      const buy=changed ? .99 : 1.58
      const close=1.58
      const items=[delistingSlip({title:'同一天 · 第 30 天收盘',fields:[
        field('收盘买价',price(buy)),field('收盘成交价',price(close))
      ],note:changed?'前 29 天两栏每天都是 0.98 美元，合计各 28.42 美元。':
        '买价是买家报出的价。成交价是实际成交的价。'})]
      if (!changed) {
        items.push(action('counter-only-bid','只把买价改到 0.99 美元',()=>change({warmup:'predict',warmAnswer:-1},'哪家触发0'),true))
        return {items,result:'成交价先不动。看看只改买价，会影响哪边。'}
      }
      const label='哪家触发'
      const guesses=[{label:'只纳斯达克',nasdaq:true,nyse:false},{label:'只纽交所',nasdaq:false,nyse:true},
        {label:'两家都触发',nasdaq:true,nyse:true},{label:'两家都没触发',nasdaq:false,nyse:false}]
      const expected=counter(month(buy),month(close))
      const guess=guesses[s.warmAnswer]
      const right=guess?.nasdaq===expected.nasdaq&&guess?.nyse===expected.nyse
      const question=el('p','note','纳斯达克看买价连续 30 天低于 1 美元。纽交所看 30 天成交均价低于 1 美元，合计要低于 30 美元。哪家触发？')
      items.push(question,switches(label,[0,1,2,3],s.warmAnswer,
        warmAnswer=>change.answer({warmAnswer},label+warmAnswer),i=>guesses[i].label))
      if (right) items.push(action('counter-open','打开两家交易所的计数器',()=>change({warmup:'done'},'counter-next'),true))
      const judgment=guess?judged(right,
        '买价连续 '+expected.days+' 天低于 1 美元。成交价合计正好 '+price(expected.total)+'，纽交所未触发。',
        guess.nyse?'成交价没变。28.42 加 1.58，会低于 30 吗？':
          '再看买价。第 30 天改为 0.99，低于 1 美元的日子中断了吗？',label+s.warmAnswer):undefined
      return {items,result:right?'接下来回到开头那道题，重看第 30 天。':'买价变到 '+price(buy)+'，成交价仍是 '+price(close)+'。',judgment}
    }
    const bid=s.split ? .99 : s.last
    const trunc=values=>s.shown?values:values.slice(0,29)
    const bids=trunc(month(bid))
    const sales=trunc(month(s.last))
    const result=counter(bids,sales)
    const meets=result[s.market]
    const nas=s.market==='nasdaq'
    const back=action('counter-back','回两个计数器',()=>change({stage:'counter',step:0},'两栏的第30天1'))
    if (s.stage==='notice') {
      const market=marketName(s.market)
      const items=/** @type {HTMLElement[]} */ ([back])
      if (s.step===0) items.push(switches('看哪家交易所',markets,s.market,market=>change({market,step:0,review:-1}),marketName))
      if (s.step>=1) items.push(action('counter-notice','回收到通知那天',()=>change({step:0},'counter-calendar')))
      if (!meets) {
        items.unshift(delistingSlip({title:market,fields:[field('本例这一步','没有触发普通一美元条件')]}))
        return {items,result:'没收到普通一美元通知，所以没有这段倒计时。'}
      }
      if (s.step===0) {
        const measure=nas?'收盘买价连续 30 个营业日都低于 1 美元。':'最近 30 个交易日的收盘成交均价低于 1 美元。'
        items.unshift(delistingSlip({title:market+' · 收到通知',fields:[field('触发条件',measure)]}))
        items.push(action('counter-calendar','翻整改日历',()=>change({step:1},'counter-recover'),true))
        return {items,result:'普通一美元条件已触发。先查期限。'}
      }
      if (s.step===1) {
        items.unshift(delistingSlip({title:market+' · 通知后的期限',fields:nas?[field('从通知起','通常 180 个自然日')]:
          [field('多久内告知是否整改','10 个营业日'),field('从通知起','通常 6 个月')]}))
        items.push(action('counter-recover','怎样恢复',()=>change({step:2,review:-1},'恢复试算0'),true))
        return {items,result:'还没到核对日，等核对。'}
      }
      if (s.step===2) {
        const rule=nas?'收盘买价至少连续 10 个营业日达到 1 美元，交易所可延长观察。':
          '整改期内任一自然月最后一个交易日，收盘价和截至当日的 30 日收盘均价都要至少 1 美元。期末的最后一个交易日也看两项。'
        const checked=s.review<0?null:recovery(Array(s.review===0?9:10).fill(1),month(1,1),s.review===1)[s.market]
        items.unshift(delistingSlip({title:market+' · 怎样核对恢复',fields:[field('到核对日',rule)]}))
        items.push(switches('恢复试算',[0,1],s.review,review=>change({review}),i=>nas?
          '连续 '+(i===0?9:10)+' 天达到 1 美元':i===0?'平常交易日':'自然月最后交易日'))
        items.push(action('counter-else',nas?'查能否多给时间':'若要股东批准',()=>change({step:3},'counter-notice')))
        return {items,result:checked==null?'试一小段新记录。'+(nas?'只试普通买价观察门槛。':'假设当日收盘和 30 天均价都等于 1 美元。'):
          checked?'这组新记录达到上述核对条件，仍看交易所正式通知。':nas?'才连续 9 天，还差一个营业日。':'不是要核对的交易日，继续等到核对日。'}
      }
      items.unshift(delistingSlip({title:market+' · 另看适用条件',fields:[field(nas?'再获时间不是默认':'股东批准另有程序',nas?
        '达到资本市场层级的公众持股市值和除买价外的相应初始上市要求，有整改意向且可行，才可能再获 180 天。':
        '须股东批准的措施另走程序，要看收到的通知和会议时间。不能直接套六个月倒计时。')]}))
      return {items,result:'本例只看普通持续上市的一美元条件。'}
    }
    const items=/** @type {HTMLElement[]} */ ([delistingCounters({result,bids,closes:sales})])
    if (!s.shown) {
      items.push(action('counter-next','翻最后一格',()=>change({shown:true,done:true},'两栏的第30天1'),true))
      return {items,result:'前 29 天都是 0.98 美元。已记 '+price(result.total)+'，记录还不够。'}
    }
    items.push(switches('两栏的第30天',closes,s.split?-1:s.last,last=>change({last,split:false}),n=>'两栏都 '+money(n)))
    if (s.last===1.58) items.push(action('counter-split',s.split?'买价回到 1.58':'只改买价到 0.99',()=>change({split:!s.split})))
    if (result.nasdaq||result.nyse) items.push(action('counter-read','看通知和整改期',()=>change({stage:'notice',market:result.nasdaq?'nasdaq':'nyse',step:0},
      '看哪家交易所'+(result.nasdaq?0:1)),true))
    return {items,result:'纳斯达克看收盘买价，连续低于 1 美元 '+result.days+' 天，'+(result.nasdaq?'触发':'未触发')+
      '。纽交所看收盘成交，30 天合计 '+price(result.total)+'，'+(result.nyse?'触发':'未触发')+'。',
      formula:'先用合计和 30 美元比，不按显示到几位的均价判线。'}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const delistingLab={1:firstDay,2:allocationAndLock,3:lowPriceDays,...thinLab}
