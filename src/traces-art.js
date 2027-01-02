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
const claimLabels=['查得到的','猜的','缺原件']
const fact=(label,value,featured=false)=>({label,value,featured})
const note=text=>el('p','note',text)
const shares=n=>whole(n)+' 股'
const choices=[0,1,2]

function claimEvidence(index,notice) {
  if (index===0) return {label:'同口径的月末持有人户数',fields:[
    fact('上月末','1,000 户'),fact('本月末','800 户',true),fact('发布时间','今天')
  ],say:'两个统计时点相差 −200 户，约 −20%。今天只是发布时间。'}
  if (index===1) return {label:'两天的收盘记录',fields:[fact('昨天收盘','20 元'),fact('今天收盘','19 元',true)],
    say:'两次收盘相差 −1 元。价格变化没有记录谁出于什么目的。'}
  if (index===2) return {label:'当天的成交记录',fields:[fact('今天成交','600 股',true)],
    say:'今天成交 600 股。成交记录没有给买卖双方的身份。'}
  if (index===3&&notice) return {label:'模拟公告原句',fields:[fact('公告说','该订单已取消',true)],
    say:'能抄的是公告上的一句话。'}
  return {label:'这一项缺记录',fields:[fact('能核对什么','暂缺原件',true)],say:index===3?
    '原件没有给，订单有没有取消还不能核对。':'这个动机仍可能，也有别的解释。题给材料没有记录谁想这样做。'}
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
      {label:'待核对的半句',fields:[fact('第 '+(claim+1)+' 句',traceClaims[claim],true)]})]
    if (s.proof||checked) items.push(note('当前核对「'+traceClaims[claim]+'」。'))
    if (claim===4) items.push(note('原句前半「'+traceClaims[3]+'」已经单独核过。只分“所以”后的半句。'))
    items.push(switches('这一句放哪儿',s.notice?[0,1]:choices,answer,i=>change.answer({
      answers:s.answers.map((previous,n)=>n===claim?i:previous)
    }),i=>claimLabels[i]))
    if (!checked) items.push(action('copy',s.proof?'先折回原件':'翻一下对应原件',()=>change({proof:!s.proof})))
    const turns=[]
    if (claim>0) turns.push(action('previous','前一句',()=>change({claim:claim-1,proof:false})))
    if (claim<5&&right) turns.push(action('next','下一句',()=>change({claim:claim+1,proof:false})))
    if (turns.length) items.push(adjusters('逐句核对',...turns))
    if (all) items.push(action('notice',s.notice?'盖住公告':'揭开公告',()=>{
      const answers=s.answers.map((pick,i)=>i===3?-1:pick)
      change({notice:!s.notice,claim:3,proof:true,answers},'这一句放哪儿0')
    }))
    const tally=all?'分完了。查得到的 '+(s.notice?4:3)+' 条，猜的 2 条。'+(s.notice?'':'缺原件 1 条。'):''
    const wrong=active===bids[0]?'这一句能回到具体数字或原话。':
      active===bids[1]?'这里多猜了一个人的身份或动机。':'缺了对应原件，暂时不能核。'
    const judgment=checked?judged(right,'这半句放对了。',wrong,'这一句放哪儿'+answer):undefined
    return {items,judgment,result:(s.proof||checked?evidence.say:'先按这一句放，不把「所以」后面的猜测算进去。')+tally}
  },s=>s.answers.every((pick,i)=>bids[pick]===traceBucket(i,s.notice)))
}

const plans=['一笔买完','分三次买','第三天卖了一些','第三天试卖 500 股']
const balanceTask=(day,value)=>amount('第 '+day+' 天末还剩多少？','股',value,
  '期初加买入，再减卖出。','按当日的期初股数加买入，再减实际卖出。')

