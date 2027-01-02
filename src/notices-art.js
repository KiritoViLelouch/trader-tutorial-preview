import {el} from './dom.js'
import {whole,money} from './numbers.js'
import {amount,readAmount} from './tasks.js'
import {numericInput} from './widgets.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {more} from './chart-tools.js'
import {confirmTrade} from './dialog.js'
import {revisit} from './revisit.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {noticesGaps} from './notices.js'
import {noticesTrading,noticesWarning,noticesCalendar,noticesShares,noticesReduction,noticesGoodwill} from './notices-visuals.js'
import {saleOn,revenueTest,prefixFor,consecutive,prior,outcomes,sharesAfter,recordShares,releasedShares,fraction,reduction,goodwill,writtenDown,profitRange} from './notices-figures.js'

const read=(label,value,mark=false)=>({label,value,mark})
const yuan=n=>money(n)+' 元'
const wan=n=>whole(n)+' 万元'
const lots=n=>whole(n)+' 万股'
const note=t=>el('p','note',t)
const integer=(title,unit,n,why)=>amount(title,unit,n,'填整数。',why)

/** @type {import('./story.js').Lab} */
const trading=(state,save)=>experiment(state,save,{day:0,path:0,tryNow:false},noticesGaps[1],(s,change)=>{
  const {day,path}=s
  const sale=saleOn(day,path)
  /** @type {import('./notices-visuals.js').Day[]} */
  const days=[{label:'周一收盘',value:'10.00 元',state:'known'}]
  if (day>=1) days.push({label:'周二全天',state:'skipped'})
  if (day>=2) days.push({label:'周三',value:day===3&&sale.price?yuan(sale.price):'还没有报价',state:path===2?'skipped':day===2?'pending':'current'})
  const notice=day===0?undefined:day===1?{title:'周一收市后 · 模拟公告',rows:[read('从什么时候开始停牌','周二开市',true)]}:
    {title:'周二晚 · 模拟公告',rows:[read('交易状态',sale.notice,true)]}
  const sold=!!sale.sold
  const receipt=day===0?undefined:[read('手里还有',sale.held+' 股'),read('已成交',sale.sold+' 股'),
    read('成交价',sold?yuan(sale.price):day===2&&path!==2?'未知':'无')]
  /** @type {HTMLElement[]} */
  const items=[noticesTrading({days,notice,receipt})]
  if (day===0) {
    items.push(action('notice','翻开周一收市后的公告',()=>change({day:1}),true))
    return {items,result:'10 元是周一的收盘价。先翻开周一收市后的公告，看看周二能不能卖。'}
  }
  if (day===1&&!s.tryNow) {
    items.push(action('need','周二要用这笔钱',()=>change({tryNow:true}),true))
    return {items,result:'周二一开市就停牌。点「周二要用这笔钱」，试试这一天能不能靠卖股票拿到钱。'}
  }
  if (day===1) {
    items.push(action('evening','打开周二晚的公告',()=>change({day:2,path:0}),true))
    return {items,result:'周二没能卖出股票，收到 0 元，100 股还在手里。因为全天停牌，没有成交价。打开周二晚的公告，看看明天能不能卖。'}
  }
  const trySale=path=>{
    const price=saleOn(3,path).price
    confirmTrade({side:'sell',name:'原股',price,quantity:100,description:'周三恢复交易。假设有人愿意按这个价买下全部 100 股，先不算费用。'},
      ()=>change({day:3,path}))
  }
  items.push(row(action('bid1','周三有人出 9.60 元',()=>trySale(0)),action('bid2','周三有人出 10.40 元',()=>trySale(1))))
  items.push(row(action('halt','换一份公告，看看继续停牌会怎样',()=>change({day:3,path:2})),action('back','回到周二中午再试',()=>change({day:1,path:0}))))
  return {items,formula:sold?'100 × '+money(sale.price)+' ＝ '+yuan(sale.cash)+'。忽略费用。':'只用实际成交的股数与价格。',
    result:day===2?'周三开市后可以再试着卖。周二晚上还不知道能卖多少钱，选一个周三的出价试试。':sold?'周三卖掉了 100 股，收到了 '+yuan(sale.cash)+'。':'周三还是没卖掉，100 股还在手里，收到 0 元。周二晚上的公告说，周三继续停牌。'}
},s=>s.day>=2)

