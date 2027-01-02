import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {amount} from './tasks.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {selectOne} from './chart-tools.js'
import {stock,stocks,members,changedClose,groups,tomorrow} from './sentiment-data.js'
import {countRows,closingList,inGroup,kind,share,volumePair,indexPage,limitResult,boardStreak,resumedExample,ranking,nearHigh,comparison,mean,snapshot,deviation} from './sentiment-math.js'
import {sentimentBreadth,sentimentWeights,sentimentLimits,sentimentRank,sentimentWrap,sentimentMood} from './sentiment-visuals.js'
import {sentimentGaps} from './sentiment.js'

const note=t=>el('p','note',t)
const pct=(n,signed=false)=>money(n,2,signed)+'%'
const read=(label,value)=>({label,value})
const price=n=>money(n)+' 元'
const shares=n=>whole(n)+' 股'
const blank=(title,unit,value,why)=>({...amount(title,unit,Number(value.toFixed(2)),why+'保留两位小数。',why),signed:unit==='%'})
const options=(title,list,current,onClick)=>switches(title,list.map((_,i)=>i),current,onClick,i=>list[i])
const paths=(value,run)=>switches('明天',[1,-1],value,run,i=>i===1?'明天收高':'明天收低')
/** @typedef {import('./sentiment-math.js').Direction|'compared'|''} Group */

const directions=/** @type {const} */ (['up','flat','down'])

/** @type {import('./story.js').Lab} */
const breadth=(state,save)=>experiment(state,save,
  {scope:0,stage:0,selected:'',group:/** @type {Group} */(''),direction:-1,
    placed:/** @type {Record<string,boolean>} */ ({})},sentimentGaps[1],(s,change)=>{
    const list=closingList(s.stage===3)
    const comparable=list.filter(r=>inGroup(r.state,'compared'))
    // 旧版本答对雪川后其余行自动归类，刷新时保留当时的统计。
    const placed=s.placed??Object.fromEntries(comparable.map(r=>[r.key,s.direction===2]))
    const included=key=>!s.scope||(s.scope===1?members('设备').some(r=>r.key===key):key==='pool')
    const part=list.filter(r=>included(r.key))
    const selected=list.find(r=>r.key===s.selected)
    const canPlace=selected&&inGroup(selected.state,'compared')
    const classifying=s.stage<2||s.stage===3&&!placed.sand
    const remaining=comparable.filter(r=>!placed[r.key]).length
    const c=countRows(part)
    const filed=countRows(part.filter(r=>placed[r.key]))
    const rows=list.map(r=>({...r,state:(!classifying||placed[r.key]||
      r===selected&&!inGroup(r.state,'compared'))&&included(r.key)?r.state:undefined,
      detail:!included(r.key)?'不在这次范围':r.state==='halt'?'全天停牌，沿用前收盘价':r.state==='missing'?'今收还未载入':
        '有成交 · '+shares(stock(r.key).bars.at(-1).volume)}))
    const graph=sentimentBreadth({rows,selected:s.selected,
      counts:!s.stage?undefined:classifying?{up:filed.up,flat:filed.flat,down:filed.down}:c,group:s.group||undefined,
      onRow:selected=>change({selected,stage:s.stage||1,group:'',direction:-1,placed},'sentiment-breadth-'+selected),
      onGroup:classifying?undefined:group=>change({group,selected:''},'sentiment-group-'+group)})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.stage)return {items,result:'全名单 8 家。点一家，把它的今收和昨收对齐。'}
    const correct=canPlace&&directions[s.direction]===selected.state
    const judgment=!canPlace||s.direction<0?undefined:judged(correct,
      selected.name+'放进「'+kind[selected.state]+'」这一格。','用这家的今收和昨收比。','放到'+s.direction)
    if(classifying&&canPlace) {
      items.push(options('放到',directions.map(direction=>kind[direction]),s.direction,direction=>
        change.answer({direction,placed:directions[direction]===selected.state?{...placed,[selected.key]:true}:placed})))
    }
    if(s.stage===1&&!remaining)items.push(action('count','只数可比收盘',()=>
      change({stage:2,selected:'',group:'compared',direction:-1,placed}),true))
    if(s.stage===2)items.push(action('complete','补回白沙',()=>
      change({stage:3,selected:'sand',group:'',direction:-1,placed},'放到0'),true))
    if(s.stage===3&&!classifying)items.push(options('名单',['八家全看','只看设备','只看青池'],s.scope,
      scope=>change({scope,group:'compared',selected:'',direction:-1,placed})))
    if(classifying) {
      if(s.stage===1&&!remaining) return {items,judgment,result:'全名单还缺白沙的今收。先只数能比的六家。'}
      const help=canPlace?selected.name+'的今收比昨收高、一样，还是更低？':
        selected?.state==='halt'?'青池全天无成交，留在涨、平、跌三格之外。':
          selected?.state==='missing'?'白沙缺今收，暂时留在三格之外。':'点一只股票，再把它放进对应的一格。'
      return {items,judgment,result:help+'还有 '+remaining+' 只今收可比的股票待归类。'}
    }
    const picked=s.group?part.filter(r=>inGroup(r.state,s.group)).map(r=>r.name).join('、'):''
    const label=s.group?kind[s.group]+'这一格有'+(picked||' 0 家')+'。':''
    const count=c.compared
    const result=(s.stage===2?'暂按可比收盘':s.scope===1?'设备':s.scope===2?'青池':'白沙补齐后')+
      (count?'有 '+count+' 家能比，'+c.up+' 家涨、'+c.down+' 家跌、'+c.flat+' 家平盘，上涨占 '+pct(share(c.up,count))+'。':'无可比收盘。')
    return {items,judgment,formula:count?c.up+' ÷ '+count+' × 100% ≈ '+pct(share(c.up,count))+'。平盘保留。':'',
      result:result+label+(selected&&!included(s.selected)?selected.name+'留在原处，不计入这个范围。':'')}
  },s=>s.stage===3&&(s.placed?.sand??s.direction===2))

