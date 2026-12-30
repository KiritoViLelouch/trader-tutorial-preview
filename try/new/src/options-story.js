import {amount,choice} from './tasks.js'
import {optionCase} from './options-math.js'
import {optionsSlip} from './options-visuals.js'
import {money} from './numbers.js'

const help=(part,label)=>({id:'U10',part,label})
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const rights=['买看涨','买看跌','不买','买看涨，试券商提前卖回']
const last=['已结束','查整笔股款','查可交股数']
const endings=['持有到期','卖回合约']
const field=(label,value)=>({label,value})

/** 报价、交付和最终损益逐步揭开。最后的折算数不记入可用现金。
 * @type {import('./story-end.js').StoryModel} */
export const optionsStory={
  title:'该把哪笔钱留到周五？',steps:3,chooseAtStart:true,variants:['甲组','乙组'],
  frame(group,path) {
    const [selected,resell,check]=path
    const call=selected===0||selected===3
    const put=selected===1
    const kind=call?'call':put?'put':'none'
    const row=optionCase(group,kind,!!resell,selected===3)
    const {quote,stock,close,paid,cash,left,ask,sold,forced,needed,gap,net,received,value}=row
    const log=[]
    const label=call?'看涨':put?'看跌':'未买'
    const fee='买入和卖回每次各收 1 美元，到期不另收费。'
    if(!path.length) return {log,story:'权限已核，现金 400 美元。两张都按 50 美元行权，每张 100 股。'+fee,
      figure:()=>optionsSlip({title:'公告前 · 最多买一张',fields:[field('看涨每股',money(quote)+' 美元'),field('看跌每股',money(quote)+' 美元')]}),
      prompt:'看跌另有 100 股旧股，只用来交付。怎么选？',choices:rights}
    const none=kind==='none'
    log.push(none?'不买。现金仍有 '+usd(cash)+'。':rights[selected]+'。付出 '+usd(paid)+'。')
    if (none&&path.length===1) return {log,story:'你没买合约。公告后股价 '+usd(stock)+'，手里仍是现金。',
      figure:()=>optionsSlip({title:'未买 · 公告后',fields:[field('现金',usd(cash)),field('持有合约','0 张')]}),
      prompt:'没有合约要处理。',choices:['保持现金到周五'],replayOnly:[1]}
    const action=none?'没有交易、费用或交付。现金仍是 '+usd(cash)+'。':forced?'券商已卖回。':sold?'已卖回。':'留到周五。'
    if(path.length===1) return {log,story:'公告后还剩六天，股价 '+usd(stock)+'。'+
      (forced?'题设券商因股款不足提前卖回，已成交。':'现在有人愿意买。卖回扣费 1 美元。'),
      figure:()=>optionsSlip({title:label+' · 公告后的回单',fields:[field('买后现金',usd(cash)),field('整张买家出价',usd(ask))]}),
      prompt:forced?'持仓已经结束。卖回扣费 1 美元，实收多少？':'沿着刚才的选择继续。',
      choices:forced?[usd(received),usd(ask)]:endings,
      gate:forced?{correct:0,message:'买家出价还没扣费。这张合约已经卖掉，不能再等到期。',help:help(6,'回看平仓')}:undefined}
    log.push(none?'保持现金到周五。':sold?action+'卖回实收 '+usd(received)+'。':action)
    const gapTask=amount('还缺多少？',left&&put?'股':'美元',gap,
      !left?'没有要交的就填 0。':put?'应交 100 股，减能交的股数。够就填 0。':'50 美元乘 100 股，减买后现金。够就填 0。',
      !left?'没有这份合约，交付缺口是零。':put?'有 100 股可以交，缺口是零。':'需要 '+usd(needed)+'，手里 '+usd(cash)+'，差 '+usd(gap)+'。')
    if(path.length===2) return {log,story:none?'到周五没有买卖。核对有没有交付缺口。':action+(left?'先查用得上时能不能交付。':'查清现在是否还要交付。'),
      figure:()=>optionsSlip({title:'周五前 · '+label,fields:[field('现在的现金',usd(row.balance)),
        ...(left?[field('合约','按 50 美元'+(put?'卖':'买')+' 100 股')]:[]),...(put?[field('旧股','100 股')]:[])]}),
      prompt:'填完缺口，再选要查哪一栏。',choices:last,work:[gapTask],checkWork:true,
      gate:{correct:row.check,message:!left?'已经没有合约要履行。':call?'按约买股要交的是整笔股款。':'按约卖股要交的是股票。',
        help:help(7,'回看交付')}}
    log.push(last[check]+'。')
    const conclusion=!left?action:!value?'到期没用上。':put?'到期交出 100 股，按约收款。':'到期有利，但缺钱，不能假定买下了股票。'
    const summary='整张净额 '+money(net,0,true)+' 美元。'+conclusion
    const sample=optionCase(group,'call',false,true)
    const netHint=none?'没买合约，没有收支。':!left?'卖回实收减买入总支出。亏损填负数。':'每股用得上的差额乘 100，再减买入总支出。跌破行权价才用得上看跌。亏损填负数。'
    return {log,story:none?conclusion:conclusion+(left?'周五收 '+usd(close)+'，只按差额折算，旧股盈亏另算。':'卖回实收已经扣费。'),
      figure:()=>none?optionsSlip({title:'周五 · 保持现金',fields:[field('现金',usd(cash)),field('交易费用','0 美元')]}):
        optionsSlip({title:label+' · 只算这张票',fields:[field('买入共付',usd(paid)),
        left?field('行权价','50 美元'):field('卖回实收',usd(received))]}),choices:[],prompt:'核净额，再对照提前卖回的情况。',
      checks:[gapTask,amount('合约净额','美元',net,netHint,summary),
        choice('同组看涨若被券商提前卖回，还能等这张票到周五行权吗？',['能','不能'],1,
          '持仓已结束。提前卖回实收 '+usd(sample.received)+'，合计 '+money(sample.net,0,true)+' 美元。')],
      help:[help(7,'回看缺口'),help(3,'回看净额'),help(6,'回看平仓')],
      findings:[summary,'同组看涨若提前卖回，净额 '+money(sample.net,0,true)+' 美元，之后不再交股款。'],
      passedText:'这一组已核对。两组都要对清缺口和净额。'}
  }
}
