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
      switches('查哪一行',topics,topics[topic],name=>change({topic:topics.indexOf(name)})),
      switches('申请记录',[0,1,2],file,index=>change({file:index}),index=>records[index].title)
    ]
    if (topic===2) {
      const permission = el('div','entry-receipt')
      permission.append(el('strong','','创业板权限'),el('span','',receipt))
      const available = missing ? '基本手续未齐，先核对记录。' : opened ? '可参与沪深主板和已开通的创业板。' : '可参与沪深主板，创业板还不能买。'
      items.push(permission, note(available))
      if (!missing) {
        items.push(switches('换一张券商回执',[false,true],opened,value=>change({opened:value}),v=>v?'已开':'未开'))
      } else items.push(note('还没找到这项权限的办理记录。把三项手续办齐，再查一次。'))
    } else {
      items.push(accountLines(done,topic===0?1:0),
        note('本例已在沪市选定一家券商办理交易，这叫指定交易。新开沪市 A 股账户的普通投资者首次申购或交易主板股票前，还要签《主板投资风险揭示书》。'))
    }
    const formula = topic===0 ? '资金账户记交易用的钱。现金 '+whole(initialAccount.cash)+' 元，暂无委托。'
      : topic===1 ? '证券账户记名下的股票等证券。'+(done[0]?'现有 0 股。':'这份记录还没办。')
      : '权限另记一页。换回执不会改变手续的缺数。'
    const result = '三项基本手续还差 '+missing+' 项。'+
      (topic===2 ? '你查的这项权限'+receipt+'。' : '再翻到「可以参与什么」看权限。')
    return {items,formula,result}
  },s=>s.topic===2)
}

const cover = code=>code+(code.length===4?'乙丙':'甲乙丙')

/** 一次只查一张票。点错不翻页，回退和重读从同一格继续。 */
function ticketChoices(choose) {
  const grid = el('div','entry-choices')
  grid.setAttribute('role','group')
  grid.setAttribute('aria-label','把票放在哪一组')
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
    const items = [note(counter+' · 只看示例，沪、深分别指上海、深圳。'),
      codeTicket(prefix,inspected||!!pick,()=>change({inspected:true,bad:''}))]
    let result = '点前三格，对照开头的数字。'
    if (inspected || round || fourth) {
      items.push(ticketChoices(name=>change.answer({pick:name,bad:''})))
      result = '这张票该放在哪一组？'
    }
    if (inspected && round===0 && !pick) {
      result = ticket.group===needMore ? '第四位还没露出来。先选「还要查」。'
        : '这一轮照着放。开头 '+prefix+' 对应'+ticket.group+'。'
    }
    if (pick && !correct) result = '再看亮起的数字。'+ticketHint(prefix,pick)
    if (correct && !bad) {
      result = pick===needMore ? '只看这几位还分不清，先对原始代码和证券类别。'
        : '你手里这张票的开头是 '+prefix+'，在本题对应'+ticket.group+'。'
      if (prefix==='001') {
        items.push(action('reveal-fourth','揭开第四位',()=>change({fourth:true,inspected:true,pick:'',bad:''},'place0'),true))
      } else if (!final) {
        items.push(action('next-code','下一张',()=>change({...start,round,index:next},'inspect'),true))
      } else {
        items.push(action('next-round',round?'再分一轮':'打乱再放',()=>change({...start,round:1},'inspect'),true))
      }
    }
    if (round===0 && index===0) {
      items.push(row(...['600甲乙','60A甲乙丙'].map((text,i)=>
        action('typo'+i,'抄成 '+text,()=>change({bad:text})))))
    }
    if (bad && !readTicket(bad)) {
      result = '「'+bad+'」'+(bad.length===5?'少了一位':'把数字抄成了字母')+'，请先补齐原编号，不猜是哪一组。'
    }
    const judgment=pick && !bad ? judged(correct,'这组放对了。','这组还对不上。') : undefined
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
      switches('最后一天，单位万元',lasts,(uniform||missing)?null:last,choose,n=>n+' 万元'),
      switches('日期记录',['换最后一天','每天一样','只有 19 天'],view,mode=>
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
    items.push(action('spread',even?'看每天实录':'摊到每一天',()=>change({even:!even,distributed:0}),true))
    const formula = (uniform?'20 × 10':'（19 × 9 ＋ '+values[19]+'）')+' ÷ 20 ＝ '+mean+' 万元'
    const gap = eligibility('创业板',mean,0).assetGap
    const result = '这 20 个交易日平均每天有 '+mean+' 万元可计入，'+
      (gap?'还差 '+gap+' 万元才到':'达到')+'本例的 '+minimum.创业板+' 万元。'
    if (borrowed) {
      const deduction = el('p','entry-deduct')
      deduction.append('29 万元里划掉 ',el('del','','借入的 1 万元'),'，可计 28 万元。')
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
    const items = [switches('申请对象',targets,target,name=>change({target:name,receipt:false}))]
    const check = eligibility(target,assets,months)
    if (target===mainBoard) {
      items.push(note('先核实名账户、协议和办理记录。普通投资者新开沪市 A 股账户，首次申购或交易主板股票前必须签《主板投资风险揭示书》。深市按券商提示核对。券商也要评估是否适合你，这叫适当性核查。'))
      return {items,result:'普通主板这一步不套用其他板块的两项专门门槛，还要核对开户和交易手续。'}
    }
    const {required,assetGap,timeGap,met} = check
    items.push(eligibilityWindows(assets,months,required,monthsNeeded,assetGap,timeGap),
      switches('前 20 个交易日日均资产',[0,10,49,50],assets,n=>change({assets:n,receipt:false}),n=>n+' 万元'),
      switches('已经参与证券交易',[0,23,24],months,n=>change({months:n,receipt:false}),n=>n+' 个月'),
      action('receipt',receipt?'收起申请回执':'查申请回执',()=>change({receipt:!receipt})))
    const formula = receipt?'券商尚未确认开通。新开权限 0 项。':met?'符合这两项。还要申请，等券商核验。':'两项要分别达到。'
    const result = target+'，资产'+(assetGap?'差 '+assetGap+' 万元':'够')+
      '，交易经验'+(timeGap?'差 '+timeGap+' 个月':'够')+'。'
    return {items,formula,result}
  })
}

/** @type {Record<number,import('./story.js').Lab>} */
export const entryLab = {1:lookUp,2:sortCodes,3:averageAssets,4:compareEntry}
