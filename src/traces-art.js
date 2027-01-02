import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,adjusters,experiment,judged,switches} from './experiment.js'
import {more} from './chart-tools.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {amount,feedback} from './tasks.js'
import {tracesGaps} from './traces.js'
import {accountDays,checkDocument,chipModel,traceBars,traceBucket,traceClaims} from './traces-math.js'
import {traceAccounts,traceChart,traceCheck,traceChips,traceFacts} from './traces-visuals.js'

const bids=/** @type {const} */ (['看得见的','猜出来的','缺原件'])
const claimLabels=['查得到的','猜的','没有原来的文件，查不到']
const fact=(label,value,featured=false)=>({label,value,featured})
const note=text=>el('p','note',text)
const shares=n=>whole(n)+' 股'
const choices=[0,1,2]

function claimEvidence(index,notice) {
  if (index===0) return {label:'两个月底，用同一种办法数有多少户持有股票',fields:[
    fact('上上个月底','1,000 户'),fact('上个月底','800 户',true),fact('发布时间','今天')
  ],say:'上个月底有 800 户，比上上个月底的 1,000 户少了 200 户，少了两成。公司今天才公布这两个数。'}
  if (index===1) return {label:'两天的收盘记录',fields:[fact('昨天收盘','20 元'),fact('今天收盘','19 元',true)],
    say:'今天收盘比昨天低了 1 元。只看价格，看不出谁想做什么。'}
  if (index===2) return {label:'当天的成交记录',fields:[fact('今天成交','600 股',true)],
    say:'今天成交 600 股。成交记录没有给买卖双方的身份。'}
  if (index===3&&notice) return {label:'模拟公告原句',fields:[fact('公告说','该订单已取消',true)],
    say:'查得到的是公告里说了什么。'}
  return {label:'这次没有公告可以查',fields:[fact('能核对什么','还没看到原来的公告',true)],say:index===3?
    '没有原来的公告，没法核实订单有没有取消。':'有人可能是这么想的，也可能有别的原因。这些记录没说是谁，更没说他为什么这样做。'}
}

/** @type {import('./story.js').Lab} */
function splitClaims(state,save) {
  const initial={claim:0,proof:false,notice:true,answers:/** @type {number[]} */ ([-1,-1,-1,-1,-1,-1])}
  return experiment(state,save,initial,tracesGaps[1],(s,change)=>{
    const claim=s.claim
    const answer=s.answers[claim]
    const evidence=claimEvidence(claim,s.notice)
    const active=traceBucket(claim,s.notice)
    const checked=answer>=0
    const right=checked&&bids[answer]===active
    const all=s.answers.every((pick,i)=>bids[pick]===traceBucket(i,s.notice))
    const items=[traceFacts(s.proof||checked?{label:evidence.label,fields:evidence.fields}:
      {label:'看看这句话有没有证据',fields:[fact('第 '+(claim+1)+' 句',traceClaims[claim],true)]})]
    if (s.proof||checked) items.push(note('你正在查的是「'+traceClaims[claim]+'」。'))
    if (claim===4) items.push(note('前半句「'+traceClaims[3]+'」已经查过了。现在只看“所以”后面的判断。'))
    items.push(switches('这一句放哪儿',s.notice?[0,1]:choices,answer,i=>change.answer({
      answers:s.answers.map((previous,n)=>n===claim?i:previous)
    }),i=>claimLabels[i]))
    if (!checked) items.push(action('copy',s.proof?'收起原来的记录':'看看原来的记录',()=>change({proof:!s.proof})))
    const turns=[]
    if (claim>0) turns.push(action('previous','前一句',()=>change({claim:claim-1,proof:false})))
    if (claim<5&&right) turns.push(action('next','下一句',()=>change({claim:claim+1,proof:false})))
    if (turns.length) items.push(adjusters('逐句核对',...turns))
    if (all) items.push(action('notice',s.notice?'盖住公告':'揭开公告',()=>{
      const answers=s.answers.map((pick,i)=>i===3?-1:pick)
      change({notice:!s.notice,claim:3,proof:true,answers},'这一句放哪儿0')
    }))
    const tally=all?'分完了。查得到的 '+(s.notice?4:3)+' 条，猜的 2 条。'+(s.notice?'':'还有 1 条找不到原来的文件。'):''
    const wrong=active===bids[0]?'记录里有这个数字或这句话。再选「查得到的」。':
      active===bids[1]?'记录里没说是谁，也没说他为什么这样做。选「猜的」。':'公告被盖住了。选「没有原来的文件，查不到」。'
    const judgment=checked?judged(right,'这句话分对了。',wrong,'这一句放哪儿'+answer):undefined
    return {items,judgment,result:(s.proof||checked?evidence.say:'只看眼前这句话。能从数字或原话里找到依据，就选「查得到的」。')+tally}
  },s=>s.answers.every((pick,i)=>bids[pick]===traceBucket(i,s.notice)))
}

