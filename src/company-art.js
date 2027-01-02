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
  return experiment(state,save,{component:-1,seen:[false,false,false],business:-1},null,(s,change)=>{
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
      pick.append(chip,el('strong','',name),el('span','',s.seen[index] ? vendor : '看看谁供货'))
      chips.append(pick)
    })
    /** @type {HTMLElement[]} */
    const items = [chips]
    if (s.component!==0) return {items,result:s.component<0 ? '选一个零件，看看哪些公司会把它卖给电脑厂。' :
      parts[s.component].vendor+'可以供应这个零件。这里没列出这项收入，不能当成零。点「显卡」，看英伟达一年的收入。'}
    const source = el('a','text-link','查看英伟达全年的业绩公告 ↗')
    source.href = annualRelease.url
    source.target = '_blank'
    source.rel = 'noreferrer'
    const caption = el('p','note','这一年算到 2026 年 1 月 25 日。')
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
    items.push(el('strong','year-heading','全年收入约 2,159 亿美元'),bar,
      switches('你想看哪项收入占多少？',[0,1,2],s.business,business=>change({business}),i=>linesOfBusiness[i].label))
    const chosen = linesOfBusiness[s.business]
    if (!chosen) return {items,result:'公告用十亿美元作单位。换成亿美元，要乘 10。215.9 × 10 ＝ 2,159。先点「游戏」，看它占多少。'}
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
  return experiment(state,save,{visits:0,free:false},null,({visits,free},change)=>{
    const {fee,old,fresh,difference} = washBill(visits,free)
    const bills = el('div','paired-bills')
    for (const [shop,price,setup,total] of [['老店',10,0,old],['新店',9,fee,fresh]]) {
      const slip = el('div','shop-bill')
      slip.append(el('b','',shop+' · 洗 '+visits+' 次'),el('span','','洗衣 '+price+' × '+visits+' 元'),
        el('span',setup ? 'fee-paid':'','量尺寸 '+setup+' 元'),el('strong','','合计 '+total+' 元'))
      bills.append(slip)
    }
    const next = action('wash',visits===0?'两家各洗一次，比比小票':visits===5?'已洗 5 次':'两家都再洗一次',()=>change({visits:visits+1}),true)
    if (visits===5) next.setAttribute('aria-disabled','true')
    const toggle = action('waive',free?'新店改回收 3 元量尺寸费':'新店免费量尺寸',()=>change({free:!free}))
    const compare = !difference ? '在两家店花的钱一样多。' : (difference>0?'老店':'新店')+'比另一家少花 '+Math.abs(difference)+' 元。'
    return {items:[bills,visits ? row(next,toggle) : row(next)],
      formula:visits?'新店每次收 9 元。总共花了 9 × '+visits+' ＋ '+fee+' ＝ '+fresh+' 元。'+compare:'',
      result:visits?'洗 '+visits+' 次，老店合计 '+old+' 元，新店连同量尺寸的钱合计 '+fresh+' 元。':'你还没去洗过衣服，两家店都没收钱。'}
  },s=>s.visits>0)
}

function breadLab(state,save) {
  return experiment(state,save,{stage:0,expense:30,closed:false},null,({stage,expense,closed},change)=>{
    const bill = breadBill(expense,closed)
    const {gross,net,revenue,grossRate,netRate} = bill
    /** @type {HTMLElement[]} */
    const items = [profitStrip({stage,...bill})]
    const labels = ['先扣掉做面包花的 60 元','再扣掉其他开销 30 元','看看毛利占收入的百分之几','看看净利润占收入的百分之几']
    if (stage<4) items.push(action('cut',labels[stage],()=>change({stage:stage+1},stage===3?'其他开销0':'cut'),true))
    if (!stage) return {items,result:'顾客一共付了 100 元。纸带表示这笔钱，先扣掉做面包的成本。'}
    if (stage===1) return {items,formula:'100 − 60 ＝ 40 元。',result:'扣掉做面包的成本，100 元还剩 40 元。这 40 元叫毛利。'}
    if (stage===4) items.push(switches('其他开销',[30,40,50,0],closed ? 0 : expense,
      n=>change({expense:n||30,closed:!n}),n=>n?'付 '+n+' 元':'今天不开店'))
    const result = '卖了 '+revenue+' 元，扣掉做面包的钱还剩 '+gross+' 元。所有开销都算上，'+earned(net)+'。'+
      (stage<4?'看完毛利和净利润各占收入的百分之几，就能换开销了。':'')
    const formula = stage===2 ? '40 − 30 ＝ 10 元。再扣完其他费用、利息和税，最后留下的叫净利润。' :
      stage===3 ? '毛利占收入的比例叫毛利率。40 ÷ 100 × 100% ＝ 40%。' :
      closed ? '今天没开店，仍要付 30 元。收入是 0，不能拿它做除数，两种比例都不算。' :
      '毛利率 '+grossRate+'%。净利润占收入的比例叫净利率。'+whole(net)+' ÷ 100 × 100% ＝ '+whole(netRate)+'%。'
    return {items,formula,result}
  },s=>s.stage===4)
}

