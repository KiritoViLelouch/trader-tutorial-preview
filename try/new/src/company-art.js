import {whole} from './numbers.js'
import {equityFold} from './company-fold.js'
import {feedback} from './tasks.js'
import {numericInput,signedEntry} from './widgets.js'
import {debtPhoto} from './company-photo.js'
import {yearBars} from './company-years.js'
import {profitStrip} from './company-strip.js'
import {annualRelease} from './references.js'
import {el} from './dom.js'
import {amount} from './tasks.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {annualSales,linesOfBusiness,washBill,breadBill,earned,paperYear,cashDrawer,netWorth,reconcile,ownerReturn,shopCapital,auditSales} from './company-math.js'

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
export const companyArt = {1:openComputer,2:laundryLab,3:breadLab,4:paperMillLab,5:drawerLab,6:monthEndLab,7:sameSaleLab,8:capitalLab,9:deliveryLab}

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
      '毛利率 '+grossRate+'%。净利润占收入的比例叫净利率。'+whole(net)+' ÷ 100 × 100% ＝ '+whole(netRate)+'%。'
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

/** 旧回想和补格问的都是现金变动。保留原答，不能拿它们批改利润和余额。
 * @param {import('./progress.js').SectionProgress} record */
export function prepareDrawer(record) {
  if (record.art?.drawerVersion===2 || (record.recall==null && !record.art?.draft && !record.art?.reply)) return
  const art = record.art ??= {}
  art.oldCash = {recall:record.recall,draft:art.draft,reply:art.reply}
  delete record.recall
  delete art.draft
  delete art.reply
}

function drawerLab(state,save) {
  state.drawerVersion = 2
  const gap = amount('换个例子。月初现金 100 元，本月只收 25 元，付出 90 元。月底剩多少钱？','元',35,
    '月底现金 ＝ 月初现金 ＋ 实收 − 实付。填整数。','100 ＋ 25 − 90 ＝ 35 元。现金少了 65 元，问的是还剩多少。')
  const lab = experiment(state,save,{paid:-1,next:false,again:false},gap,({paid,next,again},change)=>{
    const pair = el('div','paired-bills')
    const bill = el('div','shop-bill')
    const till = el('div','shop-bill till')
    pair.append(bill,till)
    bill.append(el('b','','本月交货单'),el('span','','卖货 100 元'),el('span','','开销 90 元'),el('strong','','利润 10 元'))
    const setPaid = n=>change({paid:n,again:false})
    const payments = switches('本月收到',[60,100,0],paid,setPaid,n=>'收到 '+n+' 元')
    till.append(el('b','',next?'下月抽屉':'本月抽屉'))
    if (paid<0) {
      till.append(el('span','','原有 100 元'),el('span','','付出 90 元'),el('strong','','收到 ？ 元'))
      return {items:[pair,payments],result:'卖了 100 元，扣掉 90 元赚了 10 元。抽屉里有多少钱，要先看收款。'}
    }
    const {cash,flow,received,spent,opening,receivable} = cashDrawer(paid,next)
    till.append(el('span','','原有 '+opening+' 元'),el('span','','＋'+received+'　−'+spent+' 元'),el('strong','','现有 '+cash+' 元'))
    const label = receivable ? '下月收清欠款' : '看下月，没有旧款要收'
    const turn = action('month',next?'回到本月':label,()=>change({next:!next,again:false}),true)
    const more = action('again','再收 1 元',()=>change({again:true}))
    const items = next ? [pair,row(turn,more)] : [pair,payments,turn]
    const formula = !next ? '实际进出的钱叫现金流。收的减付的，就是净流入，'+received+' − 90 ＝ '+whole(flow)+' 元。' :
      (again?'已收齐，不能再收。':'')+'顾客拿货后还欠的钱叫应收账款。'+
      (received ? '下月收回 '+received+' 元' : '下月没有旧款要收')+'，新收入 0 元。'
    const due = receivable ? '顾客还有 '+receivable+' 元没给' : '货款已收齐'
    return {items,formula,result:'这笔生意赚了 10 元。'+due+'，店里现在有现金 '+cash+' 元。'}
  },s=>s.paid>=0)
  if (state.oldCash) {
    const {recall,draft,reply} = state.oldCash
    const pick = ['多 10 元','少 30 元','多 60 元'][recall]
    const history = '上次的现金变动题（收 60 元，付 90 元）。'+
      (pick?'回想选了“'+pick+'”。':'')+(draft?'补格填了 '+draft+' 元。':'')+(reply?'当时的批改是“'+reply+'”':'')
    lab.querySelector('.fill-one').append(el('p','note',history))
  }
  return lab
}