const lines=['利润总额','净利润','扣非净利润']
const reportCases=[
  {label:'扣 1,200 万元',last:-20,deduct:1200},
  {label:'扣 1,000 万元',last:-20,deduct:1000},
  {label:'第三行改为零',last:0,deduct:1200},
  {label:'要是还没看到审计报告呢？',last:-20,deduct:1200}
]
function extraReports(page,change) {
  const check=el('div')
  check.append(switches('再看看别的情况',[0,1,2],page,i=>change({page:i===page?-1:i}),
    i=>['再看看净资产','再看看审计意见','再看下一年'][i]))
  if (page===0) check.append(noticesWarning({document:{title:'另一份年报 · 模拟',rows:[read('经审计期末净资产','为负',true)]}}),
    note('这一项也要单独查退市风险警示，不能因为收入足够就划掉。'))
  if (page===1) check.append(noticesWarning({document:{title:'第三份年报 · 模拟',rows:[read('财务报告审计意见','否定意见',true)]}}),
    note('否定意见，审计师发现严重且影响广泛的错误。若换成无法表示意见，是审计师无法给出意见，例如关键证据拿不到，影响可能既大又广。两种都要单查退市风险警示。见资料来源的审计准则。'))
  if (page===2) check.append(note('沪市主板公司首次因这类财务指标被警示，先看实施日。下一年仍触及指标，就要查终止上市程序。即使数字好转，也要翻两份审计报告。先看财报审计。保留意见、否定意见和无法表示意见都会影响撤销警示。哪怕只是保留意见，公司也可能进入终止上市程序。再看内控审计，它查的是公司内部的把关办法。如果审计师给出否定意见、无法表示意见，或公司没按规定披露内控审计报告，通常也不能撤销警示。破产重整等情形另查，最后看交易所决定。'),
    note('自 2026-07-06 起，沪市主板风险警示股票常规涨跌幅限制为 10%。'),
    revisit({id:'A4',part:1,label:'回去看涨跌幅限制'},'第 18 章第 2 节'))
  return check
}