const plans=['一笔买完','分三次买','第三天卖了一些','第三天试卖 500 股']
const balanceTask=(day,value)=>amount('第 '+day+' 天结束时还剩多少股？','股',value,
  '先加上今天买的股数，再减去卖掉的股数。','从今天开始时的股数算起。加上买到的，再减去真的卖掉的。改好再核对。')

/** @type {import('./story.js').Lab} */
function receipts(state,save) {
  const initial={day:1,plan:0,open:false,market:false,done:false,...emptyEntry()}
  return experiment(state,save,initial,tracesGaps[2],(s,change)=>{
    const title='这个账户三天的模拟成交记录'
    const days=accountDays(s.plan).slice(0,s.day)
    const entry=days.at(-1)
    const all=days.reduce((sum,row)=>({buy:sum.buy+row.buy,sell:sum.sell+row.filled}),{buy:0,sell:0})
    const move=(patch,focus='')=>change({...emptyEntry(),...patch},focus)
    if (s.market) return {items:[traceFacts({label:'只看整个市场的成交量',fields:[
      fact('三个交易日合计','3,000 股',true),fact('这个账户还剩几股','查不到')]}),
      action('personal','看这个账户的成交记录',()=>change({market:false},'market'))],
      result:'整个市场三天一共成交了 3,000 股。只看这个数字，看不出这个账户买了几股、卖了几股、还剩几股。'}
    if (!s.open) return {items:[traceAccounts({rows:days,day:s.day,hide:'sell'}),
      action('open','展开卖出一栏',()=>change({open:true},'balance-0'),true)],
      result:'现在只看到一笔买入。先点「展开卖出一栏」，就能看卖了多少股，还能点「分三次买」。'}
    const task=entry.valid?labEntry(state,save,s,change,'balance',[balanceTask(s.day,entry.end)]):null
    const items=[traceAccounts({rows:days,day:s.day,hide:task&&!task.ok?'balance':undefined}),
      switches('这个账户怎么买卖',s.done?[0,1,2,3]:choices,s.plan,plan=>move({plan,day:plan===3?3:1}),i=>plans[i])]
    if (task&&!task.ok) items.push(task.form)
    const turn=[]
    if (s.day>1&&s.plan!==3) turn.push(action('previous','前一天',()=>move({day:s.day-1})))
    if (task?.ok&&s.day<3) turn.push(action('next','翻到第 '+(s.day+1)+' 天',()=>move({day:s.day+1},'balance-0'),true))
    if (turn.length) items.push(adjusters('每天的成交记录',...turn))
    if (task?.ok&&s.day===3) items.push(action('market','收起这个账户的记录，只看全市场',()=>change({market:true,done:true},'personal')))
    const formula='收盘还剩的股数＝开盘前的股数＋今天买到的股数−今天卖掉的股数。今天最多能卖 '+shares(entry.start)+'。'
    const result=!entry.valid?'你想卖 '+shares(entry.sell)+' ，超过了能卖的股数。这张单子无效，不会自动改成只卖 '+shares(entry.start)+'。'+
      '今天已买 '+shares(entry.buy)+'，卖出 '+shares(entry.filled)+'。不再下单就剩 '+shares(entry.end)+'。':
      task.message||(task.ok?'截至第 '+s.day+' 天，这个账户一共买了 '+shares(all.buy)+'，卖了 '+shares(all.sell)+'，剩 '+shares(entry.end)+'。':
        title+'。全市场每天成交 1,000 股。请填这个账户今天收盘还剩多少股。')
    return {items,judgment:task?.judgment,formula,result}
  },s=>{
    if (s.done) return true
    if (s.day!==3||!s.submitted) return false
    const last=accountDays(s.plan)[2]
    return last.valid&&feedback(balanceTask(s.day,last.end),s.values[0]??'').ok
  })
}

const accounts=['同一方有意控制','各人独立决定']
const endings=['接着看股价上涨','接着看股价下跌','只看前三天']

