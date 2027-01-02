import {discountYear} from './pricing-year.js'
import {priceRuler} from './pricing-ruler.js'
import {revisit} from './revisit.js'
import {equipmentSheet} from './pricing-cover.js'
import {priceTiles} from './pricing-tiles.js'
import {el} from './dom.js'
import {signedWhole,whole} from './stock-art.js'
import {action,experiment,row,switches} from './experiment.js'
import {earningsPerShare,profitMultiple,bookMultiple,salesBill,scenarioPrice,presentValue} from './pricing-math.js'

/** @type {Record<number,(state:import('./experiment.js').Experiment, save:()=>void)=>HTMLElement>} */
export const pricingArt = {1:slicesLab,2:paperPriceLab,3:equipmentLab,4:takeoutLab,5:estimatesLab,6:discountLab}

// 旧档只留了亏损时的数，尽量从最近一次盈利试算找回当时的选择。
function beforeLoss(state,match) {
  return (state.past ?? []).slice().reverse().find(match)
}

function slicesLab(state,save) {
  // 保留原来的纸条，抽取时只改位置，减少动态效果时直接切换。
  const strips = el('div','profit-slips')
  strips.setAttribute('role','img')
  return experiment(state,save,{shares:0,picked:0,loss:false,originalShares:0},null,({shares,picked,loss,originalShares},change)=>{
    const profit = loss ? -20 : 60
    const split = earningsPerShare(profit,shares)
    const headline = el('strong','','全年'+(loss?'亏 20':'赚 60')+' 元　共 '+(shares||'？')+' 股')
    if (!split) return {items:[headline,action('lookup','打开表，查总股数',()=>change({shares:20},'取一股'),true)],
      result:'开头提到的几张表，这里只显示写着总股数的那一张，别的表不用找。你手里有 2 股。点「打开表，查总股数」，看全店有多少股。'}
    strips.setAttribute('aria-label','店里一年的利润平均分成 '+shares+' 份。你已经抽出 '+picked+' 份')
    if (strips.childElementCount!==shares) {
      strips.replaceChildren()
      for (let i=0;i<shares;i++) strips.append(el('i'))
    }
    Array.from(strips.children).forEach((strip,i)=>strip.classList.toggle('taken',i<picked))
    strips.classList.toggle('loss',loss)
    const take = action('取一股','抽出一股，看看分到多少',()=>change({picked:1}),!picked)
    const both = action('取两股','看看我这两股加起来是多少',()=>change({picked:2}),picked===1)
    const other = action('换店',loss?'回到原店':'换一家亏了钱的店',()=>{
      if (loss) {
        const n = originalShares || beforeLoss(state,s=>!s.loss && s.shares)?.shares || 20
        change({loss:false,shares:n})
      } else change({loss:true,shares:20,originalShares:shares})
    })
    /** @type {HTMLElement[]} */
    const items = [headline,strips]
    if (!loss) items.push(switches('这家店一共分成几股？',[10,20,30],shares,n=>change({shares:n}),n=>'分成 '+n+' 股'))
    items.push(!picked ? row(take) : row(take,both,other))
    if (!picked) return {items,result:'一条纸代表一股。现在有 '+shares+' 条纸，先抽一条看看。'}
    const {each,pair} = split
    const own = picked===2 ? '我的两股合计 '+signedWhole(pair)+' 元。' : ''
    return {items,formula:signedWhole(profit)+' ÷ '+shares+' ＝ '+signedWhole(each)+' 元，叫每股收益（EPS）。',
      result:'店里全年'+(loss?'亏':'赚')+'了 '+Math.abs(profit)+' 元，平摊到每股是 '+signedWhole(each)+' 元。'+own}
  },s=>s.picked>0)
}

function paperPriceLab(state,save) {
  return experiment(state,save,{laid:false,profit:3},null,({laid,profit},change)=>{
    if (!laid) return {items:[el('strong','','甲厂和乙厂都是每股卖 12 元'),
      action('pave','数数要几块利润才够 12 元',()=>change({laid:true},'甲厂每股0'),true)],
      result:'一块代表一股去年赚的钱。甲厂一块 3 元，乙厂一块 2 元。要凑到 12 元，哪家用的块数少？'}
    const multiple = profitMultiple(profit)
    const items = [priceTiles({profit,multiple}),switches('甲厂每股',[3,1,0,-1],profit,n=>change({profit:n}),
      n=>n===3?'去年赚 3 元':n===1?'平常赚 1 元':n<0?'亏 1 元':'不赚不亏')]
    if (multiple===null) return {items,
      result:'甲厂这一年没有赚到钱，换个办法比。'+(profit<0
        ? '每股亏 1 元。市盈率算出来是负数，不能用它比哪家便宜。'
        : '每股赚了 0 元，不能除以 0。')}
    return {items,formula:'用一股的价格除以这一股一年赚的钱，得到的倍数叫市盈率（PE）。甲厂 12 ÷ '+profit+' ＝ '+multiple+'，乙厂 12 ÷ 2 ＝ 6。'+(multiple<6?'甲':'乙')+'的倍数低。',
      result:'按甲厂每股赚 '+profit+' 元算，12 元相当于 '+multiple+' 倍年利润。'}
  },s=>s.laid)
}

