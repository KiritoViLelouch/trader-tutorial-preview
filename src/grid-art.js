import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {startT,tOrder,tValue,tBill,tRound} from './grid-math.js'
import {gridTape,gridFees,gridValues} from './grid-visuals.js'
import {gridGaps} from './grid.js'
import {ladderLab} from './ladder-art.js'

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const shares=n=>whole(n)+' 股'
const field=(label,value)=>({label,value})
const groups=['先涨后跌','先跌后涨']
const times=['9:30','10:00','11:00','15:00']
const pickName=n=>n<0?'卖一手':n>0?'买一手':'先不买也不卖'

/** @type {import('./story.js').Lab} */
function intraday(state,save) {
  const initial={group:0,old:200,step:0,picks:[0,0],accountView:false}
  return experiment(state,save,initial,gridGaps[1],(s,change)=>{
    const {step,old}=s
    const prices=[20,s.group===0?21:19,20,20]
    const start=startT(old)
    const one=step>=1?tOrder(start,prices[1],s.picks[0],false):null
    const two=step>=2?tOrder(one,prices[2],s.picks[1],false):null
    const account=two??one??start
    const orders=[one,two]
    const prints=prices.slice(0,step===0?2:step===3?4:3).map((price,i)=>{
      const order=orders[i-1]
      const decision=!order?undefined:order.filled===0?(s.picks[i-1]===0?'没下单':'未成交'):
        order.filled>0?'买 100 股':'卖 100 股'
      return {time:times[i],price,decision}
    })
    const delta=account.shares-old
    const increase=delta===0?'一样多':(delta>0?'多 ':'少 ')+shares(Math.abs(delta))
    const readings=s.accountView?[field('现金',yuan(account.cash)),field('和开始时比，股数变了多少',increase)]:
      [field('总股数',shares(account.shares)),field('今天还能卖',shares(account.sellable))]
    const items=/** @type {HTMLElement[]} */ ([gridTape({previous:20,prints,readings,
      holding:{old:account.sellable,fresh:account.shares-account.sellable},sellOnly:s.picks[Math.min(step-1,1)]<0})])
    const latest=step===0?prices[1]:prices[step===3?3:2]
    let result=step===0?'10:00 成交价 '+yuan(latest)+'。你要买一手、卖一手，还是先不动？':
      step===1?'11:00 成交价 '+yuan(latest)+'。再选一次，这是今天最后一次选择。':step===2?'两次都选好了。点「看今天的收盘价」，看看最后收在多少。':'收盘价 '+yuan(latest)+'。'
    if (account===start) result+='现金 '+yuan(start.cash)+'。'
    else if (!account.filled&&s.picks[step===1?0:1]!==0) {
      result=(s.picks[step===1?0:1]<0?'今天能卖 '+shares(account.sellable)+'，还差 '+shares(account.short)+'。你想卖一手，股数不够，没卖掉。':
        '你的现金还差 '+yuan(account.short)+'，这一手没买到。')+result
    } else if (step===1) result+='现金 '+yuan(account.cash)+'，今天还能卖 '+shares(account.sellable)+'。'
    if (step>=2) result+='现金 '+yuan(account.cash)+'，总股数 '+shares(account.shares)+'。'+
      (one?.filled&&two?.filled&&delta===0?'你手里的股数又和开头一样多了。':'')
    if (step===0) {
      items.unshift(el('p','note','图里换了一天，10 点和 11 点各选一次。要试试先跌再涨，选「先跌后涨」。下午只看收盘价。'))
      items.push(selectOne('换哪条走势',[0,1],s.group,group=>change({group}),i=>groups[i]),
        action('old-holding',old?'把底仓改成 0 股':'把底仓改回 200 股',()=>change({old:old?0:200})))
    }
    if (step<2) {
      const choices=step===0||!one?.filled?[-100,100,0]:[-one.filled,0]
      items.push(row(...choices.map(n=>action('t-decision-'+n,n===0&&step===1?'不动':pickName(n),()=>{
        const picks=s.picks.map((before,index)=>index===step?n:before)
        const firstOrder=step===0?tOrder(start,prices[1],n,false):one
        const nextFocus=step===0?(firstOrder?.filled?'t-decision-'+(-firstOrder.filled):'t-decision--100'):'t-close'
        change({step:step+1,picks},nextFocus)
      }))))
    }
    if (step===2) items.push(action('t-close','看今天的收盘价',()=>change({step:3},'t-restart'),true))
    if (step===3) items.push(action('t-restart','从早上再试一次',()=>change({step:0,picks:[0,0],accountView:false},'换哪条走势'),true))
    if (step>0) items.push(action('t-account',s.accountView?'看手里有几股、今天能卖几股':'看现金和股数变化',()=>change({accountView:!s.accountView})))
    return {items,result}
  },s=>s.step===3)
}

