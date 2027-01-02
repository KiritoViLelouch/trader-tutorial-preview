import {el} from './dom.js'
import {money} from './numbers.js'
import {amount,readAmount} from './tasks.js'
import {experiment,judged,switches,action,row} from './experiment.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {more} from './chart-tools.js'
import {sourceList} from './references.js'
import {calendar,reference,dividend,split,spin,buyback,issue,issues} from './distributions-math.js'
import {distributionsDividend,distributionsTax,distributionsSplit,distributionsSpin,distributionsBuyback,distributionsIssue} from './distributions-visuals.js'
import {distributionsGaps} from './distributions.js'

const note=text=>el('p','note',text)
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const against=(before,n)=>n?'比'+before+(n>0?'多了':'少了')+' '+usd(Math.abs(n))+'（'+money(n,Number.isInteger(n)?0:2,true)+'）':'和'+before+'一样多'
const integer=(label,unit,answer,hint)=>amount(label,unit,answer,hint+'填整数。',hint)
const dayList=[{key:'0',label:'星期二',detail:'买进 1 股'},{key:'1',label:'星期三',detail:'看今天买还能不能领'},{key:'2',label:'星期五',detail:'看分红有没有到账'}]
const recordDay=()=>more('公司哪天确认名单？','这家公司星期三定下谁能领钱，这天叫登记日。要看买进时赶没赶上，查通知上的除息日。这里用了提前公告的普通现金分红，金额低于股票价值的 25%，登记日是营业日。金额大或以股票发放时，要查那次的通知。')

/** 在推进的这一次绘制中才保留起点。刷新、退一步和改报价只还原位置。
 * @type {import('./story.js').Lab} */
const dates=(state,save)=>{
  /** @type {import('./distributions-visuals.js').Position|undefined} */
  let start
  const initial={...emptyEntry(),day:0,quote:0,late:false}
  return experiment(state,save,initial,distributionsGaps[1],(s,change)=>{
    const from=start
    start=undefined
    if(s.late)return {
      items:[note('星期三开盘以后才买到，这天已经除息。'),distributionsTax({gross:0,net:0,rateKnown:true}),
        action('restart','改回星期二买',()=>change(initial)),recordDay()],
      result:'星期三才买，赶不上这次分红。等着收的钱是 0 美元，星期五到账也是 0 美元。星期二买的赶上了。'}
    const price=reference(20,1)
    const entry=labEntry(state,save,s,change,'compare',[integer('减去分红后，一股该值多少钱？','美元',price,'从原来的每股 20 美元里减掉分出去的 1 美元。')])
    const position=s.day===0?'price':s.day===1?'pending':'cash'
    const onDay=key=>{
      const day=Number(key)
      if(day===s.day+1)start=position
      if(day===0)change(initial)
      else change({day})
    }
    const quote=s.quote||null
    const book=calendar(s.day,quote)
    const active=s.day>0&&entry.ok
    const chart=distributionsDividend({
      days:dayList.slice(0,active&&quote?3:2),selected:String(s.day),onDay,
      coin:{amount:1,position,from,animate:!!from},price:s.day===0?20:quote??(active?price:null),
      priceLabel:s.day===0?'星期二买进时的价格':quote?'星期三实际成交价':'只减分红后的股价'
    })
    /** @type {HTMLElement[]} */
    const items=[chart]
    if(s.day===0)return {items:[chart,recordDay()],result:'星期二买一股花了 20 美元，公司还没把分红从股价里分出来。点星期三，看看这 1 美元去哪儿了。'}
    if(!active)return {items:[chart,entry.form,recordDay()],judgment:entry.judgment,
      result:entry.message||'你星期二买了，所以能领这笔分红。有 1 美元等着收，已经能用的是 0 美元。要是其他东西没变，减掉分红以后，一股值多少钱？',
      formula:'用星期二的买价减去每股分出去的 1 美元。填整数。'}
    if(s.day===1)items.push(switches('选择星期三卖买双方成交的价格',[18,19,21],quote,quote=>change({quote}),v=>'选 '+usd(v)+'的成交价'))
    else items.push(action('late','改成星期三才买',()=>change({...initial,late:true})))
    items.push(recordDay())
    const status='你星期二买了，所以能领。还在等到账的是 '+usd(book.pending)+'，'+(s.day===1?'已经能用的是 ':'已经到账的是 ')+usd(book.cash)+'。'
    if(!quote)return {items,judgment:entry.judgment,formula:'只减掉分红，20 − 1 ＝ 19 美元。',result:status+'再选一个实际成交价，看看股票值多少。'}
    if(s.day===2)return {items,formula:'这里查星期五的分红。星期三的成交价只写在星期三那一栏。',result:status+'这笔分红现在已经进了你的现金账户。'}
    return {items,movement:book.change,formula:'只减分红时股价是 19 美元。按星期三的实际成交价来算，'+quote+' ＋ 1 ＝ '+usd(book.total)+'。',
      result:status+'股票加上等着收的分红，共值 '+usd(book.total)+'，'+against('买入时',book.change)+'。点星期五，看钱有没有到账。'}
  },s=>s.day===2||s.late)
}

