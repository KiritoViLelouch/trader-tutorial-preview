import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {marketChart,marketSketch} from './market-chart.js'
import {oneLater,withPrevious,moveText} from './chart-data.js'
import {minuteLayers} from './minute-layers.js'
import {judged,action,adjusters,experiment,row,switches} from './experiment.js'
import {branches,more} from './chart-tools.js'
import {revisit} from './revisit.js'
import {tradesGaps} from './trades.js'
import {voices} from './trades-voices.js'
import {describe,twoDays,minutes,tickets,initialQueue,queueStep,queueDay,lowDays,lowSet,
  recent,current,amounts,cutoff,followMark,samples,rule} from './trades-math.js'

const note=text=>el('p','note',text)
const later=(bars,sign)=>sign?[...bars,oneLater(bars.at(-1).close,sign)]:bars
const tail=(close,sign)=>sign?'这条路次日收 '+money(close+sign)+' 元。':''
const withOne=(list,value)=>list.includes(value)?list:[...list,value]

/** @type {import('./story.js').Lab} */
function conversation(state,save) {
  const initial={volume:600,close:52,volumes:[],prices:[],sign:0,alone:false,pair:0,role:0}
  return experiment(state,save,initial,tradesGaps[1],(s,change)=>{
    const {volume,close,volumes,prices}=s
    const priced=volumes.length===3
    const free=prices.includes(50)&&prices.includes(48)
    const cleared={sign:0,pair:0,role:0}
    const {volumeDiff,change:diff,name}=describe(volume,close)
    const bars=twoDays(volume,close)
    const items=[marketChart({bars:later(s.alone?[{...bars[1],previous:null}]:bars,s.sign),
      selected:s.alone?0:1,part:'volume',title:s.alone?'今天一张票':'昨收 50 元 · 400 股',
      reads:s.alone?['close','volume']:['close','volume','change']})]
    if (!priced||free||volume!==600) {
      items.push(switches('成交股数',[200,400,600],volume,
        v=>change({...cleared,volume:v,volumes:withOne(volumes,v)}),
        v=>whole(v)+' 股'+(volumes.includes(v)&&!free?' ✓':'')))
    }
    if (priced&&(volume===600||free)) {
      items.push(switches('收盘价',[52,50,48],close,
        c=>change({...cleared,close:c,prices:withOne(prices,c)}),c=>'收 '+c+' 元'))
    }
    if (!priced) items.push(note('收盘固定 52 元。试过 '+volumes.length+' / 3 张量票。'))
    else if (!free) items.push(note(volume===600?'成交固定 600 股。试试收平和收低。':'选 600 股，留下这张票再换收盘。'))
    if (free) {
      items.push(action('alone',s.alone?'放回昨天':'拿走昨天',()=>change({...cleared,alone:!s.alone})))
    }
    if (s.alone) return {items,result:'今天成交 '+whole(volume)+' 股，收 '+close+' 元。缺昨天的记录。'}
    const actors=voices[name][s.pair]
    const words=el('div','trade-voices')
    if (s.role) words.append(note('买家可能说，“'+actors.buyer+'。”'))
    if (s.role===2) words.append(note('卖家可能说，“'+actors.seller+'。”'))
    items.push(words)
    const label=s.role===0?'我来买，愿意出什么价':s.role===1?'换成卖家，我为什么肯卖':'翻开另一对人'
    items.push(action('voices',label,()=>change(s.role===2?{pair:1-s.pair}:{role:s.role+1})))
    items.push(branches(s.sign,sign=>change({sign})))
    const qty=volumeDiff===0?'和昨天成交一样多':'比昨天'+(volumeDiff>0?'多':'少')+'成交 '+whole(Math.abs(volumeDiff))+' 股'
    const price=diff?'收盘'+moveText(diff,'元',0):'收平'
    return {items,result:qty+'，'+price+'，叫'+name+'。'+tail(close,s.sign)}
  },s=>s.prices.includes(48)&&s.prices.includes(50))
}