/** @type {import('./story.js').Lab} */
const weights=(state,save)=>experiment(state,save,{stage:0,selected:'',equal:false,volume:-1,...emptyEntry()},sentimentGaps[2],(s,change)=>{
  const index=indexPage(s.equal)
  const rows=stocks.map(({key,name},i)=>({key,name,weight:index.weights[i],move:index.moves[i]}))
  const first=rows.find(r=>r.key===s.selected)
  const counts=countRows(closingList(true))
  const stats=volumePair(s.volume===1?stocks.slice(1):stocks)
  const entry=labEntry(state,save,s,change,'merge',[blank('七家合起来，指数变化','%',indexPage(false).value,'把正负两项相加。')])
  const shown=s.stage===2&&entry.ok
  const detail=first?first.name+'给指数贡献 '+money(first.move*first.weight/100,2,true)+' 个百分点。':''
  const headline=(s.equal?'每家各占七分之一':'青禾占四成')+'，算出 '+pct(index.value,true)+'。仍有 '+counts.down+' 家下跌。'
  const contributions=s.stage?[{label:'青禾',amount:index.lead}]:[]
  if(s.stage===2)contributions.push({label:'其余六家',amount:index.rest})
  if(shown)contributions.push({label:'贡献合计',amount:index.value})
  const volume=s.volume<0?[]:s.volume===2?[read('今日成交','缺一份，待补')]:
    [read('昨天',shares(stats.prior)),read('今天',shares(stats.today)),read('成交变化',pct(stats.pct,true))]
  const table=sentimentWeights({rows,selected:s.selected,contributions,
    onPick:selected=>change({selected,stage:selected==='grain'&&!s.stage?1:s.stage},'sentiment-weight-'+selected),
    result:shown?[read('涨跌平',counts.up+' 涨 '+counts.down+' 跌 '+counts.flat+' 平'),read('昨收 100 点',money(index.close)+' 点')]:[],volume})
  /** @type {HTMLElement[]} */
  const items=[table]
  if(!s.stage)return {items,result:detail+'点青禾，先看涨幅的四成。'}
  if(s.stage===1){
    items.push(action('merge','其余六家合起来',()=>change({stage:2}),true))
    return {items,result:detail,formula:'10 × 40% ＝ 4。先看这 4 个百分点。'}
  }
  if(!shown)return {items:[...items,entry.form],formula:'把两段的百分点合起来。变化率保留两位小数。',
    result:entry.message||'其余六家各占一成，合到一起抵掉多少？',judgment:entry.judgment}
  items.push(switches('各占多少',[false,true],s.equal,equal=>change({equal}),equal=>equal?'每家一样重':'按原权重'))
  if(s.volume<0)items.push(action('open-volume','两天成交了几股',()=>change({volume:0})))
  else items.push(options('两天范围',['七家','两天都去掉青禾','今天少一份量'],s.volume,volume=>change({volume})))
  const total=money(index.sum,0)
  const terms=index.moves.map((n,i)=>(i===0?'':n<0?' − ':' ＋ ')+Math.abs(n)).join('')
  const formula=s.equal?'先加七家涨跌幅（%），'+terms+' ＝ '+total+'。'+total+' ÷ '+rows.length+' ≈ '+money(index.value)+
    '。图中两项贡献分别四舍五入，合计用原数算。':'100 ×（1 ＋ 2.80%）＝ 102.80 点。'
  return {items,formula,
    judgment:!s.equal&&s.volume<0?entry.judgment:undefined,result:headline+(s.volume===2?'今天不齐，先不算变化。':s.volume>=0?
      '成交从 '+shares(stats.prior)+' 到 '+shares(stats.today)+'，变化为 '+pct(stats.pct,true)+'。':detail)}
},s=>s.equal)