const withholdingNote=()=>more('为什么两个人扣掉的钱不一样？',
  '美国公司给非美国税收居民发普通分红时，一般先扣 30% 的税。有些人符合税收协定，可以少扣。这张 10% 的账单用的是一位中国税收居民的例子。他是实际拿这笔钱的人，已经交了 W-8BEN 表，扣款方也确认协定适用。扣多少要看住在哪里交税、发的是什么钱，以及扣款方的说明。先扣的税和最后应缴的税可能不同。')

/** @type {import('./story.js').Lab} */
const taxes=(state,save)=>experiment(state,save,
  {...emptyEntry(),open:false,rate:30,copy:false,keep:-1},distributionsGaps[2],(s,change)=>{
    if(!s.open)return {items:[note('你有 5 股，每股分 2 美元。这张账单会先扣掉 30% 的税。'),
      action('withholding','打开分红账单',()=>change({open:true}),true)],result:'先算 5 股一共分了多少钱，再从这笔钱里扣税。'}
    const rate=s.rate||null
    const {gross,tax,net}=dividend(5,2,rate)
    const fill=labEntry(state,save,s,change,'paid',[integer('扣了税以后能收到多少钱？','美元',7,'先用 5 乘 2 算出分红总额，再从总额里减去 30%。')])
    const graph=distributionsTax({gross,tax,net:fill.ok?net:null,rateKnown:rate!=null})
    if(!fill.ok)return {items:[graph,fill.form],judgment:fill.judgment,result:fill.message||'算算最后有多少钱进账户，填整数。',formula:'5 × 2 ＝ 10 美元，这是扣税前的分红。10 × 30% ＝ 3 美元，这是先扣的税。到账的钱等于分红减去先扣的税。'}
    /** @type {HTMLElement[]} */
    const items=[graph,switches('选择要看的分红账单',[30,10,0],s.rate,rate=>change({rate,copy:false,keep:-1}),n=>n===30?'看先扣 30% 的账单':n===10?'看交表后先扣 10% 的账单':'看没写扣了多少的账单')]
    if(rate==null)return {items:[...items,withholdingNote()],result:'扣税前有 10 美元。账单没写先扣多少，暂时算不出到账的钱。'}
    if(!s.copy)items.push(action('double','试试到账以后又把它算一遍',()=>change({copy:true})))
    else {
      const lines=el('p','note','已到账 '+usd(net)+'，')
      lines.append(el(s.keep===0?'s':'span','','又记了一笔还在等到账的钱 '+usd(net)))
      items.push(lines,switches('选择到账以后该保留哪笔',[0,1],s.keep,keep=>change.answer({keep}),i=>i?'把等到账的和已到账的都算上':'划掉还在等到账的那笔'))
    }
    items.push(withholdingNote())
    const judgment=s.keep>=0?judged(!s.keep,'对了，这笔钱已经到账，只算一次。','这笔钱算了两次，多算了 '+usd(net)+'。','选择到账以后该保留哪笔'+s.keep):!s.copy&&s.rate===30?fill.judgment:undefined
    return {items,judgment,formula:'扣税前有 10 美元。先扣掉的钱是 10 × '+rate+'% ＝ '+usd(tax)+'。',
      result:s.copy&&s.keep!==0?'这是同一笔分红。钱已经到账，还要把它算在等到账的钱里吗？':'先扣了 '+usd(tax)+'。到账可以用的是 '+usd(net)+'，比你准备花的 8 美元'+(net<8?'少':'多')+' 1 美元。'}
  },s=>s.submitted&&s.values[0]!=null&&readAmount(s.values[0]??'')===7)

