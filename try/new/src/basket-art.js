import {el} from './dom.js'
import {amount} from './tasks.js'
import {judged,action,experiment,switches,row} from './experiment.js'
import {shopTiles,streetMap,demandGrid} from './basket-visuals.js'
import {shopLoss,streetIndex,funds,matchFunds,wholeUnits,chips,demandLoss,placeCompany,shiftBills,settleBill} from './basket-math.js'

function closing(state,save) {
  const gap = amount('100 元平分给两家，茶铺关门。100 −（100 ÷ 2）＝ ？','元',50,
    '余额 ＝ 原来的钱 − 茶铺那份。填整数。','每家分到 50 元，只剩另一家的 50 元。')
  return experiment(state,save,{shops:1,closed:false},gap,({shops,closed},change)=>{
    const {inTea,loss,left} = shopLoss(shops,closed)
    const groups = switches('分给几家',[1,2,100,0],shops,n=>change({shops:n,closed:false}),
      n=>n ? n+' 家' : '没买')
    const items = [groups,shopTiles(shops,closed)]
    if (shops) items.push(action('close',closed ? '回到关门前' : '茶铺关门',()=>change({closed:!closed}),true))
    else items.push(el('p','note','一张股票也没买，100 元全是现金。'))
    const share = '100 ÷ ' + shops + ' ＝ ' + inTea + ' 元'
    return {items,
      formula:shops ? (closed ? share + '，100 − ' + loss + ' ＝ ' + left + ' 元' : '分给茶铺 ' + share) : '100 − 0 ＝ 100 元',
      result:closed || !shops ? '茶铺关门，你少了 ' + loss + ' 元，100 元还剩 ' + left + ' 元。'
        : '目前一共值 100 元。茶铺占了其中的 ' + inTea + ' 元。'}
  },s => s.closed || s.shops === 0)
}

function indexBoard(state,save) {
  const gap = amount('只看两家面包店，乙没动，丙跌 10%。平均跌 5%，从 100 点走到多少点？','点',95,
    '今天点数 ＝ 100 ×（1 − 5%）。填整数。','100 × 95% ＝ 95 点。每家只占一半。')
  return experiment(state,save,{group:null,combined:false},gap,({group,combined},change)=>{
    const index = streetIndex(group)
    const map = streetMap(group,combined,pick=>change({group:pick,combined:false}))
    if (!index) return {items:[map],result:'点一个名单，圈出这次要算的店。'}
    const combine = action('combine',combined ? '只看各家' : '合起来',()=>change({combined:!combined}),true)
    const items = [map,combine]
    const {title,changes,average,points} = index
    if (!combined) return {items,result:title + '选了 ' + changes.length + ' 家。每家占一样多，从 100 点开始。'}
    const changeText = average>0 ? '涨 ' + average + '%' : '跌 ' + -average + '%'
    const sum = changes.map((n,i)=>(n < 0 ? ' − ' : i ? ' ＋ ' : '') + Math.abs(n) + '%').join('')
    const formula = '（' + sum + '）÷ ' + changes.length + ' ＝ ' + String(average).replace('-','−') +
      '%。100 × ' + (points/100) + ' ＝ ' + points + ' 点'
    return {items,formula,result:title+(average ? '今天平均'+changeText+'，从 100 点走到 '+points+' 点。' : '今天没变，还是 100 点。')}
  },s => s.combined)
}

