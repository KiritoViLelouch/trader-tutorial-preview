import {el} from './dom.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {entryGaps} from './entry.js'
import {accountLines,codeTicket,assetDays,eligibilityWindows} from './entry-visuals.js'
import {initialAccount,paperwork,records,destinations,readTicket,ticketHint,rounds,needMore,dailyMean,applicantDays,spreadLastDay,
  minimum,targets,mainBoard,eligibility,monthsNeeded} from './entry-math.js'
import {whole} from './numbers.js'

const note = text=>el('p','note',text)
const topics = ['钱','名下的股票','可以参与什么']

/** @type {import('./story.js').Lab} */
function lookUp(state,save) {
  const start = {file:0,topic:0,opened:false}
  return experiment(state,save,start,entryGaps[1],({file,topic,opened},change)=>{
    const {done,missing,receipt} = paperwork(file,opened)
    /** @type {HTMLElement[]} */
    const items = [
      switches('你想查什么？',topics,topics[topic],name=>change({topic:topics.indexOf(name)})),
      switches('换一份开户记录',[0,1,2],file,index=>change({file:index}),index=>records[index].title)
    ]
    if (topic===2) {
      const permission = el('div','entry-receipt')
      permission.append(el('strong','','创业板权限'),el('span','',receipt))
      const available = missing ? '手续还没办齐。点「钱」或「名下的股票」，看看差哪一步。' : opened ? '沪深主板和创业板的股票都可以买。' : '可以买沪深主板的股票，创业板的还不能买。'
      items.push(permission, note(available))
      if (!missing) {
        items.push(switches('换个结果，看看能买什么',[false,true],opened,value=>change({opened:value}),v=>v?'已开通':'还没开通'))
      } else items.push(note('点「协议也生效」，再查创业板开通了没有。'))
    } else {
      items.push(accountLines(done,topic===0?1:0),
        note('这里已经在上海市场选定一家券商办理交易，这叫指定交易。普通投资者新开上海的 A 股账户，第一次申购或买卖主板股票前，还要签《主板投资风险揭示书》。'))
    }
    const formula = topic===0 ? '资金账户里有 '+whole(initialAccount.cash)+' 元，还没下单。'
      : topic===1 ? '名下的股票记在证券账户里。'+(done[0]?'现在一股也没有。':'这个账户还没办。')
      : '开没开通创业板，要另外看。三样手续办齐了，也不等于已经开通。'
    const result = (missing ? '开户手续还差 '+missing+' 项。' : '三样手续都办好了。')+
      (topic!==2 ? '点「可以参与什么」，看看能买哪些股票。' :
        missing ? '还查不到创业板的开通记录。' :
        opened ? '创业板也已开通，可以买了。' : '创业板还没开通，暂时不能买。')
    return {items,formula,result}
  },s=>s.topic===2)
}

const cover = code=>code+(code.length===4?'乙丙':'甲乙丙')

/** 一次只查一张票。点错不翻页，回退和重读从同一格继续。 */
function ticketChoices(choose) {
  const grid = el('div','entry-choices')
  grid.setAttribute('role','group')
  grid.setAttribute('aria-label','选出这只股票所属的板块')
  destinations.forEach((name,i)=>grid.append(action('place'+i,name,()=>choose(name))))
  return grid
}

/** @type {import('./story.js').Lab} */
function sortCodes(state,save) {
  const start = {round:0,index:0,fourth:false,inspected:false,pick:'',bad:''}
  return experiment(state,save,start,entryGaps[2],(s,change)=>{
    const {round,index,inspected,fourth,pick,bad} = s
    const cards = rounds[round]
    const prefix = fourth?'0012':cards[index]
    const ticket = readTicket(cover(prefix))
    const correct = ticket.group===pick
    const next = index+1
    const final = next===cards.length
    const counter = '第 '+(round+1)+' 轮 · '+next+' / '+cards.length
    /** @type {HTMLElement[]} */
    const items = [note(counter+' · 这里的沪指上海，深指深圳。只看这几张示例票。'),
      codeTicket(prefix,inspected||!!pick,()=>change({inspected:true,bad:''}))]
    let result = '点一下前三格，看看这只股票的代码怎么开头。'
    if (inspected || round || fourth) {
      items.push(ticketChoices(name=>change.answer({pick:name,bad:''})))
      result = '看代码开头，这张票该放在哪一组？'
    }
    if (inspected && round===0 && !pick) {
      result = ticket.group===needMore ? '001 是深圳主板常见的开头。这张票要多核对一位，先选「还要查」。'
        : '这一轮先跟着提示选。开头 '+prefix+' 对应'+ticket.group+'。'
    }
    if (pick && !correct) result = '再看亮起的数字。'+ticketHint(prefix,pick)
    if (correct && !bad) {
      result = pick===needMore ? '开头是 001。深交所把 001200 到 001999 这段号码分给主板 A 股。第四位是 2 到 9 才在这段里。点「揭开第四位」，核对后再选板块。'
        : '这张票的代码以 '+prefix+' 开头，这里要选'+ticket.group+'。'
      if (prefix==='001') {
        items.push(action('reveal-fourth','揭开第四位',()=>change({fourth:true,inspected:true,pick:'',bad:''},'place0'),true))
      } else if (!final) {
        items.push(action('next-code','下一张',()=>change({...start,round,index:next},'inspect'),true))
      } else {
        items.push(action('next-round',round?'再分一轮':'打乱顺序再分一次',()=>change({...start,round:1},'inspect'),true))
      }
    }
    if (round===0 && index===0) {
      items.push(row(...['600甲乙','60A甲乙丙'].map((text,i)=>
        action('typo'+i,'抄成 '+text,()=>change({bad:text})))))
    }
    if (bad && !readTicket(bad)) {
      result = '「'+bad+'」'+(bad.length===5?'少了一位':'把数字抄成了字母')+'。点前三格看原来的代码，再选板块。'
    }
    const judgment=pick && !bad ? judged(correct,'这组放对了。','板块选错了。') : undefined
    return {items,result,judgment}
  },s=>s.pick===readTicket(cover(s.fourth?'0012':rounds[s.round][s.index])).group)
}

