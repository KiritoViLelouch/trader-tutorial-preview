import {el} from './dom.js'
import {judged,action,experiment,switches,row} from './experiment.js'
import {shopTiles,streetMap,demandGrid} from './basket-visuals.js'
import {shopLoss,streetIndex,funds,matchFunds,wholeUnits,chips,demandLoss,placeCompany,shiftBills,settleBill} from './basket-math.js'

function closing(state,save) {
  return experiment(state,save,{shops:1,closed:false},null,({shops,closed},change)=>{
    const {inTea,loss,left} = shopLoss(shops,closed)
    const groups = switches('这 100 元平均分给几家店？',[1,2,100,0],shops,n=>change({shops:n,closed:false}),
      n=>n ? n+' 家' : '没买')
    const items = [groups,shopTiles(shops,closed)]
    if (shops) items.push(action('close',closed ? '回到茶铺关门以前' : '茶铺关门',()=>change({closed:!closed}),true))
    else items.push(el('p','note','你没有买股票，100 元全是现金。'))
    const share = '100 ÷ ' + shops + ' ＝ ' + inTea + ' 元'
    return {items,
      formula:shops ? (closed ? share + '，100 − ' + loss + ' ＝ ' + left + ' 元' : '分给茶铺的钱是 ' + share) : '100 − 0 ＝ 100 元',
      result:!shops ? '茶铺关门，你手里的 100 元也不会少。' : closed ? '茶铺关门了，你亏了 ' + loss + ' 元，100 元还剩 ' + left + ' 元。'
        : '你买的股票一共值 100 元。其中投给茶铺的是 ' + inTea + ' 元。' +
          (shops===1?'选「1 家」时，100 元已经全给茶铺了。直接点「茶铺关门」。':'')}
  },s => s.closed || s.shops === 0)
}

function indexBoard(state,save) {
  return experiment(state,save,{group:null,combined:false},null,({group,combined},change)=>{
    const index = streetIndex(group)
    const map = streetMap(group,combined,pick=>change({group:pick,combined:false}))
    if (!index) return {items:[map],result:'先点「东街」，图里会圈出这次要算的店。'}
    const combine = action('combine',combined ? '分开看每家店' : '合起来',()=>change({combined:!combined}),true)
    const items = [map,combine]
    const {title,changes,average,points} = index
    if (!combined) return {items,result:title + '这张名单里有 ' + changes.length + ' 家店。算指数时，每家店占的比重都一样。点「合起来」，看指数从 100 点变到多少点。'}
    const changeText = average>0 ? '涨 ' + average + '%' : '跌 ' + -average + '%'
    const sum = changes.map((n,i)=>(n < 0 ? ' − ' : i ? ' ＋ ' : '') + Math.abs(n) + '%').join('')
    const formula = '（' + sum + '）÷ ' + changes.length + ' ＝ ' + String(average).replace('-','−') +
      '%。100 × ' + (points/100) + ' ＝ ' + points + ' 点'
    return {items,formula,result:title+(average ? '这些店的股价今天平均'+changeText+'，指数从 100 点变成 '+points+' 点。' : '这些店的股价有涨有跌，平均下来没变，指数还是 100 点。')}
  },s => s.combined)
}

