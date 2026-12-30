import {discountYear} from './pricing-year.js'
import {priceRuler} from './pricing-ruler.js'
import {revisit} from './revisit.js'
import {equipmentSheet} from './pricing-cover.js'
import {priceTiles} from './pricing-tiles.js'
import {el} from './dom.js'
import {signedWhole,whole} from './stock-art.js'
import {amount} from './tasks.js'
import {action,experiment,row,switches} from './experiment.js'
import {earningsPerShare,profitMultiple,bookMultiple,salesBill,scenarioPrice,presentValue} from './pricing-math.js'

/** @type {Record<number,(state:import('./experiment.js').Experiment, save:()=>void)=>HTMLElement>} */
export const pricingArt = {1:slicesLab,2:paperPriceLab,3:equipmentLab,4:takeoutLab,5:estimatesLab,6:discountLab}

// 旧档只留了亏损时的数，尽量从最近一次盈利试算找回当时的选择。
function beforeLoss(state,match) {
  return (state.past ?? []).slice().reverse().find(match)
}

function slicesLab(state,save) {
  const gap = amount('店里赚了 60 元，全年共 20 股，我的两股合起来对应多少利润？','元',6,
    '全年利润 ÷ 全年总股数 × 手里股数。填整数。','每股 60 ÷ 20 ＝ 3 元。两股共 6 元。')
  // 保留原来的纸条，抽取时只改位置，减少动态效果时直接切换。
  const strips = el('div','profit-slips')
  strips.setAttribute('role','img')
  return experiment(state,save,{shares:0,picked:0,loss:false,originalShares:0},gap,({shares,picked,loss,originalShares},change)=>{
    const profit = loss ? -20 : 60
    const split = earningsPerShare(profit,shares)
    const headline = el('strong','','全年'+(loss?'亏 20':'赚 60')+' 元　共 '+(shares||'？')+' 股')
    if (!split) return {items:[headline,action('lookup','找股数简表',()=>change({shares:20},'取一股'),true)],
      result:'总股数还没写，先查全店股数。不能拿手里的 2 股代替。'}
    strips.setAttribute('aria-label','平分成 '+shares+' 份，已抽出 '+picked+' 份')
    if (strips.childElementCount!==shares) {
      strips.replaceChildren()
      for (let i=0;i<shares;i++) strips.append(el('i'))
    }
    Array.from(strips.children).forEach((strip,i)=>strip.classList.toggle('taken',i<picked))
    strips.classList.toggle('loss',loss)
    const take = action('取一股','抽出一条',()=>change({picked:1}),!picked)
    const both = action('取两股','我的两条',()=>change({picked:2}),picked===1)
    const other = action('换店',loss?'回到原店':'换亏损店',()=>{
      if (loss) {
        const n = originalShares || beforeLoss(state,s=>!s.loss && s.shares)?.shares || 20
        change({loss:false,shares:n})
      } else change({loss:true,shares:20,originalShares:shares})
    })
    /** @type {HTMLElement[]} */
    const items = [headline,strips]
    if (!loss) items.push(switches('分成几股',[10,20,30],shares,n=>change({shares:n}),n=>'分成 '+n+' 股'))
    items.push(!picked ? row(take) : row(take,both,other))
    if (!picked) return {items,result:'每条代表一股。从这 '+shares+' 条里抽出一条。'}
    const {each,pair} = split
    const own = picked===2 ? '我的两股合计 '+signedWhole(pair)+' 元。' : ''
    return {items,formula:signedWhole(profit)+' ÷ '+shares+' ＝ '+signedWhole(each)+' 元，叫每股收益（EPS）。',
      result:'店里全年'+(loss?'亏':'赚')+'了 '+Math.abs(profit)+' 元，平摊到每股是 '+signedWhole(each)+' 元。'+own}
  },s=>s.picked>0)
}