const supply=['完整记录','抽走昨天收盘','截到最近两次','遇到停牌','当天不限幅']
/** @type {import('./story.js').Lab} */
const boards=(state,save)=>experiment(state,save,{grain:false,part:0,days:0,edit:false,page:0},sentimentGaps[3],(s,change)=>{
  const source=stock(s.grain?'grain':'cloud')
  const original=s.edit?changedClose:source.bars
  const bars=s.page===3?resumedExample():original.map((r,i)=>{
    if(s.page===1)return i===2?null:i===3?{...r,previous:null}:r
    if(s.page===2&&i<2)return null
    return r
  })
  const record=bars.map((day,i)=>limitResult(day,s.page===4&&i===3?'unlimited':s.page===3&&i===2?'halt':'regular'))
  const day=s.page?3:s.grain?Math.max(4-s.days,0):3
  const active=record[Math.min(day,3)]
  const stamp=(r,i)=>read('第 '+(i+1)+' 天',r.reason||(r.closed?'收在上限':'没收在上限'))
  const graph=sentimentLimits({bars,selected:Math.min(day,3),title:source.name+' · '+(s.page===3?'停牌示例':s.edit?'试算另一段':'原记录'),
    part:s.part?'close':'high',level:active.level,days:s.grain?record.map(stamp).slice(s.page===2?2:s.page?2:day):[]})
  /** @type {HTMLElement[]} */
  const items=[graph]
  if(!s.grain) {
    items.push(options('云石',['看最高','看收盘'],s.part,part=>change({part})))
    if(s.part)items.push(action('grain','换青禾',()=>change({grain:true})))
    return {items,formula:'上限＝昨收 × 1.10，四舍五入到分。',result:s.part?
      '云石今天碰到又离开，收盘只剩 10.00 元。按收盘连续 0 天。':'云石最高 11.00 元，碰到上限了。收盘在哪里？'}
  }
  if(s.days<4&&!s.page){
    items.push(action('stamp','查第 '+(4-s.days)+' 天收盘',()=>change({days:s.days+1},'stamp'),true))
    return {items,formula:'上限＝昨收 × 1.10，先对最后一天。',
      result:s.days?'刚查第 '+(day+1)+' 天，上限 '+price(active.level)+'，收盘相同。再往前看一天。':'从第 4 天往前查，碰到没收住的那一天就停。'}
  }
  items.push(options('试算收盘',['还原青禾','把第 3 天改为没收住'],Number(s.edit),i=>change({edit:!!i,page:0})),
    selectOne('换一页记录',supply,supply[s.page],key=>change({page:supply.indexOf(key),edit:false})))
  if(s.page===1)return {items,result:'第 3 天收盘缺失。第 4 天上限待补，不能跳过去连数。'}
  const run=boardStreak(record)
  if(s.page===3)return {items,formula:'复牌日上限＝'+money(bars[1].close)+' × 1.10 ≈ '+price(active.level)+'。',
    result:'第 3 天停牌，收盘价沿用前收盘价。假设第 4 天正常复牌，没有分红送股。第 2、4 天都收在上限，本题跳过停牌日，算 '+run.days+' 连板。'}
  if(s.page===4)return {items,result:'今天不设上限，不能贴涨停。'}
  const market=snapshot(stocks)
  const today=record[3]
  return {items,result:s.page===2?'只收到两页，至少两天。前面的还不能定。':s.edit?
    '第 3 天上限 10.00 元，收 9.90 元。四天共 '+record.filter(d=>d.closed).length+' 次收涨停，末尾只连 '+run.days+' 天。':
    '青禾今天收在涨停，连续 '+run.days+' 天。原来的七家，今天碰过 '+market.touched+' 家、收住 '+market.closed+' 家，至少两连板 '+market.chains+' 家。',
    formula:s.edit?'新昨收 9.90 × 1.10 ＝ '+price(today.level)+'。':s.page?'再往前缺页，不能补一张假记录。':
      '第 2 至 4 天上限依次为 '+record.slice(1).map(d=>money(d.level)).join('、')+' 元。'}
},s=>s.days===4)

