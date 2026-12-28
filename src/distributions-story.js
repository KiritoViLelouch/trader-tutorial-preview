import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {accounts,rates,receipt} from './distributions-math.js'
import {distributionsTax,distributionsSplit} from './distributions-visuals.js'

const usd=n=>money(n)+' 美元'
const back=(part,label)=>({id:'U8',part,label})
const countHint='用原股数乘每股拆出的份数。填整数。'
const highLow=['新报价比对照高 1 美元','新报价比对照低 1 美元']

/** @type {import('./story-end.js').StoryModel} */
export const distributionsStory={
  title:'一笔分红，怎么在账上出现了两次？',steps:5,variants:['甲','乙'],chooseAtStart:true,
  frame(which,path) {
    const n=path.length
    const a=accounts[which]
    const log=[]
    const intro='试算 · '+a.name+'。带 '+usd(a.cash)+'，只买白湾纸品 '+a.q+' 股，一直持有。周二每股 '+usd(a.tue)+'。周三除息，每股分 '+usd(a.each)+'，周五按约到账。'
    if(!n)return {log,story:intro,prompt:'选一个买入日。按整股、正常交收、不计费用来算。',choices:['周二买','周三买'],
      highlight:'甲乙各走一次。一次领到、一次错过，还要遇到一次买回后又新发。'}
    const early=path[0]===0
    const count=early?5:3
    const rate=early&&n>1?rates[path[1]]:null
    const side=n>count-2?(path[count-2]?-1:1):null
    const append=n===count?!!path[count-1]:null
    const record=receipt(which,early,rate,side,append)
    const {remaining,gross,tax,net,shares,reference,quote,value,total,company}=record
    const buy=(early?'周二':'周三')+'买 '+a.q+' 股，每股 '+usd(early?a.tue:a.wed)+'。'
    log.push(buy+(early?'早于除息日。':'已是除息日，这笔股息 0 美元。'))
    const change=amount('买后余钱','美元',remaining,'带来的现金 − 股数 × 买价。保留到分。','只扣买这 '+a.q+' 股花掉的钱。还没收到分红。')
    if(early) {
      if(n===1)return {log,count,story:intro+log[0],work:[change],checkWork:true,
        prompt:'先填买后余钱，再按题给文件选一份扣缴说明。',choices:['回单扣 30%','已确认扣 10%']}
      log.push('买后余钱 '+usd(remaining)+'。税前 '+usd(gross)+'，按 '+rate+'% 扣 '+usd(tax)+'。')
      if(n===2)return {log,count,story:log[1]+'周三把净额记在待收。到周五，现金里出现了同一笔 '+usd(net)+'。',
        figure:repeated=>distributionsTax({gross,tax,net,rateKnown:true,
          readings:repeated?[{label:'又算一次待收',value:usd(net)}]:[]}),
        prompt:'周五这张账该怎么记？',choices:['划掉待收，只留到账','待收和到账都保留'],
        gate:{correct:0,message:'两栏是同一笔，多算了 '+usd(net)+'。到账时要把原来的待收划掉。',help:back(1,'回看到账的那一天')}}
      log.push('周五只留实际到账 '+usd(net)+'，待收已划掉。')
    }
    const wed='周三每股 '+usd(a.wed)+'。下个月，每 1 股拆成 '+a.factor+' 股。'
    const units=amount('拆后你有几股','股',shares,countHint,'把你的 '+a.q+' 股换成新单位，每股拆出 '+a.factor+' 股。')
    if(n===count-2)return {log,count,story:early?log[2]+'你还持有原来 '+a.q+' 股。'+wed:'带 '+usd(a.cash)+'。'+log[0]+'没有这笔股息，跳过扣缴。'+wed,
      work:early?[units]:[change,units],checkWork:true,prompt:'先填好上面的数。只按周三价换算对照价，再选拆后实际报价走哪边。',choices:highLow}
    const companyText='公司报告已经用了拆后单位。原来在外 '+a.out+' 股，已买回 '+a.bought+' 股且不再在外。'
    const holdings='余钱 '+usd(remaining)+'，实际净到账 '+usd(net)+'。拆后每股实际报 '+usd(quote)+'。'
    log.push('周三每股 '+usd(a.wed)+'。换成对照价，'+a.wed+' ÷ '+a.factor+' ＝ '+usd(reference)+'。'+holdings)
    if(n===count-1)return {log,count,story:log.at(-1)+companyText,
      figure:()=>distributionsSplit({before:{shares:a.q,price:a.wed,total:a.q*a.wed,label:'按周三价计'},
        after:{shares,price:reference,label:'只换单位 · '+shares+' 股'},actual:{shares,price:quote,total:value}}),
      prompt:'打开下一页，查是否又实际新发。变动都在新财年开始前完成，你没有卖出或增持。',
      choices:['只买回','又向员工新发同量']}
    const issued=append?a.bought:0
    const report=companyText+(issued?'又向员工新发 '+issued+' 股。':'没有新发。')+'此后全年股数固定，归普通股的利润 '+usd(a.profit)+'。'
    log.push(report)
    const formula=usd(remaining)+' ＋ '+usd(net)+' ＋ '+usd(value)+' ＝ '+usd(total)+'。'
    const denominator=a.out+' − '+a.bought+' ＋ '+issued+' ＝ '+company.outside+' 股。'
    return {log,step:n,count,story:holdings+'原来 '+a.q+' 股，每股拆成 '+a.factor+' 股。'+report,
      prompt:'把自己的账与公司报告分开。公司已按新单位列股数，利润没有打到你的账户。',choices:[],
      checks:[units,
        amount('公司全年在外股数','股',company.outside,'报告原股数 − 已退出的股数 ＋ 实际新发。填整数。',denominator),
        amount('下一年每股收益','美元',company.eps,'全年归普通股的利润 ÷ 全年固定在外股数。到分。',a.profit+' ÷ '+company.outside+' ＝ '+usd(company.eps)+'。'),
        amount('个人账户合计','美元',total,'买后余钱 ＋ 净到账 ＋ 拆后股数 × 实际报价。到分。',formula),
        choice('如果股数或利润缺了一项，还能算出每股收益吗？',['仍能算','资料不够'],1,'要核实实际股数、在外时间和相应利润。'),
        choice('哪一个只用来换单位？',['周三股价除以拆股倍数','拆后的实际报价'],0,'前者只是对照价，实际市值用后者。')],
      findings:['你的 '+shares+' 股按新报价值 '+usd(value)+'。'+formula,
        '公司在外 '+denominator+'每股收益 '+usd(company.eps)+'。公司利润不另加进个人账户。',
        '买入报价恰好相差一笔股息，只是这道题的条件。'],
      help:[back(3,'回看拆股'),back(6,'回看实际新增'),back(5,'回看每股收益'),back(2,'回看净入账'),back(5,'回看在外时间'),back(3,'回看对照价')],
      passedText:'这条已核过。两组都走过、领到和错过都试过、见过实际新发才算完成。账户最后多了多少钱不计分。'}
  }
}
