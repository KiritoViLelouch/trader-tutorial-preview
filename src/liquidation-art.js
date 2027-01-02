import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {creditGaps} from './credit.js'
import {creditTrack,etfAssets,indexAssets,limitSale,marginRequired,shortReturn} from './credit-math.js'
import {creditBorrow,creditContract,creditFacts,creditRun} from './credit-visuals.js'

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const shares=n=>whole(n)+' 股'
const dayName=n=>n===0?'开始前':'第 '+n+' 天'
const record=(label,value)=>({label,value})
const debts=/** @type {const} */ ([0,4000,5000])
const lines=/** @type {const} */ ([130,140,150])
const accounts=['只用自己的钱','借 4,000 元','借 5,000 元']

/** @type {import('./story.js').Lab} */
function liquidation(state,save) {
  const initial={day:0,line:/** @type {130|140|150} */ (150),down:false,account:-1,
    queue:false,queueDay:0,early:false,seen:false}
  return experiment(state,save,initial,creditGaps[4],(s,change)=>{
    if (s.queue) {
      const data=limitSale(s.early,s.queueDay)
      const current=data.rows.at(-1)
      const sold=data.soldDay!=null
      const items=[creditRun({prices:data.rows.map(item=>item.price),selected:0,price:current.price,
        rows:[{label:dayName(current.day),shares:current.shares,equity:current.net,
          sale:sold?current.price:undefined,cash:sold?current.cash:undefined}]}),
      selectOne('跌停后，什么时候轮到你卖',[false,true],s.early,early=>change({early,queueDay:0}),
        early=>early?'第一天就轮到':'前几天没轮到')]
      if (current.day>0) items.push(creditFacts({fields:[record('当天成交量',shares(current.volume*100)),
        sold?record('实际卖款',yuan(current.proceeds)):record('还欠多少钱',yuan(current.debt))]}))
      if (!sold&&s.queueDay<4) items.push(action('queue-next','看看下一天卖掉了没有',()=>change({queueDay:s.queueDay+1,seen:true},'queue-next'),true))
      items.push(action('queue-back','回去比较三个账户',()=>change({queue:false},'queue-switch')))
      if (!current.day) return {items,result:'昨天收在 8 元。今天券商要按合同卖你的股票。能卖掉多少，要看实际成交。'}
      if (!sold) return {items,result:dayName(current.day)+'还没轮到你的卖单。你手里还有 '+shares(current.shares)+'，欠的钱也还没还。'}
      return {items,result:'按 '+yuan(current.price)+'全部卖出，卖款 '+yuan(current.proceeds)+'。算到今天，本金加利息一共是 '+yuan(current.before)+'。'+
        (current.debt?'还欠 '+yuan(current.debt)+'。':'债已还清，余下 '+yuan(current.cash)+'。')}
    }

    const {day,line,down,account}=s
    const tracks=debts.map(debt=>creditTrack(debt,line,down,day))
    const current=tracks.map(track=>track.rows.at(-1))
    const active=current[account]
    const detail=account>=0
    const sale=detail?tracks[account].rows.find(item=>item.sold):undefined
    const rows=detail?[{label:accounts[account],shares:active.shares,equity:active.net,debt:active.debt,
      sale:sale?.price,cash:sale?active.cash:undefined}]:
      current.map((item,index)=>({label:accounts[index],equity:item.net}))
    const items=[creditRun({prices:tracks[0].rows.map(item=>item.price),rows,selected:detail?0:undefined,price:current[0].price}),
      selectOne('查哪份账户',[-1,0,1,2],account,account=>change({account}),n=>n<0?'比比三个账户各剩多少钱':accounts[n]),
      selectOne('换一份合同，看看最低线变了会怎样',[...lines],line,line=>change({line,day:0}),n=>n+'%')]
    if (active?.notice||active?.due) {
      const title=active.notice?'补款通知':'今天是补钱的最后一天'
      items.push(creditFacts({title,fields:[record('担保比例',money(active.ratio,2)+'%'),
        record(active.notice?'按今天的情况要补多少':'今天应补',yuan(active.required)),record('补足目标',(line+10)+'%')]}))
    }
    if (day<12) items.push(action('track-next',active?.due?'不补钱，看看券商接下来怎么做':'再过一天',()=>change({day:day+1,
      seen:s.seen||day>=3},day===11?'queue-switch':'track-next'),true))
    if (day>=6) items.push(action('other-track',down?'换回原来的走势':'换一种后来的走势',()=>change({down:!down,day:6})))
    items.push(action('queue-switch','要是跌停了，没轮到你卖呢',()=>change({queue:true},'跌停后，什么时候轮到你卖')))

    if (!detail&&day>=4) {
      const sales=tracks.slice(1).map(t=>t.soldDay==null?'还没卖':dayName(t.soldDay)+'卖出')
      const sameDay=debts.slice(1).map(debt=>creditTrack(debt,150,false,4).rows[4].net)
      items.push(creditFacts({title:'先看每个账户是哪天卖掉的',fields:sales.map((when,i)=>record(accounts[i+1],when))}))
      return {items,result:'假设两个账户都在第 4 天按每股 7 元卖出。还完本金和利息后，借了 4,000 元的账户还剩 '+yuan(sameDay[0])+
        '，借了 5,000 元的账户还剩 '+yuan(sameDay[1])+'。实际哪天卖出要看各自的合同，两个账户可能不在同一天卖。'}
    }
    if (!detail) return {items,result:dayName(day)+'股价 '+yuan(current[0].price)+'。选一个账户，看看哪天收到通知、哪天卖掉。'}
    if (active.notice) return {items,result:'维持担保比例已经低于合同写的 '+line+'%。券商今天通知你，要在'+dayName(day+1)+'收盘前补到 '+(line+10)+'%。股票还在你手里。'}
    if (active.due) return {items,result:'今天要把新产生的利息也算进去。再不补钱，按这份合同，下一个交易日券商就会卖你的股票。'}
    if (active.sold) return {items,result:'每股 '+yuan(active.price)+'全部卖出，还款 '+yuan(active.paid)+'，余下 '+yuan(active.cash)+'。'}
    if (tracks[account].soldDay!=null) return {items,result:'股票已经全卖掉了。你手里有 0 股，账户里还剩 '+yuan(active.cash)+'。'}
    return {items,result:dayName(day)+'股价 '+yuan(active.price)+'，持有 '+shares(active.shares)+'。扣掉欠款后，自己还剩 '+yuan(active.net)+'。'}
  },s=>s.seen)
}