function equipmentLab(state,save) {
  return experiment(state,save,{assets:150,checked:false},null,({assets,checked},change)=>{
    const {equity,multiple} = bookMultiple(assets)
    const card = equipmentSheet({assets,equity,multiple,checked})
    if (!checked) return {items:[card,action('open','翻开设备检查单',()=>change({checked:true},'检查后，甲店的资产值多少元？0'),true)],
      result:'先查甲店的设备值多少钱。再跟乙店比，乙店的市值是 120 元，净资产是 100 元。'}
    const items = [card,switches('检查后，甲店的资产值多少元？',[150,100,50,40],assets,n=>change({assets:n}),n=>n+' 元')]
    const net = '净资产 '+assets+' − 50 ＝ '+whole(equity)+' 元。'
    if (multiple===null) return {items,formula:net,
      result:'用甲店的资产减去欠款，没有正的净资产可拿来比较。'+(equity<0
        ? '还缺 '+Math.abs(equity)+' 元。用负的净资产比不出哪家便宜。'
        : '资产刚好够还债，净资产是零，不能除以零。')}
    return {items,formula:net+'用市值除以净资产，得到的倍数叫市净率（PB）。甲店 80 ÷ '+equity+' ＝ '+multiple+' 倍。',
      result:'按这份账，甲店每 1 元净资产要付 '+multiple.toFixed(2)+' 元，乙店要付 1.20 元。'}
  },s=>s.checked)
}

/** 两张单用同一把尺。销售额不变时，换费用不会让尺子变长或变短。
 * @param {number} profit @param {number} extent */
function profitBar(profit, extent) {
  const scale = el('div','sales-profit')
  scale.setAttribute('aria-hidden','true')
  const axis = el('div','sales-profit-labels')
  axis.append(el('span','','亏'),el('span','','0'),el('span','','赚'))
  const track = el('div','sales-profit-track')
  if (profit !== 0) {
    const ink = el('i',profit<0?'below':'')
    ink.style.inlineSize = Math.abs(profit) / extent * 50 + '%'
    track.append(ink)
  }
  scale.append(axis,track)
  return scale
}

function takeoutLab(state,save) {
  return experiment(state,save,{show:false,cost:110,sales:100},null,({show,cost,sales},change)=>{
    const costs = [110,100,80]
    const left = salesBill(100,90)
    const extent = Math.max(Math.abs(left.profit), ...costs.map(n=>Math.abs(salesBill(sales,n).profit)))
    const right = salesBill(sales,cost)
    const receipts = el('div','paired-bills')
    const profitText = n=>n===0?'不赚不亏':(n>0?'赚了 ':'亏了 ')+Math.abs(n)+' 元'
    for (const [i,bill] of [left,right].entries()) {
      const slip = el('div','shop-bill')
      slip.append(el('b','',(i?'乙':'甲')+'　市值 50 元'),el('span','','卖 '+bill.revenue+' 元'),
        el('strong','',bill.multiple===null?'没有收入':bill.multiple+' 倍'))
      if (show) {
        const scale = profitBar(bill.profit,extent)
        slip.append(el('span','','花 '+bill.expense+' 元'),scale,el('b','',bill.profit?'利润 '+signedWhole(bill.profit)+' 元':'不赚不亏'))
      }
      receipts.append(slip)
    }
    if (!show) return {items:[receipts,action('reveal','打开两家店的开销',()=>change({show:true},'乙店一年花了多少钱？0'),true)],
      result:'两家店的市值都是收入的一半，50 ÷ 100 ＝ 0.5 倍。还没看到开销，猜不出谁在亏钱。'}
    /** @type {HTMLElement[]} */
    const items = [receipts,switches('乙店一年花了多少钱？',costs,cost,n=>change({cost:n}),n=>'花 '+n+' 元')]
    items.push(switches('乙店一年卖了多少钱？',[100,50,0],sales,n=>change({sales:n}),n=>n?'卖 '+n+' 元':'没卖出'))
    const formula = sales?'市值除以全年收入，叫市销率（PS）。乙 50 ÷ '+sales+' ＝ '+right.multiple+' 倍。':'收入为 0，不能除以 0。'
    return {items,formula,result:sales?'乙店每卖 1 元对应 '+right.multiple.toFixed(2)+' 元市值，全年'+profitText(right.profit)+'。':'乙店全年没卖出东西，收入为零，算不了市销率。'}
  },s=>s.show)
}