/** @type {import('./story.js').Lab} */
function receipts(state,save) {
  const initial={day:1,plan:0,open:false,market:false,done:false,...emptyEntry()}
  return experiment(state,save,initial,tracesGaps[2],(s,change)=>{
    const title='独立模拟流水'
    const days=accountDays(s.plan).slice(0,s.day)
    const entry=days.at(-1)
    const all=days.reduce((sum,row)=>({buy:sum.buy+row.buy,sell:sum.sell+row.filled}),{buy:0,sell:0})
    const move=(patch,focus='')=>change({...emptyEntry(),...patch},focus)
    if (s.market) return {items:[traceFacts({label:'只剩全场成交',fields:[
      fact('三个交易日合计','3,000 股',true),fact('这方的余股','查不到')]}),
      action('personal','打开这方的回单',()=>change({market:false},'market'))],
      result:'全场合计成交 3,000 股，没有给出这方的买入量、卖出量或余股。'}
    if (!s.open) return {items:[traceAccounts({rows:days,day:s.day,hide:'sell'}),
      action('open','展开卖出一栏',()=>change({open:true},'balance-0'),true)],
      result:'先看到这方买入多少股，还缺卖出一栏。'}
    const task=entry.valid?labEntry(state,save,s,change,'balance',[balanceTask(s.day,entry.end)]):null
    const items=[traceAccounts({rows:days,day:s.day,hide:task&&!task.ok?'balance':undefined}),
      switches('这方怎样买卖',s.done?[0,1,2,3]:choices,s.plan,plan=>move({plan,day:plan===3?3:1}),i=>plans[i])]
    if (task&&!task.ok) items.push(task.form)
    const turn=[]
    if (s.day>1&&s.plan!==3) turn.push(action('previous','前一天',()=>move({day:s.day-1})))
    if (task?.ok&&s.day<3) turn.push(action('next','翻到第 '+(s.day+1)+' 天',()=>move({day:s.day+1},'balance-0'),true))
    if (turn.length) items.push(adjusters('逐日翻回单',...turn))
    if (task?.ok&&s.day===3) items.push(action('market','关掉这方的回单',()=>change({market:true,done:true},'personal')))
    const formula='期末＝期初＋买入−卖出。今天最多卖昨天已有的 '+shares(entry.start)+'。'
    const result=!entry.valid?'报卖 '+shares(entry.sell)+' 整笔不可用，不会自动改成只卖 '+shares(entry.start)+'。'+
      '今天已买 '+shares(entry.buy)+'，卖出 '+shares(entry.filled)+'。不再下单就剩 '+shares(entry.end)+'。':
      task.message||(task.ok?'截至第 '+s.day+' 天，这方买了 '+shares(all.buy)+'，卖了 '+shares(all.sell)+'，剩 '+shares(entry.end)+'。':
        title+'，每天全场成交 1,000 股。请补这方今天的余股。')
    return {items,judgment:task?.judgment,formula,result}
  },s=>{
    if (s.done) return true
    if (s.day!==3||!s.submitted) return false
    const last=accountDays(s.plan)[2]
    return last.valid&&feedback(balanceTask(s.day,last.end),s.values[0]??'').ok
  })
}

const accounts=['同一方有意控制','各人独立决定']
const endings=['后来走高','后来走低','盖回第三天']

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
    if (!s.covered||s.answer===2) items.push(switches('换画外经过',[0,1],s.story,tell,i=>accounts[i]))
    if (s.story>=0&&(!s.covered||s.answer===2)) {
      const copy=s.story===0?'题给的额外材料已认定有人有意控制价格。这个结论来自材料。':
        '题给经过是几户人家正好急用钱，买家和卖家分别作自己的决定。'
      items.push(note(copy))
    }
    if (!s.covered&&s.opened===3) items.push(action('cover','合上两种经过',()=>change({covered:true},'图能辨认哪张0'),true))
    if (s.covered&&s.answer!==2) {
      items.push(switches('图能辨认哪张',choices,s.answer,answer=>change.answer({answer},answer===2?'接哪种后来0':''),
        n=>['能辨认第一种','能辨认第二种','只凭图分不出'][n]))
      return {items,judgment:s.answer<0?undefined:judged(false,'','两种经过都与这三天的报价和成交股数相容。','图能辨认哪张'+s.answer),
        formula:'第三天开盘 22 元、最低 20 元、收盘 21 元。',result:'两种经过已经盖住，请只看这张图。'}
    }
    if (s.answer===2) items.push(switches('接哪种后来',[0,1,-1],s.tail,chooseTail,i=>endings[i<0?2:i]))
    const movement=s.tail<0?'用同一组三天记录看不出动机。':
      '后来两天累计变动 '+money(bars.at(-1).close-bars[2].close,2,true)+' 元。只看行情，两种经过都仍可能。'
    const judgment=s.answer===2&&s.tail<0&&!s.paths?judged(true,'两种经过都还可能。',''):undefined
    return {items,judgment,formula:'第三天从开到最低少 2 元，从最低到收盘回升 1 元。',
      result:'前面三天变了 0 格。'+movement+(s.paths===15?'四种搭配都看过了。':'')}
  },s=>s.paths===15,{resultOnChart:true})
}

