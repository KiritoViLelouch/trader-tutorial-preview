import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {leverageBook} from './leverage-visuals.js'
import {leverageCase} from './leverage-math.js'

const orders=['买 100 股','借钱买 200 股','想买 300 股']
const contracts=['维持要求 25%','券商要求 35%']
const transfers=['保持原样','从账户外转 200 美元还款']
const directions=['比原来多','比原来少','一样多']
const help=(part,label)=>({id:'U9',part,label})
const usd=value=>money(value,0)+' 美元'
const when=ticket=>ticket.sale!==null?ticket.sale+' 美元卖清':ticket.approved?'一直持有':'未买到'

/** @type {import('./story-end.js').StoryModel} */
export const leverageStory={
  title:'跌下去时，能不能留到最后那一格？',steps:4,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const [order,contract,payment,direction]=path
    const log=[]
    const name=group?'乙组':'甲组'
    if(!path.length) return {log,story:'试算 · '+name+'。普通可融资股每股 30 美元。账户里有已到账的 3,000 美元，另有 200 美元留在账户外。不计利息和费用。',
      prompt:'这一次试着买多少？',choices:orders,highlight:'两组各试一次。看检查时点和最终总额，赚亏不影响过关。'}
    const orderText=['用自己的钱买到 100 股。','借 3,000 美元，买到 200 股。','拒单。至少自备 4,500 美元，还差 1,500。没有借款，也没有持股。'][order]
    log.push(orders[order]+'。'+orderText)
    if(path.length===1) return {log,story:orderText+'起初自己的钱合计 3,200 美元。',
      figure:()=>leverageBook(leverageCase(group,order,0,null,0)),
      prompt:'选一份模拟合同。真实要求由券商规定。',choices:contracts,
      highlight:'本题每天查一次。不够就按当时报价全卖，先把债还清。'}
    const before=leverageCase(group,order,contract)
    const detail=before.shares?'需留 '+usd(before.required)+'，'+(before.gap?'还差 '+usd(before.gap)+'。':'现在够。'):'没有持仓，不用查维持额。'
    log.push(contracts[contract]+'。到 22 美元时，'+detail)
    if(path.length===2) return {log,story:'每股报 22 美元。'+detail+'这次允许你在检查前先还款。',
      figure:()=>leverageBook(before),prompt:'账户外的 200 美元怎么放？',choices:transfers}
    const final=leverageCase(group,order,contract,payment)
    const result=final.ledger[1]
    const action=payment?result.transfer?'还了 200 美元，欠款减到 2,800 美元。':'没借款，不用还，200 美元仍在外面。':'没转钱。'
    const middle=final.ledger[2]
    const closed=result.sold?'在 22 美元时还差 '+usd(result.gap)+'，当场卖清。':
      middle.sold?'在 22 美元时够了。到 18 美元时差 '+usd(middle.gap)+'，卖清。':
      final.approved?'持股留到最后。':'拒单后一直留现金。'
    const last='报价从 22 到 '+middle.price+'，最后到 '+final.price+' 美元。'
    log.push(action+closed)
    if(path.length===3) return {log,story:action+last+closed,figure:()=>leverageBook(final),
      prompt:'把账户里、账户外都算上，比原来的 3,200 美元呢？',choices:directions,
      gate:{correct:final.direction,message:'原单不变。再看两行，账户净值 '+usd(final.equity)+'，账户外现金 '+usd(final.outside)+'。一起和 3,200 美元比。',
        help:help(1,'回看属于自己的钱')}}
    log.push(directions[direction]+'。')
    const held=leverageCase(group,1,1,0)
    const paid=leverageCase(group,1,1,1)
    const compare=group?'先还 200 让仓位留过 22，后来在 18 才卖，损失更大。':'先还 200 让仓位留过 22，随后持有到价格回升。'
    const account='账户里 '+usd(final.equity)+'，账户外 '+usd(final.outside)+'。'
    return {log,story:name+'，'+when(final)+'。'+account+'下表另比同组借买 200 股、要求 35% 时的两种选择。',
      table:{head:['账户外的钱','卖出时点','最终总额'],rows:[['不转',when(held),usd(held.total)],['还款',when(paid),usd(paid.total)]]},
      choices:[],prompt:'先核自己的单，再对照两条路。',
      checks:[
        amount('刚才自己的最终总额是多少？','美元',final.total,
          '账户净值加账户外现金，保留到分。',account+'合计 '+usd(final.total)+'。未转的现金也属于你。'),
        choice('在对照表里，先还 200 美元改变了什么？',['赶上后面的回升','更晚卖，损失更多','立刻多赚 200'],group?1:0,compare),
        choice('想买 300 股却被拒，怎么算？',['亏掉缺的 1,500','保留原来 3,200'],1,'拒单没有成交，没有从自己的钱里扣款。')
      ],help:[help(1,'回看自己的净值'),help(3,'回看何时卖清'),help(2,'回看拒单原因')],
      findings:[compare],passedText:'这组已核过。还款把钱从账户外挪进账户，能否多留到最后取决于后续报价。'}
  }
}
