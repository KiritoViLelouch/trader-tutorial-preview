import {el} from './dom.js'
import {money} from './numbers.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {accessGaps} from './access.js'
import {firms,searchSample,verifyFirm,fundPremium,exchange} from './access-math.js'
import {mailRoutes,reportCard,navTape,exchangeReceipts,taxLetter} from './access-visuals.js'

const sourceChoices = {
  exchange:'在内地用人民币换来的外币',
  wages:'在国外挣的工资',
  unknown:'还没查清钱从哪里来'
}
const places = ['中国大陆','澳大利亚','其他地方','跨地居住']
const placeLabel = place=>place==='跨地居住'?'在不同地方居住':'住在'+place
const routeLabel = route=>({'境内基金':'在内地买基金','原有境外账户':'用原有境外账户'}[route])
const reviewLabel = review=>({'没查':'直接买美股，但还没查规定','已查且允许':'当地允许用这笔钱直接买美股'}[review])
const routes = {
  境内基金:['查看基金买了什么','可以继续查在内地用人民币买的基金。先看基金合同和招募说明书，弄清它买什么、有什么风险、你能买多少。'],
  原有境外账户:['不能再买','如果境外公司没获准就在内地做生意，整治期间，原有账户只能卖出和转出资金，不能再买，也不能转钱进去。'],
  没查:['向当地监管机构查','先查公司能不能为当地客户服务，这笔钱能不能这样用、能不能汇出去。再问这家公司收不收当地客户。'],
  已查且允许:['自己查券商','即使当地允许这样用钱，也要自己查监管部门的名单，确认这家券商能为当地客户服务。'],
  身份不明:['先问自己该按哪里的规定办','你在不同地方居住。先问当地监管机构和办理银行，你的身份和这笔钱的用途该按哪里的规定办。']
}
const wageRule = '在国外挣的工资没有经过这次内地购汇，要另外查。'

/** @type {import('./story.js').Lab} */
function letters(state,save) {
  const start = {source:'',place:'',review:''}
  return experiment(state,save,start,accessGaps[1],({source,place,review},change)=>{
    const changeSource=action('letter-source','重新选钱从哪里来',()=>change(start,'钱从哪里来0'))
    const changePlace=action('letter-place','重新选人住在哪里',()=>change({place:'',review:''},'人住在哪里0'))
    if (source==='channels') {
      const [verdict,result] = routes[review] ?? ['','选一种做法，看看接下来该查什么。']
      /** @type {HTMLElement[]} */
      const items = [switches('还可以查哪些做法',['境内基金','原有境外账户'],review,
        review=>change({review}),routeLabel),changeSource]
      if (review==='境内基金') items.unshift(mailRoutes('还没换成外币的人民币','买内地基金',verdict,'这笔钱怎么用'))
      if (review==='原有境外账户') items.unshift(mailRoutes('原来开的境外账户','这家公司获准在内地做生意了吗？',verdict,'要查的问题','要用的账户'))
      const formula = review==='境内基金'?'港股通和跨境理财通各有准入规定，也各自规定了可以买什么。它们不能用来直接买美国个股。':''
      return {items,result,formula}
    }
    if (source!=='exchange' && source!=='wages') {
      // 旧版只记录住处和用途。没有新问的资金来源，就回到第一问。
      const chooseSource = next=>change({...start,source:next},next==='unknown'?'钱从哪里来2':'人住在哪里0')
      return {items:[el('strong','','这笔钱是从哪里来的？'),
        switches('钱从哪里来',Object.keys(sourceChoices),source,chooseSource,key=>sourceChoices[key]),
        action('letter-channels','看看内地基金和原有境外账户',()=>change({...start,source:'channels'},'还可以查哪些做法0'))],
      result:source==='unknown'?'先问办理银行钱从哪里来、能拿去做什么。如果也拿不准自己该按哪里的规定办，就问当地监管机构。':'先选这笔钱是从哪里来的。'}
    }
    const exchange = source==='exchange'
    const choosePlace = p=>change({place:p,review:''},exchange?'direct-buy':p==='跨地居住'?'letter-place':'钱怎么用，查过规定吗0')
    const placeKeys = switches('人住在哪里',places,place,choosePlace,placeLabel)
    if (!place) return {items:[el('strong','','这个人现在住在哪里？'),placeKeys,changeSource],
      result:exchange?'这位来信人是中国公民，拿的是中国居民身份证。':wageRule}
    if (exchange) {
      const selected = review==='direct'
      const purpose = action('direct-buy','用这笔钱直接买美股',()=>change({review:'direct'}),true)
      purpose.setAttribute('aria-pressed',String(selected))
      return {items:[mailRoutes(sourceChoices.exchange,placeLabel(place),selected?'这笔钱不能直接买美股':''),purpose,placeKeys,changeSource],
        result:selected?'这位来信人拿的是中国居民身份证。这笔内地换来的外币不能直接买美股，1 美元也不行。':
          '已经选好了来信人的住处。接下来，选这笔钱要拿去做什么。'}
    }
    if (place==='跨地居住') {
      const [verdict,result] = routes.身份不明
      return {items:[mailRoutes(sourceChoices.wages,placeLabel(place),verdict),row(changePlace,changeSource)],result:wageRule+result}
    }
    const [verdict,result] = routes[review] ?? ['','先选这笔钱要拿去做什么，再看当地是否允许。']
    return {items:[mailRoutes(sourceChoices.wages,placeLabel(place),verdict),
      switches('钱怎么用，查过规定吗',['没查','已查且允许'],review,review=>change({review}),reviewLabel),
      row(changePlace,changeSource)],result:wageRule+result}
  },s=>s.source==='exchange'&&places.includes(s.place)&&s.review==='direct'||
    s.source==='wages'&&(s.place==='跨地居住'||Boolean(s.review))||
    s.source==='channels'&&Boolean(s.review)||s.source==='unknown')
}