/** @type {import('./story.js').Lab} */
const warning=(state,save)=>experiment(state,save,{step:0,min:-1,scenario:0,page:-1,document:false,...emptyEntry()},noticesGaps[2],(s,change)=>{
  if (s.step<2) {
    const issued=s.step===1
    const items=[noticesWarning({document:{title:'模拟公告 · 只涉及这一项',rows:[read('主要银行账户','被冻结',true),
      ...(issued?[read('今天起','实施其他风险警示')]:[])]},symbol:issued?{name:'示例甲',prefix:prefixFor(true,false)}:undefined}),
      action('file',issued?'换家公司，看最近一年的审计结果':'翻开实施公告',()=>change({step:s.step+1}),true)]
    return {items,result:issued?'这家公司只受到了其他风险警示，名字前面加了 ST。再换一家公司，先看看它的审计结果。':'先看冻结的是哪一个账户。再看有没有实施公告。'}
  }
  const {deduct,last}=reportCases[s.scenario]
  const profits=[180,100,last]
  const audited=s.scenario!==3
  const {lowest,net,meets}=revenueTest(profits,31000,deduct,audited)
  const rows=lines.map((name,i)=>read(name,wan(profits[i]),s.min===i))
  const controls=switches('一次只换一个条件',[0,1,2,3],s.scenario,scenario=>change({scenario,page:-1,document:false,...emptyEntry()}),i=>reportCases[i].label)
  if (!audited) return {items:[noticesWarning({document:{title:'只有业绩预告',rows:[read('审计页','未见')]}}),controls],
    result:'只有业绩预告，还不能改名字。预告只是估计，得等会计师审过年报才知道。先换回有审计结果的例子。'}
  if (s.step===2) {
    const chosen=s.min>=0
    /** @type {HTMLElement[]} */
    const items=[noticesWarning({rows}),note('审计，是会计师检查报表并发表意见。利润总额看所得税前的利润。扣非净利润是从净利润里剔除不常发生的特殊损益后的数。'),
      switches('最低的一行',[0,1,2],s.min,min=>change.answer({min}),i=>lines[i])]
    if (s.min===2) items.push(action('income','再看收入',()=>change({step:3}),true))
    return {items,judgment:chosen?judged(s.min===2,'最低的找到了。','这行还不是最低。','最低的一行'+s.min):undefined,
      result:s.min===2?'最低的是 −20 万元，确实亏了钱。点「再看收入」，查第二个条件。':'负数比正数小。再比一下这家公司的三行利润，点数最小的那一行。'}
  }
  const paid=labEntry(state,save,s,change,'income',[integer('扣完以后还剩的收入','万元',net,'从营业收入里扣掉说明指定的部分，只扣一次。')])
  const details=[read('利润最低值',wan(lowest),true),read('营业收入','31,000 万元'),read('说明里要求扣掉的收入',wan(deduct))]
  const announce=s.document&&meets
  const panel=noticesWarning({rows:details,conditions:paid.ok?[read('扣完以后',wan(net)),read('这一项',meets?'到了要警示的线':'没到要警示的线')]:undefined,
    document:announce?{title:'实施公告 · 模拟',rows:[read('今天起','实施退市风险警示')]}:undefined,
    symbol:announce?{name:'示例乙',prefix:prefixFor(false,true)}:undefined})
  /** @type {HTMLElement[]} */
  const items=[panel]
  if (!paid.ok) {
    items.push(note('扣掉与主业无关和没有实际商业内容的收入，两类不重复。扣完以后还剩的收入要低于 3 亿元，也就是 30,000 万元。'),paid.form)
    return {items,judgment:paid.judgment,formula:'扣完以后还剩的收入＝营业收入 − 说明里要求扣掉的收入。按万元填整数。',result:paid.message||'这里查的是一条规则，两个条件要同时满足才算。'}
  }
  if (meets&&!announce) items.push(action('implement','看实施公告',()=>change({document:true}),true))
  items.push(controls,extraReports(s.page,change))
  const reason=meets?'两个条件都满足了。':lowest===0?'最低的利润是零，没有亏钱。':'扣完以后收入正好是 3 亿元，没有低于 3 亿元。'
  return {items,judgment:paid.judgment,formula:'31,000 − '+whole(deduct)+' ＝ '+wan(net)+'。',
    result:'只查这一项，'+reason+(announce?'公告说从今天起实施退市风险警示，所以名字前面加了 *ST。':'简称还要看实施公告。')}
},s=>s.step===3&&s.submitted&&Number(s.values[0]?.replaceAll(',',''))===31000-reportCases[s.scenario].deduct)

/** @param {{index:number,closing?:number}} sample */
function shownCloses(sample) {
  return outcomes[sample.index]?.quotes??(sample.index===5?[sample.closing]:[])
}