function monthEndLab(state,save) {
  const gap = amount('月底现金 70 元，顾客欠店里 40 元，店里欠别人 50 元。净资产多少？','元',60,
    '现金 ＋ 应收 − 负债。填整数。','70 ＋ 40 − 50 ＝ 60 元，先加账面应收，再扣该还的钱。')
  return experiment(state,save,{shot:false,arrows:false,debt:30},gap,({shot,arrows,debt},change)=>{
    if (!shot) {
      return {items:[el('strong','','月底　现金 70 元　待收 40 元'),
        action('photo','拍下月底的账',()=>change({shot:true},'arrows'),true)],
        result:'把账停在月底这一天。现金、顾客欠条和店里借的钱，一样一样看。'}
    }
    const {equity,assets} = netWorth(debt)
    const photo = debtPhoto({debt,equity,showDirection:arrows})
    const who = action('arrows',arrows?'收起方向':'谁欠谁',()=>change({arrows:!arrows}))
    who.setAttribute('aria-pressed',String(arrows))
    if (!arrows) return {items:[photo,who],result:'顾客欠的 40 元，店里有权收，能收回多少要另查。店里借的钱得还。点「谁欠谁」看方向。'}
    const stores = switches('换一家店看',[30,110,120],debt,n=>change({debt:n}),n=>'店欠 '+n+' 元')
    const formula = '70 ＋ 40 ＝ '+assets+' 元。减掉负债，账面上归股东的部分叫净资产，也叫股东权益。'
    return {items:[photo,row(who),stores],formula,
      result:'店里的资产共 110 元，减掉欠别人的 '+debt+' 元，净资产是 '+whole(equity)+' 元。'+(equity<0?'账面还差 '+(-equity)+' 元。':'')}
  },s=>s.shot && s.arrows)
}

function sameSaleLab(state,save) {
  const gap = amount('收到 60 元后，现金有 70 元，顾客还欠 40 元。没有其他资产和负债，净资产多少？','元',110,
    '现金 ＋ 应收。填整数。','70 ＋ 40 ＝ 110 元，收款只是改变了两项各占多少。')
  const names = ['利润表','现金流量表','资产负债表']
  return experiment(state,save,{step:0,page:1,checked:false,error:'',entry:''},gap,(s,change)=>{
    const {step,page,checked} = s
    const {profit,cash,flow,received,receivable,equity} = reconcile(step)
    const task = [
      amount('现金变动','元',flow,'已收 − 已付。减少填负数。','还没收到钱，已经付 90 元。'),
      amount('月底应收','元',receivable,'交货 − 已收。','卖了 100 元，已收 60 元。'),
      amount('本月利润','元',profit,'交货 − 开销。','收清欠款没有再卖一次。')
    ][step]
    const stamp = el('strong','receipt-stamp','01 号单　本月底已收 '+received+' 元')
    const tabs = switches('查看同一张单',[0,1,2],page,n=>change({page:n}),n=>names[n])
    const line = el('div','receipt-line',[
      '本月赚亏　100 − 90 ＝ '+(step===2&&!checked?'？':profit)+' 元',
      '现金变动　'+received+' − 90 ＝ '+(!step&&!checked?'？':whole(flow))+' 元',
      '月底　现金 '+(checked?cash:'？')+' 元，待收 '+(checked?receivable:'？')+' 元'
    ][page])
    /** @type {HTMLElement[]} */
    const items = [stamp,tabs,line]
    if (!checked) {
      const field = numericInput(task.prompt,'元','receipt')
      field.input.value = s.entry
      field.input.dataset.focus = 'receipt'
      field.input.oninput = ()=>{
        state.sample = {...s,entry:field.input.value,error:''}
        save()
      }
      const form = el('form','receipt-match')
      const verify = el('button','button-secondary','核对')
      verify.type = 'submit'
      form.append(step===0?signedEntry(field.node,field.input):field.node,verify)
      form.onsubmit = event=>{
        event.preventDefault()
        const mark = feedback(task,field.input.value)
        change.answer({entry:field.input.value,error:mark.ok?'':mark.text,checked:mark.ok},mark.ok?'collect':'receipt')
      }
      items.push(form)
      const judgment=s.error && !feedback(task,s.entry).missing ? judged(false,'','这一格还没对上。','receipt') : undefined
      return {items,judgment,formula:task.hint+'填整数。',result:s.error||'这家店只有现金和应收，没有负债。现金 ＋ 应收 ＝ 净资产。'}
    }
    if (step<2) items.push(action('collect',step===0?'改成本月收 60 元':'改成本月就收齐',
      ()=>change({step:step+1,page:step===0?2:0,checked:false,entry:'',error:''},'receipt'),true))
    return {items,judgment:judged(true,'这一格对了。',''),formula:'现金 '+cash+' ＋ 应收 '+receivable+' ＝ 净资产 '+whole(equity)+' 元。'+(step===2?'本月已收齐。':''),
      result:'店里有现金 '+cash+' 元，还有 '+receivable+' 元没收回。合计 110 元，正好比月初多了赚到的 10 元。'}
  },s=>s.checked && s.step===2)
}

