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
const endText=(bars,sign)=>sign?'这样走，第二天的收盘价是 '+money(bars.at(-1).close+sign)+' 元。':''
const summary=b=>'合起来看，开盘价是 '+money(b.open)+'，高 '+money(b.high)+'，低 '+money(b.low)+'，收 '+money(b.close)+' 元，成交了 '+whole(b.volume)+' 股。'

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
    const options=selectOne('换一个两天的例子',[0,1,2,3],group,
      sample=>change({sample,joined:first&&sample<2?s.joined:false,half:false,edge:false,sign:0}),
      n=>['第二天开得更高，收在 51 元','第二天收盘改成 52 元','从昨天的实体里跌出去','从昨天的实体里涨出去'][n])
    const chart=marketChart({bars:withTail(bars,s.sign),selected:focus,title:s.joined?'把两天合成一根 K 线':'先看前三天，再看最后两天',
      fold:s.joined?undefined:{from:3,to:4},part:s.joined?'upper':'open',
      divider:{after:2},reads:s.joined?['open','close','volume']:['open','high','close'],
      baseline:s.half?{price:mid,label:'第一天实体中点 '+money(mid)+' 元'}:undefined})
    const controls=row(action('fold',s.joined?'重新分成两根':'把两天合起来',()=>change({joined:!s.joined}),true),
      first?action('mid','标出第一天实体的中点',()=>change({half:!s.half})):
        action('edge',s.edge?'再让价格越过那条线':'正好停在那条线上',()=>change({edge:!s.edge,sign:0})))
    const reason=first?(penetrate?'第二天跌回了第一天的实体里，跌过了中点。这里叫乌云线。':'收盘价恰好到中点，没有跌过中点。'):
      out?'开盘价在昨天的实体里，收盘价越过'+(group===2?'昨天的最低价':'昨天的最高价')+'。这是挽袖线的一种叫法。':'收盘价刚好碰到线，没越过。'
    const formula=s.half?'（'+a.open+' ＋ '+a.close+'）÷ 2 ＝ '+mid+' 元。':
      s.joined?summary(bar)+'上影 '+money(segments(bar).upper)+' 元。':'昨天开 '+money(a.open)+' 元，收 '+money(a.close)+' 元。'
    return {items:[options,chart,controls,branches(s.sign,sign=>change({sign}))],formula,
      result:'次日 '+last.open+' → '+last.close+' 元。合起来是'+kind+'。'+reason+endText(bars,s.sign)}
  },s=>s.joined)
}