const queries = ['溪石','溪石证券','801001','801002','801009']
const badQueries = ['','0','801']
const directoryStart = {kind:'',query:'',searched:false,firm:-1,field:0,mismatch:true,call:''}

/** @type {import('./story.js').Lab} */
function directory(state,save) {
  return experiment(state,save,directoryStart,accessGaps[2],(s,change)=>{
    const {kind,query,searched,firm,field,mismatch,call} = s
    /** @type {HTMLElement[]} */
    const items = []
    if (firm<0) {
      items.push(switches('你要查个人还是公司？',['个人','机构'],kind,k=>change({...directoryStart,kind:k}),k=>k==='个人'?'查个人':'查公司'))
      if (kind!=='机构') return {items,result:kind?'你选了个人，这里查不到公司。请选择「查公司」。':'这次要找的是一家公司。先选你要查什么。'}
      const choose = q=>change({query:q,searched:true})
      items.push(switches('按公司名称或登记号码查',queries,query,choose,q=>q==='溪石'?'查名称里有“溪石”的公司':'查 '+q),
        switches('试试登记号码没填完整会怎样',badQueries,searched?query:'未选',choose,q=>q?'试查 '+q:'试试不填号码'))
      if (!searched) return {items,result:'点公司名称或登记号码开始查。这个模拟页面用的是六位登记号码。'}
      const {matches,message} = searchSample(query)
      if (matches.length) items.push(row(...matches.map(f=>action(f.id,'打开'+f.name+'的记录（'+f.id+'）',()=>{
        change({firm:firms.indexOf(f)},'access-report-0')
      }))))
      return {items,result:message}
    }
    const company = firms[firm]
    const phone = !firm && mismatch?'3199':company.phone
    const caller = (firm===0?'':'这次换了一个来电人。')+'对方说自己是'+company.name+'的人。'
    items.push(el('p','bench-formula',caller+'他说登记号码是 '+company.id+'，公司在'+company.address+'，电话最后四位是 '+phone+'。'),
      reportCard(company,field,n=>change({field:n})))
    if (company.active) {
      items.push(switches('来电人给你的电话最后四位',['3199','3100'],phone,p=>change({mismatch:p==='3199',call:''}),p=>'对照来电人给的 '+p))
      if (!mismatch) items.push(switches('拨打自己查到的电话后，公司怎么答？',['否认','确认'],call,c=>change({call:c}),c=>c==='否认'?'公司说没打过':'公司说打过'))
    }
    items.push(action('find','返回查询结果',()=>change({firm:-1,field:0,mismatch:true,call:''},company.id)))
    const result = '你查到的是'+company.name+'。'+verifyFirm(company,company.id,phone,company.address,call)
    return {items,result}
  },s=>s.firm>=0 || s.query==='801009')
}

