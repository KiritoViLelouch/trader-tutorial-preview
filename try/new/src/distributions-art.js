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
const dayList=[{key:'0',label:'周二',detail:'买 1 股'},{key:'1',label:'周三',detail:'除息'},{key:'2',label:'周五',detail:'发钱'}]
const recordDay=()=>more('公司哪天确认名单？','这次公司在周三确认登记名单，这天叫登记日（Record Date）。核对买入是否赶上，直接看公告上的除息日。这里的普通现金股息公告及时，低于证券价值的 25%，登记日是营业日。不套用到大额、股票或其他特别分配。本章不涉及借股、代付和自动再投资。')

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
      items:[note('周三开盘后买入 · 已到除息日'),distributionsTax({gross:0,net:0,rateKnown:true}),
        action('restart','重新从周二买',()=>change(initial)),recordDay()],
      result:'周三买，赶不上这笔。待收 0 美元，周五到账 0 美元。周二买、周三除息时还持有的人能领。'}
    const price=reference(20,1)
    const entry=labEntry(state,save,s,change,'compare',[integer('只拆出股息，股票这边','美元',price,'把每股分出的 1 美元从 20 美元中减掉。')])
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
      priceLabel:s.day===0?'买入价':quote?'周三成交':'对照价'
    })
    /** @type {HTMLElement[]} */
    const items=[chart]
    if(s.day===0)return {items:[chart,recordDay()],result:'周二买，20 美元里还没拆出股息。点周三，看看这 1 美元去哪儿。'}
    if(!active)return {items:[chart,entry.form,recordDay()],judgment:entry.judgment,
      result:entry.message||'周二买，这笔归你。现在待收 1 美元，可用 0 美元。假如别的都没变，股票这边值多少？',
      formula:'对照价＝周二买价 − 每股分出的 1 美元。填整数。'}
    if(s.day===1)items.push(switches('周三实际成交',[18,19,21],quote,quote=>change({quote}),v=>'实际 '+usd(v)))
    else items.push(action('late','重来，周三才买',()=>change({...initial,late:true})))
    items.push(recordDay())
    const status='周二买，这笔归你。待收 '+usd(book.pending)+'，'+(s.day===1?'可用 ':'已到账 ')+usd(book.cash)+'。'
    if(!quote)return {items,judgment:entry.judgment,formula:'20 − 1 ＝ 19 美元，只作对照。',result:status+'选一个实际成交价。'}
    if(s.day===2)return {items,formula:'这里只看分红栏，周三的股价不当成周五的报价。',result:status+'原来那一笔已经移入现金。'}
    return {items,movement:book.change,formula:'对照价 19 美元。按周三成交，'+quote+' ＋ 1 ＝ '+usd(book.total)+'。',
      result:status+'股票和待收合计 '+usd(book.total)+'，'+against('买入时',book.change)+'。点周五看到账。'}
  },s=>s.day===2||s.late)
}

const withholdingNote=()=>more('这两份说明各自说了什么？',
  '美国来源的普通股息付给非居民外国个人，一般预扣 30%，适用豁免或较低协定税率的另计。这里的 10% 只举一位符合中美税收协定的中国税收居民个人，这位收款人确实享有这笔股息（受益所有人），排除第九条第四款情形，扣缴方已确认适用。W-8BEN 是身份和适用时的协定待遇声明，交给要求提交的扣缴方。拿不准就核对付款性质、税收居民身份和扣缴说明。别按国籍或界面语言选税率，也别把预扣当成最终税负。')