function paperMillLab(state,save) {
  return experiment(state,save,{shown:0,order:0},null,({shown,order},change)=>{
    const prices = [shown>=1?7:null,shown>=2?9:null,12,order||null]
    const profits = prices.map(price=>paperYear(price))
    /** @type {HTMLElement[]} */
    const items = [yearBars({prices,profits})]
    if (shown<2) {
      items.push(action('year','揭开第 '+(shown+1)+' 年',()=>change({shown:shown+1}),true))
    } else {
      items.push(switches('下一年的订单，每箱卖几元？',[8,13],order,n=>change({order:n}),n=>'下一年每箱卖 '+n+' 元'))
    }
    const i = order ? 3 : shown ? shown-1 : 2
    const mean = shown===2 ? (profits[0]+profits[1]+profits[2])/3 : 0
    const formula = shown===2 ? '前三年平均每年赚多少钱？（−10 ＋ 10 ＋ 40）÷ 3 ≈ '+mean.toFixed(2)+' 元。这算的是过去三年。下一年能赚多少，还得看新订单。' :
      '（每箱卖 '+prices[i]+' 元 − 成本 8 元）× 10 箱。有问号的那几年，还没看到订单上的价格。'
    return {items,formula,result:'每箱卖 '+prices[i]+' 元，卖出 10 箱，全年'+earned(profits[i])+'。'}
  },s=>s.order>0)
}

function drawerLab(state,save) {
  state.drawerVersion = 2
  const lab = experiment(state,save,{paid:-1,next:false,again:false},null,({paid,next,again},change)=>{
    const pair = el('div','paired-bills')
    const bill = el('div','shop-bill')
    const till = el('div','shop-bill till')
    pair.append(bill,till)
    bill.append(el('b','','这个月交了货'),el('span','','卖了 100 元'),el('span','','花了 90 元'),el('strong','','赚了 10 元'))
    const setPaid = n=>change({paid:n,again:false})
    const payments = switches('这个月顾客付了多少钱？',[60,100,0],paid,setPaid,n=>'收到 '+n+' 元')
    till.append(el('b','',next?'下个月的现金':'这个月的现金'))
    if (paid<0) {
      till.append(el('span','','原有 100 元'),el('span','','付出 90 元'),el('strong','','收到 ？ 元'))
      return {items:[pair,payments],result:'卖了 100 元，扣掉 90 元，赚了 10 元。先选顾客付了多少，再看抽屉里有多少钱。'}
    }
    const {cash,flow,received,spent,opening,receivable} = cashDrawer(paid,next)
    till.append(el('span','','原有 '+opening+' 元'),el('span','','＋'+received+'　−'+spent+' 元'),el('strong','','现有 '+cash+' 元'))
    const label = receivable ? '下个月收回顾客欠的钱' : '看下个月，顾客已经付清了'
    const turn = action('month',next?'回到这个月':label,()=>change({next:!next,again:false}),true)
    const more = action('again','试试能不能再收 1 元',()=>change({again:true}))
    const items = next ? [pair,row(turn,more)] : [pair,payments,turn]
    const formula = !next ? '真的收到和付出去的钱叫现金流。用收到的钱减去付出去的钱，算出净流入。'+received+' − 90 ＝ '+whole(flow)+' 元。' :
      (again?'顾客已经付清了，不能再收。点「回到这个月」，换个收款金额试试。':'')+'货已经交了，顾客还欠店里的钱叫应收账款。'+
      (received ? '下月收回 '+received+' 元' : '下个月没有旧款要收')+'，新收入 0 元。'
    const due = receivable ? '顾客还有 '+receivable+' 元没给' : '货款已收齐'
    return {items,formula,result:'这笔生意赚了 10 元。'+due+'，店里现在有现金 '+cash+' 元。'}
  },s=>s.paid>=0)
  return lab
}

