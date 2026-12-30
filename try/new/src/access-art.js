import {el} from './dom.js'
import {money} from './numbers.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {accessGaps} from './access.js'
import {firms,searchSample,verifyFirm,fundPremium,exchange} from './access-math.js'
import {mailRoutes,reportCard,navTape,exchangeReceipts,taxLetter} from './access-visuals.js'

const routes = {
  个人购汇:['停止','这笔钱打算用来直买境外股票。境内个人用上述购汇款，哪怕只试 1 美元也要停。'],
  境内基金:['查投向','合格境内机构投资者（QDII）获准按规定投向境外。买这类基金拿到的是份额。查合同和招募说明书的投资范围、风险和购买限制。'],
  原有境外账户:['停止','若境外机构未经批准在境内非法展业，整治期内这类老账户不能追加买入或转钱进去，只许单向卖出并转出。'],
  没查:['先查当地监管','先查当地监管对服务资格、资金来源和汇出的限制，再问机构是否接收当地客户。'],
  已查且允许:['独立核验','当地允许，机构也说有资格。自己查监管名录，核实它能否在当地接单。'],
  身份不明:['先确认适用规则','跨地居住，先问当地监管机构和办理银行，确认适用规则。']
}

/** @type {import('./story.js').Lab} */
function letters(state,save) {
  const start = {place:'',use:'',open:false}
  return experiment(state,save,start,accessGaps[1],({place,use,open},change)=>{
    const mainland = place==='中国大陆'
    const [verdict,result] = routes[use] ?? ['',
      !place?'先选来信中的住处。':mainland?'翻开资金用途，看看这笔钱要用在哪里。':'当地关于这项业务的规定，查过了吗？']
    const items = [mailRoutes(place,use,verdict),
      switches('来信中的住处',['中国大陆','其他地方','跨地居住'],place,
        p=>change({place:p,open:false,use:p==='跨地居住'?'身份不明':''}),p=>p==='跨地居住'?p:'住在'+p)]
    if (mainland && !open) items.push(action('use','资金用途',()=>change({open:true},'资金用途0')))
    if (mainland && open) items.push(switches('资金用途',['个人购汇','境内基金','原有境外账户'],use,t=>change({use:t})))
    if (place==='其他地方') items.push(switches('当地规定',['没查','已查且允许'],use,t=>change({use:t})))
    const formula = mainland && use ? '港股通和跨境理财通各有范围和资格，别当成直买美国个股的入口。' : ''
    return {items,result,formula}
  },s=>!!s.use)
}

const queries = ['溪石','801001','801002','801009']
const badQueries = ['','0','801']
const directoryStart = {kind:'',query:'',searched:false,firm:-1,field:0,mismatch:true,call:''}

/** @type {import('./story.js').Lab} */
function directory(state,save) {
  return experiment(state,save,directoryStart,accessGaps[2],(s,change)=>{
    const {kind,query,searched,firm,field,mismatch,call} = s
    /** @type {HTMLElement[]} */
    const items = []
    if (firm<0) {
      items.push(switches('查询对象',['个人','机构'],kind,k=>change({...directoryStart,kind:k})))
      if (kind!=='机构') return {items,result:kind?'个人栏查不到公司，请换「机构」。':'要找一家公司，先选查询对象。'}
      const choose = q=>change({query:q,searched:true})
      items.push(switches('名称或登记号',queries,query,choose,q=>q==='溪石'?'搜溪石':q),
        switches('试试不合格的编号',badQueries,searched?query:'未选',choose,q=>q||'空白'))
      if (!searched) return {items,result:'选题给名称或登记号。这里的六位长度只限模拟样例。'}
      const {matches,message} = searchSample(query)
      if (matches.length) items.push(row(...matches.map(f=>action(f.id,f.name+' '+f.id,()=>{
        change({firm:firms.indexOf(f)},'access-report-0')
      }))))
      return {items,result:message}
    }
    const company = firms[firm]
    const phone = !firm && mismatch?'3199':company.phone
    const caller = (firm===0?'':'换一通电话，')+'对方自称来自'+company.name+'。'
    items.push(el('p','bench-formula',caller+'来人报 '+company.id+'，'+company.address+'，电话尾号 '+phone+'。'),
      reportCard(company,field,n=>change({field:n})))
    if (company.active) {
      items.push(switches('来人报的尾号',['3199','3100'],phone,p=>change({mismatch:p==='3199',call:''}),p=>'来人报 '+p))
      if (!mismatch) items.push(switches('独立回拨结果',['否认','确认'],call,c=>change({call:c}),c=>'回拨'+c))
    }
    items.push(action('find','返回查询结果',()=>change({firm:-1,field:0,mismatch:true,call:''},company.id)))
    const result = '查到'+company.name+'。'+verifyFirm(company,company.id,phone,company.address,call)
    return {items,result}
  },s=>s.firm>=0 || s.query==='801009')
}

const priceLabels = {100:'按净值买',110:'多人抢买',120:'抢到 1.20 元',95:'卖方更多'}
const yuan = cents=>money(cents/100)+' 元'