/** @type {import('./story.js').Lab} */
const taxes=(state,save)=>experiment(state,save,
  {...emptyEntry(),open:false,rate:30,copy:false,keep:-1},distributionsGaps[2],(s,change)=>{
    if(!s.open)return {items:[note('5 股 · 每股分 2 美元 · 回单确认预扣 30%'),
      action('withholding','核对扣款',()=>change({open:true}),true)],result:'先把 5 股合在一起，税从整笔里扣。'}
    const rate=s.rate||null
    const {gross,tax,net}=dividend(5,2,rate)
    const fill=labEntry(state,save,s,change,'paid',[integer('实际到账','美元',7,'先用 5 乘 2，再减去这整笔的 30%。')])
    const graph=distributionsTax({gross,tax,net:fill.ok?net:null,rateKnown:rate!=null})
    if(!fill.ok)return {items:[graph,fill.form],judgment:fill.judgment,result:fill.message||'补上净入账，填整数。',formula:'5 × 2 ＝ 10 美元。预扣 10 × 30% ＝ 3 美元。净额＝税前 − 预扣。'}
    /** @type {HTMLElement[]} */
    const items=[graph,switches('扣缴说明',[30,10,0],s.rate,rate=>change({rate,copy:false,keep:-1}),n=>n?'已确认 '+n+'%':'抽走说明')]
    if(rate==null)return {items:[...items,withholdingNote()],result:'税前 10 美元。比例、扣款金额都没给，净额待查。'}
    if(!s.copy)items.push(action('double','到账又算了第二次',()=>change({copy:true})))
    else {
      const lines=el('p','note','已到账 '+usd(net)+'，')
      lines.append(el(s.keep===0?'s':'span','','又记了一笔待收 '+usd(net)))
      items.push(lines,switches('重复一笔',[0,1],s.keep,keep=>change.answer({keep}),i=>i?'两笔都算':'划去待收'))
    }
    items.push(withholdingNote())
    const judgment=s.keep>=0?judged(!s.keep,'现在只有一笔。','多算了 '+usd(net)+'。','重复一笔'+s.keep):!s.copy&&s.rate===30?fill.judgment:undefined
    return {items,judgment,formula:'税前 10 美元，预扣 10 × '+rate+'% ＝ '+usd(tax)+'。',
      result:s.copy&&s.keep!==0?'同一次股息，到账后还要保留待收吗？':'扣了 '+usd(tax)+'，能用 '+usd(net)+'，比要用的 8 美元'+(net<8?'少':'多')+' 1 美元。'}
  },s=>s.submitted&&s.values[0]!=null&&readAmount(s.values[0]??'')===7)

/** 单独看真实事件。在同一位置切回模拟持仓，不把两份材料拼成一份报价。 */
function documentCard(part,title,text) {
  const card=el('section','distributions-document')
  card.append(el('strong','','真实事件 · '+title),note(text))
  for(const {url,label} of sourceList('U8',part).slice(0,2)) {
    const link=el('a','text-link',label)
    link.href=url
    link.rel='noreferrer'
    link.target='_blank'
    link.setAttribute('aria-label',label+'，在新窗口打开')
    card.append(link)
  }
  return card
}