const priceLabels = {100:'甲基金，买价 1 元',110:'乙基金，买价 1.10 元',120:'丙基金，买价 1.20 元',95:'丁基金，买价 0.95 元'}
const navLabels = {'同一时点':'知道买入时的净值','上次公布':'只知道上次的净值','缺失':'查不到净值','为零':'看到的净值是 0'}
const yuan = cents=>money(cents/100)+' 元'

/** @type {import('./story.js').Lab} */
function fund(state,save) {
  const start = {price:100,sold:false,percent:false,basis:'同一时点'}
  return experiment(state,save,start,accessGaps[3],({price,sold,percent,basis},change)=>{
    const value = fundPremium(price,100,basis==='同一时点')
    const items = [navTape(price,value?100:null,sold),
      switches('换一只基金来比较',[100,110,120,95],price,p=>change({price:p,sold:false}),p=>priceLabels[p])]
    if (value) {
      items.push(row(action('pct',percent?'收起贵了或便宜了多少百分比':'看贵了或便宜了多少百分比',()=>change({percent:!percent})),
        action('sell',sold?'回到买入那一天':'买的人少了，按净值卖出',()=>change({sold:!sold}))),
        action('stale','如果只知道上次的净值',()=>change({basis:'上次公布',sold:false},'现在知道哪一个时间的净值？1')))
    } else {
      items.push(switches('现在知道哪一个时间的净值？',['同一时点','上次公布','缺失','为零'],basis,b=>change({basis:b},b==='同一时点'?'stale':''),b=>navLabels[b]))
      const why = basis==='上次公布'?'只知道 12 月 27 日公布的净值，那天还没买。':basis==='缺失'?'当天的净值没查到。':'这次查到的净值显示为 0。'
      return {items,result:'模拟数据：12 月 28 日买入。'+why+'没有有效的买入时净值，先不能算买贵了多少。'}
    }
    const {difference,rate,profit,returnRate} = value
    const label = difference>0?'多付':difference<0?'少付':''
    const name = difference>0?'溢价':'折价'
    const formula = sold?'把卖出和买入的差额除以买价，再乘 100%，就知道赚了或亏了百分之多少。':
      percent?'把买价和当时净值的差额除以净值：差额 ÷ 净值 × 100% ＝ '+money(rate,2,true)+'%。':'用买价减去当时的净值：买价 − 净值 ＝ '+money(difference/100,2,true)+' 元。'
    const result = sold ? (profit?'你卖出一份，'+(profit>0?'赚了 ':'亏了 ')+yuan(Math.abs(profit))+'。和买价比，变动了 '+money(returnRate,2,true)+'%。':'你按买入的价钱卖出，不赚不亏（0 元），收益率是 0.00%。') :
      !label?'买一份，你付的钱和当时的净值刚好一样。':'买一份和当时的净值比，你'+label+'了 '+yuan(Math.abs(difference))+'。这叫'+name+'。'
    return {items,formula,result,movement:sold?profit:0}
  })
}

/** @type {import('./story.js').Lab} */
function receipts(state,save) {
  const rates = [7,6,8]
  const start = {usd:110,rate:null,fee:false}
  return experiment(state,save,start,accessGaps[4],({usd,rate,fee},change)=>{
    const value = exchange(usd,rate,fee?2:0)
    const items = [exchangeReceipts(usd,rate,value?.fee ?? 0,value?.net ?? null),
      row(action('convert','试 1 美元换 '+rates[(rates.indexOf(rate)+1)%rates.length]+' 元',()=>change({rate:rates[(rates.indexOf(rate)+1)%rates.length]}),true),
        action('fee',fee?'试试不收换钱的费用':'试试换钱时多收 2 元',()=>change({fee:!fee}))),
      switches('股票现在值多少美元？',[110,100,0],usd,n=>change({usd:n}),n=>n===100?'股票没涨，值 100 美元':'股票值 '+n+' 美元'),
      row(action('zero','试试汇率显示为 0',()=>change({rate:0})),action('missing','试试没查到汇率',()=>change({rate:null})))]
    if (!value) return {items,result:(rate===0?'汇率显示为 0。':'还不知道今天的汇率。')+'先不换算。选一个 1 美元能换的金额再试。'}
    const {profit} = value
    const formula = !usd?'股票现在值 0 美元，没有钱要换，也不用付费。':fee?'只有把美元换回人民币时，才收这 2 元。':'用股票现在值的美元数，乘上今天 1 美元能换的人民币，就知道能换回多少元。'
    const result = '用美元算，股票'+(usd===100?'还是值 100 美元':(usd>100?'多值 ':'少值 ')+Math.abs(usd-100)+' 美元')+'。'+
      (profit?'换回人民币后，比原来的 700 元'+(profit>0?'多':'少')+'了 '+Math.abs(profit)+' 元（'+money(profit,0,true)+'）。':'换回人民币后，刚好还是 700 元。')
    return {items,formula,result,movement:profit}
  },s=>s.rate>0)
}