const methods=['按原来比例扣','先扣 10 元那批','先扣 12 元那批']

/** @type {import('./story.js').Lab} */
function chips(state,save) {
  const initial={opened:false,show:false,method:0,volume:200,missing:false,seen:0}
  return experiment(state,save,initial,tracesGaps[4],(s,change)=>{
    const model=chipModel(s.method,s.show?s.volume:0)
    const items=[]
    if (!s.missing) items.push(traceChips({model,showNew:s.show,estimate:s.show,original:!s.show}))
    if (!s.opened) {
      items.push(action('new','在 11 元加一条新记录',()=>change({opened:true,show:true,seen:1},'按哪种假设扣0'),true))
      return {items,result:'旧图有两批。同样一笔 11 元成交，可以对应几种旧股来源。'}
    }
    items.push(action('open',s.show?'折起新条，核对旧数':'展开新条，核对总数',()=>change({show:!s.show})))
    if (s.show&&!s.missing) {
      items.push(switches('按哪种假设扣',choices,s.method,method=>change({method,seen:s.seen|(1<<method)}),i=>methods[i]),
        switches('今天成交多少',[200,0,500,1200],s.volume,volume=>change({volume}),n=>shares(n)))
    }
    items.push(action('original',s.missing?'放回旧账':'试试没有旧账',()=>change({missing:!s.missing})),
      more('有好几个成交价呢？','一种估法把当天最低到最高切成价格格。越近开、高、低、收的平均价分到的越多，两头少。旧格按换手率一同比例缩短。这里只讲估法，不是软件原数。'))
    if (s.missing) return {items,result:'缺了旧账，不能估哪处还剩多少。先留空。'}
    if (!s.show) return {items,result:'旧数从 10 元的 600 股、12 元的 400 股重新开始。'}
    if (!model) return {items,result:s.volume>1000?'成交超过流通股数，换手超过 100%，不套这个简式。':
      '所选旧价那批股数不够，不给它扣成负数。'}
    const total=model.counts.reduce((sum,n)=>sum+n,0)
    return {items,formula:'换手＝成交股数 ÷ 流通股数＝'+money(model.turnover,0)+'%。三处合计 '+shares(total)+'。',
      result:'同样成交 '+shares(s.volume)+'。按「'+methods[s.method]+'」，10 元那批还剩约 '+shares(model.counts[0])+'。'}
  },s=>s.seen===7)
}

const caseFile=[
  {button:'对人',label:'当事人',value:'宜华企业（集团）有限公司联合私募机构 · 行政处罚决定书〔2022〕44 号'},
  {button:'对时间',label:'行为期间',value:'2017 年 7 月至 2019 年 3 月'},
  {button:'对股票',label:'股票',value:'宜华健康' }
]
const variants=['原截图','只换时间','只换股票','去掉落款','只换人']
const changedFields=[-1,1,2,0,0]
const changedText=['','2026 年，截图标为今天','另一只股票','缺文号和落款','另一家企业']
const release='证监会 2023 年 3 月 24 日公布的典型案例第十三项'

/** @type {import('./story.js').Lab} */
function documentCheck(state,save) {
  const initial={official:false,field:-1,variant:0,done:false}
  return experiment(state,save,initial,tracesGaps[5],(s,change)=>{
    if (!s.official) return {items:[traceFacts({label:'来源待核的群聊截图',fields:[
      fact('消息用途','拿旧案来解释今天的行情'),fact('来路','没有可核的原文件')]}),
      action('official','停下来查原件',()=>change({official:true},'check-0'),true)],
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
    const selected=s.field<0?'先分清发布日和行为期间。':
      fields[s.field]?'这一格能对上。':s.variant===3?'缺落款。留好截图，自己从监管官网找原文。':'这一格对不上，先停在这里。'
    const result=s.done?'官网能对应 '+count+' 项。'+(s.variant===0?
      '查到这件旧案。截图不能证明发布者有资格收钱。':'这条消息仍待独立查证。'):'每次只对一格。'
    const formula=s.done&&s.variant===0&&s.field===2?'摘要认定控制使用 132 个证券账户、操纵“宜华健康”股票，已处罚。':undefined
    return {items,formula,result:selected+result}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const tracesLab={1:splitClaims,2:receipts,3:samePicture,4:chips,5:documentCheck}