const cents=['每股多卖 0.10 元','每股多卖 0.11 元','每股多卖 0.12 元','第 1 节：21 元卖，20 元买','第 1 节：19 元买，20 元卖']
const quotes=[[20,20.10],[20,20.11],[20,20.12],[20,21],[19,20]]
const limits=['现金和旧股都够','只有 1,900 元现金','原来没有股票可以卖']

/** @type {import('./story.js').Lab} */
function fees(state,save) {
  const initial={step:0,price:0,opponent:true,limit:0}
  return experiment(state,save,initial,gridGaps[2],(s,change)=>{
    const {step,opponent,limit}=s
    const [buy,sell]=quotes[s.price]
    const initialAccount=startT(limit===2?0:200,limit===1?1900:4000)
    const sellFirst=s.price===3
    const outcome=tRound(buy,sell,opponent,initialAccount,sellFirst)
    const {purchase,sale,oldShort}=outcome
    const absent=oldShort>0||!sellFirst&&!purchase?.filled
    const buyBill=tBill(buy,100)
    const sellBill=tBill(sell,-100)
    const ticket=(bill,side)=>step<2?[field('成交额',yuan(bill.amount)),field(step===0?'按比例算佣金':'实际佣金',yuan(step===0?bill.proportional:bill.commission))]:
      [field('佣金',yuan(bill.commission)),field('过户费',yuan(bill.transfer)),...(side?[field('印花税',yuan(bill.tax))]:[]),field('这张单共收了多少',yuan(bill.fees))]
    const cost=absent?[field('可用现金',yuan(initialAccount.cash)),field('今天能卖',shares(initialAccount.sellable))]:undefined
    const items=/** @type {HTMLElement[]} */ ([gridFees({
      sellFirst,
      buy:absent?undefined:purchase?.filled?ticket(buyBill,false):[field('状态','还没下单'),field('费用','0 元')],
      sell:absent?undefined:step<2||sale?.filled?ticket(sellBill,true):[field('状态','没成交'),field('费用','0 元')],
      readings:cost})])
    if (step===0) {
      items.push(action('fee-next','改按最低佣金算',()=>change({step:1},'fee-next'),true))
      return {items,result:'这一步只看按比例算出的佣金，卖单算出 '+yuan(sellBill.proportional)+'。'}
    }
    if (step===1) {
      items.push(action('fee-next','再看另外两项费用',()=>change({step:2},'换卖价'),true))
      return {items,result:'按比例算，两张单的佣金都不到 5 元，所以每张单都要收 5 元。'}
    }
    items.push(selectOne('换卖价',[0,1,2,3,4],s.price,price=>change({price,opponent:true}),i=>cents[i]),
      selectOne('换一换手里的钱和股票',[0,1,2],limit,limit=>change({limit}),i=>limits[i]))
    if (!absent) items.push(action('seller',opponent?'试试卖的时候没人买':'换成有人愿意买',()=>change({opponent:!opponent})))
    items.push(action('fee-back','回看按比例的佣金',()=>change({step:0,opponent:true,limit:0},'fee-next')))
    const warning='约好先卖再买。要是没卖掉，这次就不下买单。'
    const result=absent?(oldShort?'原来能卖的股票还少 '+shares(oldShort)+'。':'买股票的钱还差 '+yuan(purchase.short)+'。')+'所以这次没下单。可以换一换手里的钱和股票再试。':
      !sale?.filled?sellFirst?'股票没卖掉，也就没下买单。你还有现金 '+yuan(outcome.account.cash)+'，两边都没扣费。':
        '你买到了，但没卖掉。买入时花了手续费 '+yuan(outcome.fees)+'，现有 '+shares(outcome.account.shares)+'。':
      !purchase?.filled?'股票卖掉了，买股票的钱还差 '+yuan(purchase.short)+'。':
        '不扣费时，两笔买卖的差价是 '+signed(outcome.gross)+'。买和卖一共花了 '+yuan(outcome.fees)+'费用。扣完以后，你的盈亏是 '+signed(outcome.net)+'。'
    const formula=sellFirst?(!sale?.filled?'':'卖掉股票后，你能用的钱有 '+yuan(initialAccount.cash)+' ＋ '+yuan(sale.change)+' ＝ '+yuan(sale.cash)+
      '。'+(purchase?.filled?'买入用 '+yuan(purchase.required)+'，余 '+yuan(purchase.cash)+'。':''))+warning:
      outcome.net==null?undefined:'（'+money(sell)+' − '+money(buy)+'）× 100 股 − 两张单费用。'
    return {items,formula,result}
  },s=>s.step===2)
}