/** @type {import('./story.js').Lab} */
function fund(state,save) {
  const start = {price:100,sold:false,percent:false,basis:'同一时点'}
  return experiment(state,save,start,accessGaps[3],({price,sold,percent,basis},change)=>{
    const value = fundPremium(price,100,basis==='同一时点')
    const items = [navTape(price,value?100:null,sold),
      switches('成交小票',[100,110,120,95],price,p=>change({price:p,sold:false}),p=>priceLabels[p])]
    if (value) {
      items.push(row(action('pct',percent?'收起百分比':'看百分比',()=>change({percent:!percent})),
        action('sell',sold?'回到买入':'明天按净值卖',()=>change({sold:!sold}))),
        action('stale','只有上次公布值',()=>change({basis:'上次公布',sold:false},'净值资料1')))
    } else {
      items.push(switches('净值资料',['同一时点','上次公布','缺失','为零'],basis,b=>change({basis:b},b==='同一时点'?'stale':'')))
      const why = basis==='上次公布'?'只有 12 月 27 日的公布值，与买价不同步。':'当日净值'+basis+'。'
      return {items,result:'模拟 12 月 28 日。'+why+'缺少同一时点的有效净值，不报实时溢价率。'}
    }
    const {difference,rate,profit,returnRate} = value
    const label = difference>0?'多付':difference<0?'少付':''
    const name = difference>0?'溢价（Premium）':'折价'
    const formula = sold?'收益率＝（卖价 − 买价）÷ 买价 × 100%。':
      percent?'差额 ÷ 同时点净值 × 100% ＝ '+money(rate,2,true)+'%。':'买价 − 净值 ＝ '+money(difference/100,2,true)+' 元。'
    const result = sold ? (profit?'每份'+(profit>0?'赚 ':'亏 ')+yuan(Math.abs(profit))+'，相对买价的收益率 '+money(returnRate,2,true)+'%。':'卖价等于买价，收益率 0.00%。') :
      !label?'买一份，你付的与同一时点的净值刚好一样。':'买一份，你比同一时点的净值'+label+' '+yuan(Math.abs(difference))+'，叫'+name+'。'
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
      row(action('convert','按今天折算',()=>change({rate:rates[(rates.indexOf(rate)+1)%rates.length]}),true),
        action('fee',fee?'去掉兑换费':'揭开兑换费',()=>change({fee:!fee}))),
      switches('资产现值',[110,100,0],usd,n=>change({usd:n}),n=>n===100?'美元没赚':n+' 美元'),
      row(action('zero','汇率为零',()=>change({rate:0})),action('missing','汇率缺失',()=>change({rate:null})))]
    if (!value) return {items,result:(rate===0?'汇率为零':'还缺今天的汇率')+'，先不算。点「按今天折算」换一档。'}
    const {profit} = value
    const formula = !usd?'市值为零，不兑换也不收费。':fee?'仅换回时收 2 个本币单位。':'期末本币＝美元市值 × 今天的汇率。'
    const result = '美元资产'+(usd===100?'没变':(usd>100?'增加 ':'减少 ')+Math.abs(usd-100)+' 美元')+'。'+
      (profit?'折回后比起点'+(profit>0?'多':'少')+' '+Math.abs(profit)+' 个本币单位（'+money(profit,0,true)+'）。':'刚好回到起点。')
    return {items,formula,result,movement:profit}
  },s=>s.rate>0)
}

/** @type {import('./story.js').Lab} */
function tax(state,save) {
  const start = {amount:10,person:'本人',field:-1,mail:''}
  return experiment(state,save,start,accessGaps[5],({amount,person,field,mail},change)=>{
    const us = person==='美国人士'
    const outdated = person==='身份变化'
    const error = person==='首次填错'
    const lines = [us?'美国人士本人':'非美国个人，本人享有股息','已核实的付款机构',
      outdated?'身份改变，原声明失实':error?'首次就写错身份':'现有资料相符']
    const items = [taxLetter(amount,field,lines[field],n=>change({field:n})),
      switches('来信情况',['本人','美国人士','身份变化','首次填错'],person,p=>change({person:p,field:['本人','美国人士'].includes(p)?0:2,mail:''})),
      switches('模拟股息',[0,10,50],amount,n=>change({amount:n}),n=>n+' 美元'),
      switches('寄给谁',['索表方','美国税局'],mail,m=>change.answer({mail:m}),m=>m==='索表方'?'已核实的索表方':m)]
    const formula = '金额不能决定身份或税率。声明用来说明身份、收入归属，适用时申请协定待遇。'
    let result = '点开来信，核对收款人和索表人。'
    if (us) result = '美国人士另核纳税人识别号申请及证明表（W-9），先问合资格税务人士。'
    else if (outdated) result = '身份改变使原声明失实。须在变化后 30 天内通知索表方，并提供新表或适用表。'
    else if (error) result = '首次填错，立即找索表方更正，不能等 30 天。'
    else if (mail==='索表方') result = '本人已核对，交给已核实的索表方。签字不代表免税。'
    else if (field>=0) result = lines[field]+'。这位本人符合题设条件，选一个收件人。'
    if (mail==='美国税局') result = '退回重选。看「谁索表」，不要直接寄美国税局。'
    const judgment=mail ? judged(mail==='索表方','找对了收件人。','收件人不对。','寄给谁'+Number(mail==='美国税局')) : undefined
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
