import {yearBars} from './company-years.js'
import {profitStrip} from './company-strip.js'
import {annualRelease} from './references.js'
import {el} from './dom.js'
import {amount} from './tasks.js'
import {action,experiment,row,switches} from './experiment.js'
import {annualSales,linesOfBusiness,washBill,breadBill,earned,paperYear} from './company-math.js'

const parts = [
  {name:'显卡',vendor:'英伟达',shape:'gpu'},
  {name:'处理器',vendor:'AMD、英特尔',shape:'cpu'},
  {name:'固态硬盘',vendor:'闪迪',shape:'ssd'}
]

export function openComputer(state,save) {
  const gap = amount('模拟配件店全年收入 200 元，其中硬盘收入 50 元。硬盘占多少？','%',25,
    '硬盘收入 ÷ 全年收入 × 100%。填整数。','50 ÷ 200 ＝ 25%。要用全年的同一组数。')
  return experiment(state,save,{component:-1,seen:[false,false,false],business:-1},gap,(s,change)=>{
    const chips = row()
    chips.classList.add('pc-parts')
    parts.forEach(({name,vendor,shape},index)=>{
      const pick = action('component-'+index,'',()=>{
        const seen = s.seen.slice()
        seen[index] = true
        change({component:index,seen})
      })
      const chip = el('i','pc-'+shape)
      chip.setAttribute('aria-hidden','true')
      pick.setAttribute('aria-pressed',String(s.component===index))
      pick.append(chip,el('strong','',name),el('span','',s.seen[index] ? vendor : '看供货方'))
      chips.append(pick)
    })
    /** @type {HTMLElement[]} */
    const items = [chips]
    if (s.component!==0) return {items,result:s.component<0 ? '点一个零件，看看谁会供应它。' :
      parts[s.component].vendor+'只是供货例子。没有这里的分项金额，不能把份额当成零。点显卡看一份全年账。'}
    const source = el('a','text-link','英伟达全年公告 ↗')
    source.href = annualRelease.url
    source.target = '_blank'
    source.rel = 'noreferrer'
    const caption = el('p','note','截至 2026 年 1 月 25 日。')
    caption.append(' ',source)
    items.push(caption)
    const bar = el('div','income-ruler')
    bar.setAttribute('aria-hidden','true')
    for (const [i,line] of linesOfBusiness.entries()) {
      const segment = el('i',s.business===i ? 'lit' : '')
      segment.style.flexGrow = String(line.sales)
      bar.append(segment)
    }
    if (s.business<0) bar.classList.add('unopened')
    items.push(el('strong','year-heading','全年约 2,159 亿美元 · 总数不变'),bar,
      switches('看哪笔收入',[0,1,2],s.business,business=>change({business}),i=>linesOfBusiness[i].label))
    const chosen = linesOfBusiness[s.business]
    if (!chosen) return {items,result:'公告的单位是十亿美元。换成亿美元，215.9 × 10 ＝ 2,159。点游戏开始。'}
    const {label,sales,percent} = chosen
    const n = sales.toLocaleString('zh-CN')
    return {items,formula:(s.business===2?'2,159 − 160 − 1,937 ＝ 62 亿美元。\n':'')+
      n+' ÷ '+annualSales.toLocaleString('zh-CN')+' × 100% ≈ '+percent+'%',
      result:'英伟达这个财年收入约 2,159 亿美元。'+label+'约 '+n+' 亿美元，占 '+percent+'%。'}
  },s=>s.component===0 && s.business>=0)
}

/** @type {Record<number,(state:import('./experiment.js').Experiment, save:()=>void)=>HTMLElement>} */
export const companyArt = {1:openComputer,2:laundryLab,3:breadLab,4:paperMillLab}