/** @type {import('./story.js').Lab} */
function intraday(state,save) {
  const initial={group:0,counts:[0,0],selected:-1,daily:false,gap:false,sign:0}
  return experiment(state,save,initial,tradesGaps[2],(s,change)=>{
    const {counts,group,daily,selected}=s
    const n=counts[group]
    const both=counts.every(k=>k===5)
    const name=group?'乙':'甲'
    const items=[]
    if (daily) {
      const a=minutes(tickets(0)).bar
      const b=minutes(tickets(1)).bar
      items.push(minuteLayers({rows:[],selected:-1,daily:a,compare:b,label:'甲乙两份日线重叠'}))
      items.push(action('unfold','再打开分时',()=>change({daily:false,sign:0})))
      if (s.sign) {
        items.push(marketSketch({bars:[a,oneLater(a.close,s.sign)],volume:true,alt:'两个样本都可以接这条后续'}))
      }
      items.push(branches(s.sign,sign=>change({sign})))
      return {items,result:'日线和量柱完全重合。哪一分钟最热闹？'+tail(a.close,s.sign)}
    }
    if (counts[0]===5 && (group||counts[1])) {
      items.push(switches('两份分时',[0,1],group,g=>change({group:g,selected:-1,gap:false}),g=>g?'乙 · 回落时多':'甲 · 涨时多'))
    }
    const tape=tickets(group).slice(0,n)
    if (s.gap) tape[3]={time:'10:03',price:null,volume:null}
    const {rows,amount,average,peaks,bar}=minutes(tape)
    const end=rows.at(-1)
    items.push(minuteLayers({rows:rows.slice(0,4),selected,daily:null,label:name+' · '+(n===5?'上午四分钟':end?.time??'第一笔前')},
      index=>change({selected:index},'minute-pick-'+index)))
    if (n<5) {
      items.push(action('next',n===4?'看收盘':n?'下一分钟':'走到 10:00',()=>{
        const next=counts.slice()
        next[group]++
        change({counts:next,selected:-1})
      },true))
    }
    if (n>=4) items.push(action('missing',s.gap?'补回无新成交的记录':'假如没收到 10:03 的资料',
      ()=>change({gap:!s.gap,selected:3})))
    if (s.gap) return {items,result:'10:03 缺记录。累计、均价暂停计算，不能当作成交了 0 股。'+(n===5?'末笔收到，收盘 50 元。':'')}
    if (!n) return {items,result:'开盘以来还没成交，最近价和均价都留空。'}
    if (n<5) return {items,formula:end.volume?'价乘股数，逐笔累加。总金额 ÷ 总股数 ＝ '+money(average)+' 元。':'上一笔价格和均价延续。',
      result:end.time+' '+(end.volume?'这分钟新成交 '+whole(end.volume)+' 股。点柱子查累计。':'确认没有新成交，量柱记 0 股。')}
    items.push(note('其余时段无新成交。15:00 另成 200 股，正式收盘 '+money(bar.close)+' 元。'))
    items.push(both?action('combine','压成日线',()=>change({daily:true}),true):
      action('move','把 300 股从第二笔拨到第三笔',()=>change({group:1,selected:-1}),true))
    const peak=peaks[0]
    return {items,formula:'全天 '+money(amount)+' 元 ÷ '+whole(bar.volume)+' 股 ＝ 均价 '+money(average)+' 元。',
      result:'最多的一分钟在 '+peak.time+'，那时成交价 '+money(peak.last)+' 元，成交 '+whole(peak.volume)+' 股。'}
  },s=>s.daily)
}

const yesterdayOnBoard={label:'昨天',open:50,high:51,low:49,close:50,volume:600}
const first=queueStep(initialQueue,{sell:100})
const events={
  none:initialQueue,empty:initialQueue,first,waiting:queueStep(first,{sell:0}),
  more:queueStep(first,{sell:500}),extra:queueStep(first,{sell:900}),
  cancel:queueStep(first,{cancel:800}),refuse:queueStep(first,{cancel:900})
}

/** 一圈 100 股，从左边先排的开始配。已撤的单从右边划掉。
 * @param {typeof initialQueue} queue */
