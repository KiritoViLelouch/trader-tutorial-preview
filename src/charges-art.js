import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {experiment,action,row,switches} from './experiment.js'
import {chargesGaps,rounding} from './charges.js'
import {byLots,fitsExample,feeSample,rates,commissionSlip,bill} from './charges-math.js'
import {shareBundles,feeRulers,transferCopies,taxStub} from './charges-visuals.js'
import {fillSlip} from './charges-slip.js'

const yuan = cents=>money(cents/100)+' 元'
const shares = n=>whole(n)+' 股'
const modes = ['买入','卖零股','科创板']

/** @type {import('./story.js').Lab} */
function bundles(state,save) {
  const start = {mode:'买入',cash:1500,buy:100,odd:20,star:100}
  return experiment(state,save,start,chargesGaps[1],({mode,cash,buy,odd,star},change)=>{
    /** @type {HTMLElement[]} */
    const items = [switches('你想试哪种买卖？',modes,mode,m=>change({mode:m}),m=>m==='科创板'?'试试买科创板股票':m)]
    if (mode!=='买入') {
      const selling = mode==='卖零股'
      const n = selling?odd:star
      const valid = fitsExample(mode,n)
      items.push(shareBundles(n,mode,valid,true),
        switches(selling?'你想卖多少股？':'你打算按限价买多少股？',selling?[20,50]:[100,200],n,
          v=>change(selling?{odd:v}:{star:v}),shares))
      const formula = selling?'手里只剩 50 股，全都可卖。':'买科创板股票的钱已经另外备好了。这里只看股数合不合要求。'
      const result = selling ? (valid?'剩下的 50 股一次报完，这样就可以卖了。':'这 50 股是不满一手的零头，不能先卖 20 股。'):
        (valid?'买 200 股，正好够科创板一张限价买单的最低要求。':'100 股没达到要求。试试 200 股，这是科创板一张限价买单最少要买的股数。')
      return {items,formula,result}
    }
    const {cost,maximum,remainder,fits,shortage} = byLots(cash*100,1000,buy)
    items.push(shareBundles(buy,mode,fits,!shortage),
      switches('想买多少股？',[100,150,200],buy,n=>change({buy:n}),shares),
      switches('你有多少现金？',[0,999,1500,2000],cash,n=>change({cash:n}),n=>whole(n)+' 元'))
    const formula = !fits?'主板买单要填整手。先把凑不满一手的股数去掉。':
      shortage?'报 '+whole(buy)+' 股还差 '+whole(shortage/100)+' 元。试试少买一手。':'100 股叫一手。每手 10 × 100 ＝ 1,000 元，主板买入按整手报。'
    const result = '买一手要 '+whole(cost/100)+' 元。先不算费用，最多能买 '+whole(maximum)+' 股，剩 '+whole(remainder/100)+' 元。'+
      (!maximum?'连一手也买不起，先不下单。':'')
    return {items,formula,result}
  })
}

/** @type {import('./story.js').Lab} */
function minimumFee(state,save) {
  /** @type {{rate:number,quantity:number,choose:boolean}} */
  const start = {rate:feeSample.rate,quantity:4000,choose:false}
  const note = roundingDetails()
  const card = experiment(state,save,start,chargesGaps[2],({rate,quantity,choose},change)=>{
    // 退一步、重试和续读也从同一张小票恢复费率，保留说明的展开状态。
    note.querySelector('p').textContent = rounding.text(rate)
    const amount = quantity*1000
    const {proportional,commission,percent,threshold} = commissionSlip(amount,rate)
    const items = [feeRulers(proportional,commission),
      switches('成交股数',[4000,2000,1000,100,0],quantity,n=>change({quantity:n}),shares)]
    if (choose) items.push(switches('换个佣金比例',rates,rate,r=>change({rate:r}),r=>'万分之 '+r))
    else items.push(action('rate','换一家券商',()=>change({rate:5,choose:true},'换个佣金比例2')))
    const formula = '假设每成交 1 万元收 '+rate+' 元。算出来不到 5 元，也要付 5 元。5 ÷ '+(rate/10000)+' ＝ '+whole(threshold/100)+' 元，成交这么多，按比例算正好收 5 元。'+
      (percent==null?'没成交，就不用算佣金占多少。':'平均每成交 100 元，你要付 '+percent.toFixed(3)+' 元佣金。')
    const result = percent==null?'这张单还没成交，佣金为零。':
      '成交 '+whole(amount/100)+' 元，按比例算 '+yuan(proportional)+'，这笔实际收 '+yuan(commission)+'佣金，占成交额的 '+percent.toFixed(3)+'%。'
    return {items,formula,result}
  })
  card.querySelector('.bench-history').before(note)
  return card
}

