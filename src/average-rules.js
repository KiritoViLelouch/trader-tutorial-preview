import {el} from './dom.js'
import {money} from './numbers.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {revisit} from './revisit.js'
import {averageFigure,averageView} from './average-figure.js'
import {marketChart} from './market-chart.js'
import {distance,inYuan,missing,patterns,ruleTrace,windowAt} from './averages-math.js'
import {twoOpens} from './average-receipts.js'
import {averagesGaps} from './averages.js'

const names=patterns.map(p=>p.name)
const note=text=>el('p','note',text)
const side=v=>v>0?'线上':v<0?'线下':'收盘价正好等于均价'
const priceLabel=v=>v==null?'还不到三天，算不出 3 日均价':money(v/300,2,true)+' 元'
const buyGuesses=['比买价高','比买价低','相同']
const sellGuesses=['卖后便宜了','卖后变贵了','相同']

/** 每张图有自己的进度、预测和下一个开盘。换一张看再回来，猜过的话仍在。 */
function cleanSheet() {
  return {limit:3,day:3,attempts:[],miss:false,reason:'',hit:false,yesterday:-1,guess:-1,owned:-1,
    route:-1,shown:0,short:false}
}

function planNote(selling) {
  const copy=note('每段都从 10,000 元现金开始。看完收盘价再画圈。假设下一个交易日开盘时可以'+
    (selling?'卖出 100 股旧股，隔天开盘买回。':'买 100 股新股，隔天开盘卖掉。新买的当天不能卖。')+
    '开盘价就用前一天的收盘价，先不算费用。 ')
  copy.append(revisit({id:'A3',part:1,label:'回看可卖股数'},'第 12 章第 '+(selling?4:3)+' 节'))
  return more('试算怎样成交？附八种位置对照',copy)
}

function yesterdayLine(number) {
  const {name,closes}=patterns[number-1]
  const diff=distance(closes,closes.length-1)
  return name+'昨天收 '+money(closes.at(-2))+' 元，收盘价减去 3 日均价是 '+priceLabel(diff)+'，在'+side(diff)+'。'
}

/** 两段的前缀长度不同。先用全段算线，再取同一位置的五根对齐，后续仍盖着。
 * @param {number} number */
function yesterdayFigure(number) {
  const {closes,name}=patterns[number-1]
  const view=averageView(closes,[3],{selected:closes.length-2})
  const previous=inYuan(windowAt(closes,3,closes.length-1))
  const min=number<=4?45:49
  const priceRange={min,max:min+10,ticks:[1,3,5,7,9].map(k=>k+min)}
  return marketChart({...view,bars:view.bars.slice(-5),selected:3,points:[3],part:'close',
    lines:view.lines.map(line=>({...line,values:line.values.slice(-5)})),
    title:name+' · 昨天',baseline:{price:previous},priceRange})
}