/** @type {import('./story.js').Lab} */
const splitStock=(state,save)=>experiment(state,save,
  {...emptyEntry(),factor:0,quote:0,document:false,pick:-1},distributionsGaps[3],(s,change)=>{
    if(s.document){
      const event=documentCard(3,'英伟达 · 2024-05-22 公告','6 月 6 日收市登记，6 月 7 日收市后分发。公告安排 6 月 10 日开市起按拆后口径交易。')
      const phrase=el('p')
      phrase.append('原来每股',el('strong','distributions-circle','另发 9 股'),'。连原股共几股？')
      return {items:[event,phrase,switches('共几股',[9,10],s.pick,pick=>change.answer({pick}),n=>n+' 股'),
        action('simulation','回白湾试算',()=>change({document:false}))],
        judgment:s.pick<0?undefined:judged(s.pick===10,'原来的 1 股也在。','漏了原来那股。','共几股'+Number(s.pick===10)),
        result:s.pick===10?'1 ＋ 9 ＝ 10 股。每 1 股拆成 10 股。这里只核这次公告的安排。':'圈出「另发」，核对原股和新发的股。'}
    }
    const before={shares:2,price:100,total:200,label:'原有 2 股 · 每股 100 美元'}
    const factor=s.factor
    const controls=switches('拆股倍数',[2,10],factor,factor=>{
      if(s.factor!==factor)change({...emptyEntry(),factor,quote:0})
    },v=>'每股拆成 '+v+' 份')
    if(!factor)return {items:[distributionsSplit({before}),controls],result:'这是白湾纸品的旧回单。选一个倍数，先只换份数。'}
    const quote=s.quote||null
    const r=split(2,100,factor,quote)
    const field=labEntry(state,save,s,change,'shares',[integer('拆后股数','股',r.shares,'用原有 2 股乘每股拆出的份数。')])
    const after={segments:r.shares,shares:field.ok?r.shares:null,price:field.ok?r.reference:null,
      label:quote?r.shares+' 股 · 对照价 '+usd(r.reference):'只换份数，合计先不变'}
    const actual=quote?{shares:r.shares,price:quote,total:r.actual}:undefined
    const graph=distributionsSplit({before,after,actual})
    if(!field.ok){
      return {items:[graph,controls,field.form],judgment:field.judgment,formula:'新股数＝原股数 × 倍数，填整数。',result:field.message||'每股拆成 '+factor+' 份。两条一样长，数一数下面有几格。'}
    }
    /** @type {HTMLElement[]} */
    const items=[graph,controls]
    if(factor===10){
      items.push(switches('实际新价',[9,10,11],quote,quote=>change({quote}),n=>'实际 '+usd(n)))
      if(quote)items.push(action('event','翻英伟达公告',()=>change({document:true})))
    }
    const formula='原来的每股价格换成拆后的单位，100 ÷ '+factor+' ＝ '+usd(r.reference)+'。'
    return {items,formula,movement:r.delta,judgment:quote?undefined:field.judgment,
      result:quote?'实际合计 '+usd(r.actual)+'，'+against('原来',r.delta)+'。':
        '拆成 '+r.shares+' 股，总值仍是 200 美元。'+(factor===10?'再选实际成交价。':'改成每股拆 10 份，再试一次。')}
  },s=>s.quote>0)

/** @type {import('./story.js').Lab} */
const spinOff=(state,save)=>experiment(state,save,
  {...emptyEntry(),grouped:false,quote:0,split:false,document:false,code:false,date:false},distributionsGaps[4],(s,change)=>{
    if(s.document) {
      const event=documentCard(4,'西部数据与闪迪','西部数据把闪存业务分出，闪迪成为独立上市公司。分配比例为每 3 股西部数据对应 1 股闪迪。下列日期指在纳斯达克开始常规交易的那一天。')
      const stamp=(name,label,marked,act)=>{
        const control=action(name,label,act)
        control.setAttribute('aria-pressed',String(marked))
        if(marked)control.classList.add('distributions-circle')
        return control
      }
      return {items:[event,row(stamp('code','SNDK',s.code,()=>change({code:!s.code})),stamp('date','2025-02-24',s.date,()=>change({date:!s.date}))),
        action('simulation','回白湾试算',()=>change({document:false}))],
        result:s.date&&s.code?'闪迪的新代码是 SNDK，常规交易首日为 2025-02-24。不能从交易日反推分配资格。':'点一下，分别圈出新代码和常规交易首日。这里只核事件，不推算收益和税。'}
    }
    const before={name:'白湾纸品 · 6 股各 30 美元',value:180}
    if(!s.grouped)return {items:[distributionsSpin({mode:'spin',rows:[{name:'白湾纸品',shares:6,price:30,value:180}]}),
      action('groups','每 3 股圈成一组',()=>change({grouped:true}),true)],result:'每组另得新公司 1 股。原来的 6 股保留。'}
    if(s.split){
      const same=split(6,30,2)
      return {items:[distributionsSpin({mode:'split',before,rows:[{name:'白湾纸品',shares:same.shares,price:same.reference,value:same.value}]}),
        action('spin','回分拆的两行',()=>change({split:false}))],
        formula:'6 × 2 ＝ 12 股，30 ÷ 2 ＝ 15 美元。',result:'从原来 6 股另算，只拆股。仍是一家公司，一行合计 180 美元。'}
    }
    const quote=s.quote||null
    const r=spin(6,30,25,3,quote)
    const fields=labEntry(state,save,s,change,'companies',[
      integer('白湾纸品','股',r.shares,'这一行的原股都保留。'),integer('新公司','股',r.newShares,'每 3 股一组，每组另得 1 股。')])
    const chart=distributionsSpin({mode:'spin',before,groups:{size:3,count:2},rows:fields.ok?
      [{name:'白湾纸品',shares:r.shares,price:25,value:r.oldValue},{name:'新公司',shares:r.newShares,price:quote,value:r.newValue}]:
      [{name:'白湾纸品 · 保留原股'},{name:'新公司 · 每组一股'}],total:r.total})
    if(!fields.ok)return {items:[chart,fields.form],judgment:fields.judgment,formula:'原股不变，新股数＝原股数 ÷ 3。填整数。',result:fields.message||'哪一行留在原地？哪一行是另得的？'}
    return {items:[chart,switches('新公司报价',[0,12,15,18],s.quote,quote=>change({quote}),n=>n?usd(n):'还没收到'),
      row(action('split','如果只是每股拆成 2 股',()=>change({split:true})),action('event','翻闪迪公告',()=>change({document:true})))],
      judgment:quote?undefined:fields.judgment,movement:r.delta,
      formula:'6 × 25 ＋ 2 × '+(quote||'新报价')+(quote?' ＝ '+usd(r.total):'。'),
      result:quote?'白湾 150 美元，新公司 '+usd(r.newValue)+'，合计 '+usd(r.total)+'，'+against('原来',r.delta)+'。':
        '原公司 150 美元，另一家待报价。合计未知，空着的报价不能算作零。'}
  },s=>s.quote>0)