function fundCounter(state,save) {
  const initial = {marks:Array(6).fill(false),checked:false,receipt:false,price:10,budget:30}
  return experiment(state,save,initial,null,({marks,checked,receipt,price,budget},change)=>{
    if (!receipt) {
      const table = el('div','fund-grid')
      table.append(el('span','','基金说明'),el('span','','跟着指数买'),el('span','','能在交易所买'))
      for (const [i,fund] of funds.entries()) {
        table.append(el('span','',fund.name+'　'+fund.description.replace('，','\n')))
        for (const [j,label] of ['跟着指数买','能在交易所买'].entries()) {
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
      const check = action('classify',ready ? '甲，看看 30 元能买几份' : '看看两列有没有勾对',()=>ready ?
        change({receipt:true},'报价0') : change.answer({checked:true},'classify'),true)
      if (ready) check.setAttribute('aria-label','甲，看看 30 元能买几份')
      const result = !checked ? '看每只基金买什么，再看你能在哪儿买到它。同一行可以勾两格。勾完后点「看看两列有没有勾对」。' : ready ?
        '甲两列都选，乙只选「跟着指数买」，丙只选「能在交易所买」。点「甲，看看 30 元能买几份」。' :
        '先看看' + funds[wrong].name + '这行，改好后再核对。' + (wrong===1 ? '只能向基金公司申请，第二列还要不要勾？' :
          wrong===2 ? '经理自己挑股票，算不算跟着指数买？' : '既跟着指数买，又能在交易所买，应该勾几格？')
      return {items:[table,check],result,judgment:checked ? judged(ready,'两列都勾对了。','还有地方没勾对。') : undefined}
    }
    const items = [el('strong','bench-ticket','买甲基金，每份要花几元？'),
      switches('报价',[10,12,32,null],price,p=>change({price:p}),p=>p==null?'没人报价':String(p)),
      switches('预算',[30,0],budget,b=>change({budget:b}),b=>'预算 '+b+' 元'),
      action('back-table','回去看看三只基金的说明',()=>change({receipt:false},'classify'))]
    const ticket = wholeUnits(budget,price)
    if (!ticket) return {items,result:'没人报价，你暂时买不到。你手里还是 '+budget+' 元。'}
    const {count,change:left,short} = ticket
    return {items,formula:budget+' ÷ '+price+'。只能买整份，这次能买 '+count+' 份。'+budget+' − '+count+' × '+price+' ＝ '+left+' 元',
      result:'按每份 '+price+' 元算，'+budget+' 元能买 '+count+' 份基金，还剩 '+left+' 元。'+
        (short ? '买一份还差 '+short+' 元。' : '')}
  },s => s.receipt)
}

function sharedOrders(state,save) {
  /** @type {Array<'none'|'orders'|'all'>} */
  const news = ['none','orders','all']
  const initial = {slots:Array(4).fill('现金'),selected:-1,shock:news[0],note:''}
  return experiment(state,save,initial,null,({slots,selected,shock,note},change)=>{
    const {hit,affected,loss} = demandLoss(slots,shock)
    function pick(index) {
      if (slots[index]==='现金') {
        change({slots:placeCompany(slots,index,chips[index]),selected:-1,note:''})
      } else change({selected:selected===index ? -1 : index,note:''})
    }
    function put(name) {
      const next = placeCompany(slots,selected,name)
      if (!next) return change({note:name+'已经在别的格子里了。选另一家，或者先点原来那一格，把它换成现金。'})
      change({slots:next,selected:-1,note:''},'basket-demand-'+selected)
    }
    const labels = {none:'股价不变',orders:'电脑订单少',all:'大家都跌'}
    const items = [el('p','note','每格 25 元。点现金就买一家芯片公司，再点公司名就能换。选「电脑订单少」，只有芯片股跌 20%。选「大家都跌」，所有股票都跌 20%，现金不变。'),
      demandGrid(slots,selected,shock,pick)]
    if (selected>=0) {
      const buttons = ['面包','洗衣','修车',chips[selected],'现金'].filter(name=>name!==slots[selected])
      items.push(el('strong','','第 '+(selected+1)+' 格想换成什么？'),
        row(...buttons.map(name=>action('swap-'+name,name,()=>put(name)))))
    }
    items.push(switches('选一条消息，看看哪些股票会跌',news,shock,value=>change({shock:value,note:''}),s=>labels[s]))
    return {items,formula:shock==='none' ? '' : '25 × 20% ＝ 5 元，'+hit+' × 5 ＝ '+loss+' 元',
      result:note || (shock==='none' ? '你买了 '+slots.filter(x=>x!=='现金').length+' 家公司的股票。股票和现金加起来是 100 元。'
        : '这次下跌影响了 '+hit+' 格，原来值 '+affected+' 元。现在少了 '+loss+' 元。')}
  },s => s.shock !== news[0] && s.slots.some(name => name !== '现金'))
}

function deadline(state,save) {
  const labels = ['现金','借条','股票']
  const initial = {piles:[1,2,2],page:0,source:-1,count:1,repayment:21,price:10,note:''}
  return experiment(state,save,initial,null,(sample,change)=>{
    const {piles,page,source,count,repayment,price,note} = sample
    const {cash,short,paid,left,debt,stock,total} = settleBill(sample)
    const items = [el('strong','bench-ticket',['今天，把 5 张 20 元分开来放','明天早上，没有人肯买','一年后，算算还剩多少钱'][page])]
    const group = el('div','bill-piles')
    for (const [i,name] of labels.entries()) {
      const value = [left,debt,stock][i]
      const pile = page ? el('div','bill-received') :
        action('pile'+i,'',()=>change({source:i,count:1,note:''}))
      if (!page) pile.setAttribute('aria-pressed',String(source===i))
      const when = ['随时能用','到期才还','要有人买'][i]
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
          if (!next) return change({note:labels[source]+'这一栏只剩 '+piles[source]+' 张，拿不出 '+count+' 张。请少选几张，再选要放到哪儿。'})
          change({piles:next,source:-1,count:1,note:''},'pile'+to)
        }
        items.push(switches('你想从这里拿出几张？',[1,2,3,4,5],count,n=>change({count:n,note:''}),n=>n+' 张'),
          row(...labels.map((name,i)=>action('move'+i,'移到'+name,()=>move(i))).filter((_,i)=>i!==source)))
      }
      items.push(action('tomorrow','到明天早上，试着付 40 元',()=>change({page:1,note:'',source:-1},'today'),true))
      return {items,result:note || '今天你留了 '+cash+' 元现金，另外买了 '+piles[1]+' 张借条和 '+piles[2]+' 份股票，每张或每份 20 元。'}
    }
    const today = action('today','回到今天，重新分配',()=>change({page:0,source:-1,note:''},'pile0'))
    if (page===1) {
      items.push(paid ? row(today,action('nextYear','看看一年后还剩多少钱',()=>change({page:2},'到期还款0'),true)) : today)
      return {items,formula:paid ? cash+' − 40 ＝ '+left+' 元' : '40 − '+cash+' ＝ '+short+' 元',
        result:'明早要付 40 元，手里有现金 '+cash+' 元，'+
          (paid ? '付完还剩 '+left+' 元。' : '还差 '+short+' 元。钱不够，这次没付成。点「回到今天，重新分配」，再点股票，挪一张到现金。')}
    }
    items.push(switches('到期还款',[21,0],repayment,n=>change({repayment:n}),n=>n ? '每张还 21 元' : '借钱的人一分也没还'),
      switches('卖出股票',[10,30],price,n=>change({price:n}),n=>'每份 '+n+' 元'),today)
    return {items,formula:left+' ＋ '+piles[1]+' × '+repayment+' ＋ '+piles[2]+' × '+price+' ＝ '+total+' 元',
      result:'借出去的钱收回了 '+debt+' 元，卖股票拿回了 '+stock+' 元。加上手里剩下的现金，总共还有 '+total+' 元。'}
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