function fundCounter(state,save) {
  const gap = amount('每份改为 12 元，30 元只够买 2 份。收据上的余款是多少？','元',6,
    '余款 ＝ 30 − 2 × 12。填整数。','买两份共 24 元，还剩 6 元，不够再买一份。')
  const initial = {marks:Array(6).fill(false),checked:false,receipt:false,price:10,budget:30}
  return experiment(state,save,initial,gap,({marks,checked,receipt,price,budget},change)=>{
    if (!receipt) {
      const table = el('div','fund-grid')
      table.append(el('span','','基金说明'),el('span','','跟指数'),el('span','','在交易所买'))
      for (const [i,fund] of funds.entries()) {
        table.append(el('span','',fund.name+'　'+fund.description.replace('，','\n')))
        for (const [j,label] of ['跟指数','在交易所买'].entries()) {
          const index = i*2+j
          const cell = action('fund-'+index,marks[index] ? '✓' : '□',()=>{
            const next = marks.slice()
            next[index] = !next[index]
            change({marks:next,checked:false})
          })
          cell.setAttribute('aria-label',fund.name+'，'+label)
          cell.setAttribute('aria-pressed',String(marks[index]))
          table.append(cell)
        }
      }
      const wrong = matchFunds(marks)
      const ready = checked && wrong===-1
      const check = action('classify',ready ? '选甲，换收据' : '核对两列',()=>ready ?
        change({receipt:true},'报价0') : change.answer({checked:true},'classify'),true)
      const result = !checked ? '同一只基金可以同时符合两列。' : ready ?
        '甲两列都选，乙只选「跟指数」，丙只选「在交易所买」。再用 30 元买甲。' :
        '再读' + funds[wrong].name + '的说明。' + (wrong===1 ? '向基金公司申请，能在交易所买吗？' :
          wrong===2 ? '经理自己选，能确定是照着指数买吗？' : '买什么和在哪买，都有交代。')
      return {items:[table,check],result,judgment:checked ? judged(ready,'两列都对了。','还有没对上的一行。') : undefined}
    }
    const items = [el('strong','bench-ticket','甲基金 · 每份报价（元）'),
      switches('报价',[10,12,32,null],price,p=>change({price:p}),p=>p==null?'无人报价':String(p)),
      switches('预算',[30,0],budget,b=>change({budget:b}),b=>'预算 '+b+' 元'),
      action('back-table','回看三张说明',()=>change({receipt:false},'classify'))]
    const ticket = wholeUnits(budget,price)
    if (!ticket) return {items,result:'无人报价，暂时买不到。手里仍有 '+budget+' 元。'}
    const {count,change:left,short} = ticket
    return {items,formula:budget+' ÷ '+price+'，只取整数 '+count+' 份。'+budget+' − '+count+' × '+price+' ＝ '+left+' 元',
      result:'按每份 '+price+' 元算，'+budget+' 元能买 '+count+' 份基金，还剩 '+left+' 元。'+
        (short ? '买一份还差 '+short+' 元。' : '')}
  },s => s.receipt)
}

function sharedOrders(state,save) {
  const gap = amount('四格里只剩两家芯片公司受影响。每格 25 元，跌 20%，两格共少多少钱？','元',10,
    '25 × 20% × 2，填整数。','两家各少 5 元，合计少 10 元。')
  /** @type {Array<'none'|'orders'|'all'>} */
  const news = ['none','orders','all']
  const initial = {slots:Array(4).fill('现金'),selected:-1,shock:news[0],note:''}
  return experiment(state,save,initial,gap,({slots,selected,shock,note},change)=>{
    const {hit,affected,loss} = demandLoss(slots,shock)
    function pick(index) {
      if (slots[index]==='现金') {
        change({slots:placeCompany(slots,index,chips[index]),selected:-1,note:''})
      } else change({selected:selected===index ? -1 : index,note:''})
    }
    function put(name) {
      const next = placeCompany(slots,selected,name)
      if (!next) return change({note:name+'已经放过了。选另一家，或先把那一格取出来。'})
      change({slots:next,selected:-1,note:''},'basket-demand-'+selected)
    }
    const labels = {none:'没变',orders:'电脑订单少',all:'大家都跌'}
    const items = [el('p','note','每格 25 元。订单少只让芯片跌 20%，大家都跌时，所有股票跌 20%，现金不跌。'),
      demandGrid(slots,selected,shock,pick)]
    if (selected>=0) {
      const buttons = ['面包','洗衣','修车',chips[selected],'现金'].filter(name=>name!==slots[selected])
      items.push(el('strong','','第 '+(selected+1)+' 格换成'),
        row(...buttons.map(name=>action('swap-'+name,name,()=>put(name)))))
    }
    items.push(switches('假设的消息',news,shock,value=>change({shock:value,note:''}),s=>labels[s]))
    return {items,formula:shock==='none' ? '' : '25 × 20% ＝ 5 元，'+hit+' × 5 ＝ '+loss+' 元',
      result:note || (shock==='none' ? '现在有 '+slots.filter(x=>x!=='现金').length+' 家公司，总共 100 元，含现金。'
        : '这条消息影响了 '+hit+' 格，一共 '+affected+' 元。这次少了 '+loss+' 元。')}
  },s => s.shock !== news[0] && s.slots.some(name => name !== '现金'))
}