/** @type {import('./story.js').Lab} */
const calendar=(state,save)=>experiment(state,save,{counted:false,page:-1,index:-1,method:0,period:false,
  editPrice:false,draftPrice:'',closing:0,priceError:'',...emptyEntry()},
  noticesGaps[3],(s,change)=>{
    if (s.method) {
      const closing=s.method===1?2.49:2.50
      const count=consecutive([...Array(19).fill(2.49),closing],2)
      const items=[noticesCalendar({stack:'前 19 个交易日都收 2.49 元',latest:[{label:'第 20 天',value:yuan(closing),state:'current'}],
        caption:'现在单独算市值，总共有 2 亿股',count:'市值连续 '+count.valueCount+' 天'}),
        switches('换一个最后一天的收盘价',[1,2],s.method,method=>change({method}),n=>n===1?'收 2.49 元':'收 2.50 元'),
        action('price','回去数股价低于 1 元的天数',()=>change({method:0}))]
      return {items,formula:money(closing)+' × 2 ＝ '+money(count.value)+' 亿元。',
        result:count.valueCount===20?'连续 20 个交易日，收盘时总市值都低于 5 亿元。这样就符合了市值这条规则。':'第 20 天正好是 5 亿元，所以连续天数回到零。看市值和看股价，天数要分开算。'}
    }
    const page=s.page
    const history=page<0?[]:prior.slice(page*9,page*9+9).map((value,i)=>({label:'第 '+(page*9+i+1)+' 天',value:yuan(value)}))
    const closes=shownCloses(s)
    const last=closes.length>0
    const data=consecutive([...prior,...closes],8)
    const answer=labEntry(state,save,s,change,'days',[integer('现在连续','天',data.priceCount,'只看收盘价。正好 1 元就得从头数，全天停牌的日子跳过去。')])
    /** @type {import('./notices-visuals.js').Day[]} */
    const latest=[{label:'第 19 天',value:s.counted?'0.99 元':null,state:s.counted?'current':'pending'}]
    if (s.counted&&!last) latest.push({label:'今天收盘',state:'pending'})
    for (const [i,price] of closes.entries()) latest.push({label:i?'复牌日':'今天',value:price==null?null:yuan(price),
      state:price==null?'skipped':price>=1?'break':'known'})
    const count=answer.ok?data.priceCount:s.counted?19:18
    const head=answer.ok?'现在':'已确认'
    const panel=noticesCalendar({stack:'前 18 天 · 每天 0.99 元',history,latest,count:head+' '+count+' 天',
      caption:!s.counted?'计数前一天收盘 1.02 元':!last?'盘中 1.01 元，还要等收盘':undefined})
    /** @type {HTMLElement[]} */
    const items=[panel,switches('逐日查',[0,1],page,p=>change({page:p===page?-1:p}),i=>i?'第 10 至 18 天':'第 1 至 9 天')]
    if (!s.counted) {
      items.push(action('count','数第 19 天',()=>change({counted:true}),true))
      return {items,result:'前 18 个交易日的收盘价都低于 1 元。点「数第 19 天」，看看这一天还算不算。'}
    }
    const select=index=>change({index,period:false,editPrice:false,priceError:'',...emptyEntry()})
    items.push(switches('换今天的记录',[0,1,2,3],s.index,select,i=>outcomes[i].label))
    if (s.editPrice) {
      const form=el('form','lab-entry')
      const {node,input}=numericInput('第 20 天的收盘价','元','notices-close')
      input.dataset.focus='notices-close'
      input.value=s.draftPrice
      input.oninput=()=>{
        state.sample={...s,draftPrice:input.value,priceError:''}
        save()
      }
      const submit=el('button','button-secondary','用这个收盘价')
      submit.type='submit'
      form.append(node,submit)
      form.onsubmit=event=>{
        event.preventDefault()
        const closing=readAmount(input.value)
        const cents=Math.round(closing*100)
        if (!Number.isSafeInteger(cents)||cents<1||Math.abs(closing*100-cents)>1e-8) {
          change({priceError:'收盘价须大于 0，最多两位小数。'},'notices-close')
          return
        }
        change({index:5,closing:cents/100,editPrice:false,period:false,priceError:'',...emptyEntry()},'days-0')
      }
      items.push(form)
      return {items,result:s.priceError||'填第 20 个交易日的收盘价，再数连续多少天。'}
    }
    items.push(action('edit-price','自己填收盘价',()=>change({editPrice:true},'notices-close')))
    if (!last) return {items,result:'第 19 天收在 0.99 元，已经连续 19 天低于 1 元。今天还没收盘，先选一种今天的情况。'}
    if (!answer.ok) return {items:[...items,answer.form],judgment:answer.judgment,
      formula:'低于 1 元加一天，否则从零开始。全天停牌跳过。填整数天。',result:answer.message||'从已经确认的 19 天往后数。'}
    if (s.index===3) items.push(action('next','下个交易日收盘 0.98 元',()=>select(4),true))
    if (data.priceCount===20) {
      items.push(action('period','还有整理期吗',()=>change({period:!s.period})))
      if (s.period) items.push(noticesWarning({rows:[read('以为还能卖','另留 15 个交易日'),read('按这项规则','没有这 15 天',true)]}))
    }
    items.push(action('value','再看看市值怎么算',()=>change({method:1})))
    const next=data.priceCount===20?'从下个交易日开始停牌。接下来还有事先告知、申辩等步骤，最后看交易所怎么决定。':
      s.index===3?'今天全天停牌，没有新的收盘价，天数先不变。等下个交易日再数。':'收盘价到了 1 元或更高，原来连续的天数就要从头数。'
    const extra=s.period?'整理期是部分股票被决定终止上市后、摘牌前还能交易的一段日子。交易类强制退市不进整理期。':''
    return {items,judgment:answer.judgment,result:'截至'+(s.index===4?'复牌日':'今天')+'，股价这一项连续 '+data.priceCount+' 天。'+next+extra,
      formula:s.index===4?'这家公司一共有 8 亿股。市值是每股收盘价乘总股数，0.98 元 × 8 亿股 ＝ 7.84 亿元。':'这里只检查了股价。光靠天数，不能说这只股票已经摘牌。'}
  },s=>s.index>=0&&s.submitted&&s.values[0]?.trim()!==''&&Number(s.values[0])===consecutive([...prior,...shownCloses(s)],8).priceCount)