const lasts = [9,10,29]

/** @type {import('./story.js').Lab} */
function averageAssets(state,save) {
  const start = {last:10,borrowed:false,uniform:false,missing:false,even:false,distributed:0}
  return experiment(state,save,start,entryGaps[3],(s,change)=>{
    const {last,borrowed,uniform,missing,even,distributed=0} = s
    const values = applicantDays(last,borrowed,uniform,missing)
    const mean = dailyMean(values)
    const shown = spreadLastDay(values,distributed)
    const choose = n=>change({...start,last:n})
    const cycle = ()=>choose(lasts[(lasts.indexOf(last)+1)%lasts.length])
    const view = uniform?'每天一样':missing?'只有 19 天':'换最后一天'
    /** @type {HTMLElement[]} */
    const items = [assetDays(shown,even,cycle,mean,distributed>0),
      switches('最后一天有多少钱？',lasts,(uniform||missing)?null:last,choose,n=>n+' 万元'),
      switches('换一组记录',['换最后一天','每天一样','只有 19 天'],view,mode=>
        change({...start,last,uniform:mode==='每天一样',missing:mode==='只有 19 天'}))]
    if (mean===null) return {items,result:'还差一天的记录，先补齐再算。不能补零，也不能改成除以 19。'}
    if (!uniform && last===29) {
      const loan = action('loan','最后一天有 1 万元是向券商借来的钱',()=>change({borrowed:!borrowed,distributed:0}))
      loan.setAttribute('aria-pressed',String(borrowed))
      items.push(loan)
    }
    if (!uniform && values[19]>values[0] && !even) {
      items.push(distributed===19
        ? action('distribute','收回分出去的钱',()=>change({distributed:0}))
        : action('distribute',distributed?'再分给前面一天':'把最后一天的钱分给前面一天',
          ()=>change({distributed:distributed+1})))
    }
    items.push(action('spread',even?'看每天原来有多少钱':'把钱平均分到 20 天',()=>change({even:!even,distributed:0}),true))
    const formula = (uniform?'20 × 10':'（19 × 9 ＋ '+values[19]+'）')+' ÷ 20 ＝ '+mean+' 万元'
    const gap = eligibility('创业板',mean,0).assetGap
    const result = '这 20 个交易日平均每天有 '+mean+' 万元，'+
      (gap?'还差 '+gap+' 万元才到':'达到')+'创业板要求的 '+minimum.创业板+' 万元。'
    if (borrowed) {
      const deduction = el('p','entry-deduct')
      deduction.append('从 29 万元里扣掉 ',el('del','','借入的 1 万元'),'，只算 28 万元。')
      items.push(deduction)
    }
    return {items,formula,result}
  },s=>!s.missing)
}

/** @type {import('./story.js').Lab} */
function compareEntry(state,save) {
  const start = {target:'科创板',assets:50,months:23,receipt:false}
  return experiment(state,save,start,entryGaps[4],({target,assets,months,receipt},change)=>{
    /** @type {HTMLElement[]} */
    const items = [note(target===mainBoard ? '要比较甲和乙，先换到创业板。' : '要试乙的条件，先点「10 万元」和「24 个月」，再换板块。甲的条件是 50 万元和 23 个月。'),
      switches('想买哪个板块的股票？',targets,target,name=>change({target:name,receipt:false}))]
    const check = eligibility(target,assets,months)
    if (target===mainBoard) {
      items.push(note('先核实名账户、协议和办理记录。普通投资者新开沪市 A 股账户，首次申购或交易主板股票前必须签《主板投资风险揭示书》。深市按券商提示核对。券商也要评估是否适合你，这叫适当性核查。'))
      return {items,result:'买沪深主板的股票，不用过其他板块的资产和经验这两关。还要核对开户和交易手续。'}
    }
    const {required,assetGap,timeGap,met} = check
    items.push(eligibilityWindows(assets,months,required,monthsNeeded,assetGap,timeGap),
      switches('前 20 个交易日，平均每天有多少钱？',[0,10,49,50],assets,n=>change({assets:n,receipt:false}),n=>n+' 万元'),
      switches('你买卖证券有多久了？',[0,23,24],months,n=>change({months:n,receipt:false}),n=>n+' 个月'),
      action('receipt',receipt?'收起申请结果':'查看券商的答复',()=>change({receipt:!receipt})))
    const formula = receipt?'券商还没确认，这个板块还没开通。':met?'钱和经验都够了。还得提出申请，等券商确认。':'钱和交易经验，哪一样都不能少。'
    const result = target+'，资产'+(assetGap?'差 '+assetGap+' 万元':'够')+
      '，交易经验'+(timeGap?'差 '+timeGap+' 个月':'够')+'。'
    return {items,formula,result}
  })
}

/** @type {Record<number,import('./story.js').Lab>} */
export const entryLab = {1:lookUp,2:sortCodes,3:averageAssets,4:compareEntry}
