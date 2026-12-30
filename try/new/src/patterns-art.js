import {el} from './dom.js'
import {revisit} from './revisit.js'
import {money,whole} from './numbers.js'
import {marketChart} from './market-chart.js'
import {oneLater,mergeDays,withPrevious,segments} from './chart-data.js'
import {action,experiment,row,switches} from './experiment.js'
import {branches,more,selectOne} from './chart-tools.js'
import {patternsGaps} from './patterns.js'
import {rising,falling,cloud,downInside,upInside,star,examples,foldPair,inspect,space,
  upGap,downGap,gapNote,ceilingDays,limitSpace} from './patterns-math.js'

/** @param {import('./chart-data.js').Day[]} bars */
function withTail(bars,sign) {
  return sign?[...bars,oneLater(bars.at(-1).close,sign)]:bars
}
const endText=(bars,sign)=>sign?'这条路次日收 '+money(bars.at(-1).close+sign)+' 元。':''
const summary=b=>'合开 '+money(b.open)+'，高 '+money(b.high)+'，低 '+money(b.low)+'，收 '+money(b.close)+' 元，量 '+whole(b.volume)+' 股。'

/** @type {import('./story.js').Lab} */
function foldLab(state,save) {
  const initial={sample:0,joined:false,half:false,edge:false,sign:0}
  return experiment(state,save,initial,patternsGaps[1],(s,change)=>{
    const group=s.sample
    const first=group<2
    const next=group===3?upInside:group===2?downInside:cloud
    const [a,b]=next
    const limit=group===2?a.low:a.high
    const last={...b,close:group===1?52:s.edge?limit:b.close}
    const pair=[a,last]
    const {bar,mid,kind,penetrate,out}=foldPair(pair)
    const earlier=group===3?falling:rising
    const bars=withPrevious([...earlier,...s.joined?[bar]:pair])
    const focus=bars.length-1
    const options=selectOne('两天样本',[0,1,2,3],group,
      sample=>change({sample,joined:first&&sample<2?s.joined:false,half:false,edge:false,sign:0}),
      n=>['开得更高，收 51','第二天收盘换成 52','从里面跌出去','从里面涨出去'][n])
    const chart=marketChart({bars:withTail(bars,s.sign),selected:focus,title:s.joined?'两天合一根':'前面三天和末两天',
      fold:s.joined?undefined:{from:3,to:4},part:s.joined?'upper':'open',
      divider:{after:2},reads:s.joined?['open','close','volume']:['open','high','close'],
      baseline:s.half?{price:mid,label:'第一天实体中点 '+money(mid)+' 元'}:undefined})
    const controls=row(action('fold',s.joined?'还原两天':'并两天',()=>change({joined:!s.joined}),true),
      first?action('mid','第一天实体一半',()=>change({half:!s.half})):
        action('edge',s.edge?'再越过边界':'恰好到边界',()=>change({edge:!s.edge,sign:0})))
    const reason=first?(penetrate?'退过一半，仍在前实体里。这里叫乌云线。':'恰好到中点，没穿过一半。'):
      out?'从实体内开出，越过'+(group===2?'前低':'前高')+'。这是挽袖线的一种叫法。':'刚到边界，没越过。'
    const formula=s.half?'（'+a.open+' ＋ '+a.close+'）÷ 2 ＝ '+mid+' 元。':
      s.joined?summary(bar)+'上影 '+money(segments(bar).upper)+' 元。':'昨天开 '+money(a.open)+' 元，收 '+money(a.close)+' 元。'
    return {items:[options,chart,controls,branches(s.sign,sign=>change({sign}))],formula,
      result:'次日 '+last.open+' → '+last.close+' 元，合为'+kind+'。'+reason+endText(bars,s.sign)}
  },s=>s.joined)
}