/** @type {import('./story.js').Lab} */
function tax(state,save) {
  const personLabels = {'本人':'这位非美国股东','美国人士':'换成美国人士','身份变化':'试试后来身份变了','首次填错':'试试第一次就填错了'}
  const start = {amount:10,person:'本人',field:-1,mail:'',filled:false}
  return experiment(state,save,start,accessGaps[5],({amount,person,field,mail,filled},change)=>{
    const us = person==='美国人士'
    const outdated = person==='身份变化'
    const error = person==='首次填错'
    const lines = [us?'收分红的是美国人士本人。':'这位股东本人收分红。他是非美国个人。','替公司付分红的机构发来了表。它请你填 W-8BEN，说明自己是谁、是哪里的人。',
      outdated?'身份变了，原来的表已经不准确。':error?'第一次填表时就写错了身份。':'信里的身份资料和这个人的情况一致。']
    const items = [taxLetter(amount,field,lines[field],n=>change({field:n})),
      switches('看看其他收信人该怎么做',['本人','美国人士','身份变化','首次填错'],person,p=>change({person:p,field:['本人','美国人士'].includes(p)?0:2,mail:'',filled:false}),p=>personLabels[p]),
      switches('这次模拟分到多少钱？',[0,10,50],amount,n=>change({amount:n}),n=>n+' 美元'),
        ]
    if (filled || mail) {
      items.push(switches('填好的表要交给谁？',['索表方','美国税局'],mail,m=>change.answer({mail:m}),
        m=>m==='索表方'?'交给向你要表的机构':'交给美国税务局'))
    } else if (person==='本人' && field>=0) {
      items.push(action('fill-tax','用信里的模拟资料填好表',()=>change({filled:true},'填好的表要交给谁？0'),true))
    }
    const formula = '分到多少钱不决定你要填哪一张表。表上要说明你是谁、分红是谁的。如果有适用的税收协定，还可以用这张表申请少扣一些。'
    let result = '打开信里的几栏，看看谁收分红、谁要你填什么，再看看资料对不对。'
    if (us) result = '这位是美国人士，应另外查 W-9 表。先问有资格的税务专业人士。'
    else if (outdated) result = '身份变了，原来的表不能再用。要在变化后 30 天内告诉向你要表的机构，再交新的表或按要求交另一张表。'
    else if (error) result = '第一次就填错了，要马上联系向你要表的机构改过来。'
    else if (mail==='索表方') result = '你交对了。请把表留给你核实过的、向你要表的机构。签了字，分红也可能要扣税。'
    else if (filled) result = '你已经用模拟资料填好表。现在选一个收件人。'
    else if (field>=0) result = '你查看了信里的资料。可以用这份模拟资料填表。'
    if (mail==='美国税局') result = '你选了美国税务局。表要交给向你要表的机构。打开「看谁要表、要填什么」再选一次。'
    const judgment=mail ? judged(mail==='索表方','你选对了收件人。','这个收件人不对。','填好的表要交给谁？'+Number(mail==='美国税局')) : undefined
    return {items,judgment,formula,result}
  },s=>!!s.mail || s.person!=='本人')
}

/** @type {Record<number,import('./story.js').Lab>} */
const experiments = {1:letters,2:directory,3:fund,4:receipts,5:tax}
export function accessLab(part,state,save) {
  const lab = experiments[part](state,save)
  lab.classList.add('access-controls')
  return lab
}