/** @type {import('./story.js').Lab} */
const shares=(state,save)=>experiment(state,save,{mode:0,page:0,proof:-1,...emptyEntry()},noticesGaps[4],(s,change)=>{
  if (s.page) {
    const {before,after}=recordShares
    const fields=[]
    if (s.page>=2) fields.push(read('公告落款','2026-04-03'))
    if (s.page>=3) fields.push(read('第六部分 · 上市流通日','2026-04-10'))
    const answer=labEntry(state,save,s,change,'capital',[integer('变动后合计','股',after.total,'将变动后的两行相加，不要再加上市流通的股数。')])
    if (s.page>=4) fields.push(read('受限股',whole(before.limited)+' − '+whole(releasedShares)+' ＝ '+whole(after.limited)+' 股'),
      read('无限售条件',whole(before.free)+' ＋ '+whole(releasedShares)+' ＝ '+whole(after.free)+' 股'))
    if (answer.ok) fields.push(read('变动前后合计',whole(before.total)+' 股',true))
    /** @type {HTMLElement[]} */
    const items=[noticesShares({mode:'record',record:{title:'柏诚股份 2026-006 · 公告第 6 页',fields}}),
      action('sim','回到模拟数据，重新试试解禁',()=>change({page:0,mode:1,proof:-1,...emptyEntry()}))]
    if (s.page<4) {
      items.push(action('open',['','找公告落款的日期','看第六部分的上市流通日','打开第七部分'][s.page],()=>change({page:s.page+1}),true))
      return {items,result:'这里练习读一份真实公告。'+['','先找文件上的日期。','公告落款的日期和上市流通日要分开找。','下一步打开第七部分，看看有多少股从一行换到了另一行。'][s.page]}
    }
    if (!answer.ok) return {items:[...items,answer.form],judgment:answer.judgment,formula:'合计＝变动后的有限售和无限售两行相加。填整数股。',
      result:answer.message||'照第七部分核对，注意单位已经是股。'}
    items.push(note('能凭这张表确认已经卖出几股吗？'),
      switches('能否确定',[0,1],s.proof,proof=>change.answer({proof}),i=>i?'不能确定':'能确定'))
    return {items,judgment:s.proof<0?answer.judgment:judged(s.proof===1,'还不能确定。','表里没有成交结果。','能否确定'+s.proof),
      result:whole(releasedShares)+' 股解除了限制，转到另一行。前后的总股数没变。'+(s.proof<0?'':'上市流通日只说明哪天开始允许买卖，不能证明真的卖掉了。')}
  }
  const issue=s.mode===2
  const {before,after}=sharesAfter(2000,8000,500,issue?'issue':'unlock')
  const count=s.mode?after.total:before.total
  const ratio=money(fraction(100,count)*100,6)+'%'
  /** @type {HTMLElement[]} */
  const items=[noticesShares({mode:'simulation',simulation:{before,after:s.mode?after:undefined,moved:s.mode?500:0,
    kind:s.mode?issue?'issue':'unlock':undefined,details:[read('你一直持有','100 股'),read('占总数约',ratio)]}}),
    switches('每次只换一种情况',[0,1,2],s.mode,mode=>change({mode}),i=>['原来','解禁 500 万股','公司另外发行 500 万股'][i])]
  if (s.mode) items.push(action('record','翻开一份真实的解禁公告',()=>change({page:1}),true))
  return {items,formula:'100 股 ÷ '+whole(count*10000)+' 股 × 100%，保留六位小数。',
    result:issue?'另发的新股全部受限。你没认购，总数增到 10,500 万股，原来的比例变小。':
      s.mode?'500 万股从有限制变成了没有这项限制。总股数还是 10,000 万股，你的 100 股占的比例不变。':'限制转让的 2,000 万股也在 10,000 万股里。'}
},s=>s.mode>0)