/** @type {import('./story.js').Lab} */
function samePicture(state,save) {
  const initial={story:-1,opened:0,covered:false,answer:-1,tail:-1,selected:2,paths:0}
  /** @type {HTMLElement|undefined} */
  let chart
  let key=''
  return experiment(state,save,initial,tracesGaps[3],(s,change)=>{
    const bars=traceBars(s.tail)
    const nextKey=s.tail+'/'+s.selected
    // 经过在图外。相同时间与选中日复用原节点、读数和坐标。
    if (nextKey!==key) {
      chart=traceChart({bars,selected:s.selected,onPick:selected=>change({selected})})
      key=nextKey
    }
    const items=[chart]
    const tell=story=>change({story,opened:s.opened|(1<<story),
      paths:s.tail<0?s.paths:s.paths|(1<<(story*2+s.tail))})
    const chooseTail=tail=>change({tail,selected:tail<0?2:4,
      paths:tail<0?s.paths:s.paths|(1<<(s.story*2+tail))})
    if (!s.covered||s.answer===2) items.push(switches('这三天为什么这样涨跌',[0,1],s.story,tell,i=>accounts[i]))
    if (s.story>=0&&(!s.covered||s.answer===2)) {
      const copy=s.story===0?'另有证据表明，有人故意控制股价。这个结论要靠图外的证据。':
        '这次是几户人家刚好急用钱。谁买、谁卖，都是各自决定的。'
      items.push(note(copy))
    }
    if (!s.covered&&s.opened===3) items.push(action('cover','盖住这两种原因',()=>change({covered:true},'只看这张图，能知道是哪种原因吗0'),true))
    if (s.covered&&s.answer!==2) {
      items.push(switches('只看这张图，能知道是哪种原因吗',choices,s.answer,answer=>change.answer({answer},answer===2?'后两天的股价怎么走0':''),
        n=>['能看出是第一种','能看出是第二种','只凭图分不出'][n]))
      return {items,judgment:s.answer<0?undefined:judged(false,'','两种原因都能画出这三天的价格和成交量。对照一下，再选「只凭图分不出」。','只看这张图，能知道是哪种原因吗'+s.answer),
        formula:'第三天开盘 22 元、最低 20 元、收盘 21 元。',result:'两种原因都盖住了。只看图，你能确定是哪一种吗？'}
    }
    if (s.answer===2) items.push(switches('后两天的股价怎么走',[0,1,-1],s.tail,chooseTail,i=>endings[i<0?2:i]))
    const movement=s.tail<0?'三天的图一模一样，看不出大家为什么买卖。':
      '后两天的股价合计变动了 '+money(bars.at(-1).close-bars[2].close,2,true)+' 元。看了后两天的股价，还是不能排除任何一种原因。'
    const judgment=s.answer===2&&s.tail<0&&!s.paths?judged(true,'两种经过都还可能。',''):undefined
    return {items,judgment,formula:'第三天的最低价比开盘价低 2 元。到收盘时，又从最低价涨了 1 元。',
      result:'前三天的价格和成交量都没变。'+movement+(s.paths===15?'四种搭配都看过了。':'')}
  },s=>s.paths===15,{resultOnChart:true})
}

const methods=['按原来比例扣','先扣 10 元那批','先扣 12 元那批']

/** @type {import('./story.js').Lab} */
function chips(state,save) {
  const initial={opened:false,show:false,method:0,volume:200,missing:false,seen:0}
  return experiment(state,save,initial,tracesGaps[4],(s,change)=>{
    const model=chipModel(s.method,s.show?s.volume:0)
    const items=[]
    if (!s.missing) items.push(traceChips({lab:true,model,showNew:s.show,estimate:s.show,original:!s.show}))
    if (!s.opened) {
      items.push(action('new','加上今天按 11 元成交的股票',()=>change({opened:true,show:true,seen:1},'按哪种假设扣0'),true))
      return {items,result:'原来有两批股票。今天按 11 元成交的股票，可能来自其中一批，也可能两批都有。'}
    }
    items.push(action('open',s.show?'只看原来两批各有多少股':'加上今天成交的，再看总股数',()=>change({show:!s.show})))
    if (s.show&&!s.missing) {
      items.push(switches('按哪种假设扣',choices,s.method,method=>change({method,seen:s.seen|(1<<method)}),i=>methods[i]),
        switches('今天成交多少',[200,0,500,1200],s.volume,volume=>change({volume}),n=>shares(n)))
    }
    items.push(action('original',s.missing?'放回原来的记录':'拿走原来的记录',()=>change({missing:!s.missing})),
      more('有好几个成交价呢？','有一种估法，先把最低价和最高价之间分成几格。再把开盘价、最高价、最低价和收盘价加起来除以 4。越靠近这个平均价的格子，分到的成交股数越多。原来每格的股数都按换手率扣掉一部分。这只是举例，软件也只能估计。'))
    if (s.missing) return {items,result:'没有原来的记录，就估不出每批还剩多少股。点「放回原来的记录」再试。'}
    if (!s.show) return {items,result:'原来按 10 元买了 600 股，按 12 元买了 400 股。'}
    if (!model) return {items,result:s.volume>1000?'今天成交的股数比流通股数还多，换手率超过了 100%。这个办法算不了。把成交量调到 500 股再试。':
      '你选的那批股数不够扣。换一批，或者把成交量调到 200 股再试。'}
    const total=model.counts.reduce((sum,n)=>sum+n,0)
    return {items,formula:'换手率＝成交股数 ÷ 流通股数＝'+money(model.turnover,0)+'%。三个价位一共有 '+shares(total)+'。',
      result:'同样成交 '+shares(s.volume)+'。按「'+methods[s.method]+'」，10 元那批还剩约 '+shares(model.counts[0])+'。'}
  },s=>s.seen===7)
}