const loanCases=['今天有股票可借，我也符合条件','今天没有可借的股','没能同时列进两份名单','我有这家公司还不能卖的股份']
const quoteNames=['限价 9.99 元','限价 10 元','市价申报']
const returnNames=['买回价 9 元','买回价 10 元','买回价 11 元','这天买不到']

/** @type {import('./story.js').Lab} */
function borrowStock(state,save) {
  const initial={phase:'where',which:-1,fund:false,quote:-1,beforeTrade:false,returned:-1,pausedInfo:false,seen:false}
  return experiment(state,save,initial,creditGaps[5],(s,change)=>{
    const {phase,which,fund,quote,beforeTrade,returned,pausedInfo}=s
    const pause=()=>action('pause-lending',pausedInfo?'回去看借了几股':'在名单里就能借吗',()=>change({pausedInfo:!pausedInfo}))
    if (pausedInfo) return {items:[creditFacts({title:'今天能借多少股',note:'名单里有这只股票，也得看券商今天能借给你多少股。'}),pause()],
      result:'还不知道能借几股，先别下单。'}
    if (phase==='where') {
      /** @type {HTMLElement[]} */
      const items=[selectOne('今天有股票可借吗，我能借吗',[-1,0,1,2,3],which,which=>change({which}),
        which=>which<0?'选一种情况':loanCases[which])]
      if (which===0) items.push(action('margin-page','算算要留出多少保证金',()=>change({phase:'margin'},'short-personal'),true))
      items.push(pause())
      const result=['两份名单里都有这只股票，今天也借得到。再算算要留出多少保证金。','券商今天没有股票可以借给你。换一种情况再试。',
        '这只股票得同时在交易所和券商的名单里。这次借不到，换一种情况再试。','你持有这家公司的受限制股份。限制期内不能借它的股票卖。换一种情况再试。'][which]??
        '先看这只股票在不在交易所和券商的两份名单里，再查今天有没有股票可借、你能不能借。'
      return {items,result}
    }
    if (phase==='margin') {
      const percent=fund?120:100
      const amount=marginRequired(1000,percent)
      return {items:[creditFacts({title:'卖出金额 1,000 元',fields:[record('最低保证金比例',percent+'%'),record('要留出的钱',yuan(amount))]}),
        row(action('short-personal','普通个人',()=>change({fund:false})),action('short-fund','私募证券投资基金',()=>change({fund:true}))),
        action('quote-page','看看能按什么价挂卖单',()=>change({phase:'quote'},'short-quote-0'),true)],result:'100 股，按每股 10 元算卖出金额。保证金比例乘这笔金额。'}
    }
    if (phase==='quote') {
      const ok=quote===1
      const label=beforeTrade?'今天还没有成交，先和昨天的收盘价 10 元比。':'最新成交是 10 元。'
      const items=[row(...quoteNames.map((name,i)=>action('short-quote-'+i,name,()=>change.answer({quote:i},'short-quote-'+i)))),
        action('quote-base',beforeTrade?'换回有成交的例子':'要是今天还没成交呢',()=>change({beforeTrade:!beforeTrade,quote:-1}))]
      if (ok) items.push(action('short-submit','按 10 元卖掉，看看还欠几股',()=>change({phase:'borrowed'},'return-day'),true))
      const judgment=quote<0?undefined:judged(ok,'10 元正好等于用来比较的价格，这张卖单可以交上去。',quote===2?'这里不能下市价单。改选限价 10 元试试。':
        '9.99 元比 10 元低一分钱，系统不收这张卖单。把限价改成 10 元再试。','short-quote-'+quote)
      return {items,result:label+'卖借来的股票，限价不能低于这个价格。',judgment}
    }
    if (phase==='borrowed') return {items:[creditBorrow({shares:100,price:10,proceeds:1000,
      fields:[record('借入的股票','还欠 100 股'),record('卖款用途','受限')]}),
    action('return-day','到下一交易日',()=>change({phase:'repay'},'买回来时每股多少钱'),true),pause()],
    result:'你卖了 1,000 元，这笔钱还不能随便用。下一个交易日起，你可以买回股票还给对方，也可以直接还股票。'}

    const price=returned>=0&&returned<3?9+returned:null
    const trial=shortReturn(price)
    const done=price!=null
    const items=[creditBorrow({shares:trial.owed,price:done?price:undefined,proceeds:1000,cost:done?trial.cost:undefined,
      fee:done?2:undefined,net:done?trial.diff:undefined,returned:done,missing:returned===3}),
      selectOne('买回来时每股多少钱',[-1,0,1,2,3],returned,returned=>change({returned,seen:s.seen||returned>=0}),
        i=>i<0?'选一种买回的情况':returnNames[i]),pause()]
    if (returned<0) return {items,result:'今天可以还股票了。选一种买回的情况，看看结果。'}
    if (!done) return {items,result:'今天没买到，你还欠 100 股。接下来借股票要花多少钱，得看合同。'}
    return {items,result:'你花了 '+yuan(trial.cost)+'买回并还清了 100 股。再扣掉 2 元借股费，你的盈亏是 '+signed(trial.diff)+'。'}
  },s=>s.seen)
}