/** @type {import('./story.js').Lab} */
const highs=(state,save)=>experiment(state,save,{ordered:false,key:'',length:4,...emptyEntry()},sentimentGaps[4],(s,change)=>{
  const group=members('设备')
  const board=ranking(group)
  const rows=s.ordered?board:group.map(({name,key})=>({name,key}))
  const chosen=stock(s.key)
  const series=chosen?.bars.slice(-s.length)
  const stats=series&&nearHigh(series.map(d=>d.close))
  const graph=sentimentRank({rows,prices:series?.map(r=>read(r.label,r.close)),
    selected:s.key,stock:chosen?chosen.name+'（元）':undefined,high:stats?.high,current:stats?.current,
    onPick:s.ordered?key=>change({key,length:4},'sentiment-rank-'+key):undefined})
  /** @type {HTMLElement[]} */
  const items=[graph]
  if(!s.ordered)return {items:[graph,action('order','按今天涨幅',()=>change({ordered:true}),true)],result:'只拿设备组三家，按涨幅从高到低排。'}
  if(!chosen)return {items,result:'最高一档叫前排，最低一档叫后排。并列同档，全同不分。点雪川，和它自己比。'}
  const spot=board.find(r=>r.key===s.key)
  const field=labEntry(state,save,s,change,'peak',[blank('雪川的差额','元',.20,'用这段最高收盘减今收。')])
  if(s.key==='snow'&&!field.ok)return {items:[...items,field.form],judgment:field.judgment,
    formula:'最高收盘 − 今日收盘。保留两位小数。',result:field.message||'只用雪川的两个数，不用第一名的股价。'}
  if(field.ok&&s.key!=='field')items.push(action('field','换食品组的夏田',()=>change({key:'field',length:4})))
  if(s.key==='field')items.push(switches('量几天',[4,2],s.length,length=>change({length}),n=>n===4?'看四天':'只留最后两天'))
  const phrase=spot?'按今天涨幅在设备组'+spot.position:'这次只跟自己比'
  return {items,judgment:s.key==='snow'?field.judgment:undefined,
    formula:money(stats.gap)+' ÷ '+money(stats.high)+' × 100% ≈ '+pct(stats.distance)+'。',
    result:chosen.name+phrase+'，离自己这 '+s.length+' 天的最高收盘 '+pct(stats.distance)+'。不超过 2% 算高位，这次'+(stats.near?'算。':'不算。')+
      (!field.ok?'再选雪川，补出差额。':'')}
},s=>s.key==='field')