const caseFile=[
  {button:'核对当事人',label:'当事人',value:'宜华企业（集团）有限公司联合私募机构 · 行政处罚决定书〔2022〕44 号'},
  {button:'核对发生的时间',label:'行为期间',value:'2017 年 7 月至 2019 年 3 月'},
  {button:'核对是哪只股票',label:'股票',value:'宜华健康' }
]
const variants=['换回原来的截图','只换时间','只换股票','去掉落款','只换人']
const changedFields=[-1,1,2,0,0]
const changedText=['','2026 年，截图标为今天','另一只股票','没有文号和落款','另一家企业']
const release='证监会 2023 年 3 月 24 日公布的典型案例第十三项'

/** @type {import('./story.js').Lab} */
function documentCheck(state,save) {
  const initial={official:false,field:-1,variant:0,done:false}
  return experiment(state,save,initial,tracesGaps[5],(s,change)=>{
    if (!s.official) return {items:[traceFacts({label:'群里转来的截图，还不知道出处',fields:[
      fact('消息用途','拿旧案来解释今天的行情'),fact('来路','没找到原来的文件')]}),
      action('official','去看证监会公布的原文',()=>change({official:true},'check-0'),true)],
      result:'先不转钱、不转发。找得到出处，再核对是不是同一件事。'}
    const {fields,count}=checkDocument(s.variant)
    /** @type {HTMLElement[]} */
    const items=[]
    if (s.field>=0) {
      const item=caseFile[s.field]
      items.push(traceCheck({field:item.label,original:item.value,
        screenshot:fields[s.field]?item.value:changedText[s.variant],
        status:fields[s.field]?'match':s.variant===3?'missing':'different',date:'2023-03-24'}))
    } else items.push(traceFacts({label:'证监会官网摘要 · 典型案例第十三项',
      fields:[fact('发布日期','2023 年 3 月 24 日',true)],real:true}))
    if (!s.done) items.push(action('check-'+(s.field+1),caseFile[s.field+1].button,()=>{
      change({field:s.field+1,done:s.field===1},s.field===1?'怎么换截图0':'check-'+(s.field+2))
    },true))
    else {
      items.push(switches('怎么换截图',[0,1,2,3,4],s.variant,variant=>change({variant,field:variant?changedFields[variant]:2}),i=>variants[i]))
      items.push(switches('核对哪一格',choices,s.field,field=>change({field}),i=>caseFile[i].button))
      const source=el('a','review-link',release)
      source.href='https://www.csrc.gov.cn/csrc/c100028/c7397653/content.shtml'
      items.push(source)
    }
    items.push(action('return','回到群聊截图',()=>change({official:false},'official')))
    const selected=s.field<0?'先看清楚事情发生在什么时候，证监会又是什么时候公布的。':
      fields[s.field]?'这一格能对上。':s.variant===3?'截图上没有落款。留好截图，自己去证监会网站找原文。':'这一项和原文不同。看看两边差在哪里，再换一项核对。'
    const result=s.done?'跟官网原文对得上的有 '+count+' 项。'+(s.variant===0?
      '这件旧案确实有记录。截图不能证明发消息的人有资格收你的钱。':'这条消息还得自己去核实。'):'每次点一项，看看截图和原文是不是一样。'
    const formula=s.done&&s.variant===0&&s.field===2?'摘要认定控制使用 132 个证券账户、操纵“宜华健康”股票，已处罚。':undefined
    return {items,formula,result:selected+result}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const tracesLab={1:splitClaims,2:receipts,3:samePicture,4:chips,5:documentCheck}