function paperPriceLab(state,save) {
  const gap = amount('乙厂一股 12 元，另一年每股赚 1.50 元，按那一年算多少倍？','倍',8,
    '股价 ÷ 每股年利润。填整数。','12 ÷ 1.50 ＝ 8 倍。股价没变，换的只有每股利润。')
  return experiment(state,save,{laid:false,profit:3},gap,({laid,profit},change)=>{
    if (!laid) return {items:[el('strong','','甲、乙每股报价都是 12 元'),
      action('pave','用去年的利润铺满',()=>change({laid:true},'甲厂每股0'),true)],
      result:'甲厂每段 3 元，乙厂每段 2 元。哪家需要的段数少？'}
    const multiple = profitMultiple(profit)
    const items = [priceTiles({profit,multiple}),switches('甲厂每股',[3,1,0,-1],profit,n=>change({profit:n}),
      n=>n>0?'赚 '+n+' 元':n<0?'亏 1 元':'持平')]
    if (multiple===null) return {items,
      result:'甲厂这一年没有赚到钱，换个办法比。'+(profit<0
        ? '每股亏 1 元，算出的负数不能用来排谁便宜。'
        : '每股利润为 0，不能除以 0。')}
    return {items,formula:'股价除以一年每股收益，叫市盈率（PE）。甲 12 ÷ '+profit+' ＝ '+multiple+'，乙 12 ÷ 2 ＝ 6。'+(multiple<6?'甲':'乙')+'的倍数低。',
      result:'按甲厂每股赚 '+profit+' 元算，12 元相当于 '+multiple+' 倍年利润。'}
  },s=>s.laid)
}

