import {choice,amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {offer,listingAccount} from './screen-math.js'
import {screenTickets,screenListing} from './screen-visuals.js'

const request=['申购 500 股','申购 1,000 股','不申请','试报 1,500 股']
const sell=['10:00 卖清','次日开盘卖清']
const source=['网上中签','开盘买入','没有持股']
const help=(part,label)=>({id:'A29',part,label})
const yuan=n=>whole(n)+' 元'

/** @type {import('./story-end.js').StoryModel} */
export const screenStory={
  title:'同样五百股，你拿到的是哪一批？',steps:5,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const log=[]
    const [application,,action,exit]=path
    if (!path.length) return {log,story:'8 月 12 日 · 沪主板。日均合格市值 10,000 元，公告上限 2,000 股。每股 12 元，你有现金 12,000 元。',
      prompt:'选一个申请数量。认购不收费用。',choices:request,
      gate:{correct:0,also:[1,2],message:'超过个人额度。每 5,000 元给 500 股，这次最多报 1,000 股，没发单。',help:help(3,'回看额度')},
      highlight:'甲乙各走一次。要见到一次中签，再试一次上市当天开盘买、当天就卖。第 2 节两组后十天也要算完。'}
    const {numbers,winning,due}=offer(group,application)
    const won=winning.length>0
    const ticket=numbers.length?'配号 '+numbers.join('、'):'没有配号'
    log.push(request[application]+'，'+ticket+'。')
    if (path.length===1) {
      const funds=amount('今天留多少元？','元',due,'每个中签号算 500 股，每股 12 元，填整数。','按自己中签的号数算，没中就留 0 元。')
      funds.explainMiss=value=>'比应留的'+(value<due?'少':'多')+'了 '+money(Math.abs(value-due),2)+' 元。只数中签号，现金还没动。'
      return {log,story:'8 月 14 日 · '+ticket+'。只核自己的中签号。原有现金 12,000 元。',
        figure:()=>screenTickets({stage:2,date:'周五查公告',winning}),
        work:[funds],checkWork:true,prompt:'先把股款留够，再去看上市公告。',choices:['核对后结转','把配号当作股票'],
        gate:{correct:0,message:'配号只用来抽签。中签缴款后还要等登记。',help:help(4,'回看配号')}}
    }
    log.push(won?'中 '+winning[0]+'，缴款 '+yuan(due)+'。':'没有中签股，不扣款。')
    const account=listingAccount(group,application,action,exit)
    const {opening,bought,cash,held,blocked,cost,price,balance,diff}=account
    const date='8 月 24 日'
    if (path.length===2) return {log,story:date+'上市，开盘 '+yuan(opening)+'。每次交易成交扣 4 元。'+
      (won?'你中签的 500 股已到账，今天能流通。':'没有中签股。现金还在。'),
      prompt:'今天拿哪一笔往下走？',
      choices:won?['保留中签的 500 股','改成没申请']:['开盘买 500 股','留现金','卖中签股'],
      gate:{correct:0,also:won?[]:[1],message:won?'申购已经确认，不能改写原单。':'没有这批股票，卖单没有发出。',help:help(5,'回看持股来源')}}
    const from=won?0:bought?1:2
    log.push(source[from]+'，剩现金 '+yuan(cash)+'。')
    const snapshot=()=>screenListing({date,source:source[from],available:won?500:0,held,cash,
      cost:held?cost:undefined,quote:account.now,basis:'10:00 成交'})
    if (path.length===3) return {log,story:'10:00 成交 '+yuan(account.now)+'。'+(bought?'开盘买入付 '+yuan(opening*500)+'，另扣 4 元。':'')+'卖出成交扣 4 元。',
      figure:snapshot,prompt:'有对手接单。什么时候试着卖？',choices:sell}
    log.push(sell[exit]+'。'+(blocked?'可卖 0 股，这笔被拦。':held?'按 '+yuan(price)+'成交。':'无股可卖。'))
    if (blocked&&path.length===4) return {log,story:'今天才买，可卖 0 股。报卖被拦，现金还是 '+yuan(cash)+'。',figure:snapshot,
      response:{ok:false,text:'没成交，不能先算卖款。'},prompt:'保留这张回执，下一步呢？',choices:['次日开盘卖清','今天再试一次'],
      gate:{correct:0,message:'今天这批不能卖，再报也一样。',help:help(5,'回看可卖日')}}
    if (blocked) log.push('次日按 '+yuan(price)+'卖清，扣 4 元。')
    const sale=held?(blocked||exit?'次日开盘':'当天十点')+'按 '+yuan(price)+'卖清 500 股，卖出扣 4 元。':'无股可卖，无成交费用。'
    const detail='卖前现金 '+yuan(cash)+'。'+sale
    return {log,step:path.length,count:path.length,story:detail,choices:[],prompt:'和一直留着 12,000 元比较。',
      checks:[
        choice('这次是什么时候开始承担股价涨跌的？',['按发行价拿到后','开盘买到后','一直留现金'],from,log[2]),
        {...amount('最后多了多少？','元',diff,'卖前现金加实卖款，减卖出费用，再减 12,000。少填负数，保留到分。',
          '末款 '+yuan(balance)+'，再减本金。'),signed:true}
      ],help:[help(5,'回看两种成本'),help(2,'回看扣费')],
      findings:['末款 '+yuan(balance)+'，比不交易'+(diff===0?'一样多。':(diff>0?'多 ':'少 ')+yuan(Math.abs(diff))+'。')],
      passedText:'已按实际买卖时间对账。另一组也走一遍，记得试一次中签、一次当天买卖被拦。'}
  }
}