function monthEndLab(state,save) {
  return experiment(state,save,{shot:false,arrows:false,debt:30},null,({shot,arrows,debt},change)=>{
    if (!shot) {
      return {items:[el('strong','','月底，店里有 70 元现金，还有 40 元没收到'),
        action('photo','给月底的账拍张照',()=>change({shot:true},'arrows'),true)],
        result:'把账停在月底这一天，看看店里有什么，还欠别人多少钱。'}
    }
    const {equity,assets} = netWorth(debt)
    const photo = debtPhoto({debt,equity,showDirection:arrows})
    const who = action('arrows',arrows?'收起欠款的箭头':'谁欠谁',()=>change({arrows:!arrows}))
    who.setAttribute('aria-pressed',String(arrows))
    if (!arrows) return {items:[photo,who],result:'顾客欠的 40 元，店里有权收，能收回多少要另查。店里借来的钱得还。点「谁欠谁」，看箭头指向哪边。'}
    const stores = switches('换一家店看',[30,110,120],debt,n=>change({debt:n}),n=>'店欠 '+n+' 元')
    const formula = '70 ＋ 40 ＝ '+assets+' 元。减掉负债，账面上归股东的部分叫净资产，也叫股东权益。'
    return {items:[photo,row(who),stores],formula,
      result:'店里的资产共 110 元，减掉欠别人的 '+debt+' 元，净资产是 '+whole(equity)+' 元。'+(equity<0?'就算把所有的资产都用来还债，账面上还差 '+(-equity)+' 元。':'')}
  },s=>s.shot && s.arrows)
}