function queueMarks(queue) {
  const strip=el('div','queue-strip')
  strip.setAttribute('aria-hidden','true')
  for (let i=0;i<9;i++) {
    const sold=i*100<queue.done
    const cancelled=i*100>=queue.done+queue.waiting
    strip.append(el('span',sold?'queue-filled':cancelled?'queue-crossed':'',sold?'✓':cancelled?'×':''))
  }
  return strip
}

/** @type {import('./story.js').Lab} */
function lineUp(state,save) {
  const initial={event:'none',sign:0,hidden:false}
  return experiment(state,save,initial,tradesGaps[3],(s,change)=>{
    const queue=events[s.event]
    const bar=queueDay(queue)
    const pick=event=>change({event,sign:0,hidden:false})
    const items=[marketChart({bars:bar?later([yesterdayOnBoard,bar],s.sign):[yesterdayOnBoard,null],
      title:'55 元买队 · 昨量 600 股',selected:bar?1:null,part:'volume',reads:['close','volume']})]
    if (!s.hidden) {
      items.push(queueMarks(queue),note('每圈 100 股。空圈还在等，✓ 已成交，× 已撤回。'))
    }
    if (s.event==='none'||s.event==='empty') {
      items.push(row(action('single','只卖 100 股',()=>pick('first'),true),
        action('empty','一直无人卖',()=>pick('empty'))))
    } else if (['first','waiting','refuse'].includes(s.event)) {
      items.push(adjusters('随后卖来多少股',action('waiting','暂时没人再卖',()=>pick('waiting')),
        action('more','再卖 500 股',()=>pick('more')),action('extra','再来 900 股',()=>pick('extra'))))
      items.push(adjusters('试撤多少股',action('remove','撤去还在等的 800 股',()=>pick('cancel')),
        action('refuse','试撤 900 股',()=>pick('refuse'))))
    } else items.push(action('single','回到首笔',()=>pick('first')))
    if (bar) {
      const next=branches(s.sign,sign=>change({sign}))
      items.push(action('hide',s.hidden?'看队伍':'遮住队伍',()=>change({hidden:!s.hidden})),
        s.sign?next:adjusters('下一天走哪条路',...next.children))
    }
    const example=note('沪市主板正常限幅日，昨收 50 元，上限 55 元。同价先排的先成交。这里只配对纸片。 ')
    example.append(revisit({id:'A4',part:2,label:'同价排队'},'第 11 章第 3 节'))
    items.push(more('为什么排在 55 元？',example))
    const formula=queue.refused?'拒绝撤回。已成交的 100 股不能撤，只剩 800 股可以撤。':
      queue.unsold?'另有 '+whole(queue.unsold)+' 股没卖出。':queue.cancelled?'确认撤去 800 股。已成交的保留。':
        s.event==='waiting'?'没有新卖单，量不变。':''
    const text=queue.done?(queue.waiting?'还缺愿卖的股。':'买队已空。'):'还没有成交，今天不画日线。'
    const result=s.hidden?'只看成交的 '+whole(queue.done)+' 股，猜不出还有多少在等。':
      '已成交 '+whole(queue.done)+' 股，仍有 '+whole(queue.waiting)+' 股在等。'+text
    return {items,formula:s.hidden?'':formula,result:result+tail(55,s.sign)+(s.sign?'原队不带到次日。':'')}
  },s=>!['none','first'].includes(s.event))
}

const priorVolumes=recent.map(d=>d.volume)
const threshold=cutoff(priorVolumes,0,3).threshold