const documents=['解禁公告','减持计划','结果公告']
const amounts=[0,30,80]
function sellerScope() {
  return more('为什么控股股东还要多查一页？',
    '能控制公司的人，还要查其他条件。办法第十条看控股股东和实际控制人，涉及分红和最近 20 个交易日中，调整后收盘价有无一天低于规定的每股净资产。第十一条查这 20 个交易日中有没有一天低于首次公开发行价，要核对首次发行时的身份，以及有没有通过协议等安排一起扩大表决权的人，也叫一致行动人。两项都要核实已披露计划等例外。不能靠一行现价判定能卖。')
}

/** @type {import('./story.js').Lab} */
const reductionLab=(state,save)=>{
  const explanation=el('div','')
  explanation.append(
    note('解禁公告说哪些股票解除了转让限制，减持计划说打算卖多少，结果公告才说实际卖了多少。'),
    note('持股达到 5% 的股东和实际控制人，都属于这里说的大股东。题中无其他限制、合并对象或同段其他减持。'),
    note('集中竞价是日常撮合，大宗交易是大额买卖的专门方式。两种计划都要在首次卖出前 15 个交易日报告并披露。'))
  const documentsNote=more('为什么分三份文件？',explanation)
  return experiment(state,save,
  {stage:0,chosen:-1,known:false,block:false,result:-1,unsure:false,...emptyEntry()},noticesGaps[5],(s,change)=>{
    const sold=amounts[s.result]??null
    const details=reduction(10000,800,s.block,s.known,sold)
    const steps=s.known?[{label:'先披露',value:'减持计划'},{label:'间隔',value:'15 个交易日'},{label:'再看',value:'计划第一次卖出的日子'}]:documents.slice(0,s.stage).map((label,i)=>({label:'第 '+(i+1)+' 份',value:label}))
    const holdings=s.stage?[read('股东原有','800 万股',true),read('占公司','8%')]:[]
    const show=s.stage>=2&&!s.block&&s.known
    const result=labEntry(state,save,s,change,'holder',[integer('实际还剩多少股','万股',details.left,'用原来的股数减去实际卖掉的股数。别减去计划里最多能卖的股数。')])
    const panel=noticesReduction({steps,holdings,
      source:s.known?'这位股东单独持股，不控制公司。首次公开发行前取得的旧股已解禁。':undefined,
      plan:show?[read('最多','80 万股')]:undefined,
      actual:show?[read('已卖',sold==null?'未知':lots(sold)),...(result.ok?[read('余下',lots(details.left),true)]:[])]:undefined,
      limit:s.known?[read('三个月内'+(s.block?'大宗':'竞价')+'比例上限',lots(details.limit))]:undefined})
    /** @type {HTMLElement[]} */
    const items=[panel]
    if (s.stage<3) {
      items.push(note('这一例先解除转让限制，再披露打算，最后公布结果。请依次放好三份文件。'),
        switches('下一份',[1,2,0].filter(i=>i>=s.stage),s.chosen,choice=>{
          const right=choice===s.stage
          change.answer({stage:s.stage+Number(right),chosen:choice})
        },i=>documents[i]))
      const previous=s.chosen>=0
      const ok=s.chosen===s.stage-1
      return {items,judgment:previous?judged(ok,'这份放对了。','再看看日期。'):undefined,
        result:ok&&previous?(s.stage===1?'先记下他原有的 800 万股。':'计划只写了最多想卖多少，实际卖了多少还不知道。'):'三份文件说的是三件事，只有最后一份能告诉你到底卖了多少。'}
    }
    if (!s.known) {
      items.push(row(action('source','这些股票是怎么拿到的',()=>change({known:true,unsure:false})),
        action('unknown','只知道名字和持股数',()=>change({unsure:true}))))
      return {items,judgment:s.chosen===2&&!s.unsure?judged(true,'顺序对了。',''):undefined,
        result:s.unsure?'还不知道这些股票是怎么拿到的。通过集中竞价买来的股票等有例外，先不能按这个上限算。':'排好文件才开始读。先核对这批股的来源。'}
    }
    items.push(switches('换一种卖法',[0,1],Number(s.block),i=>change({block:!!i,result:-1,...emptyEntry()}),i=>i?'大宗交易':'集中竞价'),
      action('missing','只知道名字和持股数',()=>change({known:false,unsure:true,result:-1,...emptyEntry()})))
    if (!s.block) {
      items.push(switches('换一个结果看看',[0,1,2],s.result,result=>change({result,...emptyEntry()}),i=>['到期没卖','卖了 30 万股','按计划卖完'][i]))
      if (sold!=null&&!result.ok) items.push(result.form)
    }
    items.push(documentsNote,sellerScope())
    const formula='三个月内单看比例，10,000 × '+(s.block?2:1)+'% ＝ '+lots(details.limit)+'。'
    if (s.block) return {items,formula,result:'只查大宗交易的数量限制。原计划与结果先收起。'}
    if (sold==null) return {items,formula,result:'计划最多 80 万股，第一笔拟卖出前要隔 15 个交易日。结果还不知道。'}
    return {items,judgment:result.judgment,formula:formula+'还剩的股数＝原来持有的股数 − 实际卖出的股数。用万股作单位，填整数。',
      result:result.message||(result.ok?'截至结果公告，还剩 '+lots(details.left)+'，公司仍有 10,000 万股。':'看结果公告，只扣实际卖出的股数。')}
  },s=>s.known&&(s.block||s.result>=0&&s.submitted&&Number(s.values[0])===800-amounts[s.result]))
}

