import {marketChart} from './market-chart.js'
import {cloud,downInside,upInside,inspect,rising,falling} from './patterns-math.js'
import {mergeDays,withPrevious,oneLater} from './chart-data.js'
import {selectOne,branches} from './chart-tools.js'
import {money} from './numbers.js'

export const combinations=[
  {name:'乌云线',bars:withPrevious([...rising,...cloud]),text:'前面涨过。次日开盘高过昨收，收回第一根阳线的实体里，退过一半。'},
  {name:'挽袖线 · 从里面跌出去',bars:withPrevious([...rising,...downInside]),text:'从前一根实体内开出，收在前低之下。'},
  {name:'挽袖线 · 从里面涨出去',bars:withPrevious([...falling,...upInside]),text:'从前一根实体内开出，收在前高之上。'},
  {name:'向上跳空星形线',bars:inspect(3).bars,text:'小实体整个在上面。上下影仍可能搭在一起。'},
  {name:'高位切入线',bars:inspect(2).bars,text:'涨来后大阴接小阳。小阳开得更低，收进前实体下端一点。'},
  {name:'高档横盘大阴线',bars:inspect(5).bars,text:'上涨后几日收得接近，最后一天一大截收低。'},
  {name:'跌了一段后的回升',bars:inspect(6,true).bars,text:'先跌来。有人解释为也许不再跌。'},
  {name:'上涨中间歇一下',bars:inspect(7).bars,text:'先涨来。有人解释为也许继续涨。'}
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
  const choice=selectOne('组合名称',combinations.map((_,i)=>i),item,item=>change({item,later:0}),i=>combinations[i].name)
  const chart=marketChart({bars:later?[...bars,oneLater(bar.close,later)]:bars,
    title:name,selected:number-1,reads:['open','close'],fold:{from:number-2,to:number-1},merged:bar})
  return {items:[choice,chart,branches(later,later=>change({later}))],
    result:text+' 末两天合起来从 '+money(bar.open)+' 到 '+money(bar.close)+' 元。'+
      (later?'这条路下一天收 '+money(bar.close+later)+' 元。':'后面还没走，先别猜定方向。')}
}