/** @type {import('./story.js').Lab} */
function unusual(state,save) {
  const initial={pinned:false,card:0,shown:false,guess:-1,low:false,price:-1,size:-1,lastRuler:'',sign:0,day:3}
  return experiment(state,save,initial,tradesGaps[4],(s,change)=>{
    if (s.low) {
      const {prices,volumes,days}=lowDays(lowSet)
      const ready=s.price===1&&s.size===1
      const compare=describe(lowSet[3].volume,lowSet[3].close,lowSet[2])
      const matches=ready?days.map(day=>day-1):[]
      const items=[marketChart({bars:later(lowSet,s.sign),selected:s.day,title:'五天一起比 · 两样都靠低',
        emphasis:matches,reads:['close','volume']},day=>change({day}))]
      items.push(note('从小到大，各点第二个数。等于它的也算。'))
      items.push(switches('收盘价',[0,1,2,3,4],s.price,price=>change.answer({price,lastRuler:'price'}),i=>prices[i]+' 元'))
      items.push(switches('成交量',[0,1,2,3,4],s.size,size=>change.answer({size,lastRuler:'size'}),i=>volumes[i]+' 股'))
      items.push(row(action('back','回到三倍线',()=>change({low:false,day:3,sign:0})),
        action('four','对比第 4 天',()=>change({day:3}))))
      if (ready) items.push(branches(s.sign,sign=>change({sign,day:3})))
      const text=ready?'界线是 '+prices[1]+' 元、'+volumes[1]+' 股。第 '+days.join('、')+' 天都不超过这两条线。':
        [s.price,s.size].some(x=>x>=0&&x!==1)?'从左边最小的数开始，往右数到第二格。':'点两把尺，找出两样都靠低的日子。'
      const last=s.lastRuler==='price'?s.price:s.size
      const judgment=s.lastRuler ? judged(last===1,ready?'两把尺都对了。':'这一把对了。','要从小到大数第二格。',
        (s.lastRuler==='price'?'收盘价':'成交量')+last) : undefined
      return {items,judgment,formula:ready?'第 4 天比第 3 天多成交 '+compare.volumeDiff+' 股，收盘涨 '+compare.change+' 元，仍是'+compare.name+'。':'',
        result:text+tail(52,s.sign)}
    }
    const volume=amounts[s.card]
    const bars=withPrevious(s.shown?[...recent,current(volume)]:recent)
    const items=[marketChart({bars:later(bars,s.sign),selected:s.shown?3:null,title:'前三天 400、400、100 股',
      volumeThreshold:s.pinned?{amount:threshold,label:'三倍线 '+whole(threshold)+' 股',ceiling:Math.max(...amounts)}:undefined,
      cover:s.shown?0:1,reads:['volume'],part:'volume'})]
    if (!s.pinned) {
      items.push(action('pin','钉住三倍才圈',()=>change({pinned:true}),true))
      return {items,result:'前三天平均 300 股。先定规则，再翻今天的记录。这是本题的约定。'}
    }
    if (!s.shown) {
      items.push(row(...['圈','不圈'].map((label,guess)=>action('decide'+guess,label+'，揭开量柱',()=>change.answer({guess,shown:true})))))
      return {items,formula:'（400 ＋ 400 ＋ 100）÷ 3 × 3 ＝ '+whole(threshold)+' 股。',
        result:'第 '+(s.card+1)+' 张票上写了 '+whole(volume)+' 股，到了线就圈。你来判断。'}
    }
    const test=cutoff(priorVolumes,volume,3)
    const good=test.hit===(s.guess===0)
    items.push(action('next',s.card===amounts.length-1?'从第一张再来':'下一张量票',
      ()=>change({card:(s.card+1)%amounts.length,shown:false,guess:-1,sign:0}),true))
    items.push(action('low','找价格和量都靠低的日子',()=>change({low:true,sign:0})))
    items.push(branches(s.sign,sign=>change({sign})))
    return {items,formula:whole(volume)+' ÷ '+whole(test.average)+' ＝ '+money(test.times)+' 倍。',
      judgment:judged(good,'和事先的约定一致。','再看这张票有没有到线。'),
      result:'事先定的是 '+whole(threshold)+' 股，今天'+(test.hit?'达到，圈。':'没到，不圈。')+tail(50,s.sign)}
  },s=>s.shown)
}

const groups=['甲','乙','丙']
const boundary='前四天收盘都在 '+rule.low+' 到 '+rule.high+' 元之间，含两端。第四天成交至少是前三天平均的两倍。'
const decision='后面两天只看最后一天收盘，高过 51 元才计入，刚好 51 元不算。'