/** @type {import('./story.js').Lab} */
const wrap=(state,save)=>experiment(state,save,
  {phase:/** @type {'chart'|'shift'|'upper'|'lower'} */('chart'),lower:false,mode:0,later:0,...emptyEntry()},sentimentGaps[5],(s,change)=>{
    const {yesterday,today,upper,lower,ok,pct:move}=comparison(s.mode)
    const bars=[{...yesterday,label:'昨天'},{...today,label:'今天'}]
    if(s.later)bars.push(tomorrow(today.close,s.later))
    const field=labEntry(state,save,s,change,'top',[blank('今收比昨开高出','元',comparison().upper,'今收减昨开。')])
    const shift=s.phase!=='chart'
    const readings=s.phase==='upper'?[read('今收',price(today.close)),read('昨开',price(yesterday.open))]:
      s.phase==='lower'?[read('今开',price(today.open)),read('昨收',price(yesterday.close))]:[]
    const graph=sentimentWrap({bars,phase:s.phase,readings,onEnd:shift?phase=>{
      if(phase==='lower'&&!field.ok)change({phase:'upper'},'sentiment-edge-upper')
      else change({phase,lower:s.lower||phase==='lower'},'sentiment-edge-'+phase)
    }:undefined})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!shift)return {items:[graph,action('shift','横移昨天的实体',()=>change({phase:'shift'}),true)],result:'只搬昨天的粗段。位置往右挪，价钱不动。'}
    if(s.phase==='shift')return {items,result:'先比较上端。昨天那段的顶端，是昨天开盘时的 10.50 元。'}
    if(!field.ok)return {items:[...items,field.form],formula:'今收 − 昨开，保留两位小数。',
      result:field.message||'先把两个上端的差算出来。影线顶端不参加。',judgment:field.judgment}
    if(!s.lower)return {items,result:'上端高出 '+price(upper)+'。再点比较下端，查今天从哪里开。',judgment:field.judgment}
    const formula=s.phase==='upper'?money(today.close)+' − '+money(yesterday.open)+' ＝ '+price(upper)+'。':
      money(yesterday.close)+' − '+money(today.open)+' ＝ '+price(lower)+'。'
    items.push(options('只改今天',['原来的两根','收在 10.40 元','开在 10.10 元'],s.mode,
      mode=>change({mode,later:0,phase:mode===1?'upper':'lower'})))
    if(ok)items.push(paths(s.later,later=>change({later})))
    const rest=upper<0?'上端还差 '+price(-upper):'下端还差 '+price(-lower)
    const judgement=ok?'昨日那段全盖住了，符合这里的反包条件。':rest+'，不符合条件。今天比昨收高 '+pct(move)+'，只看涨幅会漏掉这一截。'
    return {items,formula,result:judgement+(s.later?'明天收 '+price(bars[2].close)+'，不改今天的判断。':'试算不改原榜单。')}
  },s=>s.lower)

const moodChecks=info=>[
  {label:'涨家数过半',state:info.marks[0],value:info.up+' / '+info.compared+' 家'},
  {label:'成交量增加',state:info.marks[1],value:info.prior==null?'今 '+shares(info.today):whole(info.prior)+' → '+shares(info.today)},
  {label:'至少两连板',state:info.marks[2],value:info.chains+' 家'}
]
const verdicts=['七家成交多了，涨的却只有两家。','这一组有两家涨，组里还有一家跌。','这四家没有一家涨。还有一家收平，不能说全部下跌。']