/** 单独看真实事件。在同一位置切回模拟持仓，不把两份材料拼成一份报价。 */
function documentCard(part,title,text) {
  const card=el('section','distributions-document')
  card.append(el('strong','','真实公告： '+title),note(text))
  for(const {url,label} of sourceList('U8',part).slice(0,2)) {
    const link=el('a','text-link',label)
    link.href=url
    link.rel='noreferrer'
    link.target='_blank'
    link.setAttribute('aria-label',label+'，在新的浏览器窗口打开')
    card.append(link)
  }
  return card
}

/** @type {import('./story.js').Lab} */
const splitStock=(state,save)=>experiment(state,save,
  {...emptyEntry(),factor:0,quote:0,document:false,pick:-1},distributionsGaps[3],(s,change)=>{
    if(s.document){
      const event=documentCard(3,'英伟达 2024-05-22 拆股公告','6 月 6 日收市时，公司确认名单。6 月 7 日收市后发出新股。6 月 10 日开市起，按拆开后的股数和价格来交易。')
      const phrase=el('p')
      phrase.append('原来每股',el('strong','distributions-circle','再发 9 股'),'。加上原来的 1 股，一共有几股？')
      return {items:[event,phrase,switches('选择加起来一共有几股',[9,10],s.pick,pick=>change.answer({pick}),n=>n+' 股'),
        action('simulation','回到拆股练习',()=>change({document:false}))],
        judgment:s.pick<0?undefined:judged(s.pick===10,'对了，原来的 1 股也要算进去。','你漏算了原来的 1 股。请把原来那股也加上。','选择加起来一共有几股'+Number(s.pick===10)),
        result:s.pick===10?'原来有 1 股，再发 9 股，一共是 10 股。所以每 1 股拆成了 10 股。':'公告说「再发」，是说多给你 9 股。选一选加起来有几股。'}
    }
    const before={shares:2,price:100,total:200,label:'拆股之前有 2 股，每股 100 美元。'}
    const factor=s.factor
    const controls=switches('选择一股要拆成几股',[2,10],factor,factor=>{
      if(s.factor!==factor)change({...emptyEntry(),factor,quote:0})
    },v=>'每股拆成 '+v+' 股')
    if(!factor)return {items:[distributionsSplit({before}),controls],result:'这是模拟的拆股记录。先选一股要拆成几股，看看你一共会有多少股。'}
    const quote=s.quote||null
    const r=split(2,100,factor,quote)
    const field=labEntry(state,save,s,change,'shares',[integer('拆完一共是多少股？','股',r.shares,'用原有的 2 股乘每一股拆成的股数。')])
    const after={segments:r.shares,shares:field.ok?r.shares:null,price:field.ok?r.reference:null,
      label:quote?'拆完有 '+r.shares+' 股。只按拆股来算，每股值 '+usd(r.reference):'先只改股数，手里的股票总值没变。'}
    const actual=quote?{shares:r.shares,price:quote,total:r.actual}:undefined
    const graph=distributionsSplit({before,after,actual})
    if(!field.ok){
      return {items:[graph,controls,field.form],judgment:field.judgment,formula:'用原来的股数乘以每股拆成的股数。填整数。',result:field.message||'每股拆成 '+factor+' 股。两条总长度相同，数数下面有几格。'}
    }
    /** @type {HTMLElement[]} */
    const items=[graph,controls]
    if(factor===10){
      items.push(switches('选择拆股后的实际成交价',[9,10,11],quote,quote=>change({quote}),n=>'选 '+usd(n)+'的成交价'))
      if(quote)items.push(action('event','看英伟达的拆股公告',()=>change({document:true})))
    }
    const formula='拆股前每股值 100 美元。用这个价格除以每股拆成的 '+factor+' 股，算出拆股后每股值 '+usd(r.reference)+'。'
    return {items,formula,movement:r.delta,judgment:quote?undefined:field.judgment,
      result:quote?'按实际成交价，手里的股票共值 '+usd(r.actual)+'，'+against('原来',r.delta)+'。':
        '拆完一共 '+r.shares+' 股，手里的股票还是值 200 美元。'+(factor===10?'再选一个实际成交价来算总值。':'再试试每股拆成 10 股。')}
  },s=>s.quote>0)