const products=[
  {name:'沪深 300 ETF 期权',venue:'上海证券交易所',title:'沪市 ETF 期权'},
  {name:'沪深 300 ETF 期权',venue:'深圳证券交易所',title:'深市 ETF 期权'},
  {name:'沪深 300 股指期权',venue:'中国金融期货交易所（中金所）',title:'沪深 300 股指期权'}
]
const marketProducts=['上证 50、沪深 300、中证 500 和两只科创 50 ETF 期权。',
  '沪深 300、中证 500、创业板、深证 100 ETF 期权。','沪深 300、上证 50、中证 1,000 股指期权。']
const accountNames=['证券市值和资金可用余额','期货保证金可用资金']

/** @type {import('./story.js').Lab} */
function findOptionAccount(state,save) {
  const initial={product:-1,account:-1,step:0,choice:-1,borrowed:/** @type {2|3} */ (3),
    third:/** @type {49|50} */ (49),done:false,other:false}
  return experiment(state,save,initial,creditGaps[6],(s,change)=>{
    const {product,account,step,choice,borrowed,third,done,other}=s
    if (product<0) return {items:[row(...products.map((item,index)=>action('option-product-'+index,item.title,
      ()=>change({product:index},'option-account-0'))))],result:'先看名字最后写的是 ETF 期权还是股指期权。要分清是在上海还是深圳买卖，再看交易所的名字。'}

    const selected=products[product]
    const indexed=product===2
    const productSelect=selectOne('换一张合约',[0,1,2],product,product=>change({product,account:-1,step:0,choice:-1,done:false,other:false}),n=>products[n].title)
    if (other) return {items:[creditContract({...selected,note:marketProducts[product]}),
      action('option-other','回到刚才的合约',()=>change({other:false}))],result:'能买卖哪些期权、每张合约怎么规定，要看交易所合约页的最新说明。'}
    if (step===0) {
      const correct=Number(indexed)
      const checked=account>=0
      const items=[creditContract(selected),productSelect,row(...accountNames.map((label,account)=>action('option-account-'+account,label,
        ()=>change.answer({account},'option-account-'+account))))]
      items.push(account===correct?action('option-next','开始查开户要准备的材料',()=>change({step:1},'funds-change'),true):
        action('option-other','看看这家交易所有哪些合约',()=>change({other:true})))
      return {items,result:'申请买卖这份合约，先查哪个账户里的钱？',judgment:checked?judged(account===correct,
        indexed?'股指期权这张先查期货保证金账户。':'ETF 期权这张先查所委托机构的证券和资金账户。',
        indexed?'这张是股指期权，要看期货保证金账户。':'这张是 ETF 期权，要看证券和资金账户。','option-account-'+account):undefined}
    }
    if (step===1) {
      const data=indexed?indexAssets(third):null
      const assets=indexed?data.minimum:etfAssets(borrowed)
      const met=indexed?data.met:assets>=50
      const correct=Number(met)
      const fields=indexed?[record('各日结算后可用（万元）',data.days.join('、')),record('最低一天',assets+' 万元'),record('五天平均',data.mean+' 万元')]:
        [record('证券市值与可用余额','32 万元 + 20 万元'),record('减去借来的钱','减 '+borrowed+' 万元'),record('自己有多少钱',assets+' 万元')]
      const guide=indexed?'要连续看 5 个交易日。每天结算后能用的钱，都得有 50 万元。':product===1?
        '这次每天的资产都一样。先扣掉融资融券借来的部分，再算开户前 20 个交易日平均每天有多少资产。':'这次每天的资产都一样，先减掉借来的部分。沪市两份材料的写法不同。申请前，先问清开户机构要查哪几天。'
      const items=[creditContract({...selected,fields}),productSelect,
        action('funds-change',indexed?(third===49?'把第三天改到 50 万元':'把第三天改回 49 万元'):
          (borrowed===3?'改成借了 2 万元':'改回借了 3 万元'),()=>change(indexed?{third:third===49?50:49,choice:-1}:{borrowed:borrowed===3?2:3,choice:-1})),
        row(action('funds-yes','钱够了',()=>change.answer({choice:1},'funds-yes')),
          action('funds-no','钱还不够',()=>change.answer({choice:0},'funds-no')))]
      if (choice===correct) items.push(action('option-next','再查下一项',()=>change({step:2},'option-next'),true))
      const judgment=choice<0?undefined:judged(choice===correct,met?'钱够了，还得查别的材料。':'这次钱还不够。',
        indexed?'要看钱最少的那天够不够 50 万元。再看看最低的那一天，重新选。':'先减掉借来的部分，再和 50 万元比一比，重新选。',choice?'funds-yes':'funds-no')
      return {items,result:guide,judgment}
    }

    const securitiesPath=product===1?'证券公司开户满 6 个月':'在证券公司指定交易满 6 个月'
    const topics=indexed?[
      ['交易经历','这个例子里，境内仿真交易要累计至少 10 个交易日，成交至少 20 笔。也可以看近三年合规的实际成交有没有 10 笔。哪些品种算、哪些情况可以免查，要另问开户机构。'],
      ['基础知识','查清要懂哪些基础知识，还要参加什么测试。'],
      ['民事行为能力','普通个人按一般条件申请，要有完全民事行为能力。'],
      ['诚信与其他条件','还得查诚信记录、有没有交易限制，以及交易所和期货公司还有哪些要求。']
    ]:[
      ['交易经历',securitiesPath+'，并有两融资格或金融期货交易经历。也可查期货公司开户满 6 个月且有金融期货交易经历。'],
      ['知识测试','查交易所认可的知识测试结果。'],
      ['模拟经历','要有交易所认可的模拟交易经历。这节课里的练习不算。'],
      ['风险和诚信','还得看你能承担多大风险、诚信记录如何、有没有禁止或限制交易的情况，以及综合评估的结果。如果已有其他合约账户等，要另行确认。'],
      ['交易权限',product===0?'一级权限不能任意买入开仓。二级才含一般买入开仓，实际看机构核定的权限。':'问清机构给你开了哪些权限。钱够了，第一次申请时也还得查其他条件。']
    ]
    const [topic,description]=topics[step-2]
    const last=step===topics.length+1
    const items=[creditContract({...selected,fields:[record(topic,description)]}),productSelect,
      action('option-prev','回上一项',()=>change({step:step-1,done:false},step===2?'funds-change':'option-prev'))]
    if (!last||!done) items.push(action('option-next',last?'完成条件核对':'再查下一项',
      ()=>change(last?{done:true}:{step:step+1},last?'换一张合约':'option-next'),true))
    return {items,result:done?'这些条件都查过了。你的材料合不合格、能开哪些权限，还得由开户机构确认。':'这一步只看这一项。如果材料不全，或者你可能符合例外条件，先问开户机构。'}
  },s=>s.done)
}

export const liquidationLab={4:liquidation,5:borrowStock,6:findOptionAccount}