/** @type {import('./story.js').Lab} */
function positions(state,save) {
  const initial={example:1,down:false,changed:false,wicks:false,joined:false,sign:0}
  return experiment(state,save,initial,patternsGaps[2],(s,change)=>{
    const {example:n,down,changed}=s
    const {bars,bar,a,b,place,delta,distance,tops}=inspect(n,down,changed)
    const last=bars.length-1
    const title=n===3?'小实体在上方':n===4?'比较两根最高':n===5?'先看前三根收盘':'首日实体作底'
    const strip=selectOne('组合册页',examples.map((_,i)=>i),n,example=>change({...initial,example,
      down:example>=6?example===6:down,wicks:example===4||example===5}),i=>examples[i])
    const lookup=selectOne('从组合名字找',[0,1,2,3,4,5],0,i=>{
      if (!i) return
      const example=[0,3,2,5,6,7][i]
      change({...initial,example,down:example===6})
    },i=>['从名字找组合…','向上跳空星形线','高位切入线','高档横盘大阴线',examples[6],examples[7]][i])
    const chart=marketChart({bars:withTail(bars,s.sign),title,selected:last,
      part:'open',pins:[{index:last,price:b.close}],merged:s.joined?bar:undefined,volume:false,
      hideWicks:s.wicks?[]:[last-1,last],reads:['open','close'],
      band:{from:last-1,to:last,low:Math.min(a.open,a.close),high:Math.max(a.open,a.close)},
      baseline:n===4?{price:a.high,label:'昨天最高 '+money(a.high)+' 元'}:undefined})
    const controls=row(action('paper',s.wicks?'盖住影线':'揭开影线',()=>change({wicks:!s.wicks})),
      action('merge',s.joined?'收起合图':'只并末两天',()=>change({joined:!s.joined})))
    if (n===4) controls.append(action('same',changed?'第二天高 54':'第二天高 53',()=>change({changed:!changed,wicks:true})))
    const leads=switches('只换前情',[false,true],down,d=>change({down:d,example:n>=6?d?6:7:n,sign:0}),
      d=>d?'先前跌来':'先前涨来')
    const changeText=delta?'比昨收 '+money(delta,2,true)+' 元':'和昨收一样'
    const result=n<=2?'今天收在昨天实体'+place+'，'+changeText+'。'+
      (n===2&&!down?'涨来后这样切进去一点，有人叫高位切入线。':''):
      n===3?'小实体往上跳，隔 '+money(distance)+' 元，叫向上跳空星形线。影线仍能搭上。':
      n===4?'两天的最高价'+(tops?'相差 '+money(tops)+' 元，合图却没变。':'相同，都是 54.00 元。'):
      n===5?'前三天都收 51 元，最后一天收 46 元。'+(down?'换过前情，先不加“高档”。':'涨来后这样走，常叫高档横盘大阴线。'):
      '末两天合图相同。有人说'+(down?'“也许不再跌”。':'“也许继续涨”。')+'两种说法都不能推出该买。'
    const find=el('div','bench-actions')
    find.setAttribute('role','group')
    find.setAttribute('aria-label','按册页或名称找组合')
    find.append(strip,lookup)
    return {items:[find,chart,controls,leads,branches(s.sign,sign=>change({sign}))],
      formula:s.joined?summary(bar):a.open===a.close?'昨天开盘和收盘都是 '+money(a.open)+' 元。':
        '昨天的实体从 '+money(a.open)+' 到 '+money(a.close)+' 元。',result:result+endText(bars,s.sign)}
  })
}