/** @type {import('./story.js').Lab} */
function positions(state,save) {
  const initial={example:1,down:false,changed:false,wicks:false,joined:false,sign:0}
  return experiment(state,save,initial,patternsGaps[2],(s,change)=>{
    const {example:n,down,changed}=s
    const {bars,bar,a,b,place,delta,distance,tops}=inspect(n,down,changed)
    const last=bars.length-1
    const title=n===3?'小实体在上方':n===4?'比较两天的最高价':n===5?'先看前三根收盘':'先看第一天的实体'
    const strip=selectOne('换一个组合看',examples.map((_,i)=>i),n,example=>change({...initial,example,
      down:example>=6?example===6:down,wicks:example===4||example===5}),i=>examples[i])
    const lookup=selectOne('按名字找组合',[0,1,2,3,4,5],0,i=>{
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
      action('merge',s.joined?'收起合起来的 K 线':'只合并最后两天',()=>change({joined:!s.joined})))
    if (n===4) controls.append(action('same',changed?'把第二天的最高价改成 54 元':'把第二天的最高价改成 53 元',()=>change({changed:!changed,wicks:true})))
    const leads=switches('只改前面的走势',[false,true],down,d=>change({down:d,example:n>=6?d?6:7:n,sign:0}),
      d=>d?'前面先跌了一段':'前面先涨了一段')
    const changeText=delta?'今天和昨天收盘价的差是 '+money(delta,2,true)+' 元':'和昨天收盘价一样'
    const result=n<=2?'今天收在昨天实体'+place+'，'+changeText+'。'+
      (n===2&&!down?'前面涨过一段，今天只涨回昨天实体里一点，有人叫它高位切入线。':''):
      n===3?'小实体往上跳，隔 '+money(distance)+' 元，叫向上跳空星形线。两根影线还是可能碰到。':
      n===4?'两天的最高价'+(tops?'相差 '+money(tops)+' 元，两天合成的 K 线却没变。':'相同，都是 54.00 元。'):
      n===5?'前三天都收 51 元，最后一天收 46 元。'+(down?'前面跌了一段，这里就不叫“高档”。':'前面先涨了一段，再这样走，常叫高档横盘大阴线。'):
      '最后两天合起来，K 线还是一样。有人说'+(down?'“也许不再跌”。':'“也许继续涨”。')+'光凭这两种说法，都不能判断该不该买。'
    const find=el('div','bench-actions')
    find.setAttribute('role','group')
    find.setAttribute('aria-label','按册页或名称找组合')
    find.append(strip,lookup)
    return {items:[el('p','widget-note','这次换一组价格。点开第一个菜单，依次选 49.50 元、50 元和 51 元。选完 51 元，点下面的「查 K 线小册子」，找一找「高位切入线」。'),find,chart,controls,leads,branches(s.sign,sign=>change({sign}))],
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
      change({sample,covered:sample===4,sign:0,morning:false}),value=>value===3?'往下跳':value===4?'返回星形线':'今天开盘比昨天收盘高 3 元')
    const chart=marketChart({bars:withTail(withPrevious(rows),s.sign),title:s.covered?'先看两个实体':session+' · 看最近的两头相差多少',
      selected:1,hideWicks:s.covered?[0,1]:[],volume:false,reads:['high','low','close'],
      gap:!s.covered && (width||touch)?{left:0,right:1,lower,upper,reverse:!ascending,label:'宽 '+money(width)+' 元'}:undefined,
      band:!s.covered && !width && !touch?{from:0,to:1,low:Math.max(a.low,b.low),high:Math.min(a.high,b.high)}:undefined,
      baselines:s.covered?[]:[{price:ascending?a.high:a.low},{price:ascending?b.low:b.high}]})
    const items=[choices,chart]
    if (mode<3) items.push(switches('今天最低',[0,1,2],mode,sample=>change({sample,touched:s.touched||sample===1,sign:0}),
      n=>['最低还在 52','落到 51','落到 50'][n]))
    if (mode===3) items.push(el('p','widget-note','要看遮住的影线，先在上面的菜单里选「返回星形线」，再点「揭开影线」。'))
    if (mode===4) items.push(action('wicks',s.covered?'揭开影线':'盖住影线',()=>change({covered:!s.covered,sign:0})))
    if (mode<3) items.push(switches('记录时点',[true,false],s.morning,morning=>change({morning,sign:0}),v=>v?'只到上午':'全天收盘'))
    if (!s.covered&&!s.morning) items.push(branches(s.sign,sign=>change({sign})))
    const formula=s.covered?'两个实体之间相差 2 元。点「揭开影线」，再看两天的价格有没有重叠。':
      (ascending?'今天最低价 '+money(b.low)+' − 昨天最高价 '+money(a.high):'昨天最低价 '+money(a.low)+' − 今天最高价 '+money(b.high))+
      '。如果前一个价钱比后一个低，说明两天的价格有重叠，缺口就按 0 元算。'+(!s.morning&&mode<3?'合图 '+[bar.open,bar.high,bar.low,bar.close].map(v=>money(v)).join('、')+' 元。':'')
    return {items,formula,result:s.covered?'只看实体，判断不了两天之间有没有缺口。':
      '开盘比昨天收盘'+(openDiff>0?'高 ':'低 ')+money(Math.abs(openDiff))+' 元。到'+session+'，'+
      (s.morning?'暂时':'')+range+'。'+endText(rows,s.sign)+(s.touched || mode>=3?'':'点「落到 51」，看看缺口还在不在。')}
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
    const before=selectOne('出现缺口前，股价怎么走？',[0,1,2],background,background=>change({background}),n=>origins[n])
    const path=switches('后面怎么走？',[0,1],branch,branch=>change({branch}),n=>n?'乙路':'甲路')
    const chart=marketChart({bars:withTail(bars,sign),selected:bars.length-1,cover:3-day,
      gap:{left:3,right:4,lower:51,upper:51+left,label:'第一道还空 '+money(left)+' 元'},
      baseline:{price:51},title:'只看第一个缺口',reads:['low','close']})
    const choose=selectOne('便签',['',...tags],'',word=>{
      if (word) update({changes:[...changes,{at:day,word}]})
    },v=>v||(label?'再写一次，保留上次的判断':'先给缺口选个名字'))
    /** @type {HTMLElement[]} */
    const items=[before,path,chart,choose]
    if (!label) {
      items.push(el('p','note','还在原来的范围里，可能是普通缺口。刚走出去，可能是突破。接着往前走，可能是持续。很快又退回来，可能是竭尽。'))
      return {items,result:'先写今天看到的。等新记录来了再决定改不改。'}
    }
    const history=changes.map(({at,word})=>(at?'后 '+at+' 天':'当天')+' · '+word)
    if (day<3) items.push(action('reveal','多看一天',()=>update({day:day+1}),true))
    else items.push(branches(sign,sign=>update({sign})))
    const route=el('div','chart-records')
    for (const line of history) route.append(el('p','note',line))
    items.push(more('回看前几次的判断',route))
    const current=latest.word===label?'你没改名字':'改成“'+latest.word+'”'
    const formula=day?'每天还剩多宽？'+record.map(r=>money(r.remaining)).join(' → ')+' 元。':'缺口刚出现时有 1.00 元宽。'
    const stage=day?'多看 '+day+' 天，'+current+'。':changes.length>1?'现在'+current+'。':''
    return {items,formula,result:'你一开始选了“'+label+'”。'+stage+reason+endText(bars,sign)}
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
    const rule=el('p','note','上海主板普通股在正常有涨跌幅限制的日子里，比昨天收盘价最多涨跌 10%。排队也未必能成交。没有这个限制时，不能这样算。')
    rule.append(revisit({id:'A4',part:2,label:'回看排队'},'限幅日'))
    const folded=more('这把尺用在哪里？',rule)
    const options=selectOne('换一种走势',['up','open','down','cent','empty'],s.mode,mode=>change({...initial,mode}),
      mode=>({up:'第一天一直涨停',open:'中途回到 51 元',down:'连续两天跌停',cent:'昨天收盘改成 50.05 元',empty:'没有成交'}[mode]))
    if (s.mode==='empty') return {items:[options,marketChart({bars:[rows[0],null],title:'今天没有成交'}),folded],
      result:'没成交就不画一字线。有人按涨停价排队，不等于有人按这个价买到了。'}
    if (s.mode==='cent') return {items:[options,marketChart({bars:[rows[0]],title:'换一个昨天的收盘价',
      baseline:{price,label:'上限 '+money(price)+' 元'}}),folded],
      result:'四舍五入到分，今天最高能到 '+money(price)+' 元。',formula:'50.05 × 1.10 ＝ 55.055，四舍五入到分。'}
    const gap=space(previous,days[index])
    const chart=marketChart({bars:withTail(days,s.sign),title:'第 '+index+' 天的尺',selected:index,
      cover:2-s.day,reads:['low','close','volume'],baseline:{price:previous.close,label:'昨天收盘价 '+money(previous.close)+' 元'},
      gap:gap.width||gap.touch?{left:index-1,right:index,lower:gap.lower,upper:gap.upper,reverse:down,label:'实际缺口有 '+money(gap.width)+' 元'}:undefined})
    chart.classList.add('price-limit-days')
    const turns=s.day===1?row(action('turn',s.mode==='open'?'看第二天':'第二天仍封住',()=>change({day:2,selected:2}),true)):
      switches('你想量哪个缺口？',[1,2],index,selected=>change({selected}),n=>n===1?'第一道':'第二道')
    const items=[options,chart,turns]
    if (s.day===2) {
      items.push(action('yesterday','翻回第一天',()=>change({day:1,selected:1,sign:0})),branches(s.sign,sign=>change({sign})))
    }
    const outside=action('outside',money(price+direction*.01)+' 元超出当日'+(down?'下限':'上限'),()=>{})
    outside.disabled=true
    items.push(outside,folded)
    const edges=gap.ascending?
      '昨天最高 '+money(previous.high)+' 元，今天最低 '+money(days[index].low)+' 元。':
      '昨天最低 '+money(previous.low)+' 元，今天最高 '+money(days[index].high)+' 元。'
    const queue=s.mode==='open'?'':'这天成交了 '+days[index].volume+' 股，有人买到了，也有人卖掉了。'+
      (down?'跌停时，你排在后面，可能轮不到你卖。':'涨停时，你排在后面，可能轮不到你买。')
    return {items,formula:money(previous.close)+(down?' × 0.90':' × 1.10')+' ＝ '+money(price)+' 元。'+
      (s.mode==='open'&&index===1?'开盘时高了 5 元，后来又回到昨天的最高价。':''),
      result:'当天最'+(down?'低':'高')+'能到 '+money(price)+' 元，缺口最宽能有 '+money(maximum)+' 元。'+
        edges+'实际缺口有 '+money(gap.width)+' 元。'+queue+endText(days,s.sign)}
  },s=>s.day===2)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const patternsLab={1:foldLab,2:positions,3:edges,4:notes,5:calendar}