/** @type {import('./story.js').Lab} */
function unfinished(state,save) {
  const initial={step:0,first:-100,path:0,done:false}
  return experiment(state,save,initial,gridGaps[3],(s,change)=>{
    const sold=s.first<0
    const initialAccount=startT()
    const first=tOrder(initialAccount,sold?21:19,s.first,true)
    const continuing=s.path===1
    const quote=continuing?(sold?21.50:18.50):20
    const end=continuing?(sold?22:18):20
    const account=s.step>=2&&!continuing?tOrder(first,quote,-s.first,true,s.path===0):first
    const holdings=[field('现金',yuan(account.cash)),field('持有',shares(account.shares))]
    const items=/** @type {HTMLElement[]} */ ([])
    const firstPick=(label,n)=>action('t-first-'+n,label,()=>change({first:n,step:1},'t-path-0'))
    if (s.step===0) return {items:[gridValues({left:[field('现金',yuan(initialAccount.cash)),field('持有',shares(initialAccount.shares))],leftLabel:'起始账户'}),
      row(firstPick('21 元先卖',-100),firstPick('19 元先买',100))],result:'先说好，只有 11 点股价正好是 20 元，才下第二张单。'}
    if (s.step===1) {
      items.push(gridValues({left:holdings,leftLabel:'只做了第一笔'}),
        row(...['股价回到 20 元','股价继续往原来的方向走','到了 20 元，却没轮到我'].map((label,path)=>
          action('t-path-'+path,label,()=>change({path,step:2},'compare-close')))))
      return {items,result:'10:00 '+(sold?'卖一手':'买一手')+'。到 11 点再看，股价正好是 20 元才下第二张单。'}
    }
    const how=continuing?'股价没有回到 20 元，你没下第二张单。今天只做成了第一笔。':s.path===2?'股价回到 20 元，你下了第二张单。没轮到你成交，今天只做成了第一笔。':'第二笔成交，股数回到 200 股。'
    if (s.step===2) return {items:[gridValues({left:[field('11:00 成交价',yuan(quote)),...holdings],leftLabel:'11:00 的账户'}),
      action('compare-close','按收盘价比比两个账户',()=>change({step:3,done:true},'next-session'),true),
      action('choose-path','换一种走势再试',()=>change({step:1},'t-path-0'))],result:how}
    const tally=tValue(account,end)
    const left=[field('账户总值',yuan(tally.value)),field('持有',shares(account.shares))]
    if (s.step===4) left.push(field('下一交易日可卖',shares(account.shares)))
    const comparison=gridValues({left,
      right:[field('账户总值',yuan(tally.hold)),field('持有','200 股')],leftLabel:'做了交易',rightLabel:'一直没动',delta:tally.diff,quote:end})
    const result='总值 '+yuan(tally.value)+'，不动 '+yuan(tally.hold)+'，相差 '+signed(tally.diff)+'。'+(s.path?'你只做成了第一笔，手里的股数和开头不同。':'')
    if (s.step===3) items.push(action('next-session','看看下一个交易日能卖几股',()=>change({step:4},'choose-path')))
    items.push(action('choose-path','换一种走势再试',()=>change({step:1},'t-path-0')),
      action('choose-first','换第一笔',()=>change({step:0},'t-first--100')))
    return {items:[comparison,...items],formula:s.step===3?'总值＝现金 '+yuan(account.cash)+' ＋ '+shares(account.shares)+' × 收盘价。':
      '下一交易日可卖 '+shares(account.shares)+'。今天买到的股票，到了下一个交易日也可以卖了。',result}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const gridLab={1:intraday,2:fees,3:unfinished,...ladderLab}