/** @type {import('./story.js').Lab} */
function edges(state,save) {
  const initial={sample:0,morning:true,covered:false,touched:false,sign:0}
  return experiment(state,save,initial,patternsGaps[3],(s,change)=>{
    const mode=s.sample
    const rows=mode===4?star:mode===3?downGap:[upGap[0],{...upGap[1],low:52-mode}]
    const [a,b]=rows
    const {width,openDiff,ascending,lower,upper,touch}=space(a,b)
    const bar=mergeDays(rows,'两天')
    const range=width?'隔着 '+money(width)+' 元':touch?'相接，宽 0.00 元':'重叠，宽 0.00 元'
    const session=s.morning?'上午':'收盘'
    const choices=selectOne('看哪两根',[0,3,4],mode<3?0:mode,sample=>
      change({sample,covered:sample===4,sign:0,morning:false}),value=>value===3?'往下跳':value===4?'返回星形线':'今开比昨收高 3 元')
    const chart=marketChart({bars:withTail(withPrevious(rows),s.sign),title:s.covered?'先看两个实体':session+' · 量最近两端',
      selected:1,hideWicks:s.covered?[0,1]:[],volume:false,reads:['high','low','close'],
      gap:!s.covered && (width||touch)?{left:0,right:1,lower,upper,reverse:!ascending,label:'宽 '+money(width)+' 元'}:undefined,
      band:!s.covered && !width && !touch?{from:0,to:1,low:Math.max(a.low,b.low),high:Math.min(a.high,b.high)}:undefined,
      baselines:s.covered?[]:[{price:ascending?a.high:a.low},{price:ascending?b.low:b.high}]})
    const items=[choices,chart]
    if (mode<3) items.push(switches('今天最低',[0,1,2],mode,sample=>change({sample,touched:s.touched||sample===1,sign:0}),
      n=>['最低还在 52','落到 51','落到 50'][n]))
    if (mode===4) items.push(action('wicks',s.covered?'揭掉遮纸':'盖住影线',()=>change({covered:!s.covered,sign:0})))
    if (mode<3) items.push(switches('记录时点',[true,false],s.morning,morning=>change({morning,sign:0}),v=>v?'只到上午':'全天收盘'))
    if (!s.covered&&!s.morning) items.push(branches(s.sign,sign=>change({sign})))
    const formula=s.covered?'两根实体之间空 2 元。先揭掉遮纸再量全天。':
      (ascending?'今低 '+money(b.low)+' − 昨高 '+money(a.high):'昨低 '+money(a.low)+' − 今高 '+money(b.high))+
      '，最低计零。'+(!s.morning&&mode<3?'合图 '+[bar.open,bar.high,bar.low,bar.close].map(v=>money(v)).join('、')+' 元。':'')
    return {items,formula,result:s.covered?'只看实体还不能给全天定论。':
      '开盘比昨收'+(openDiff>0?'高 ':'低 ')+money(Math.abs(openDiff))+' 元。到'+session+'，'+
      (s.morning?'暂时':'')+range+'。'+endText(rows,s.sign)+(s.touched?'':'请试一次落到 51 元。')}
  },s=>s.touched)
}

const tags=['普通？','突破？','持续？','竭尽？','先不分']
const origins=['以前在 48 到 55 元','以前只到 51 元','前面已经涨过']
/** @typedef {{day:number,changes:{at:number,word:string}[],sign:number}} Note */

/** 每条路有自己的便签历史。未走到的日子不进图、日期轴和读屏文字。
 * @type {import('./story.js').Lab} */
function notes(state,save) {
  const initial={background:2,branch:0,notes:/** @type {Record<string,Note>} */ ({})}
  return experiment(state,save,initial,patternsGaps[4],(s,change)=>{
    const {background,branch}=s
    const id=background+'-'+branch
    const note=s.notes[id]??{day:0,changes:[],sign:0}
    const {day,changes,sign}=note
    function update(patch) {change({notes:{...s.notes,[id]:{...note,...patch}}})}
    const {bars,left,note:reason,record}=gapNote(background,branch,day)
    const label=changes[0]?.word
    const latest=changes.at(-1)
    const before=selectOne('缺口前面',[0,1,2],background,background=>change({background}),n=>origins[n])
    const path=switches('后面的路',[0,1],branch,branch=>change({branch}),n=>n?'乙路':'甲路')
    const chart=marketChart({bars:withTail(bars,sign),selected:bars.length-1,cover:3-day,
      gap:{left:3,right:4,lower:51,upper:51+left,label:'第一道还空 '+money(left)+' 元'},
      baseline:{price:51},title:'只跟第一道缝',reads:['low','close']})
    const choose=selectOne('便签',['',...tags],'',word=>{
      if (word) update({changes:[...changes,{at:day,word}]})
    },v=>v||(label?'再写一张，保留旧签':'贴上初签…'))
    /** @type {HTMLElement[]} */
    const items=[before,path,chart,choose]
    if (!label) {
      items.push(el('p','note','普通还在老范围，突破刚走出去，持续接着走，竭尽很快退回。'))
      return {items,result:'先写今天看到的。等新记录来了再决定改不改。'}
    }
    const history=changes.map(({at,word})=>(at?'后 '+at+' 天':'当天')+' · '+word)
    if (day<3) items.push(action('reveal','多看一天',()=>update({day:day+1}),true))
    else items.push(branches(sign,sign=>update({sign})))
    const route=el('div','chart-records')
    for (const line of history) route.append(el('p','note',line))
    items.push(more('逐张看旧签',route))
    const current=latest.word===label?'保留原签':'改成“'+latest.word+'”'
    const formula=day?'逐日余宽 '+record.map(r=>money(r.remaining)).join(' → ')+' 元。':'刚留缝时宽 1.00 元。'
    const stage=day?'多看 '+day+' 天，'+current+'。':changes.length>1?'现在'+current+'。':''
    return {items,formula,result:'初签“'+label+'”。'+stage+reason+endText(bars,sign)}
  },s=>['2-0','2-1','1-0'].every(id=>s.notes[id]?.day===3))
}