function estimatesLab(state,save) {
  return experiment(state,save,{profit:1,times:0,both:false,quote:false,missing:false,originalProfit:0},null,(s,change)=>{
    const {times,profit,both,quote,missing} = s
    const guess = scenarioPrice(profit,missing?null:times)
    const stamps = both ? [6,9] : times ? [6] : []
    const points = [1,2].flatMap(n=>stamps.map(m=>scenarioPrice(n,m).price))
    const papers = switches('假设一年每股赚多少元？',[1,2],profit,n=>change({profit:n}),n=>'每股赚 '+n+' 元')
    const ruler = priceRuler({points:guess?points:[],selected:guess?.price??null,quote})
    /** @type {HTMLElement[]} */
    const items = [papers,ruler]
    if (!both) items.push(action('seal',times?'再按 9 倍算':'先按 6 倍算',()=>change({times:times?9:6,both:!!times},times?'倍数1':'seal'),true))
    else {
      items.push(switches('倍数',[6,9],missing?0:times,n=>change({times:n,missing:false}),n=>'改按 '+n+' 倍'))
      if (!quote) items.push(action('quote','拿 10 元的报价来比',()=>change({quote:true},'假设一年每股赚多少元？0'),true))
      else items.push(row(action('missing',missing?'找回同行的倍数':'试试查不到同行的倍数',()=>change({missing:!missing})),
        action('loss',profit<0?'回到盈利':'换成每股亏 1 元',()=>{
          if (profit<0) {
            const n = s.originalProfit || beforeLoss(state,last=>last.profit>0)?.profit || 1
            change({profit:n})
          } else change({profit:-1,originalProfit:profit})
        })))
    }
    if (profit<0) {
      items.push(row(revisit({id:'F12',part:3,label:'回看净资产'},'第 12 章第 5 节'),
        revisit({id:'F12',part:4,label:'回看销售额'},'第 12 章第 5 节')))
      return {items,result:'现在每股亏 1 元，先不用利润倍数试算。点下面的链接，回去看怎么用净资产或销售额和同行比。'}
    }
    if (!guess) return {items,result:missing?'查不到同行的倍数，这里的价格先留空。点「找回同行的倍数」，就能接着算。':'先点「先按 6 倍算」，看看每股赚 1 元和 2 元时，算出的价格差多少。'}
    const {price,gap} = guess
    return {items,formula:profit+' × '+times+' ＝ '+price+' 元。'+(quote?'四种假设算出 6 至 18 元。只有每股赚 2 元的两个例子，算出的价格高于 10 元。':'只按选中的假设算。'),
      result:'假设每股赚 '+profit+' 元，你愿意付利润的 '+times+' 倍，算出来每股值 '+price+' 元'+(quote?'，比 10 元报价'+(gap>0?'高':'低')+' '+Math.abs(gap)+' 元':'')+'。'}
  },s=>s.quote)
}

function discountLab(state,save) {
  return experiment(state,save,{future:110,rate:10,side:0},null,({future,rate,side},change)=>{
    const today = side===0 ? null : Number(presentValue(future,rate).toFixed(2))
    const forward = side===2
    const trip = action('trip',forward||!side?'算算今天值多少钱':'从今天算到明年',()=>change({side:forward||!side?1:2}),true)
    /** @type {HTMLElement[]} */
    const items = [discountYear({future,today,rate,forward}),trip]
    if (!side) return {items,result:'假设明年能收到 110 元，先算算这笔钱今天值多少。'}
    items.push(switches('你想按每年百分之几来算？',[0,10,25],rate,n=>change({rate:n,side:1}),n=>n+'%'),
      action('future',future?'明年收 0 元':'明年收 110 元',()=>change({future:future?0:110,side:1})))
    const factor = (1+rate/100).toFixed(2)
    if (forward) return {items,result:'从今天往后算一年，看看能不能对上。'+today+' × '+factor+' ＝ '+future+' 元。'}
    const formula = future+' ÷ '+factor+' ＝ '+today+' 元。把未来的钱换算成今天的钱，这个金额叫现值。换算时用的年利率叫折现率。'
    return {items,formula,result:'按一年 '+rate+'% 换算，明年的 '+future+' 元相当于今天的 '+today+' 元。'}
  },s=>s.side>0)
}
