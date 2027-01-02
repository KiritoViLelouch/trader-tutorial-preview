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
      selectOne('换跌停排队情况',[false,true],s.early,early=>change({early,queueDay:0}),
        early=>early?'第一天就轮到':'前几天没轮到')]
      if (current.day>0) items.push(creditFacts({fields:[record('当天成交量',shares(current.volume*100)),
        sold?record('实际卖款',yuan(current.proceeds)):record('欠款仍在',yuan(current.debt))]}))
      if (!sold&&s.queueDay<4) items.push(action('queue-next','再查一天回单',()=>change({queueDay:s.queueDay+1,seen:true},'queue-next'),true))
      items.push(action('queue-back','回三份账户',()=>change({queue:false},'queue-switch')))
      if (!current.day) return {items,result:'昨收 8 元，已经到处置日。先等实际回单。'}
      if (!sold) return {items,result:dayName(current.day)+'卖单没轮到。仍持有 '+shares(current.shares)+'，债还在。'}
      return {items,result:'按 '+yuan(current.price)+'全部卖出，卖款 '+yuan(current.proceeds)+'，当日本息 '+yuan(current.before)+'。'+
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
      selectOne('查哪份账户',[-1,0,1,2],account,account=>change({account}),n=>n<0?'并排看三份净额':accounts[n]),
      selectOne('换合同最低线',[...lines],line,line=>change({line,day:0}),n=>n+'%')]
    if (active?.notice||active?.due) {
      const title=active.notice?'补款通知':'今天到补足期限'
      items.push(creditFacts({title,fields:[record('担保比例',money(active.ratio,2)+'%'),
        record(active.notice?'当日估计缺口':'今天应补',yuan(active.required)),record('补足目标',(line+10)+'%')]}))
    }
    if (day<12) items.push(action('track-next',active?.due?'不补，按合同继续':'再过一天',()=>change({day:day+1,
      seen:s.seen||day>=3},day===11?'queue-switch':'track-next'),true))
    if (day>=6) items.push(action('other-track',down?'换回原来的后续':'换另一段后续',()=>change({down:!down,day:6})))
    items.push(action('queue-switch','试跌停没轮到',()=>change({queue:true},'换跌停排队情况')))

    if (!detail&&day>=4) {
      const sales=tracks.slice(1).map(t=>t.soldDay==null?'还没卖':dayName(t.soldDay)+'卖出')
      const sameDay=debts.slice(1).map(debt=>creditTrack(debt,150,false,4).rows[4].net)
      items.push(creditFacts({title:'先查各自的卖出日',fields:sales.map((when,i)=>record(accounts[i+1],when))}))
      return {items,result:'假设两个账户都在第 4 天按每股 7 元卖出。还完本金和利息后，借了 4,000 元的账户还剩 '+yuan(sameDay[0])+
        '，借了 5,000 元的账户还剩 '+yuan(sameDay[1])+'。实际哪天卖出要看各自的合同，两个账户可能不在同一天卖。'}
    }
    if (!detail) return {items,result:dayName(day)+'股价 '+yuan(current[0].price)+'。点一份账户再查它的通知和回单。'}
    if (active.notice) return {items,result:'比例低过合同的 '+line+'%。今天发通知，'+dayName(day+1)+'收盘前补到 '+(line+10)+'%。股还在。'}
    if (active.due) return {items,result:'今天按本息重算。若不补，按题里的约定在下一交易日处置。'}
    if (active.sold) return {items,result:'每股 '+yuan(active.price)+'全部卖出，还款 '+yuan(active.paid)+'，余下 '+yuan(active.cash)+'。'}
    if (tracks[account].soldDay!=null) return {items,result:'已经卖过，持股仍为 0 股，账户余下 '+yuan(active.cash)+'。'}
    return {items,result:dayName(day)+'股价 '+yuan(active.price)+'，持有 '+shares(active.shares)+'，净额 '+yuan(active.net)+'。'}
  },s=>s.seen)
}

const loanCases=['今天有券且符合条件','今天没有可借的股','不在两份名单内','持有同公司受限制股份']
const quoteNames=['限价 9.99 元','限价 10 元','市价申报']
const returnNames=['买回价 9 元','买回价 10 元','买回价 11 元','这天买不到']