/** @type {import('./story.js').Lab} */
function onBothSides(state,save) {
  const start = {amount:100000,linked:false,only:false}
  return experiment(state,save,start,chargesGaps[3],({amount,linked,only},change)=>{
    const {transfer,net} = bill(amount)
    const items = [
      transferCopies(amount,transfer,linked,only,()=>change({linked:!linked})),
      switches('成交金额',[100000,200000,1000000,0],amount,n=>change({amount:n}),n=>whole(n/100)+' 元'),
      action('only',only?'同时看买卖双方的账':'只看买方的账',()=>change({only:!only}))
    ]
    const formula = '买卖双方各自的过户费＝成交额 × 0.01‰ ＝ 成交额 ÷ 100,000。0.01‰ 就是 0.001%。'
    let result = '买方付 '+yuan(transfer)+'过户费。点买方那一栏的「过户费」，两边要交的钱就能一起看了。'
    if (only) result = '你是买家。股票花了 '+whole(amount/100)+' 元，加佣金和过户费，实付 '+yuan(net)+'。'
    else if (linked) result = '成交 '+whole(amount/100)+' 元，买方付 '+yuan(transfer)+'过户费，卖方也付 '+yuan(transfer)+'。你这边只扣一次。'
    if (!amount) result = '没有成交，买卖双方都不用付过户费。'
    return {items,formula,result}
  },s=>s.linked || s.only)
}

/** @type {import('./story.js').Lab} */
function sellerTax(state,save) {
  const start = {sale:null,hidden:false}
  return experiment(state,save,start,chargesGaps[4],({sale,hidden},change)=>{
    const tax = bill(sale ?? 0,true).tax
    const items = [taxStub(sale,tax,hidden),
      switches('看看哪一笔要交税',[null,90000,100000,110000],sale,n=>change({sale:n}),
        n=>n==null?'买入':'卖出 '+whole(n/100)+' 元'),
      row(action('cover',hidden?'再看买入时的价钱':'遮住买入时的价钱',()=>change({hidden:!hidden})),
        action('remove','试试没卖掉的情况',()=>change({sale:0})))]
    const formula = '卖出时才交印花税。先按卖出金额的千分之一算，再减半。印花税＝卖出金额 ÷ 2,000。'
    const result = sale==null?'买入股票时不用交印花税。换成卖出，看看要扣多少钱。':!sale?'股票没卖掉，不用交印花税。':
      '你卖掉的股票一共值 '+whole(sale/100)+' 元，要扣 '+yuan(tax)+'印花税。'
    return {items,formula,result}
  },s=>s.sale>0)
}

/** 费率口径只按需展开。小票翻面或换金额时不重建说明。 */
export function roundingDetails() {
  const note = el('details','charges-rounding')
  note.append(el('summary','',rounding.title),el('p','',rounding.text()))
  return note
}

/** @type {Record<number,import('./story.js').Lab>} */
const experiments = {1:bundles,2:minimumFee,3:onBothSides,4:sellerTax,5:fillSlip}

export function chargesLab(part,state,save) {
  const card = experiments[part](state,save)
  if (part>2) card.querySelector('.bench-history').before(roundingDetails())
  return card
}