/** @param {boolean} selling @returns {import('./story.js').Lab} */
export function patternLab(selling) {
  const options=selling?[5,6,7,8]:[1,2,3,4]
  const guesses=selling?sellGuesses:buyGuesses
  return (state,save)=>{
    const initial={number:options[0],pages:options.map(()=>cleanSheet()),compare:0}
    return experiment(state,save,initial,averagesGaps[selling?4:3],(s,change)=>{
      const number=s.number
      const index=options.indexOf(number)
      const page=s.pages[index]
      const {limit,day,hit,shown,guess,route,owned,attempts}=page
      const example=patterns[number-1]
      const patch=(part,focus='',answer=false)=>{
        const apply=answer?change.answer:change
        apply({pages:s.pages.map((p,i)=>i===index?{...p,miss:false,...part}:p)},focus)
      }
      const miss=problem=>patch({miss:true,...problem},'mark',true)
      const choose=n=>change({number:n,compare:0})
      const {prices,previous,now,reason}=ruleTrace(number,limit,route,shown)
      const yesterday=inYuan(windowAt(prices,3,limit-1))
      const dayBefore=day>1?distance(prices,day-1):null
      const inner=index===1||index===2
      const sister=number+(index===1?1:-1)
      const canCompare=inner&&hit&&s.pages[options.indexOf(sister)].hit
      const select=selectOne('找哪种位置',options,number,choose,n=>names[n-1]+(selling?' · 卖方第 '+(n-4)+' 条':''))
      const pins=attempts.map(n=>({index:n-1,price:prices[n-1]}))
      const chart=averageFigure(prices,[3],{selected:day-1,title:example.name+' · 第 '+day+' 根',
        cover:2-shown,points:[day-1,limit-2],pins,baseline:yesterday!=null&&inner?
          {price:yesterday,from:limit-2,to:limit-1}:undefined,
        divider:shown?{after:limit-1}:undefined},day=>patch({day,reason:''}))
      const guide=el('div')
      for(const p of patterns) guide.append(note(p.name+' · '+p.description))
      const items=[select,note(example.description),chart]
      if (!hit) {
        items.push(more('对照八种位置',guide))
        const step=()=>{
          if (!reason) return patch({reason:'先核对这一天，再看右边。'})
          const next=limit+1
          patch({limit:next,day:next,yesterday:-1,reason:''})
        }
        const circle=()=>{
          const problem=missing(prices,day,number)
          const circles=attempts.includes(day)?attempts:attempts.concat(day)
          if (problem) return miss({attempts:circles,reason:'圈在第 '+day+' 根。'+problem})
          if (selling&&inner) {
            if (page.yesterday===-1) return patch({reason:'先点昨天收盘在 3 日线哪边。'})
            if (page.yesterday!==(previous>0?0:1)) return miss({reason:'再看前一根。昨天收盘价减去 3 日均价是 '+priceLabel(previous)+'。'})
          }
          patch({hit:true,attempts:circles,reason:''},'',true)
        }
        if (selling&&inner&&dayBefore!=null) {
          items.push(switches('昨天的位置',[0,1],page.yesterday,
            yesterday=>patch({yesterday,reason:''}),i=>i?'昨天收盘价低于均线':'昨天收盘价高于均线'))
        }
        items.push(row(action('next','再放一天',step,true),action('mark','圈这里',circle)))
        const sample=index===0
        const message=sample?reason?'看示范。'+reason:'这一天均线开始转向，收盘价也到了线的另一边。点「圈这里」试试。':
          index===1?'先查昨天收在线的哪边。':'点一根 K 线，看看这一天符不符合条件。'
        const difference=distance(prices,day)
        return {items,judgment:page.miss?judged(false,'','还有条件没满足。'):undefined,formula:'第 '+day+' 根的收盘价减去 3 日均价是 '+priceLabel(difference)+'。',result:page.reason||message}
      }
      if (canCompare&&s.compare) {
        const pair=el('div','averages-pair')
        for (const id of options.slice(1,3)) {
          const figure=yesterdayFigure(id)
          figure.toggleAttribute('data-current',id===s.compare)
          pair.append(figure)
        }
        const other=s.compare===number?sister:number
        const switchDay=action('other','换看'+names[other-1]+'的昨天',()=>change({compare:other}))
        const back=action('return','回到原来的图',()=>change({compare:0}))
        return {items:[pair,row(switchDay,back)],formula:'虚线是昨天的 3 日线。两个刻度相同。',
          result:yesterdayLine(options[1])+yesterdayLine(options[2])}
      }
      if (canCompare) items.push(action('compare','把两张图的昨天对齐',()=>change({compare:number})))
      const details=planNote(selling)
      details.append(guide)
      const matched='圈在第 '+limit+' 根。昨天在'+side(previous)+'，今天收盘价减去 3 日均价是 '+priceLabel(now)+'。'
      if (guess<0) {
        items.push(note(selling?
          '假设有旧股。第 '+(limit+1)+' 天开盘卖，第 '+(limit+2)+' 天开盘买回。猜买回价会怎样？':
          '第 '+(limit+1)+' 天开盘买，第 '+(limit+2)+' 天开盘卖。猜卖价和买价比会怎样？'))
        items.push(switches('先猜接下来会怎样',[0,1,2],-1,guess=>patch({guess}),i=>guesses[i]),details)
        return {items,judgment:judged(true,'这一步圈对了。',''),result:matched}
      }
      if (selling) {
        items.push(switches('起点',[1,0],owned,owned=>patch({owned,route:-1,shown:0,day:limit,short:false}),
          n=>n?'之前买的 100 股还在手里':'没有旧股'))
        if (owned!==1) {
          items.push(details)
          return {items,formula:matched,result:owned===0?'你手里没有股票，这张卖单未执行。这一次不算赚，也不算亏。':'先选你手里有没有以前买的股票。'}
        }
      }
      const changePath=n=>patch({route:n,shown:1,day:limit+1,short:false})
      items.push(switches('选后面的一段走势',[0,1],route,changePath,i=>i?'换一种后来的走势':'原记录'))
      const saved='先猜“'+guesses[guess]+'”。'
      if (!shown) {
        items.push(details)
        return {items,formula:matched,result:saved+'现在点「原记录」，看看接下来发生了什么。'}
      }
      const first=prices[limit-1]
      const second=prices[limit]
      const trade='第 '+(limit+1)+' 天开盘'+(selling?'卖出':'买入')+' 100 股，按 '+money(first)+' 元成交。'
      if (shown===1) {
        items.push(action('finish','再看下一个交易日开盘',()=>patch({shown:2,day:limit+2}),true))
        if (!selling||!canCompare) items.push(details)
        return {items,formula:saved+trade,result:selling?'只卖了，还没买回。':'今天买的今天不能卖，等下个交易日。'}
      }
      const initial={cash:page.short?moneyToStart(first,second):10000,shares:selling?100:0}
      const receipt=twoOpens({buy:!selling,first,second,initial})
      const {day2,gross}=receipt
      if (selling&&second>first) items.push(action('short',page.short?'恢复原现金':'要是买回来还差一分钱呢？',
        ()=>patch({short:!page.short})))
      if (selling) items.push(note('一直拿着 '+initial.shares+' 股、'+money(initial.cash)+' 元。卖后买回这边有 '+
        day2.shares+' 股、'+money(day2.cash)+' 元。'))
      if (!selling||!canCompare) items.push(details)
      const formula=saved+trade+'第 '+(limit+2)+' 天开盘'+(gross==null?'报价':selling?'买回价':'卖出价')+' '+money(second)+' 元。'
      const result=gross==null?'买回股票还差 0.01 元。这次只卖掉了，没买回来，不能算完整的一轮。':
        selling?'最后都拿着 100 股。先不算费用，卖掉再买回比一直拿着'+(gross>0?'多':'少')+'留 '+money(Math.abs(gross))+' 元。':
          '圈在第 '+limit+' 根。还没扣费用，这次的盈亏是 '+money(gross,2,true)+' 元。'
      return {items,formula,result}
    },s=>s.pages.some(p=>p.shown===2))
  }
}

// 100 股的买回差价，刻意少给一分。在收盘试算完成后才可切换。
function moneyToStart(first,second) {
  return (Math.round(second*100)-Math.round(first*100))-.01
}