/** @type {import('./story.js').Lab} */
const mood=(state,save)=>experiment(state,save,
  {stage:0,lead:-1,first:'',group:0,missing:false,selected:'',later:0,market:0,...emptyEntry()},sentimentGaps[6],(s,change)=>{
    const rankingOfDay=ranking(stocks)
    /** @type {HTMLElement[]} */
    const items=[]
    if(s.stage<2) {
      const rows=s.stage?rankingOfDay:rankingOfDay.slice(0,2)
      const range=s.stage?'七家':'截图前两家'
      items.push(sentimentMood({scope:range,rows:rows.map(({name,key,move})=>({name,key,move}))}),
        action('open-list',s.stage?'按生意分成两组':'把没上榜的也放回来',()=>change({stage:s.stage+1}),true))
      return {items,result:range+'有 2 家涨，上涨占 '+pct(share(2,rows.length))+'。'+(s.stage?'另有四家跌，一家收平。':'只知道前两名。')}
    }
    const teams=groups.slice(1)
    const changes=teams.map(group=>mean(members(group)))
    const field=labEntry(state,save,s,change,'team',teams.map((group,i)=>blank(group+'平均','%',changes[i],'每家的涨跌幅相加，再除以组内家数。')))
    if(!field.ok){
      for(const group of teams)items.push(note(group+' · '+ranking(members(group)).map(r=>r.name+' '+pct(r.move,true)).join('、')))
      return {items:[...items,field.form],formula:'每组涨跌幅之和 ÷ 本组家数。下降填负数，保留两位小数。',
        result:field.message||'这次把做相近生意的公司合成一组，叫板块。',judgment:field.judgment}
    }
    if(s.lead!==0) {
      items.push(note('哪个板块今天的平均涨跌幅最高？'),options('今日领先',teams.map((name,i)=>name+' '+pct(changes[i],true)),s.lead,lead=>change.answer({lead})))
      return {items,result:'今天平均涨得最多的这组，叫今天的领涨板块。',
        judgment:s.lead<0?field.judgment:judged(false,'','比两个数的大小，别把负号丢掉。','今日领先1')}
    }
    if(s.first!=='grain'){
      items.push(sentimentMood({scope:'设备 · 点今天组里涨幅第一的那家',rows:ranking(members('设备')).map(({key,name,move})=>({key,name,move})),
        selected:s.first,onPick:first=>change.answer({first},'sentiment-mood-'+first)}))
      return {items,result:'设备组平均 '+pct(changes[0],true)+'，食品组平均 '+pct(changes[1],true)+'。',
        judgment:s.first?judged(false,'','按今日涨幅找最大的数。','sentiment-mood-'+s.first):judged(true,'今天设备组领先。','')}
    }
    if(s.market){
      const info=deviation(s.market)
      items.push(note('独立算例 · 沪市主板普通股，三日都设限。无除权，期间没有重新起算。起算前收 10 元，三天收盘如下。'),
        sentimentRank({stock:'另一家公司（元）',prices:[10,10.50,11.50,12].map((p,i)=>read(i?'第 '+i+' 天':'前收',p))}),
        note('沪市主板 A 股要按交易所的规则另算，不能用刚才的冷热分数。连续三个交易日内，股票这段时间的涨跌幅减去上证 A 股指数同期涨跌幅，达到 +20 或 −20 个百分点，是异常波动条件之一。'),
        switches('指数从 100 点到',[101,100],s.market,market=>change({market}),n=>'最后一天收盘 '+n+' 点'),
        action('resume','回原来的温度尺',()=>change({market:0})))
      return {items,formula:'股票 '+pct(info.stockMove,true)+'，指数 '+pct(info.market,true)+'。相减得 '+money(info.diff,2,true)+' 个百分点。',
        result:(info.meets?'达到':'没有达到')+'这一项。用首尾算，别把每天的涨幅相加。换手等其他条件另查，三格也不能用来推断交易所会怎么做。'}
    }
    const scope=groups[s.group]
    const group=members(scope)
    const info=snapshot(group)
    const readings=s.missing?{...info,prior:null,marks:[info.marks[0],null,info.marks[2]],score:null}:info
    items.push(switches('温度尺范围',groups,scope,key=>change({group:groups.indexOf(key),selected:'',later:0})),
      sentimentMood({scope,checks:moodChecks(readings),score:readings.score,
        summary:s.missing?'昨天量待补，不能打总数。':info.word+'。'+verdicts[s.group]}),
      action('volume-gap',s.missing?'补回昨天量':'缺昨天量',()=>change({missing:!s.missing})))
    items.push(note('每项是亮一格。0 格偏冷，1 或 2 格有冷有热，3 格偏热。挑一家试两种明天。'),
      selectOne('试哪一家',['',...group.map(r=>r.name)],s.selected,selected=>change({selected,later:0}),key=>key||'选一家'))
    const row=group.find(r=>r.name===s.selected)
    if(row)items.push(paths(s.later,later=>change({later})))
    const future=row&&s.later?tomorrow(row.bars.at(-1).close,s.later):null
    if(future)items.push(sentimentLimits({title:row.name+' · 试算',bars:[row.bars.at(-1),future],selected:1,part:'close'}))
    items.push(action('market','这是交易所的异常波动吗',()=>change({market:101})))
    const report=scope+'里 '+info.up+' 家涨，'+(s.missing?'昨天量待补':info.today>info.prior?'成交增加':'成交减少')+'，'+info.chains+' 家至少两连板。'
    return {items,result:report+(future?row.name+'明天试收 '+price(future.close)+'。今天的三问不改，也不能用来算概率。':'设备组今天青禾领涨。'),
      judgment:!s.group&&!s.missing&&!s.selected?judged(true,'青禾今天在设备组涨幅第一。',''):undefined}
  },s=>s.first==='grain')

/** @type {Record<number,import('./story.js').Lab>} */
export const sentimentLab={1:breadth,2:weights,3:boards,4:highs,5:wrap,6:mood}