const forecasts=[{label:'业绩预告',low:250,high:350},{label:'更正公告',low:100,high:150}]
const timing=()=>more('预告在什么时候？','预计年度亏损、扭亏为盈、盈利且净利润同比升降达到 50% 等，应在会计年度结束后 1 个月内预告。半年报预计出现这三类，期限为半年度结束后 15 日内。第三类有小基数例外，上一年度或上年半年的每股收益绝对值分别不超过 0.05 元、0.03 元时，对应期间可以豁免这一项。预告有重大差异应及时更正。')

/** @type {import('./story.js').Lab} */
const goodwillLab=(state,save)=>experiment(state,save,
  {step:0,year:-1,edge:-1,rumor:false,...emptyEntry()},noticesGaps[6],(s,change)=>{
    const previous=[read('去年已经付清','1,000 万元',true)]
    const old=goodwill(1000,600)
    if (s.step) previous.push(read('可辨认净资产','600 万元'),read('商誉',wan(old)))
    if (!s.step) return {items:[noticesGoodwill({previous}),note('刚才用 300 万元解释什么叫减值。下面换一份收购记录，先看公司估计要减多少，再看年报最后写了多少。买下整家店以前，两家公司不受同一方控制。'),
      action('separate','看看去年付的钱分成哪两部分',()=>change({step:1}),true)],result:'先查去年的付款凭证，再看今年记了什么。'}
    if (s.step===1) return {items:[noticesGoodwill({previous}),action('forecast','翻到今年的预告',()=>change({step:2}),true)],
      formula:'1,000 − 600 ＝ 400 万元。',result:'600 万元是购买日能逐项认出的净资产的合理价值，叫公允价值。剩下的 400 万元是这次的商誉。'}
    const report=forecasts[s.step-2]
    const actual=writtenDown(200,120,old)
    const current=[read('这次新增付款','0 元'),read('减值前利润','200 万元')]
    const tested=report?profitRange(200,report.low,report.high):null
    const range=tested?[tested.low,tested.high]:[]
    const task=labEntry(state,save,s,change,'forecast',range.map((value,i)=>({...integer(i?'利润最高是多少':'利润最低是多少','万元',value,
      '减得越多，利润越低。从 200 万元分别减去两个数。'),signed:true})))
    if (s.rumor) current.push(read('只听到传闻','还没看到公告',true))
    else if (report) {
      current.push(read('预计减值',report.low+' 至 '+wan(report.high)))
      if (s.edge>=0) current.push(read('这次假设减值',wan(s.edge?report.high:report.low),true))
      if (task.ok) current.push(read('预计利润',whole(tested.low)+' 至 '+wan(tested.high),true))
    } else current.push(read('年报确认的减值','120 万元'),read('利润',wan(actual.profit),true),read('还剩多少商誉',wan(actual.balance)))
    const title=s.rumor?'今年还没看到正式公告':'今年 · '+(report?.label??'经审计年报')
    /** @type {HTMLElement[]} */
    const items=[noticesGoodwill({previous,current,thisTitle:title}),row(action('rumor',s.rumor?'回去看正式公告':'只有传闻',()=>change({rumor:!s.rumor,year:-1}))),timing()]
    if (s.rumor) return {items,result:'还没有正式公告，不能把传闻当成业绩预告。点「回去看正式公告」，再算利润。'}
    const assumption='公司把一起挣钱的资产合起来看，估计能收回多少钱。维修店是其中一部分。比账上少的部分就是减值。公告没列出每样东西，直接用它给的减值金额算利润，先不算税和其他变化。'
    if (report) {
      items.push(note((s.step===2?'业绩预告是正式报告前的估计。':'公司改了之前的估计，现在要看更正公告。')+assumption),
        switches('选一个预计减值的金额',[0,1],s.edge,edge=>change({edge}),i=>i?'预计减值较多':'预计减值较少'))
      if (s.edge>=0&&!task.ok) items.push(task.form)
      if (task.ok) items.push(action('report',s.step===2?'打开更正公告':'打开审计后的年报',()=>change({step:s.step+1,edge:-1,...emptyEntry()}),true))
      return {items,judgment:task.judgment,formula:'利润＝200 − 减值。第一格填最低利润，第二格填最高利润。都填整数万元，亏损填负数。',
        result:task.message||(task.ok?report.label+'，利润约 '+whole(tested.low)+' 至 '+wan(tested.high)+'。去年付的钱不动。':
          s.edge<0?'选一个预计的减值金额。想一想，扣得更多，利润会更高还是更低？':'从 200 万元里扣掉你选的 '+wan(s.edge?report.high:report.low)+'。再用另一个金额算一遍，把两个结果从小到大填好。')}
    }
    items.push(note('1,000 万元的付款凭证放在哪一页？'),switches('付款年份',[0,1],s.year,year=>change.answer({year}),i=>i?'今年':'去年'))
    return {items,judgment:s.year>=0?judged(!s.year,'日期对上了。','今年记的是减值，买店的钱去年就付了。请点「去年」。','付款年份'+s.year):undefined,
      formula:'200 − 120 ＝ 80 万元。400 − 120 ＝ 280 万元。',
      result:'年报里最终算出的利润是 80 万元，还剩 280 万元商誉。买店的钱去年就付清了，今年记减值时不用再付钱。'}
  },s=>s.step===4)

/** @type {Record<number,import('./story.js').Lab>} */
export const noticesLab={1:trading,2:warning,3:calendar,4:shares,5:reductionLab,6:goodwillLab}