/** @type {import('./story.js').Lab} */
function borrowStock(state,save) {
  const initial={phase:'where',which:-1,fund:false,quote:-1,beforeTrade:false,returned:-1,pausedInfo:false,seen:false}
  return experiment(state,save,initial,creditGaps[5],(s,change)=>{
    const {phase,which,fund,quote,beforeTrade,returned,pausedInfo}=s
    const pause=()=>action('pause-lending',pausedInfo?'回借股记录':'在名单里就能借吗',()=>change({pausedInfo:!pausedInfo}))
    if (pausedInfo) return {items:[creditFacts({title:'今天能借多少股',note:'名单里有这只股票，也得看券商今天能借给你多少股。'}),pause()],
      result:'没查到可借数量，先别报单。'}
    if (phase==='where') {
      /** @type {HTMLElement[]} */
      const items=[selectOne('先查券源和资格',[-1,0,1,2,3],which,which=>change({which}),
        which=>which<0?'选择一份核查结果':loanCases[which])]
      if (which===0) items.push(action('margin-page','查需占多少保证金',()=>change({phase:'margin'},'short-personal'),true))
      items.push(pause())
      const result=['两份名单都列了这只，也有可借的券。先查保证金。','券商没有可借的股，不能发出借股回单。',
        '交易所和券商两份名单都要符合，本例不借。','持有该公司受限制股份，限制期内不做这笔融券卖出。'][which]??
        '先同时查交易所和券商名单，再查实际券源及能否借。'
      return {items,result}
    }
    if (phase==='margin') {
      const percent=fund?120:100
      const amount=marginRequired(1000,percent)
      return {items:[creditFacts({title:'卖出金额 1,000 元',fields:[record('最低保证金比例',percent+'%'),record('需占用',yuan(amount))]}),
        row(action('short-personal','普通个人',()=>change({fund:false})),action('short-fund','私募证券投资基金',()=>change({fund:true}))),
        action('quote-page','查卖单价格',()=>change({phase:'quote'},'short-quote-0'),true)],result:'100 股，按每股 10 元算卖出金额。保证金比例乘这笔金额。'}
    }
    if (phase==='quote') {
      const ok=quote===1
      const label=beforeTrade?'今天还没有成交，按昨收 10 元检查。':'最新成交是 10 元。'
      const items=[row(...quoteNames.map((name,i)=>action('short-quote-'+i,name,()=>change.answer({quote:i},'short-quote-'+i)))),
        action('quote-base',beforeTrade?'换回有成交的例子':'试今天还没成交',()=>change({beforeTrade:!beforeTrade,quote:-1}))]
      if (ok) items.push(action('short-submit','按 10 元成交，查借股回单',()=>change({phase:'borrowed'},'return-day'),true))
      const judgment=quote<0?undefined:judged(ok,'10 元和比较价相等，可以报。',quote===2?'这个例子不接市价申报。':
        '9.99 元比 10 元低一分钱，系统不收这张卖单。','short-quote-'+quote)
      return {items,result:label+'借来的股票要按这一价或更高报卖。',judgment}
    }
    if (phase==='borrowed') return {items:[creditBorrow({shares:100,price:10,proceeds:1000,
      fields:[record('借入的股票','还欠 100 股'),record('卖款用途','受限')]}),
    action('return-day','到下一交易日',()=>change({phase:'repay'},'回购时有什么报价'),true),pause()],
    result:'卖出收到 1,000 元，卖款用途受限。从下一交易日起，可买券还券或直接还券。'}

    const price=returned>=0&&returned<3?9+returned:null
    const trial=shortReturn(price)
    const done=price!=null
    const items=[creditBorrow({shares:trial.owed,price:done?price:undefined,proceeds:1000,cost:done?trial.cost:undefined,
      fee:done?2:undefined,net:done?trial.diff:undefined,returned:done,missing:returned===3}),
      selectOne('回购时有什么报价',[-1,0,1,2,3],returned,returned=>change({returned,seen:s.seen||returned>=0}),
        i=>i<0?'选一份回购记录':returnNames[i]),pause()]
    if (returned<0) return {items,result:'到了可以还券的日子，先选一张买回记录。'}
    if (!done) return {items,result:'今天买不到，仍欠 100 股。借券费用继续按合同查。'}
    return {items,result:'买回价款 '+yuan(trial.cost)+'，还清 100 股。再扣借券费 2 元，净差 '+signed(trial.diff)+'。'}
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
      ()=>change({product:index},'option-account-0'))))],result:'看品种末尾分 ETF 和股指。分沪深要看交易场所。'}

    const selected=products[product]
    const indexed=product===2
    const productSelect=selectOne('换一张合约',[0,1,2],product,product=>change({product,account:-1,step:0,choice:-1,done:false,other:false}),n=>products[n].title)
    if (other) return {items:[creditContract({...selected,note:marketProducts[product]}),
      action('option-other','回这张合约',()=>change({other:false}))],result:'找具体可交易品种和合约规格，以交易所合约页更新为准。'}
    if (step===0) {
      const correct=Number(indexed)
      const checked=account>=0
      const items=[creditContract(selected),productSelect,row(...accountNames.map((label,account)=>action('option-account-'+account,label,
        ()=>change.answer({account},'option-account-'+account))))]
      items.push(account===correct?action('option-next','开始翻开户材料',()=>change({step:1},'funds-change'),true):
        action('option-other','看这个场所的合约',()=>change({other:true})))
      return {items,result:'这一张先查哪份账户里的钱？',judgment:checked?judged(account===correct,
        indexed?'股指期权这张先查期货保证金账户。':'ETF 期权这张先查所委托机构的证券和资金账户。',
        indexed?'这张是股指期权，要看期货保证金账户。':'这张是 ETF 期权，要看证券和资金账户。','option-account-'+account):undefined}
    }
    if (step===1) {
      const data=indexed?indexAssets(third):null
      const assets=indexed?data.minimum:etfAssets(borrowed)
      const met=indexed?data.met:assets>=50
      const correct=Number(met)
      const fields=indexed?[record('各日结算后可用（万元）',data.days.join('、')),record('最低一天',assets+' 万元'),record('五天平均',data.mean+' 万元')]:
        [record('证券市值与可用余额','32 万元 + 20 万元'),record('剔除融入的','减 '+borrowed+' 万元'),record('核对数',assets+' 万元')]
      const guide=indexed?'本题按连续 5 个交易日，每日结算后可用资金都要达到 50 万元。':product===1?
        '本题各日相同。按开户前 20 个交易日的日均资产算，剔除两融借入项。':'本例各日相同，剔除借入项。沪市两份材料写法不同，申请前请向机构确认核验哪几天。'
      const items=[creditContract({...selected,fields}),productSelect,
        action('funds-change',indexed?(third===49?'把第三天改到 50 万元':'把第三天改回 49 万元'):
          (borrowed===3?'改为融入 2 万元':'改回融入 3 万元'),()=>change(indexed?{third:third===49?50:49,choice:-1}:{borrowed:borrowed===3?2:3,choice:-1})),
        row(action('funds-yes','资金项达到',()=>change.answer({choice:1},'funds-yes')),
          action('funds-no','资金项没达到',()=>change.answer({choice:0},'funds-no')))]
      if (choice===correct) items.push(action('option-next','翻下一项',()=>change({step:2},'option-next'),true))
      const judgment=choice<0?undefined:judged(choice===correct,met?'这一例达到资金项，其他材料还要核。':'这一例资金项没有达到。',
        indexed?'平均数不能顶替最低那一天。':'先剔除借入项，再和 50 万元比。',choice?'funds-yes':'funds-no')
      return {items,result:guide,judgment}
    }

    const securitiesPath=product===1?'证券公司开户满 6 个月':'在证券公司指定交易满 6 个月'
    const topics=indexed?[
      ['交易经历','本题按境内仿真累计至少 10 个交易日且至少 20 笔，或近三年合规实际成交至少 10 笔。具体品种和豁免另核。'],
      ['基础知识','核应具备的基础知识和相应测试。'],
      ['民事行为能力','普通个人一般路径要有完全民事行为能力。'],
      ['诚信与其他条件','核诚信、限制及交易所与期货公司的其他条件。']
    ]:[
      ['交易经历',securitiesPath+'，并有两融资格或金融期货交易经历。也可查期货公司开户满 6 个月且有金融期货交易经历。'],
      ['知识测试','查交易所认可的知识测试结果。'],
      ['模拟经历','核交易所认可的模拟交易经历。课堂试算不计入。'],
      ['风险和诚信','核风险承担能力、诚信、禁止限制及综合评估。已有其他合约账户等情形另核。'],
      ['交易权限',product===0?'一级权限不能任意买入开仓。二级才含一般买入开仓，实际看机构核定的权限。':'核机构对应的交易权限。资金一项达到，不能替代首次申请的其他核验。']
    ]
    const [topic,description]=topics[step-2]
    const last=step===topics.length+1
    const items=[creditContract({...selected,fields:[record(topic,description)]}),productSelect,
      action('option-prev','回上一项',()=>change({step:step-1,done:false},step===2?'funds-change':'option-prev'))]
    if (!last||!done) items.push(action('option-next',last?'完成条件核对':'翻下一项',
      ()=>change(last?{done:true}:{step:step+1},last?'换一张合约':'option-next'),true))
    return {items,result:done?'会找条件。材料和权限是否满足，还要由机构核验。':'只核这一项材料，有例外或资料不全处向机构确认。'}
  },s=>s.done)
}

export const liquidationLab={4:liquidation,5:borrowStock,6:findOptionAccount}
