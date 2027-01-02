import {marketChart} from './market-chart.js'
import {cloud,downInside,upInside,inspect,rising,falling} from './patterns-math.js'
import {mergeDays,withPrevious,oneLater} from './chart-data.js'
import {selectOne,branches} from './chart-tools.js'
import {money} from './numbers.js'

export const combinations=[
  {name:'乌云线',bars:withPrevious([...rising,...cloud]),text:'股价先涨了一段。今天开盘比昨天收盘高，收盘时却跌回昨天阳线的实体里，还跌过了实体的中点。'},
  {name:'挽袖线 · 从里面跌出去',bars:withPrevious([...rising,...downInside]),text:'开盘价在昨天的实体里，收盘价比昨天的最低价还低。'},
  {name:'挽袖线 · 从里面涨出去',bars:withPrevious([...falling,...upInside]),text:'开盘价在昨天的实体里，收盘价比昨天的最高价还高。'},
  {name:'向上跳空星形线',bars:inspect(3).bars,text:'小实体整个在前一个实体上面，两根影线还是可能碰到。'},
  {name:'高位切入线',bars:inspect(2).bars,text:'先涨一段，出现一根大阴线，接着是一根小阳线。第二天开得更低，收盘时才刚涨回前一天的实体里。'},
  {name:'高档横盘大阴线',bars:inspect(5).bars,text:'股价涨了一段以后，接连几天的收盘价都差不多。最后一天收盘价比开盘价低了一大截。'},
  {name:'跌了一段后的回升',bars:inspect(6,true).bars,text:'前面跌了一段。有人说“也许不再跌”。'},
  {name:'上涨中间歇一下',bars:inspect(7).bars,text:'前面涨了一段。有人说“也许继续涨”。'}
]
export const pairStart={item:0,later:0}

/** 和课文共用样本，只把查看位置写入查词页。
 * @param {typeof pairStart} state @param {(patch:Partial<typeof pairStart>)=>void} change */
export function showPair(state,change) {
  const {item,later}=state
  const {bars,text,name}=combinations[item]
  const number=bars.length
  const tail=bars.slice(-2)
  const bar=mergeDays(tail,'合')
  const choice=selectOne('按名字找 K 线组合',combinations.map((_,i)=>i),item,item=>change({item,later:0}),i=>combinations[i].name)
  const chart=marketChart({bars:later?[...bars,oneLater(bar.close,later)]:bars,
    title:name,selected:number-1,reads:['open','close'],fold:{from:number-2,to:number-1},merged:bar})
  return {items:[choice,chart,branches(later,later=>change({later}))],
    result:text+'把最后两天合成一根 K 线，开盘价是 '+money(bar.open)+' 元，收盘价是 '+money(bar.close)+' 元。'+
      (later?'这样走，下一天收盘价是 '+money(bar.close+later)+' 元。':'明天涨还是跌，光看这两根线还说不准。')}
}