/** @type {import('./story.js').Lab} */
const spinOff=(state,save)=>experiment(state,save,
  {...emptyEntry(),grouped:false,quote:0,split:false,document:false,code:false,date:false},distributionsGaps[4],(s,change)=>{
    if(s.document) {
      const event=documentCard(4,'西部数据分出闪迪的公告','西部数据把做闪存的业务分出来，成了单独上市的闪迪。持有每 3 股西部数据的人能收到 1 股闪迪。这里的日期是闪迪在纳斯达克开始白天交易的那一天。')
      const stamp=(name,label,marked,act)=>{
        const control=action(name,label,act)
        control.setAttribute('aria-pressed',String(marked))
        if(marked)control.classList.add('distributions-circle')
        return control
      }
      return {items:[event,row(stamp('code','SNDK',s.code,()=>change({code:!s.code})),stamp('date','2025-02-24',s.date,()=>change({date:!s.date}))),
        action('simulation','回到溪湾的模拟记录',()=>change({document:false}))],
        result:s.date&&s.code?'闪迪用 SNDK 做股票代码。它从 2025-02-24 开始白天交易。要知道谁能领到股票，还要看公告里的分配条件。':'点一下，标出新公司的股票代码和第一天开始白天交易的日期。这里先核对这两项。'}
    }
    const before={name:'溪湾原来的 6 股，每股 30 美元',value:180}
    if(!s.grouped)return {items:[distributionsSpin({mode:'spin',rows:[{name:'溪湾',shares:6,price:30,value:180}]}),
      action('groups','打开通知，把每 3 股放在一组',()=>change({grouped:true}),true)],result:'通知说，每组能多领 1 股小溪食品。你原来的 6 股溪湾还在。'}
    if(s.split){
      const same=split(6,30,2)
      return {items:[distributionsSpin({mode:'split',before,rows:[{name:'溪湾',shares:same.shares,price:same.reference,value:same.value}]}),
        action('spin','回到同时看溪湾和小溪食品',()=>change({split:false}))],
        formula:'6 × 2 ＝ 12 股，30 ÷ 2 ＝ 15 美元。',result:'如果只把原来每股拆成两股，你手里还是一家公司的股票，一共值 180 美元。'}
    }
    const quote=s.quote||null
    const r=spin(6,30,25,3,quote)
    const fields=labEntry(state,save,s,change,'companies',[
      integer('溪湾','股',r.shares,'溪湾原来的 6 股全部保留。'),integer('小溪食品新拿到几股？','股',r.newShares,'原来的 6 股每 3 股分一组。每组多领 1 股小溪食品。')])
    const chart=distributionsSpin({mode:'spin',before,groups:{size:3,count:2},rows:fields.ok?
      [{name:'溪湾',shares:r.shares,price:25,value:r.oldValue},{name:'小溪食品',shares:r.newShares,price:quote,value:r.newValue}]:
      [{name:'溪湾的原股都保留'},{name:'小溪食品，每组多拿 1 股'}],total:r.total})
    if(!fields.ok)return {items:[chart,fields.form],judgment:fields.judgment,formula:'原来的溪湾股数不变。把原来的股数除以 3，就能算出几股小溪食品。填整数。',result:fields.message||'哪几股是原来就有的？又拿到了几股小溪食品？'}
    return {items:[chart,switches('选择小溪食品的股价',[0,12,15,18],s.quote,quote=>change({quote}),n=>n?usd(n):'只看溪湾，先不填小溪食品的股价'),
      row(action('split','看看只把溪湾每股拆成 2 股会怎样',()=>change({split:true})),action('event','看闪迪分拆的真实公告',()=>change({document:true})))],
      judgment:quote?undefined:fields.judgment,movement:r.delta,
      formula:'6 × 25 ＋ 2 × '+(quote||'小溪食品的每股价格')+(quote?' ＝ '+usd(r.total):'。'),
      result:quote?'溪湾值 150 美元，小溪食品值 '+usd(r.newValue)+'，两笔一共是 '+usd(r.total)+'，'+against('原来',r.delta)+'。':
        '溪湾现在值 150 美元。小溪食品的股价还没填，两笔加起来值多少还不知道。'}
  },s=>s.quote>0)