/** @type {import('./story.js').Lab} */
function records(state,save) {
  const initial={locked:false,marked:false,group:0,counts:[0,0],hide:false,reverse:false}
  return experiment(state,save,initial,tradesGaps[5],(s,change)=>{
    if (!s.locked) {
      return {items:[note(boundary),action('lock','定好条件，再看四天',()=>change({locked:true}),true)],
        result:decision+'揭开后不改这两个问题。'}
    }
    const {rows,test,above,close,diff}=followMark(s.group,s.counts[s.group],s.reverse)
    const current=s.counts[s.group]
    const named=groups[s.group]
    const period=rows.length
    const items=[marketChart({title:s.marked?named+' · 到第 '+period+' 天':'只看头四天',bars:rows,cover:6-period,
      band:{from:0,to:3,low:rule.low,high:rule.high},selected:period-1,
      pins:s.marked?[{index:3,price:rows[3].close}]:[],reads:['close','volume'],
      volumeThreshold:{amount:test.threshold,label:'两倍线 '+whole(test.threshold)+' 股'}})]
    const formula='前三天平均 '+whole(test.average)+' 股，第四天是 '+money(test.times)+' 倍。'+
      (s.reverse?'次序反了，连着缩量消失。':'')
    if (!s.marked) {
      items.push(note(boundary),action('stamp','在这天做记号',()=>change({marked:true}),true))
      return {items,formula,result:'只用已经看到的四天，先留下一笔。'}
    }
    const {visible,hits,hidden}=samples(s.counts,s.hide)
    const done=s.counts.every(n=>n===2)
    const same=s.counts.every(n=>!n)
    if (same) {
      const twins=el('div','trade-twins')
      for (const mark of ['甲','乙']) {
        twins.append(marketSketch({bars:rows,volume:true,title:mark,alt:mark+'前四天和上面完全相同'}))
      }
      items.push(twins)
    }
    const advance=group=>{
      const counts=s.counts.slice()
      counts[group]=Math.min(2,counts[group]+1)
      change({group,counts})
    }
    if (!s.hide) {
      const paths=s.counts.map((n,i)=>{
        const label=n===0?(i===0?'找后来涨开的那份':i===1?'也看没涨的那份':'看丙的第五天'):
          n===1?groups[i]+' · 再看一天':'看'+groups[i]+'的最后一天收盘'
        const item=action('open'+i,label,()=>advance(i),n===1)
        if (n===2) item.setAttribute('aria-pressed',String(s.group===i))
        return item
      })
      items.push(row(...paths))
    }
    if (done) {
      items.push(row(action('reverse',s.reverse?'恢复前三天的量':'倒放前三天的量',()=>change({reverse:!s.reverse})),
        action('hide',s.hide?'恢复全部记录':'只留涨那份',()=>change({hide:!s.hide,group:0}))))
      if (!s.hide&&s.counts.length===2) items.push(action('third','再加丙',()=>change({counts:[2,2,0],group:2})))
    }
    items.push(more('再看固定条件',boundary+decision+'这四天里，可能有人愿意加价，也可能只是原来等的人正好按老价成交。'))
    const missing=current===0?'只到第四天。':'最后一天还没收盘，不能记成没涨。'
    const verdict=above==null?missing:named+'最后一天收盘 '+whole(close)+' 元，比第四天变动 '+money(diff,0,true)+' 元，'+(above?'高过':'没高过')+' 51 元。'
    const count=visible?'已走完的记录里，现在看得到 '+visible+' 份，'+hits+' 份高过 51 元。'+
      (hidden?'另有 '+hidden+' 份被遮住。':''):''
    return {items,formula,result:verdict+count+(visible===3?'当时三份都能做这个记号。':'')}
  },s=>s.counts.every(n=>n===2))
}

/** @type {Record<number,import('./story.js').Lab>} */
export const tradesLab={1:conversation,2:intraday,3:lineUp,4:unusual,5:records}