function sameSaleLab(state,save) {
  const names = ['利润表','现金流量表','资产负债表']
  return experiment(state,save,{step:0,page:1,checked:false,error:'',entry:''},null,(s,change)=>{
    const {step,page,checked} = s
    const {profit,cash,flow,received,receivable,equity} = reconcile(step)
    const task = [
      amount('店里的现金增减了多少','元',flow,'这个月现金变了多少？用实收的钱减去付出去的钱，减少填负数。','还没收到钱，已经付了 90 元。现金少了，记得填负数。'),
      amount('到月底顾客还欠多少钱','元',receivable,'月底还有多少钱没收回？用交付的货值减去已收的钱。','卖了 100 元，已经收到 60 元。填顾客还没给的那部分。'),
      amount('这个月赚了多少钱','元',profit,'这个月赚了多少钱？从卖货的收入里扣掉开销。','收回欠款没多卖一次货。用 100 元减去这批货的开销，再填一次。')
    ][step]
    const stamp = el('strong','receipt-stamp',(step?'同一笔生意，到月底收到了 '+received+' 元':'先假设到月底收到了 0 元，再试收到 60 元。'))
    const tabs = switches('同一笔生意，你想看哪张表？',[0,1,2],page,n=>change({page:n}),n=>names[n])
    const line = el('div','receipt-line',[
      '这个月赚了多少钱？ 100 − 90 ＝ '+(step===2&&!checked?'？':profit)+' 元',
      '现金比月初多了还是少了？'+received+' − 90 ＝ '+(!step&&!checked?'？':whole(flow))+' 元',
      !checked && step===1 ? '先填顾客还欠多少。店里有多少现金，核对后再看。' :
        '到月底，店里有现金 '+(checked?cash:'？')+' 元，顾客还欠 '+(checked?receivable:'？')+' 元'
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
      const judgment=s.error && !feedback(task,s.entry).missing ? judged(false,'','这一格算错了。','receipt') : undefined
      return {items,judgment,formula:task.hint+'填整数。',result:s.error||'这家店不欠别人的钱。手里的现金，加上顾客欠的钱，就是净资产。'}
    }
    if (step<2) items.push(action('collect',step===0?'改成这个月收到 60 元':'改成这个月就收齐货款',
      ()=>change({step:step+1,page:step===0?2:0,checked:false,entry:'',error:''},'receipt'),true))
    return {items,judgment:judged(true,'这一格对了。',''),formula:'现金 '+cash+' ＋ 顾客还欠的钱 '+receivable+' ＝ 净资产 '+whole(equity)+' 元。'+(step===2?'这个月的货款已经收齐。':''),
      result:'店里有现金 '+cash+' 元，还有 '+receivable+' 元没收回。合计 110 元，正好比月初多了赚到的 10 元。'}
  },s=>s.checked && s.step===2)
}

function capitalLab(state,save) {
  return experiment(state,save,{view:0,selected:1,warning:false},null,({view,selected,warning},change)=>{
    const stores = shopCapital()
    const shown = stores.slice(0,view===3?3:2)
    const caution = {label:'丁店',...ownerReturn(-5,5),debt:115}
    /** @type {HTMLElement[]} */
    const items = [equityFold({rows:warning?[caution]:shown,view:warning?1:view})]
    if (view<2) {
      items.push(action('fold',view===0?'找年初和年底正中间的数':'看看每 100 元赚了多少',()=>change({view:view+1},view?'选店1':'fold'),true))
      return {items,result:view?'乙店的平均净资产是（45 ＋ 55）÷ 2 ＝ 50 元。甲店是 100 元。':'左边是年初的净资产，右边是年底的。两家店的净资产都多了 10 元。'}
    }
    if (!warning) items.push(switches('选店',shown.map((_,i)=>i),selected,n=>change({selected:n}),i=>shown[i].label))
    items.push(view===2 ? action('thin','家底更薄，看看丙店欠多少钱',()=>change({view:3,selected:2},'选店2')) :
      action('zero',warning?'回去比较原来三家店':'试试平均净资产是 0 的店',()=>change({warning:!warning})))
    if (warning) return {items,formula:'（−5 ＋ 5）÷ 2 ＝ 0 元，不能除以零。',result:'这家店的平均净资产是 0，算不出每 100 元能赚多少，先不排高低。'}
    const {label,average,rate} = shown[selected]
    return {items,formula:view===3 ? '三家店年底各有 120 元资产，斜纹表示欠别人的钱。用 10 元净利润除以这家店的平均净资产，就能算出它的 ROE。' :
      '全年净利润 ÷ 平均净资产，叫净资产收益率（ROE）。10 ÷ '+average+' ＝ '+rate+'%。',
      result:label+'平均有 '+average+' 元净资产，一年赚了 10 元，折合每 100 元净资产赚 '+rate+' 元。'}
  },s=>s.view>=2)
}

function deliveryLab(state,save) {
  return experiment(state,save,{late:0,seen:[false,false,false],missing:false},null,({late,seen,missing},change)=>{
    const dates = seen.map((shown,i)=>!shown || missing && i===1 ? null : i<3-late ? 12 : 1)
    const tickets = row()
    tickets.classList.add('signatures')
    dates.forEach((month,i)=>{
      const stamp = action('stamp'+i,'',()=>{
        const done = seen.slice()
        done[i]=true
        change({seen:done,missing:missing && i!==1})
      })
      const date = month===1?'次年 1 月':month===12?'当年 12 月':missing&&i===1?'还没找到':'翻开签收单'
      stamp.append(el('strong','','订单 '+(i+1)),el('span','stamp-date',date))
      if (month) stamp.classList.add('stamped')
      tickets.append(stamp)
    })
    /** @type {HTMLElement[]} */
    const items = [tickets]
    if (!seen.every(Boolean)) return {items,result:'账上记了 3 × 30 ＝ 90 元。还有 '+seen.filter(v=>!v).length+' 张没查，点订单看顾客什么时候签收。'}
    items.push(switches('换一批签收单，看看有几张是今年签的',[0,1,2],late,n=>change({late:n}),n=>['今年全签了','有一张明年才签收','有两张明年才签收'][n]),
      action('paper',missing?'找回第 2 张签收单':'抽走第 2 张签收单',()=>change({missing:!missing})))
    const audit = auditSales(dates)
    if (!audit) return {items,formula:'缺了签收单，得先查合同和交货记录。光凭少一张纸，还不能说这家公司作假。',result:'第 2 张签收单不见了。点「找回第 2 张签收单」，先查完再算。'}
    const {correct,due,extra} = audit
    return {items,formula:(3-late)+' × 30 ＝ '+correct+' 元。顾客还没付款，应收也是 '+due+' 元。没有成本资料，不能推算利润。',
      result:'店里在 12 月记了 90 元收入。按签收的日子算，今年应该记 '+correct+' 元，'+(extra?'多记 '+extra+' 元':'刚好对上')+'。'}
  },s=>s.seen.every(Boolean) && !s.missing)
}