const digits=n=>Number(money(n,2))
const pct=n=>money(n,Number.isInteger(n)?0:2)+'%'
const eps=n=>money(n,2)+' 美元'
const fixed='公司在上一年结束前就买完了，下一年股数一直没变。这里的公司只发了一种普通股。'

/** @type {import('./story.js').Lab} */
const purchases=(state,save)=>experiment(state,save,
  {...emptyEntry(),bought:-1,profit:360,midYear:false},distributionsGaps[5],(s,change)=>{
    const executions=switches('选择实际买回了几股',[0,10,20],s.bought,bought=>{
      if(s.bought!==bought)change({...emptyEntry(),bought,profit:360,midYear:false})
    },v=>'看公司买回 '+v+' 股的记录')
    const before={before:100,personal:4}
    if(s.bought<0)return {items:[distributionsBuyback({...before,cash:150}),note('公司原来有 150 美元。它可以用每股 5 美元最多买回 20 股。下面有三份模拟的买股记录。'),executions],
      result:'先打开一份记录，看看公司到底买了几股。'}
    const r=buyback(s.bought,s.profit,s.midYear)
    const receipt={...before,cash:r.cash,paid:r.paid}
    const input=labEntry(state,save,s,change,'outside',[integer('回购之后，有多少股还能分利润？','股',r.outside,'用原来的 100 股减去公司已经买回的股数。')])
    const cash='公司付了 '+s.bought+' × 5 ＝ '+usd(r.paid)+'。你没有卖掉自己的股票，所以你的现金一分都没增加。'
    if(!input.ok)return {items:[executions,distributionsBuyback(receipt),input.form],judgment:input.judgment,
      formula:cash,result:input.message||'公司原来有 100 股。假设它在上一年结束前买完了，减去它买回的股数，填整数。'}
    const graph=distributionsBuyback({...receipt,after:r.outside,ownership:r.ownership,eps:r.eps,profit:r.profit})
    /** @type {HTMLElement[]} */
    const items=[executions,graph]
    if(s.midYear)return {items:[...items,action('whole','改回在上一年结束前买完',()=>change({midYear:false}))],
      formula:'年底还剩 '+r.outside+' 股。你没卖股票，所以你的现金没变。',
      result:'还不知道哪段时间有多少股。年中股数变了，要先按各段时间的长短算一年的平均股数，再拿利润去除。'}
    items.push(switches('保持股数不变，只改下一年赚的钱',[360,240],s.profit,profit=>change({profit}),n=>'让公司赚 '+usd(n)))
    if(s.bought)items.push(action('mid','改成在年中才买完',()=>change({midYear:true})))
    items.push(more('钱从公司付出去，你收到钱了吗？',cash+' 公司原来有 150 美元。'+fixed))
    const diff=r.eps-3.6
    return {items,judgment:s.profit===360?input.judgment:undefined,
      formula:'这一整年都有 '+r.outside+' 股，4 ÷ '+r.outside+(s.bought===10?' ≈ ':' ＝ ')+pct(r.ownership)+'。每股收益＝'+r.profit+' ÷ '+r.outside+' ＝ '+eps(r.eps)+'。',
      result:'公司花了 '+usd(r.paid)+'。没回购时，公司一共赚 360 美元，每股赚 3.60 美元。和那时相比，'+(diff?'每股'+(diff<0?'低':'高')+' '+eps(Math.abs(diff)):'每股相同')+'。'}
  },s=>s.submitted&&s.bought>=0&&readAmount(s.values[0]??'')===100-s.bought)

