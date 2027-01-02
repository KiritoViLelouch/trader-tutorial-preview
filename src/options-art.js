import {money} from './numbers.js'
import {action,experiment,judged,row,switches,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {lamp,premium,expiry,delivery} from './options-math.js'
import {optionsSlip,optionsCompare,optionsContract,optionsDelivery,optionsPayoff,optionsValue} from './options-visuals.js'
import {optionsGaps} from './options.js'
import {deliveryLab} from './delivery-art.js'

/** @typedef {import('./options-math.js').Side} Side */
/** @typedef {'deal'|'shop'|'skip'} Method */
const fixed=n=>money(n)+' 美元'
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const label=(label,value)=>({label,value})
const directions=/** @type {Side[]} */ (['call','put'])
const rightName=side=>side==='call'?'看涨：有权买股票':'看跌：有权卖股票'
const contractType=side=>side==='call'?'看涨':'看跌'
const actionName={deal:'按说好的价买',shop:'按店里今天的价买',skip:'这次不买灯'}

/** @type {import('./story.js').Lab} */
function reserveLamp(state,save) {
  const initial={stage:'shelf',stock:25,method:/** @type {Method|null} */ (null),done:false}
  return experiment(state,save,initial,optionsGaps[1],(s,change)=>{
    const {stock,method,stage}=s
    const paid=method?lamp(stock,method):null
    const go=action('lamp-shelf','换成另一个卖灯的价格',()=>change({stage:'shelf',method:null},'选择星期五灯卖多少钱0'))
    const convert=action('lamp-share','看看换成一股股票怎么算',()=>change({stage:'share'},'lamp-whole'))
    if (stage==='shelf') return {items:[optionsSlip({title:'到星期五为止，店家还肯按说好的价卖',fields:[label('店家说好卖多少钱',usd(30))]}),
      switches('选择星期五灯卖多少钱',[25,30,32,36],stock,stock=>change({stock,stage:'decide'},'选择这次怎么买0'),n=>'灯今天卖 '+n+' 美元')],
    result:'先挑今天店里的售价。先前说好的 30 美元不变。'}
    if (stage==='decide') return {items:[optionsSlip({title:'星期五用哪种买法？',fields:[label('说好的价格',usd(30)),label('店里今天的价格',usd(stock))]}),
      switches('选择这次怎么买',/** @type {Method[]} */ (['deal','shop','skip']),null,method=>{
        const submit=method==='skip'?change:change.answer
        submit({method,stage:method==='skip'?'skip':'due',done:method==='skip'||s.done},method==='skip'?'lamp-shelf':'lamp-fee')
      },i=>actionName[i]),go],result:'比比现在按说好的价买和按今天店里的价买，各要再付多少。你也可以不买。'}
    if (stage==='skip') return {items:[optionsSlip({title:'灯没有买成',fields:[label('已经付了、拿不回的钱',usd(paid.total))]}),go,convert],
      result:'你没有买灯。当初付出去、不退的钱还是 '+usd(paid.total)+'。'}
    if (stage==='due') return {items:[optionsSlip({title:actionName[method]+'时今天还要付的钱',fields:[label('今天付多少钱',usd(paid.due))]}),
      action('lamp-fee','加上先前付的 3 美元',()=>change({stage:'total',done:true},'lamp-shelf'),true),go],
      result:'现在要付 '+usd(paid.due)+'。点下方按钮，把先付的 3 美元也加上。',
      judgment:judged(paid.correct,stock===30?'对了，两种买法今天付的一样多。':'对了，这样买今天花得更少。',
        '这样买今天要付更多钱。请比一下两个价，再换一种买法。先前的 3 美元已经付掉了。')}
    if (stage==='share'||stage==='whole') {
      const whole=stage==='whole'
      const items=[optionsContract({right:'call',quote:3,strike:30,expanded:whole,shares:whole?100:undefined,total:whole?premium(3):undefined}),
        action('lamp-back','回到买灯的例子',()=>change({stage:method==='skip'?'skip':'total'},'lamp-shelf'))]
      if (!whole) items.push(action('lamp-whole','看一张期权管 100 股时要花多少钱',()=>change({stage:'whole'},'lamp-back'),true))
      if (!whole) {
        const total=paid?.total??3
        const paidNow=paid?.due??0
        items.unshift(optionsSlip({title:'把刚才的灯换成一股股票',fields:[
          label('股票现在每股多少钱',usd(stock)),label('说好可以用什么价格买',usd(30)),
          label('如果现在买这股，要再付多少钱',usd(paidNow)),
          label('加上先付的 3 美元，一共花多少',usd(total))
        ]}))
      }
      return {items,result:whole?'每股先付 '+usd(3)+'。一共 100 股，所以这一张先付 '+usd(premium(3))+'。':
        method==='skip'?'没有买股票，先付的 3 美元也不会退。':
          '股票也用同一个算法：把这次付的钱和先付的 3 美元加起来，一共是 '+usd(paid.total)+'。'}
    }
    const difference=paid.saving
    const compare=difference>0?'比没付过 3 美元、直接买省 '+usd(difference):difference<0?'比没付过 3 美元、直接买多花 '+usd(-difference):'和没付过 3 美元、直接买一样多'
    return {items:[optionsCompare({left:{title:'今天和先前各付了多少',fields:[label('先前为了留住价格付的钱',usd(3)),label('今天付多少钱',usd(paid.due))]},
      right:{title:'把两种花法放在一起比',fields:[label('总共付',usd(paid.total)),label('没付过 3 美元，今天直接买',usd(stock))]}}),go,convert],
      result:'总共付 '+usd(paid.total)+'。'+compare+'。'}
  },s=>s.done)
}

const quotes=[1.5,.6,2.1]
const deliveryPrices=[45,50,55]

/** @type {import('./story.js').Lab} */
function contract(state,save) {
  const initial={stage:'offer',side:directions[0],spot:50,quote:1.5,expanded:false,held:true,done:false}
  return experiment(state,save,initial,optionsGaps[2],(s,change)=>{
    const {side,spot,quote,expanded,held,stage}=s
    const pay=premium(quote)
    const flip=selectOne('选择看涨还是看跌期权',directions,side,side=>change({side}),rightName)
    const scenario=action('contract-case','看真的用掉期权要付什么',()=>change({stage:'scenario'},'选择用期权当天的股价1'),true)
    const back=action('contract-offer','回到每股报价',()=>change({stage:'offer'},'选择期权每股收多少钱'))
    if (stage==='offer') {
      const items=/** @type {HTMLElement[]} */ ([optionsContract({right:side,quote,strike:50,spot:50,expanded,shares:expanded?100:undefined,total:expanded?pay:undefined}),
        switches('选择看涨还是看跌期权',directions,side,side=>change({side}),rightName),
        selectOne('选择期权每股收多少钱',quotes,quote,quote=>change({quote}),fixed),
        action('contract-expand',expanded?'收起 100 股的图':'展开这一张管的 100 股',()=>change({expanded:!expanded}))])
      if (expanded) items.push(scenario)
      return {items,result:'这张'+contractType(side)+'期权让你可以按每股 50 美元'+(side==='call'?'买入':'卖出')+'股票。'+
        (expanded?'这一张先付 '+usd(pay)+'。':'现在买这张期权，每股要先付 '+fixed(quote)+'。')}
    }
    if (stage==='scenario') return {items:[optionsSlip({title:'来到用期权的那一天',fields:[label('说好买或卖的价格',usd(50)),label('股票现在每股多少钱',usd(spot))]}),
      flip,switches('选择用期权当天的股价',deliveryPrices,spot,spot=>change({spot}),usd),
      action('contract-delivery','用掉期权，看看我得交什么',()=>change({stage:'delivery',done:true},side==='put'?'contract-hold':'选择用期权时的股价'),true)],
    result:'手里有'+contractType(side)+'期权。点按钮，看看按说好的价买卖时要交什么。'}
    if (stage==='abandon') return {items:[optionsSlip({title:'你决定不用这张期权',fields:[label('买期权已经付了多少钱',usd(pay))]}),back,
      action('contract-change','回去看用期权要交什么',()=>change({stage:'delivery'},'选择用期权时的股价'))],result:'这张期权没有用，所以没有交钱或股票。'}
    const receipt=delivery(side,spot,held?100:0)
    const shortage=receipt.used&&receipt.missingShares>0
    const items=/** @type {HTMLElement[]} */ ([shortage?optionsSlip({title:'手里的股票不够交',fields:[label('还缺多少股',receipt.missingShares+' 股')]}):receipt.used?
      optionsDelivery({label:contractType(side)+'期权的买方用掉了期权',give:side==='call'?usd(receipt.giveCash):receipt.giveShares+' 股',
        receive:side==='call'?receipt.takeShares+' 股':usd(receipt.takeCash)}):
      optionsSlip({title:'按说好的价做，现在没有更划算',fields:[label('股票现在每股多少钱',usd(spot)),label('说好买或卖的价格',usd(50))]}),flip,
    selectOne('选择用期权时的股价',deliveryPrices,spot,spot=>change({spot}),usd)])
    if (side==='put') items.push(action('contract-hold',held?'试试手里没有这只股票':'改回手里有 100 股',()=>change({held:!held})))
    items.push(action('contract-skip','选择不用这张期权',()=>change({stage:'abandon'},'contract-offer')),back)
    return {items,result:shortage?'你还缺 '+receipt.missingShares+' 股，交不出股票。请先查券商能不能借股、最晚什么时候要给指示，以及它会怎么处理缺股。':!receipt.used?
      (spot===50?'按约定的每股 50 美元做，和按现在的股价一样。':'现在的股价更划算，用期权反而不合适。'):
      '交出 '+(side==='call'?usd(receipt.giveCash):receipt.giveShares+' 股')+'，收到 '+
        (side==='call'?receipt.takeShares+' 股':usd(receipt.takeCash))+'。按说好的价格买卖，比按市价'+(side==='call'?'少付 ':'多收 ')+usd(receipt.advantage)+'。',
    formula:receipt.used&&!shortage?'这里比较的是买卖股票的价格，还没减掉买期权花的钱。':undefined}
  },s=>s.done)
}

const expiryPrices=[47,48.50,49,50,51,51.50,53]

/** @type {import('./story.js').Lab} */
function payoff(state,save) {
  const initial={side:directions[0],spot:51,stage:0,marks:/** @type {Partial<Record<Side,number>>} */ ({}),pick:/** @type {number|null} */ (null),test:false}
  return experiment(state,save,initial,optionsGaps[3],(s,change)=>{
    const {side,spot,stage,pick}=s
    const calc=expiry(side,spot)
    const mark=s.marks[side]
    const valid=pick===calc.even
    const items=/** @type {HTMLElement[]} */ ([optionsPayoff({strike:50,spot,right:side,
      breakEven:stage===2&&pick===mark?mark:undefined,value:stage>=1?calc.value:undefined,premium:stage===2?premium(1.5):undefined,
      net:stage===2?calc.net:undefined}),
      switches('选择看涨或看跌期权',directions,side,side=>change({side,stage:0,test:false,pick:s.marks[side]??null}),contractType),
      selectOne('选择到期那天的收盘价',expiryPrices,spot,spot=>change({spot}),fixed)])
    if (stage===0) items.push(action('pay-check','看看这张期权到期时值多少钱',()=>change({stage:1},'pay-fee'),true))
    if (stage===1) items.push(action('pay-fee','减掉先前付的 150 美元',()=>change({stage:2},'选择刚好不亏时的股价'),true))
    if (stage===2) {
      const select=selectOne('选择刚好不亏时的股价',[null,...expiryPrices],pick,pick=>change({pick,test:false}),n=>n==null?'选一个刚好不亏的股价':fixed(n))
      select.options[0].disabled=true
      items.push(select,action('pay-mark','检查选的股价刚好回本吗',()=>change.answer({test:true,marks:valid?{...s.marks,[side]:pick}:s.marks},
        valid?'pay-mark':'选择刚好不亏时的股价'),true))
    }
    const result=stage===0?'比一比到期股价和说好的每股 50 美元。':stage===1?
      calc.used?'用得上。每股差 '+fixed(calc.perShare)+'，一整张期权值 '+usd(calc.value)+'。':'用不上。这张期权到期时值 0 美元。':
      '到期时值 '+usd(calc.value)+'，扣掉原来花的钱还剩 '+signed(calc.net)+'。'+(calc.net===0?'正好回本。':calc.value===0?'期权没用上，已经付过的钱也拿不回来。':'')
    const formula=stage===2?(mark!=null&&side==='call'?'股价从 50 美元涨 3%，到了 51.50 美元。按 50 美元买，每股省下的 1.50 美元刚好抵掉买期权时先付的钱。':
      '用到期时的价值减去先前付的 150 美元。这是算出来的盈亏，还没有变成现金。'):undefined
    return {items,result,formula,judgment:!s.test?undefined:pick==null?unanswered('请先选一个股价。','选择刚好不亏时的股价'):judged(valid,'对了，这个价格正好回本。',
      side==='call'?'这个数还不能回本。看涨的要每股比 50 美元多出 1.50 美元。':'这个数还不能回本。看跌的要每股比 50 美元少 1.50 美元。',
      '选择刚好不亏时的股价')}
  },s=>s.stage===2&&s.marks.call!=null&&s.marks.put!=null)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const optionsLab={1:reserveLamp,2:contract,3:payoff,...deliveryLab}

/** 单独一张练习票，提交后再并排展示两段。日历里内在价值始终为零。
 * @param {HTMLFormElement} form @param {import('./tasks.js').Task} task */
export function showValueParts(form,task) {
  function sync() {
    form.querySelector('.opt-value')?.remove()
    if(!form.querySelector('.feedback:is(.hexa-no,.hexa-yes)')) return
    const intrinsic=task.answer
    const time=task.also[0].answer
    form.append(optionsValue({intrinsic,time,total:intrinsic+time,unit:'每股'}))
  }
  form.addEventListener('submit',sync)
  form.addEventListener('input',sync)
  sync()
}