function capitalLab(state,save) {
  const gap = amount('年初有 45 元，年末有 55 元，全年赚了 10 元。按首尾平均，每百元家底赚多少？','元',20,
    '利润 ÷ 平均净资产 × 100。填整数。','平均净资产 50 元，赚 10 元，换成每 100 元就是赚 20 元。')
  return experiment(state,save,{view:0,selected:1,warning:false},gap,({view,selected,warning},change)=>{
    const stores = shopCapital()
    const shown = stores.slice(0,view===3?3:2)
    const caution = {label:'丁店',...ownerReturn(-5,5),debt:115}
    /** @type {HTMLElement[]} */
    const items = [equityFold({rows:warning?[caution]:shown,view:warning?1:view})]
    if (view<2) {
      items.push(action('fold',view===0?'折到中点':'按每百元看',()=>change({view:view+1},view?'选店1':'fold'),true))
      return {items,result:view?'乙店平均（45 ＋ 55）÷ 2 ＝ 50 元。甲店平均 100 元。':'左边年初，右边年末。两家都增加了 10 元。'}
    }
    if (!warning) items.push(switches('选店',shown.map((_,i)=>i),selected,n=>change({selected:n}),i=>shown[i].label))
    items.push(view===2 ? action('thin','家底更薄',()=>change({view:3,selected:2},'选店2')) :
      action('zero',warning?'回到三家店':'平均为零呢？',()=>change({warning:!warning})))
    if (warning) return {items,formula:'（−5 ＋ 5）÷ 2 ＝ 0 元，不能除以零。',result:'这家店的平均净资产不大于零，先不排高低。'}
    const {label,average,rate} = shown[selected]
    return {items,formula:view===3 ? '年末资产都是 120 元，斜纹是负债。下面列年初、年末和平均净资产（元）。ROE 用 10 元利润除以平均净资产。' :
      '全年净利润 ÷ 平均净资产，叫净资产收益率（ROE）。10 ÷ '+average+' ＝ '+rate+'%。',
      result:label+'平均有 '+average+' 元净资产，一年赚了 10 元，折合每 100 元家底赚 '+rate+' 元。'}
  },s=>s.view>=2)
}

function deliveryLab(state,save) {
  const gap = amount('3 单各 30 元，都记在今年。按约签收才算交付，其中两单明年签收。今年应记收入多少？','元',30,
    '本年签收单数 × 每单金额。填整数。','只有 1 单在今年签收，应记 30 元。60 元是多记的部分。')
  return experiment(state,save,{late:0,seen:[false,false,false],missing:false},gap,({late,seen,missing},change)=>{
    const dates = seen.map((shown,i)=>!shown || missing && i===1 ? null : i<3-late ? 12 : 1)
    const tickets = row()
    tickets.classList.add('signatures')
    dates.forEach((month,i)=>{
      const stamp = action('stamp'+i,'',()=>{
        const done = seen.slice()
        done[i]=true
        change({seen:done,missing:missing && i!==1})
      })
      const date = month===1?'次年 1 月':month===12?'当年 12 月':missing&&i===1?'待查':'看签收单'
      stamp.append(el('strong','','订单 '+(i+1)),el('span','stamp-date',date))
      if (month) stamp.classList.add('stamped')
      tickets.append(stamp)
    })
    /** @type {HTMLElement[]} */
    const items = [tickets]
    if (!seen.every(Boolean)) return {items,result:'账上记了 3 × 30 ＝ 90 元。还有 '+seen.filter(v=>!v).length+' 张待核对。'}
    items.push(switches('年底签收情况',[0,1,2],late,n=>change({late:n}),n=>['都已签','一张跨年','两张跨年'][n]),
      action('paper',missing?'找回第 2 张':'抽走第 2 张',()=>change({missing:!missing})))
    const audit = auditSales(dates)
    if (!audit) return {items,formula:'缺凭据先查合同和交付。单凭少一张纸还不能认定作假。',result:'签收记录不全，先查完再算。'}
    const {correct,due,extra} = audit
    return {items,formula:(3-late)+' × 30 ＝ '+correct+' 元。款都没收，应收也是 '+due+' 元。没有成本资料，不能推算利润。',
      result:'12 月记了 90 元。按签收单核对，应记 '+correct+' 元，'+(extra?'多记 '+extra+' 元':'刚好对上')+'。'}
  },s=>s.seen.every(Boolean) && !s.missing)
}