const digits=n=>Number(money(n,2))
const pct=n=>money(n,Number.isInteger(n)?0:2)+'%'
const eps=n=>money(n,2)+' 美元'
const fixed='上一年末就已完成，下一年整年股数固定。只有一种普通股。'

/** @type {import('./story.js').Lab} */
const purchases=(state,save)=>experiment(state,save,
  {...emptyEntry(),bought:-1,profit:360,midYear:false},distributionsGaps[5],(s,change)=>{
    const executions=switches('揭开执行记录',[0,10,20],s.bought,bought=>{
      if(s.bought!==bought)change({...emptyEntry(),bought,profit:360,midYear:false})
    },v=>'买回 '+v+' 股')
    const before={before:100,personal:4}
    if(s.bought<0)return {items:[distributionsBuyback({...before,cash:150}),note('获准最多买 20 股 · 每股 5 美元。原有 150 美元。看三份不同的执行记录。'),executions],
      result:'还没见到回单。先别改在外股数。'}
    const r=buyback(s.bought,s.profit,s.midYear)
    const receipt={...before,cash:r.cash,paid:r.paid}
    const input=labEntry(state,save,s,change,'outside',[integer('还有几股分利润','股',r.outside,'从 100 股中减掉已买回、不再在外的股数。')])
    const cash='公司付了 '+s.bought+' × 5 ＝ '+usd(r.paid)+'，只算这一步。你没卖，个人现金增加 0 美元。'
    if(!input.ok)return {items:[executions,distributionsBuyback(receipt),input.form],judgment:input.judgment,
      formula:cash,result:input.message||'原有 100 股。假设这份回单已在上一年末执行完，把退出的股数减去，填整数。'}
    const graph=distributionsBuyback({...receipt,after:r.outside,ownership:r.ownership,eps:r.eps,profit:r.profit})
    /** @type {HTMLElement[]} */
    const items=[executions,graph]
    if(s.midYear)return {items:[...items,action('whole','回到上年末买完',()=>change({midYear:false}))],
      formula:'年末还剩 '+r.outside+' 股。你没卖，个人现金增加 0 美元。',
      result:'还缺各段股数维持了多久。先按每段时间长短算出平均在外股数，再用利润除。期中有变动，不能直接用年末股数当分母。'}
    items.push(switches('只改下一年利润',[360,240],s.profit,profit=>change({profit}),n=>'利润 '+usd(n)))
    if(s.bought)items.push(action('mid','年中才买完',()=>change({midYear:true})))
    items.push(more('公司与个人的现金',cash+' 公司原有 150 美元。'+fixed))
    const diff=r.eps-3.6
    return {items,judgment:s.profit===360?input.judgment:undefined,
      formula:'全年 '+r.outside+' 股，4 ÷ '+r.outside+(s.bought===10?' ≈ ':' ＝ ')+pct(r.ownership)+'。每股收益＝'+r.profit+' ÷ '+r.outside+' ＝ '+eps(r.eps)+'。',
      result:'公司花了 '+usd(r.paid)+'。与不回购、利润 360 美元时的每股 3.60 美元比，'+(diff?'每股'+(diff<0?'低':'高')+' '+eps(Math.abs(diff)):'每股相同')+'。'}
  },s=>s.submitted&&s.bought>=0&&readAmount(s.values[0]??'')===100-s.bought)

