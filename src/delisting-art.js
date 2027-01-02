import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {ipos,ipoResult,allocation,unlock,counter,month,recovery} from './delisting-math.js'
import {delistingIPO,delistingAlloc,delistingLock,delistingCounters,delistingSlip} from './delisting-visuals.js'
import {delistingGaps} from './delisting-paper.js'
import {thinLab} from './thin-art.js'

const price=n=>money(n)+' 美元'
const gain=n=>money(n,2,true)+' 美元'
const signedPct=n=>money(n,2,true)+'%'
const shares=n=>whole(n)+' 股'
const field=(label,value)=>({label,value})
const positions=['按发行价买','一开盘就买','在收盘时买']
const timings=/** @type {(0|1|2)[]} */ ([0,1,2])

/** @type {import('./story.js').Lab} */
function firstDay(state,save) {
  const initial={company:-1,timing:/** @type {0|1|2|null} */ (null),percent:false,done:false}
  return experiment(state,save,initial,delistingGaps[1],(s,change)=>{
    const companies=ipos.map((_,i)=>i)
    const choose=selectOne('选择要看的模拟公司',[-1,...companies],s.company,company=>change({company,timing:null,percent:false},'选择我什么时候买进0'),
      i=>i<0?'选一家公司':ipos[i].name)
    choose.options[0].disabled=true
    if (s.company<0) return {items:[delistingSlip({title:'两家虚构公司上市第一天的模拟记录',fields:[]}),choose],result:'先选一家模拟公司，再选你什么时候买进。'}
    const ipo=ipos[s.company]
    const source=s.timing==null?null:ipoResult(s.company,s.timing)
    const result=source?(s.timing===0?'假设你分到了新股。':'')+'你买进花了 '+price(source.price)+'，当天收盘价是 '+price(source.close)+'。'+
      (s.percent?'和买进时相比，涨跌了 '+signedPct(source.pct)+'。':'比买进时多或少了 '+gain(source.diff)+'。')+
      (s.timing===2?'你刚买到这一股，还没遇到之后的涨跌。':''):'选用发行价买、一开盘买，或收盘才买。然后看这 1 股到收盘时赚了还是亏了。'
    const items=/** @type {HTMLElement[]} */ ([source?delistingIPO({ipo,timing:s.timing,result:source,percent:s.percent}):
      delistingSlip({title:ipo.name+'（'+ipo.symbol+'）',fields:[field('上市第一天（美国东部日期）',ipo.date)]}),choose,
    switches('选择我什么时候买进',timings,s.timing,timing=>change({timing,done:true}),i=>positions[i])])
    if (source) items.push(action('ipo-percent',s.percent?'用美元看赚亏':'用百分比看涨跌幅',()=>change({percent:!s.percent})))
    return {items,result,formula:source?(s.percent?'用收盘价减去实际买进价，再除以实际买进价。':'用收盘价减去实际买进价。每次只算 1 股，先不算买卖费用。'):undefined}
  },s=>s.done)
}

