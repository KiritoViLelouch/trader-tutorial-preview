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
const rightName=side=>side==='call'?'有权买':'有权卖'
const contractType=side=>side==='call'?'看涨':'看跌'
const actionName={deal:'用约定',shop:'按现价',skip:'完全不买'}

/** @type {import('./story.js').Lab} */
function reserveLamp(state,save) {
  const initial={stage:'shelf',stock:25,method:/** @type {Method|null} */ (null),done:false}
  return experiment(state,save,initial,optionsGaps[1],(s,change)=>{
    const {stock,method,stage}=s
    const paid=method?lamp(stock,method):null
    const go=action('lamp-shelf','换货架价格',()=>change({stage:'shelf',method:null},'货架现价0'))
    const convert=action('lamp-share','把灯换成一股',()=>change({stage:'share'},'lamp-whole'))
    if (stage==='shelf') return {items:[optionsSlip({title:'周五 · 留价小票',fields:[label('约好还能按',usd(30))]}),
      switches('货架现价',[25,30,32,36],stock,stock=>change({stock,stage:'decide'},'怎么处理0'),n=>'货架 '+n)],
    result:'先挑今天的货架价格。约好的 30 美元不变。'}
    if (stage==='decide') return {items:[optionsSlip({title:'周五 · 这笔怎么付',fields:[label('约定价',usd(30)),label('货架价',usd(stock))]}),
      switches('怎么处理',/** @type {Method[]} */ (['deal','shop','skip']),null,method=>{
        const submit=method==='skip'?change:change.answer
        submit({method,stage:method==='skip'?'skip':'due',done:method==='skip'||s.done},method==='skip'?'lamp-shelf':'lamp-fee')
      },i=>actionName[i]),go],result:'想买同一盏灯，就先比较这次还有哪笔要付。也可以不买。'}
    if (stage==='skip') return {items:[optionsSlip({title:'放弃购买',fields:[label('已付且不退',usd(paid.total))]}),go,convert],
      result:'灯没有买。只留下已经付掉的 '+usd(paid.total)+'。'}
    if (stage==='due') return {items:[optionsSlip({title:actionName[method]+'的小票',fields:[label('这次付',usd(paid.due))]}),
      action('lamp-fee','再翻已付的留价费',()=>change({stage:'total',done:true},'lamp-shelf'),true),go],
      result:'这次付 '+usd(paid.due)+'。还有一笔先前的花费，翻开再合计。',
      judgment:judged(paid.correct,stock===30?'同价，两种买法付的一样。':'按这边花得少。',
        '比较货架与约定价；两种买法都已经付过留价费。')}
    if (stage==='share'||stage==='whole') {
      const whole=stage==='whole'
      const items=[optionsContract({right:'call',quote:3,strike:30,expanded:whole,shares:whole?100:undefined,total:whole?premium(3):undefined}),
        action('lamp-back','回灯的例子',()=>change({stage:method==='skip'?'skip':'total'},'lamp-shelf'))]
      if (!whole) items.push(action('lamp-whole','看整张合约',()=>change({stage:'whole'},'lamp-back'),true))
      return {items,result:whole?'每股 '+usd(3)+'，100 股的这一张先付 '+usd(premium(3))+'。':
        '先保留每股按 30 美元买的权利。报价 3 美元是每股的。'}
    }
    const difference=paid.saving
    const compare=difference>0?'比没留价直接买省 '+usd(difference):difference<0?'比没留价直接买多花 '+usd(-difference):'与没留价直接买一样多'
    return {items:[optionsCompare({left:{title:'两次支出',fields:[label('已付留价费',usd(3)),label('这次付',usd(paid.due))]},
      right:{title:'合计对照',fields:[label('总共付',usd(paid.total)),label('没留价直接买',usd(stock))]}}),go,convert],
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
    const flip=selectOne('翻哪种权利',directions,side,side=>change({side}),rightName)
    const scenario=action('contract-case','去看行权时的交接',()=>change({stage:'scenario'},'行权日股价1'),true)
    const back=action('contract-offer','回到报价页',()=>change({stage:'offer'},'一股报多少'))
    if (stage==='offer') {
      const items=/** @type {HTMLElement[]} */ ([optionsContract({right:side,quote,strike:50,spot:50,expanded,shares:expanded?100:undefined,total:expanded?pay:undefined}),
        switches('翻哪种权利',directions,side,side=>change({side}),rightName),
        selectOne('一股报多少',quotes,quote,quote=>change({quote}),fixed),
        action('contract-expand',expanded?'合起一百格':'点开 100 格',()=>change({expanded:!expanded}))])
      if (expanded) items.push(scenario)
      return {items,result:contractType(side)+'给你按 50 美元'+(side==='call'?'买':'卖')+'股的权利。'+
        (expanded?'这一张先付 '+usd(pay)+'。':'当前报价是每股 '+fixed(quote)+'。')}
    }
    if (stage==='scenario') return {items:[optionsSlip({title:'来到行权日',fields:[label('行权价',usd(50)),label('当前股价',usd(spot))]}),
      flip,switches('行权日股价',deliveryPrices,spot,spot=>change({spot}),n=>'股价 '+n),
      action('contract-delivery','我交什么',()=>change({stage:'delivery',done:true},side==='put'?'contract-hold':'交接时的股价'),true)],
    result:'你持有'+contractType(side)+'，看看这时按约交接要用什么。'}
    if (stage==='abandon') return {items:[optionsSlip({title:'放弃行权',fields:[label('已经付掉',usd(pay))]}),back,
      action('contract-change','再看交接',()=>change({stage:'delivery'},'交接时的股价'))],result:'这一张没有使用。钱和股票都不按合约交接。'}
    const receipt=delivery(side,spot,held?100:0)
    const shortage=receipt.used&&receipt.missingShares>0
    const items=/** @type {HTMLElement[]} */ ([shortage?optionsSlip({title:'还不能交接',fields:[label('还缺的股票',receipt.missingShares+' 股')]}):receipt.used?
      optionsDelivery({label:contractType(side)+'买方行权',give:side==='call'?usd(receipt.giveCash):receipt.giveShares+' 股',
        receive:side==='call'?receipt.takeShares+' 股':usd(receipt.takeCash)}):
      optionsSlip({title:'没有有利价差',fields:[label('当前股价',usd(spot)),label('行权价',usd(50))]}),flip,
    selectOne('交接时的股价',deliveryPrices,spot,spot=>change({spot}),n=>'股价 '+n)])
    if (side==='put') items.push(action('contract-hold',held?'试手上没有股票':'放回 100 股旧股',()=>change({held:!held})))
    items.push(action('contract-skip','放弃这张',()=>change({stage:'abandon'},'contract-offer')),back)
    return {items,result:shortage?'还缺 '+receipt.missingShares+' 股，交不出。不能假定能借到。先问券商能否借股、几点前要给指示，还要问它会不会提前平仓或放弃行权。':!receipt.used?
      (spot===50?'以 50 美元按约交接，和按当前价一样。':'按约不比按当前价有利。'):
      '交出 '+(side==='call'?usd(receipt.giveCash):receipt.giveShares+' 股')+'，收到 '+
        (side==='call'?receipt.takeShares+' 股':usd(receipt.takeCash))+'。按约比按市价'+(side==='call'?'少付 ':'多收 ')+usd(receipt.advantage)+'。',
    formula:receipt.used&&!shortage?'这一笔只比较交接价格，还没减权利金。':undefined}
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
      switches('选哪一边',directions,side,side=>change({side,stage:0,test:false,pick:s.marks[side]??null}),contractType),
      selectOne('到期收盘股价',expiryPrices,spot,spot=>change({spot}),fixed)])
    if (stage===0) items.push(action('pay-check','用得上吗',()=>change({stage:1},'pay-fee'),true))
    if (stage===1) items.push(action('pay-fee','再揭已付的 150',()=>change({stage:2},'把回本标记放在哪儿'),true))
    if (stage===2) {
      const select=selectOne('把回本标记放在哪儿',[null,...expiryPrices],pick,pick=>change({pick,test:false}),n=>n==null?'选回本位置':fixed(n))
      select.options[0].disabled=true
      items.push(select,action('pay-mark','放下回本标记',()=>change.answer({test:true,marks:valid?{...s.marks,[side]:pick}:s.marks},
        valid?'pay-mark':'把回本标记放在哪儿'),true))
    }
    const result=stage===0?'先比到期股价和约定的 50 美元。':stage===1?
      calc.used?'用得上，每股差 '+fixed(calc.perShare)+'，整张值 '+usd(calc.value)+'。':'没用上，到期价值为 0 美元。':
      '到期价值 '+usd(calc.value)+'，净额 '+signed(calc.net)+'。'+(calc.net===0?'刚回本。':calc.value===0?'没用上，已付的钱没了。':'')
    const formula=stage===2?(mark!=null&&side==='call'?'50 美元涨 3% 到 51.50 美元，刚够补回每股 1.50 美元。':
      '净额＝到期价值 − 150 美元。折算结果不会自动变成现金。'):undefined
    return {items,result,formula,judgment:!s.test?undefined:pick==null?unanswered('先选一个位置。','把回本标记放在哪儿'):judged(valid,'回本标记放对了。',
      side==='call'?'回本要让到期股价在 50 上方，并多出每股 1.50 美元。':'回本要让到期股价在 50 下方，并少每股 1.50 美元。',
      '把回本标记放在哪儿')}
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