/** @type {import('./story.js').Lab} */
const issuance=(state,save)=>experiment(state,save,
  {...emptyEntry(),path:-1,profit:360,match:false},distributionsGaps[6],(s,change)=>{
    const cards=switches('选择公司发了多少新股',[0,1,2],s.path,path=>{
      if(s.path!==path)change({...emptyEntry(),path,profit:360,match:false})
    },n=>issues[n].label)
    const before={before:80,personal:4}
    if(s.path<0)return {items:[distributionsIssue(before),cards],result:'这个模拟例子从 80 股算起。公司在年初前发新股，全年赚的钱已经扣了费用。'}
    if(s.match){
      const r=issue(1)
      return {items:[distributionsIssue({before:100,personal:4,after:r.outside,ownership:r.ownership,
        readings:[{label:'公司实际买回的股数',value:'20 股'},{label:'公司新发给员工的股数',value:'20 股'}]}),
        action('back','回到公司发新股的记录',()=>change({match:false}))],
        formula:'100 − 20 ＋ 20 ＝ '+r.outside+' 股。',result:'公司买回和新发的股数一样多。和两笔交易之前比，增加了 '+r.change+' 股。你手里还是 4 股，占总股数的 '+pct(r.ownership)+'。'}
    }
    const r=issue(s.path,s.profit)
    const field=labEntry(state,save,s,change,'stake',[amount('你的 4 股占总股数的百分之几？','%',digits(r.ownership),'只填百分号前面的数，最后四舍五入到小数点后两位。','用你自己的 4 股除以现在一共有的 '+r.outside+' 股，再乘 100。')])
    const chart=distributionsIssue({...before,issued:r.issued,pending:r.pending||null,after:r.outside,
      ownership:field.ok?r.ownership:null,profit:field.ok?s.profit:null,eps:field.ok?r.eps:null})
    if(!field.ok)return {items:[cards,chart,field.form],judgment:field.judgment,
      formula:'你占的比例＝4 ÷ '+r.outside+' × 100%。只填百分号前面的数，最后四舍五入到小数点后两位。',
      result:field.message||(s.path===0?'公司答应以后给股票，现在还没发。':'公司已发的新股要算进来，一共发了 '+r.issued+' 股。')+'你手里的股数没变。'}
    /** @type {HTMLElement[]} */
    const items=[cards,chart]
    if(s.path===2)items.push(note('新股已经发完。只改公司一年赚的钱，看看每股赚的钱怎么变。'),
      switches('选择公司现在一年赚多少钱',[360,600],s.profit,profit=>change({profit}),usd))
    items.push(action('match','同时看公司买回的股票和新发给员工的股票',()=>change({match:true})))
    return {items,judgment:s.profit===360?field.judgment:undefined,
      formula:'股数在年初前变了。这一整年都有 '+r.outside+' 股。'+s.profit+' ÷ '+r.outside+' ＝ '+eps(r.eps)+'。',
      result:'你手里还是 4 股，占总股数的 '+pct(r.ownership)+'。用这一年的利润来算，每股赚 '+eps(r.eps)+'。'+(s.profit===600?'公司赚的钱变了，你手里的股数和所占比例都没有改动。':'')}
  },s=>s.path>=0&&s.submitted&&readAmount(s.values[0]??'')===digits(issue(s.path).ownership))

/** @type {Record<number,import('./story.js').Lab>} */
export const distributionsLab={1:dates,2:taxes,3:splitStock,4:spinOff,5:purchases,6:issuance}