function deadline(state,save) {
  const gap = amount('明早要付 40 元。5 张钱全放进明年才到期的借条，明早卖不掉，还差多少？','元',40,
    '缺口 ＝ 应付的 40 元 − 可用现金。填整数。','眼下现金为 0 元，40 − 0 ＝ 40 元。')
  const labels = ['现金','借条','股票']
  const initial = {piles:[1,2,2],page:0,source:-1,count:1,repayment:21,price:10,note:''}
  return experiment(state,save,initial,gap,(sample,change)=>{
    const {piles,page,source,count,repayment,price,note} = sample
    const {cash,short,paid,left,debt,stock,total} = settleBill(sample)
    const items = [el('strong','bench-ticket',['今天 · 5 张，每张 20 元','明早 · 没有买家','一年后 · 结账'][page])]
    const group = el('div','bill-piles')
    for (const [i,name] of labels.entries()) {
      const value = [left,debt,stock][i]
      const pile = page ? el('div','bill-received') :
        action('pile'+i,'',()=>change({source:i,count:1,note:''}))
      if (!page) pile.setAttribute('aria-pressed',String(source===i))
      const when = ['现在','到期','生意'][i]
      pile.append(el('span','',when+' · '+name),el('strong','',value+' 元'))
      if (!page) {
        const bills = el('span','bill-stubs')
        for (let n=0;n<piles[i];n++) bills.append(el('i'))
        bills.setAttribute('aria-hidden','true')
        pile.append(bills)
      } else if (i) pile.append(el('small','',piles[i]+(i===1?' 张':' 份')))
      group.append(pile)
    }
    items.push(group)
    if (page===0) {
      if (source>=0) {
        const move = to=>{
          const next = shiftBills(piles,source,to,count)
          if (!next) return change({note:labels[source]+'只剩 '+piles[source]+' 张，不能移出 '+count+' 张。先少选几张。'})
          change({piles:next,source:-1,count:1,note:''},'pile'+to)
        }
        items.push(switches('移动张数',[1,2,3,4,5],count,n=>change({count:n,note:''}),n=>n+' 张'),
          row(...labels.map((name,i)=>action('move'+i,'移到'+name,()=>move(i))).filter((_,i)=>i!==source)))
      }
      items.push(action('tomorrow','翻到明早，试付 40 元',()=>change({page:1,note:'',source:-1},'today'),true))
      return {items,result:note || '今天留了 '+cash+' 元现金。其余有 '+piles[1]+' 张借条和 '+piles[2]+' 份股票，每张或每份 20 元。'}
    }
    const today = action('today','回到今天',()=>change({page:0,source:-1,note:''},'pile0'))
    if (page===1) {
      items.push(paid ? row(today,action('nextYear','翻到一年后',()=>change({page:2},'到期还款0'),true)) : today)
      return {items,formula:paid ? cash+' − 40 ＝ '+left+' 元' : '40 − '+cash+' ＝ '+short+' 元',
        result:'明早要付 40 元，手里有现金 '+cash+' 元，'+
          (paid ? '付完还剩 '+left+' 元。' : '还差 '+short+' 元。先不付款，也不自动卖掉其他东西。')}
    }
    items.push(switches('到期还款',[21,0],repayment,n=>change({repayment:n}),n=>n ? '每张还 21 元' : '一分没还'),
      switches('卖出股票',[10,30],price,n=>change({price:n}),n=>'每份 '+n+' 元'),today)
    return {items,formula:left+' ＋ '+piles[1]+' × '+repayment+' ＋ '+piles[2]+' × '+price+' ＝ '+total+' 元',
      result:'借条收回 '+debt+' 元，股票换回 '+stock+' 元，加上余钱还有 '+total+' 元。'}
  },s => s.page > 0)
}

export function basketArt(part,state,save) {
  if (part === 1) return closing(state,save)
  if (part === 2) return indexBoard(state,save)
  if (part === 3) return fundCounter(state,save)
  if (part === 4) return sharedOrders(state,save)
  if (part === 5) return deadline(state,save)
  throw Error('未找到这节的演示')
}