const researchViews=['看从发行价买进的结果','看从上市第一天收盘买进的结果','看从第一天收盘买进，比同期市场少赚多少']
const counts=/** @type {(0|2)[]} */ ([0,2])
/** @param {import('./experiment.js').Experiment} state @param {()=>void} save */
function allocationAndLock(state,save) {
  const initial={stage:'allocate',shares:/** @type {0|2|null} */ (null),topUp:/** @type {boolean|null} */ (null),
    expired:false,sold:/** @type {number|null} */ (null),shown:false,quote:13,research:0,done:false}
  return experiment(state,save,initial,delistingGaps[2],(s,change)=>{
    if (s.stage==='allocate') {
      const filled=s.shares==null?null:allocation(s.shares,Boolean(s.topUp))
      const choices=s.topUp!=null&&filled?[field('买股票的钱',price(filled.cost)),field('加上费用一共付的钱',price(filled.paid))]:undefined
      const items=/** @type {HTMLElement[]} */ ([delistingAlloc(filled?(choices&&s.topUp?{fields:choices}:{got:filled.shares,need:filled.missing}):
        {total:100,institution:90,channel:10}),
        switches('选择分给你多少新股',counts,s.shares,shares=>change({shares,topUp:null},'allocation-buy'),n=>n?'看分到 2 股的结果':'看没有分到股的结果')])
      if (filled) items.push(action('allocation-buy','用每股 12 美元补买',()=>change({topUp:true})),
        action('allocation-keep','不再买，只留下分到的股票',()=>change({topUp:false})),
        action('allocation-lock','看原来的股东手里有多少股',()=>change({stage:'lock'},'lock-unlock'),true))
      return {items,result:!filled?'你申请了 20 股。在这次模拟里，大家通过这家券商一共只能分到 10 股，这些股票还要在申请的人之间分。':
        '你分到 '+shares(filled.shares)+'，离申请的股数还差 '+shares(filled.missing)+'。'+(s.topUp===true?
          '你又买了 '+shares(filled.added)+'。分到的和补买的股票共花了 '+price(filled.cost)+'，算上费用一共付了 '+price(filled.paid)+'。':
          s.topUp===false?'你选择不再补买。':''),
      formula:s.topUp===true?'分到的股票每股付 10 美元，补买的每股付 12 美元。再加 1 美元手续费，就是一共花的钱。':undefined}
    }
    if (s.stage==='research') {
      const results=[field('从发行价买起，后来平均涨了多少','+36.3%'),field('从上市第一天收盘买起，后来平均涨了多少','+19.1%'),
        field('从上市第一天收盘买起，平均比同期市场少了多少','低 20.5 个百分点')]
      const source=el('a','text-link','打开 Ritter 的原始表 16f，查看 A、B')
      source.href='https://site.warrington.ufl.edu/ritter/files/IPOs-long-run-returns-on-IPOs.pdf'
      const note=el('p','note','这张表的日期是 2026 年 12 月 2 日。研究看的是 1980 至 2024 年在美国上市的 9,253 家经营公司。'+
        '发行价不到 5 美元的公司、专为收购其他公司而成立的特殊目的收购公司等，都没有算进去。'+
        '研究把股息也算进回报。每家公司的回报算到上市满三年、下市或 2025 年底这三个时间里最早的那一个。'+
        '最后两年上市的公司还没满三年。表里的回报没扣个人费用，也没算个人交税后剩下多少。'+
        '从发行价算和从第一天收盘价算，得出的是两个平均数。把它们相减，算不出某个人在上市第一天赚了多少钱。')
      note.append(source)
      return {items:[delistingSlip({title:'Ritter 的长期研究，原表 16f',fields:[results[s.research]]}),
        selectOne('选择要看的研究结果',[0,1,2],s.research,research=>change({research}),i=>researchViews[i]),
        more('看这份研究算了哪些公司、数到哪一天',note),
        action('allocation-back','回到原来股东的股票记录',()=>change({stage:'lock'},'lock-actual'))],
      result:'这是过去这些公司的平均表现。单独一只股票将来涨跌多少，这份表没法告诉你。'}
    }
    const box=unlock(s.expired,s.sold??0)
    const actual=s.sold!=null
    const items=/** @type {HTMLElement[]} */ ([delistingLock({held:actual?undefined:60,eligible:box.available,sold:actual?box.filled:undefined,
      remaining:actual?box.held:undefined,quote:s.shown?s.quote:undefined,
      fields:s.expired?undefined:[field('模拟中的锁定期','原股东答应半年内不卖')]})])
    if (!s.expired) {
      items.push(action('lock-unlock','把日历翻到半年以后',()=>change({expired:true},'lock-actual'),true),
        action('allocation-back','回到刚上市时的新股分配',()=>change({stage:'allocate'},'选择分给你多少新股0')))
      return {items,result:'原股东有 60 股。约好的半年还没到，他们今天一股都不能卖。'}
    }
    const sold=selectOne('选择原股东实际卖了多少股',[null,0,20],s.sold,sold=>change({sold,shown:false,quote:sold?9:13},'lock-quote'),
      n=>n==null?'选原股东卖了多少股':n?'原股东卖了 20 股':'原股东一股也没卖')
    sold.options[0].disabled=true
    items.push(sold)
    if (actual&&!s.shown) items.push(action('lock-quote','看看后来的股价',()=>change({shown:true,done:true},'lock-switch'),true))
    if (s.shown) items.push(action('lock-switch','只换后来的股价',()=>change({quote:s.quote===13?9:13})),
      action('lock-study','看看上市后的长期研究',()=>change({stage:'research'},'选择要看的研究结果')))
    items.push(action('allocation-back','回到刚上市时的新股分配',()=>change({stage:'allocate'},'选择分给你多少新股0')))
    return {items,result:'半年过去了，原股东现在可以卖 '+shares(box.available)+'。'+(actual?'原股东实际卖了 '+shares(box.filled)+'，手里还剩 '+shares(box.held)+'。':
      '接下来再查原来的股东有没有卖出。')+(s.shown?'后来的股价是每股 '+price(s.quote)+'。原股东卖了多少，要看他们的成交记录。':''),
      formula:actual?'原来不能卖的股票现在可以卖了。公司的股票总数没有变。':undefined}
  },s=>s.done||s.expired)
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
      const items=[delistingSlip({title:'同一只股票，在第 30 天收盘时的两个价格',fields:[
        field('收盘买价',price(buy)),field('收盘成交价',price(close))
      ],note:changed?'前 29 天，收盘买价和收盘成交价每天都是 0.98 美元。两种价格各加起来都是 28.42 美元。':
        '买价是买家报出的价。成交价是实际成交的价。'})]
      if (!changed) {
        items.push(action('counter-only-bid','把第 30 天的买价改成 0.99 美元',()=>change({warmup:'predict',warmAnswer:-1},'选哪家交易所会发通知0'),true))
        return {items,result:'先保持成交价不变。试着只改买家出价，看看哪家交易所的结论会变。'}
      }
      const label='选哪家交易所会发通知'
      const guesses=[{label:'只有纳斯达克会发通知',nasdaq:true,nyse:false},{label:'只有纽交所会发通知',nasdaq:false,nyse:true},
        {label:'两家都会发通知',nasdaq:true,nyse:true},{label:'两家都不会发通知',nasdaq:false,nyse:false}]
      const expected=counter(month(buy),month(close))
      const guess=guesses[s.warmAnswer]
      const right=guess?.nasdaq===expected.nasdaq&&guess?.nyse===expected.nyse
      const question=el('p','note','纳斯达克数的是收盘买价连续多少天低于 1 美元，连着 30 天会发通知。纽交所看 30 天的平均收盘成交价。平均不到 1 美元，这 30 天的价格加起来就不到 30 美元。选哪家交易所会发通知？')
      items.push(question,switches(label,[0,1,2,3],s.warmAnswer,
        warmAnswer=>change.answer({warmAnswer},label+warmAnswer),i=>guesses[i].label))
      if (right) items.push(action('counter-open','看两家交易所怎样数这 30 天',()=>change({warmup:'done'},'counter-next'),true))
      const judgment=guess?judged(right,
        '收盘买价连续 '+expected.days+' 天低于 1 美元，纳斯达克会发通知。30 天的收盘成交价合计正好 '+price(expected.total)+'，纽交所这次不会发通知。',
        guess.nyse?'收盘成交价没变。把 28.42 美元和 1.58 美元加起来，看看合计有没有低于 30 美元。':
          '再看收盘买价。把第 30 天改成 0.99 美元后，看看是不是每天都低于 1 美元。',label+s.warmAnswer):undefined
      return {items,result:right?'接着打开两家交易所的记录，试试只改最后一天的价格。':'收盘买价变成 '+price(buy)+'。收盘成交价还是 '+price(close)+'。',judgment}
    }
    const bid=s.split ? .99 : s.last
    const trunc=values=>s.shown?values:values.slice(0,29)
    const bids=trunc(month(bid))
    const sales=trunc(month(s.last))
    const result=counter(bids,sales)
    const meets=result[s.market]
    const nas=s.market==='nasdaq'
    const back=action('counter-back','回去看两家交易所怎么数',()=>change({stage:'counter',step:0},'选择第 30 天收盘时的价格1'))
    if (s.stage==='notice') {
      const market=marketName(s.market)
      const items=/** @type {HTMLElement[]} */ ([back])
      if (s.step===0) items.push(switches('选择要看的交易所',markets,s.market,market=>change({market,step:0,review:-1}),marketName))
      if (s.step>=1) items.push(action('counter-notice','回到交易所发通知那天',()=>change({step:0},'counter-calendar')))
      if (!meets) {
        items.unshift(delistingSlip({title:market,fields:[field('这次会收到通知吗？','按这家交易所的规则，这组价格还不会让公司收到低价通知。')]}))
        return {items,result:'公司这次没收到低价通知，给它改好的时间还没开始算。'}
      }
      if (s.step===0) {
        const measure=nas?'收盘买价连着 30 个营业日都低于 1 美元。':'最近 30 个交易日的收盘成交价，平均不到 1 美元。'
        items.unshift(delistingSlip({title:market+' · 收到通知',fields:[field('交易所为什么发通知',measure)]}))
        items.push(action('counter-calendar','看公司还有多少时间把价格拉回来',()=>change({step:1},'counter-recover'),true))
        return {items,result:'按这家交易所的算法，价格已经低到得发通知的程度。接下来查公司还能有多少时间把价格拉回来。'}
      }
      if (s.step===1) {
        items.unshift(delistingSlip({title:market+'给公司多少时间？',fields:nas?[field('收到通知后，公司有多少时间补救？','通常是 180 天，周末和节假日也算')]:
          [field('多久内要告诉交易所是否准备补救？','10 个营业日'),field('收到通知后，公司有多少时间补救？','通常是 6 个月')]}))
        items.push(action('counter-recover','看价格要怎样才算恢复',()=>change({step:2,review:-1},'选择一段新记录来检查0'),true))
        return {items,result:'还没到交易所检查的那天，所以要继续等。'}
      }
      if (s.step===2) {
        const rule=nas?'收盘买价要连着至少 10 个营业日在 1 美元或以上。交易所也可能多看几天。':
          '在给公司改好的这段时间里，纽交所会看每个月的最后一个交易日，也会检查这段时间的最后一个交易日。它会看当天的收盘价和到当天为止最近 30 个交易日的平均收盘价。这两个价格都得在 1 美元或以上。'
        const checked=s.review<0?null:recovery(Array(s.review===0?9:10).fill(1),month(1,1),s.review===1)[s.market]
        items.unshift(delistingSlip({title:market+'怎样判断股价达标了？',fields:[field('到交易所检查的那天，要满足什么？',rule)]}))
        items.push(switches('选择一段新记录来检查',[0,1],s.review,review=>change({review}),i=>nas?
          '看连续 '+(i===0?9:10)+' 个营业日都达到 1 美元的记录':i===0?'看月末前的一个交易日':'看这个月最后一个交易日'))
        items.push(action('counter-else',nas?'看纳斯达克会不会多给时间':'看需要股东同意时怎么办',()=>change({step:3},'counter-notice')))
        return {items,result:checked==null?'选一段新记录，看看价格算不算恢复。'+(nas?'这里先只看收盘时的买价。':'假设这天的收盘价是 1 美元，最近 30 个交易日的平均收盘价也是 1 美元。'):
          checked?'这组价格达到了要求。接下来要看交易所的正式通知，才能知道它有没有确认公司达标。':nas?'收盘买价连续 9 个营业日达到 1 美元，还差一个营业日。':'今天还不是交易所检查的日子。等到这个月最后一个交易日再看。'}
      }
      items.unshift(delistingSlip({title:market+(nas?'会多给公司时间吗？':'怎样处理需要股东同意的情况？'),fields:[field(nas?'公司还有机会多争取一些时间吗？':'如果公司的办法得由股东同意',nas?
        '公司要达到纳斯达克资本市场这一板块的要求。先看公众手里的股票值多少钱，再看除了买价以外，能否满足其他相关的首次上市要求。公司还得愿意改，并且有办法做到，才可能再拿到 180 天。':
        '如果公司的办法需要股东同意，就按这类情况的程序办。公司还有多少时间，要看收到的通知和股东开会的日期，不能直接按六个月算。')]}))
      return {items,result:'这次只看股价有没有达到 1 美元这条上市要求。'}
    }
    const items=/** @type {HTMLElement[]} */ ([delistingCounters({result,bids,closes:sales})])
    if (!s.shown) {
      items.push(action('counter-next','打开第 30 天的价格',()=>change({shown:true,done:true},'选择第 30 天收盘时的价格1'),true))
      return {items,result:'前 29 天的价格都是 0.98 美元，加起来是 '+price(result.total)+'。第 30 天的价格还没打开。'}
    }
    items.push(switches('选择第 30 天收盘时的价格',closes,s.split?-1:s.last,last=>change({last,split:false}),n=>'第 30 天两种价都是 '+money(n)+' 美元'))
    if (s.last===1.58) items.push(action('counter-split',s.split?'把第 30 天的买价改回 1.58 美元':'只把第 30 天的买价改成 0.99 美元',()=>change({split:!s.split})))
    if (result.nasdaq||result.nyse) items.push(action('counter-read','看交易所发的通知和留的时间',()=>change({stage:'notice',market:result.nasdaq?'nasdaq':'nyse',step:0},
      '选择要看的交易所'+(result.nasdaq?0:1)),true))
    const bidCount=result.days===0?'最后一天的收盘买价回到 1 美元或以上，低于 1 美元的天数从 0 天重新数。':
      '收盘买价已经连续 '+result.days+' 天低于 1 美元。'
    return {items,result:bidCount+'按这条规则，纳斯达克'+(result.nasdaq?'会':'不会')+'发通知。'+
      '30 天的收盘成交价合计 '+price(result.total)+'。纽交所这次'+(result.nyse?'会':'不会')+'发通知。',
      formula:'直接拿 30 天的成交价合计和 30 美元比。屏幕上的均价已经四舍五入，所以判断时用合计。'}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const delistingLab={1:firstDay,2:allocationAndLock,3:lowPriceDays,...thinLab}