function laundryLab(state,save) {
  const gap = amount('新店每次收 9 元，第一次量尺寸再付 3 元。洗 5 次总共付几元？','元',48,
    '总额 ＝ 每次的钱 × 次数 ＋ 首次费。填整数。','9 × 5 ＋ 3 ＝ 48 元。量尺寸只收一次。')
  return experiment(state,save,{visits:0,free:false},gap,({visits,free},change)=>{
    const {fee,old,fresh,difference} = washBill(visits,free)
    const bills = el('div','paired-bills')
    for (const [shop,price,setup,total] of [['老店',10,0,old],['新店',9,fee,fresh]]) {
      const slip = el('div','shop-bill')
      slip.append(el('b','',shop+' · 洗 '+visits+' 次'),el('span','','洗衣 '+price+' × '+visits+' 元'),
        el('span',setup ? 'fee-paid':'','量尺寸 '+setup+' 元'),el('strong','','合计 '+total+' 元'))
      bills.append(slip)
    }
    const next = action('wash',visits===0?'对齐小票，洗一次':visits===5?'已洗 5 次':'再来一趟',()=>change({visits:visits+1}),true)
    if (visits===5) next.setAttribute('aria-disabled','true')
    const toggle = action('waive',free?'重新收 3 元':'对面免费量',()=>change({free:!free}))
    const compare = !difference ? '两家一样。' : (difference>0?'老店':'新店')+'少花 '+Math.abs(difference)+' 元。'
    return {items:[bills,visits ? row(next,toggle) : row(next)],
      formula:visits?'新店 9 × '+visits+' ＋ '+fee+' ＝ '+fresh+' 元。'+compare:'',
      result:visits?'洗 '+visits+' 次，老店合计 '+old+' 元，新店连同量尺寸的钱合计 '+fresh+' 元。':'还没洗，两家都不用付。'}
  },s=>s.visits>0)
}

function breadLab(state,save) {
  const gap = amount('卖了 100 元，做面包花 60 元，其他开销改成 50 元。最后还剩多少？','元',-10,
    '收入 − 做面包的钱 − 其他开销。亏损填负数，填整数。','100 − 60 − 50 ＝ −10 元。扣完以后还差 10 元。')
  return experiment(state,save,{stage:0,expense:30,closed:false},gap,({stage,expense,closed},change)=>{
    const bill = breadBill(expense,closed)
    const {gross,net,revenue,grossRate,netRate} = bill
    /** @type {HTMLElement[]} */
    const items = [profitStrip({stage,...bill})]
    const labels = ['− 扣掉做面包的 60 元','− 再扣其他开销 30 元','看第一次剩下的比例','看最后剩下的比例']
    if (stage<4) items.push(action('cut',labels[stage],()=>change({stage:stage+1},stage===3?'其他开销0':'cut'),true))
    if (!stage) return {items,result:'这条纸带是顾客付的 100 元。先扣做面包的钱。'}
    if (stage===1) return {items,formula:'100 − 60 ＝ 40 元。',result:'扣掉卖出商品本身的成本，还剩 40 元。这一步剩的叫毛利。'}
    if (stage===4) items.push(switches('其他开销',[30,40,50,0],closed ? 0 : expense,
      n=>change({expense:n||30,closed:!n}),n=>n?'付 '+n+' 元':'歇业'))
    const result = '卖了 '+revenue+' 元，扣掉做面包的钱还剩 '+gross+' 元。所有开销都算上，'+earned(net)+'。'
    const formula = stage===2 ? '40 − 30 ＝ 10 元。再扣完其他费用、利息和税，最后留下的叫净利润。' :
      stage===3 ? '毛利占收入的比例叫毛利率。40 ÷ 100 × 100% ＝ 40%。' :
      closed ? '没开张也要付 30 元。收入为 0，两种比例都不算。' :
      '毛利率 '+grossRate+'%。净利润占收入的比例叫净利率。'+net+' ÷ 100 × 100% ＝ '+netRate+'%。'
    return {items,formula,result}
  },s=>s.stage===4)
}

function paperMillLab(state,save) {
  const gap = amount('每箱成本 8 元，卖 10 箱。如果订单上每箱 11 元，全年赚多少？','元',30,
    '（每箱售价 − 成本）× 箱数。填整数。','一箱赚 3 元，10 箱一共赚 30 元。')
  return experiment(state,save,{shown:0,order:0},gap,({shown,order},change)=>{
    const prices = [shown>=1?7:null,shown>=2?9:null,12,order||null]
    const profits = prices.map(price=>paperYear(price))
    /** @type {HTMLElement[]} */
    const items = [yearBars({prices,profits})]
    if (shown<2) {
      items.push(action('year','揭开第 '+(shown+1)+' 年',()=>change({shown:shown+1}),true))
    } else {
      items.push(switches('下一年订单',[8,13],order,n=>change({order:n}),n=>'下一年卖 '+n+' 元/箱'))
    }
    const i = order ? 3 : shown ? shown-1 : 2
    const mean = shown===2 ? (profits[0]+profits[1]+profits[2])/3 : 0
    const formula = shown===2 ? '前三年平均（−10 ＋ 10 ＋ 40）÷ 3 ≈ '+mean.toFixed(2)+' 元。只算过去，下一年还得看订单。' :
      '（每箱卖 '+prices[i]+' 元 − 成本 8 元）× 10 箱。问号表示还没看见订单。'
    return {items,formula,result:'每箱卖 '+prices[i]+' 元，卖出 10 箱，全年'+earned(profits[i])+'。'}
  },s=>s.order>0)
}