/** @type {import('./story.js').Lab} */
function calendar(state,save) {
  const initial={mode:'up',day:1,selected:1,sign:0}
  return experiment(state,save,initial,patternsGaps[5],(s,change)=>{
    const down=s.mode==='down'
    const direction=down?-1:1
    const rows=ceilingDays(s.mode)
    const days=rows.slice(0,s.day+1)
    const index=s.selected
    const previous=days[index-1]
    const {price,maximum}=limitSpace(previous,direction)
    const rule=el('p','note','沪市主板普通股正常限幅日，上下各限昨收的 10%，排队也未必成交。没有这个比例限制时不套用。')
    rule.append(revisit({id:'A4',part:2,label:'回看排队'},'限幅日'))
    const folded=more('这把尺用在哪里？',rule)
    const options=selectOne('日历情景',['up','open','down','cent','empty'],s.mode,mode=>change({...initial,mode}),
      mode=>({up:'第一天封在上限',open:'盘中回到 51',down:'连续在下限',cent:'改昨收为 50.05',empty:'没有成交'}[mode]))
    if (s.mode==='empty') return {items:[options,marketChart({bars:[rows[0],null],title:'今天没有成交'}),folded],
      result:'没成交就不画一字。仅凭挂在上限的委托，不能填成交价。'}
    if (s.mode==='cent') return {items:[options,marketChart({bars:[rows[0]],title:'换一个昨收',
      baseline:{price,label:'上限 '+money(price)+' 元'}}),folded],
      result:'取到分，今天最多到 '+money(price)+' 元。',formula:'50.05 × 1.10 ＝ 55.055，四舍五入到分。'}
    const gap=space(previous,days[index])
    const chart=marketChart({bars:withTail(days,s.sign),title:'第 '+index+' 天的尺',selected:index,
      cover:2-s.day,reads:['low','close','volume'],baseline:{price:previous.close,label:'昨收 '+money(previous.close)+' 元'},
      gap:gap.width||gap.touch?{left:index-1,right:index,lower:gap.lower,upper:gap.upper,reverse:down,label:'实际空 '+money(gap.width)+' 元'}:undefined})
    const turns=s.day===1?row(action('turn',s.mode==='open'?'看第二天':'第二天仍封住',()=>change({day:2,selected:2}),true)):
      switches('量哪一道',[1,2],index,selected=>change({selected}),n=>n===1?'第一道':'第二道')
    const items=[options,chart,turns]
    if (s.day===2) {
      items.push(action('yesterday','翻回第一天',()=>change({day:1,selected:1,sign:0})),branches(s.sign,sign=>change({sign})))
    }
    const outside=action('outside',money(price+direction*.01)+' 元超出当日'+(down?'下限':'上限'),()=>{})
    outside.disabled=true
    items.push(outside,folded)
    return {items,formula:money(previous.close)+(down?' × 0.90':' × 1.10')+' ＝ '+money(price)+' 元。'+
      (s.mode==='open'&&index===1?'开高 5 元，盘中回到昨高。':''),
      result:'当天最'+(down?'低':'高')+'能到 '+money(price)+' 元，最多空 '+money(maximum)+' 元。'+
        '实际空 '+money(gap.width)+' 元。'+endText(days,s.sign)}
  },s=>s.day===2)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const patternsLab={1:foldLab,2:positions,3:edges,4:notes,5:calendar}