function equipmentLab(state,save) {
  const gap = amount('乙店全部股票市值 120 元，净资产 100 元。每 1 元净资产对应多少元市值？','元',1.2,
    '市值 ÷ 净资产。保留一位小数。','120 ÷ 100 ＝ 1.2 元，乙店的市净率是 1.2 倍。')
  return experiment(state,save,{assets:150,checked:false},gap,({assets,checked},change)=>{
    const {equity,multiple} = bookMultiple(assets)
    const card = equipmentSheet({assets,equity,multiple,checked})
    if (!checked) return {items:[card,action('open','翻开设备检查单',()=>change({checked:true},'资产假设0'),true)],
      result:'检查设备后，账面家底还够不够？乙店市值 120 元，净资产 100 元，拿来做对照。'}
    const items = [card,switches('资产假设',[150,100,50,40],assets,n=>change({assets:n}),n=>n+' 元')]
    const net = '净资产 '+assets+' − 50 ＝ '+whole(equity)+' 元。'
    if (multiple===null) return {items,formula:net,
      result:'扣掉欠款，甲店账面上没有正的净资产可比。'+(equity<0
        ? '还缺 '+Math.abs(equity)+' 元，负数不排高低。'
        : '正好抵完，不能除以零。')}
    return {items,formula:net+'市值除以净资产叫市净率（PB）。甲 80 ÷ '+equity+' ＝ '+multiple+' 倍。',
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
  const gap = amount('乙店市值 50 元，全年卖了 100 元，花掉 110 元。市销率是多少？','倍',0.5,
    '市值 ÷ 全年收入。保留一位小数。','50 ÷ 100 ＝ 0.5 倍。花了多少会改变利润，不改变这个分母。')
  return experiment(state,save,{show:false,cost:110,sales:100},gap,({show,cost,sales},change)=>{
    const costs = [110,100,80]
    const left = salesBill(100,90)
    const extent = Math.max(Math.abs(left.profit), ...costs.map(n=>Math.abs(salesBill(sales,n).profit)))
    const right = salesBill(sales,cost)
    const receipts = el('div','paired-bills')
    const profitText = n=>n===0?'不赚不亏':(n>0?'赚了 ':'亏了 ')+Math.abs(n)+' 元'
    for (const [i,bill] of [left,right].entries()) {
      const slip = el('div','shop-bill')
      slip.append(el('b','',(i?'乙':'甲')+'　市值 50 元'),el('span','','卖 '+bill.revenue+' 元'),
        el('strong','',bill.multiple===null?'无销售':bill.multiple+' 倍'))
      if (show) {
        const scale = profitBar(bill.profit,extent)
        slip.append(el('span','','花 '+bill.expense+' 元'),scale,el('b','',bill.profit?'利润 '+signedWhole(bill.profit)+' 元':'不赚不亏'))
      }
      receipts.append(slip)
    }
    if (!show) return {items:[receipts,action('reveal','把费用也摊开',()=>change({show:true},'乙店花费0'),true)],
      result:'两张单都是 50 ÷ 100 ＝ 0.5 倍。光看这两行，还不知道谁亏钱。'}
    /** @type {HTMLElement[]} */
    const items = [receipts,switches('乙店花费',costs,cost,n=>change({cost:n}),n=>'花 '+n+' 元')]
    items.push(switches('乙店销售',[100,50,0],sales,n=>change({sales:n}),n=>n?'卖 '+n+' 元':'没卖出'))
    const formula = sales?'市值除以全年收入，叫市销率（PS）。乙 50 ÷ '+sales+' ＝ '+right.multiple+' 倍。':'收入为 0，不能除以 0。'
    return {items,formula,result:sales?'乙店每卖 1 元对应 '+right.multiple.toFixed(2)+' 元市值，全年'+profitText(right.profit)+'。':'乙店全年没卖出东西，算不了市销率。'}
  },s=>s.show)
}

function estimatesLab(state,save) {
  const gap = amount('假定每股赚 1 元，愿付 9 倍。比 10 元报价低多少元？','元',1,
    '报价 −（假设利润 × 倍数）。填整数。','按假设算 1 × 9 ＝ 9 元，比 10 元低 1 元。')
  return experiment(state,save,{profit:1,times:0,both:false,quote:false,missing:false,originalProfit:0},gap,(s,change)=>{
    const {times,profit,both,quote,missing} = s
    const guess = scenarioPrice(profit,missing?null:times)
    const stamps = both ? [6,9] : times ? [6] : []
    const points = [1,2].flatMap(n=>stamps.map(m=>scenarioPrice(n,m).price))
    const papers = switches('利润假设',[1,2],profit,n=>change({profit:n}),n=>'每股赚 '+n+' 元')
    const ruler = priceRuler({points:guess?points:[],selected:guess?.price??null,quote})
    /** @type {HTMLElement[]} */
    const items = [papers,ruler]
    if (!both) items.push(action('seal',times?'换 9 倍印章':'盖 6 倍印章',()=>change({times:times?9:6,both:!!times},times?'倍数1':'seal'),true))
    else {
      items.push(switches('倍数',[6,9],missing?0:times,n=>change({times:n,missing:false}),n=>'盖 '+n+' 倍'))
      if (!quote) items.push(action('quote','看 10 元报价',()=>change({quote:true},'利润假设0'),true))
      else items.push(row(action('missing',missing?'拿回倍数资料':'没查到倍数',()=>change({missing:!missing})),
        action('loss',profit<0?'回到盈利':'如果亏损',()=>{
          if (profit<0) {
            const n = s.originalProfit || beforeLoss(state,last=>last.profit>0)?.profit || 1
            change({profit:n})
          } else change({profit:-1,originalProfit:profit})
        })))
    }
    if (profit<0) {
      items.push(row(revisit({id:'F12',part:3,label:'回看净资产'},'第 12 章第 5 节'),
        revisit({id:'F12',part:4,label:'回看销售额'},'第 12 章第 5 节')))
      return {items,result:'假设每股亏 1 元，先不用利润倍数试算。查账面家底或销售额，再看同行。'}
    }
    if (!guess) return {items,result:missing?'缺少倍数依据，试算价留空。':'还缺一枚印章。先用 6 倍试算两张纸。'}
    const {price,gap} = guess
    return {items,formula:profit+' × '+times+' ＝ '+price+' 元。'+(quote?'四种假设算出 6 至 18 元，只有每股赚 2 元的两种够到报价。':'只按选中的假设算。'),
      result:'仅作假设。按每股赚 '+profit+' 元、愿付 '+times+' 倍算，我算出 '+price+' 元'+(quote?'，比 10 元报价'+(gap>0?'高':'低')+' '+Math.abs(gap)+' 元':'')+'。'}
  },s=>s.quote)
}

function discountLab(state,save) {
  const gap = amount('今天 88 元，按一年 25% 往后走，到明年是多少？','元',110,
    '今天金额 ×（1 ＋ 年比例）。填整数。','88 × 1.25 ＝ 110 元。再除以 1.25 就能回到今天。')
  return experiment(state,save,{future:110,rate:10,side:0},gap,({future,rate,side},change)=>{
    const today = side===0 ? null : Number(presentValue(future,rate).toFixed(2))
    const forward = side===2
    const trip = action('trip',forward||!side?'往回算':'走回明年',()=>change({side:forward||!side?1:2}),true)
    /** @type {HTMLElement[]} */
    const items = [discountYear({future,today,rate,forward}),trip]
    if (!side) return {items,result:'先把右端的 110 元往回算一年。'}
    items.push(switches('年比例',[0,10,25],rate,n=>change({rate:n,side:1}),n=>n+'%'),
      action('future',future?'明年收 0 元':'明年收 110 元',()=>change({future:future?0:110,side:1})))
    const factor = (1+rate/100).toFixed(2)
    if (forward) return {items,result:'走回明年核对，'+today+' × '+factor+' ＝ '+future+' 元。'}
    const formula = future+' ÷ '+factor+' ＝ '+today+' 元。折回来的金额叫现值，用的年比例叫折现率。'
    return {items,formula,result:'按一年 '+rate+'% 换算，明年的 '+future+' 元相当于今天的 '+today+' 元。'}
  },s=>s.side>0)
}