/** @type {import('./story.js').Lab} */
const issuance=(state,save)=>experiment(state,save,
  {...emptyEntry(),path:-1,profit:360,match:false},distributionsGaps[6],(s,change)=>{
    const cards=switches('发放记录',[0,1,2],s.path,path=>{
      if(s.path!==path)change({...emptyEntry(),path,profit:360,match:false})
    },n=>issues[n].label)
    const before={before:80,personal:4}
    if(s.path<0)return {items:[distributionsIssue(before),cards],result:'每次都从 80 股开始。变动都在年初前完成，全年利润已计入各项费用。'}
    if(s.match){
      const r=issue(1)
      return {items:[distributionsIssue({before:100,personal:4,after:r.outside,ownership:r.ownership,
        readings:[{label:'实际买回',value:'20 股'},{label:'给员工新发',value:'20 股'}]}),
        action('back','回发放记录',()=>change({match:false}))],
        formula:'100 − 20 ＋ 20 ＝ '+r.outside+' 股。',result:'两笔抵消。比最初净增加 '+r.change+' 股。你仍有 4 股，占 '+pct(r.ownership)+'。'}
    }
    const r=issue(s.path,s.profit)
    const field=labEntry(state,save,s,change,'stake',[amount('你的占比','%',digits(r.ownership),'填百分号前的数，最后四舍五入到两位。','用你自己的 4 股除以实际在外的 '+r.outside+' 股，再乘 100。')])
    const chart=distributionsIssue({...before,issued:r.issued,pending:r.pending||null,after:r.outside,
      ownership:field.ok?r.ownership:null,profit:field.ok?s.profit:null,eps:field.ok?r.eps:null})
    if(!field.ok)return {items:[cards,chart,field.form],judgment:field.judgment,
      formula:'你的占比＝4 ÷ '+r.outside+' × 100%。填百分号前的数，最后四舍五入到两位。',
      result:field.message||(s.path===0?'只承诺，尚未发行。':'只加入已实际新发的 '+r.issued+' 股。')+'你手里的股数没变。'}
    /** @type {HTMLElement[]} */
    const items=[cards,chart]
    if(s.path===2)items.push(note('新投入的钱使利润变了吗？只换全年利润。'),
      switches('只改全年利润',[360,600],s.profit,profit=>change({profit}),usd))
    items.push(action('match','拿买回和员工新发两张回单相抵',()=>change({match:true})))
    return {items,judgment:s.profit===360?field.judgment:undefined,
      formula:'年初前变动，全年 '+r.outside+' 股。'+s.profit+' ÷ '+r.outside+' ＝ '+eps(r.eps)+'。',
      result:'你仍有 4 股，占 '+pct(r.ownership)+'。按这份利润，每股 '+eps(r.eps)+'。'+(s.profit===600?'利润变了，股数和占比都没变。':'')}
  },s=>s.path>=0&&s.submitted&&readAmount(s.values[0]??'')===digits(issue(s.path).ownership))

/** @type {Record<number,import('./story.js').Lab>} */
export const distributionsLab={1:dates,2:taxes,3:splitStock,4:spinOff,5:purchases,6:issuance}
