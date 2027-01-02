import {el} from './dom.js'
import {action,adjusters,experiment,judged,switches} from './experiment.js'
import {amount} from './tasks.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {money,whole} from './numbers.js'
import {diariesReady,phaseBars,phaseRun,preset,reconsider,statement,tradeMarks} from './phases-math.js'
import {phaseBalance,phaseChart} from './phases-visuals.js'

/** @typedef {import('./phases-math.js').Action} Action */
/** @typedef {import('./phases-math.js').Entry} Entry */
/** @typedef {import('./experiment.js').Experiment & {diaries?:Record<number,Entry[]>,trials?:Record<number,Entry[]>}} PhaseDiary */
/** @typedef {ReturnType<typeof phaseRun>[number]} Receipt */

export const ledgers=['记录一','记录二','记录三']
export const views=['刚动','还往上走','来回走','在走弱','说不清']
export const conditions=['明天收盘价低于今天的最低价','明天收盘价高于今天的最高价','高过最高价或低过最低价']
const choices=[0,1,2]
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const note=text=>el('p','note',text)

/** 三份课堂原稿只供回看，各日的决定与示范回单对得上。 */
export function exampleDiaries() {
  const judgments=[[0,4,1,2,2,3,3,3],[0,4,3,3,4,3,3,4],[0,4,1,2,2,1,1,1]]
  return Object.fromEntries(judgments.map((days,group)=>{
    const rows=preset(group,group===1?3:0)
    return [group,days.map((view,i)=>({view,condition:i===4?0:2,action:rows[i+1]?.order??'留'}))]
  }))
}

/** @param {Receipt} receipt */
export function receiptLine(receipt) {
  const side=receipt.order==='买'?'买入':'卖出'
  if (receipt.status==='成交') return '第 '+receipt.day+' 天开盘按 '+money(receipt.price)+' 元'+side+' '+whole(receipt.filled)+' 股。'
  if (receipt.status==='未成') return '第 '+receipt.day+' 天收盘还没成交。同一个价格，排在你前面有 300 股，今天只成交了其中的 200 股。'
  if (receipt.status==='不足') return '可用现金不足，买单未成交。'
  if (receipt.status==='无效') return '没有能卖的股票就不能卖，已经买过一份就不能再买。这笔没有成交。'
  return receipt.day===1?'今天是第一天，先看行情。昨天没有下单。':'昨天选了不动。今天没有新成交。'
}

/** @param {Receipt[]} rows @param {Entry|undefined} entry */
export function currentMarks(rows,entry) {
  const marks=tradeMarks(rows)
  const day=rows.at(-1).day
  if (day<8&&entry&&entry.action!=='留') marks.push({day,action:entry.action,filled:false})
  return marks
}

/** @param {PhaseDiary} state @param {()=>void} save @param {import('./tasks.js').Task} gap */
export function diaryLab(state,save,gap) {
  const diaries=state.diaries??={}
  const trials=state.trials??={}
  const initial={group:0,day:1,run:0,seen:1,drafts:/** @type {Record<string,{view:number,condition:number}>} */ ({}),
    issue:'',issueAction:/** @type {Action|''} */ (''),...emptyEntry()}
  return experiment(state,save,initial,gap,(s,change)=>{
    const original=diaries[s.group]??[]
    const reviewing=s.run===1||s.run===2
    const saved=s.run===3?trials[s.group]??[]:original
    const latest=reviewing?s.seen:Math.min(8,saved.length+1)
    const day=Math.min(s.day,latest)
    const current=saved[day-1]
    const bars=phaseBars(s.group,day)
    const rows=reviewing?preset(s.group,s.run===1?0:3).slice(0,day):
      phaseRun(s.group,saved.slice(0,day-1).map(entry=>entry.action))
    const receipt=rows.at(-1)
    const earlier=saved[day-2]
    const checked=earlier&&!reviewing?reconsider(earlier,rows.at(-2).bar,receipt.bar.close):null
    const movements=(patch,focus='')=>change({...emptyEntry(),issue:'',issueAction:'',...patch},focus)
    const currentRun=s.run===0?'首次记录':'试走'
    const items=[phaseChart({bars,day,marks:currentMarks(rows,reviewing?undefined:current)}),
      phaseBalance({shares:receipt.shares,cash:receipt.cash,total:receipt.total})]
    // 下一天开盘以前只知道当前日记，不把它当作已成回单。
    const receiptNote=receiptLine(receipt)
    const reviewNote=checked==null?'':checked?'昨天约好的条件到了，先重看。':'还没到昨天约好的重看条件。'
    const paper=el('div','phase-diary-day')
    paper.append(el('strong','',ledgers[s.group]+' · '+currentRun+' · 第 '+day+' 天'))
    items.push(paper)

    const completed=original.length===8
    const openGroups=choices.filter(group=>group===0||diaries[group-1]?.length===8)
    if (openGroups.length>1&&(s.run!==3||saved.length===8)) items.push(switches('选哪份记录',openGroups,s.group,group=>
      movements({group,day:Math.min(8,(diaries[group]?.length??0)+1),run:0,seen:1}),i=>ledgers[i]))

    if (completed) items.push(switches('看原稿或试走',[0,1,2,3],s.run,run=>movements({
      run,day:run===0?8:run===3?Math.min(8,(trials[s.group]?.length??0)+1):1,seen:1
    }),run=>['看看第一次存的记录','试试先买入再卖出','试试一直拿着现金','自己换种做法再试'][run]))

    const previous=day>1?action('previous','前一天',()=>movements({day:day-1})):null
    const next=day<latest||reviewing&&day<8?action('next','后一天',()=>movements({
      day:day+1,seen:Math.max(s.seen,day+1)
    })):null
    const navigation=[previous,next].filter(Boolean)
    if (navigation.length) items.push(adjusters('逐日翻看',...navigation))

    // 第五天的决定会遇到不同的第六天，必须由本人重选。保留已有草稿和试走。
    if (s.group===2&&s.run===0&&day===1) {
      const canCopy=()=>diaries[0]?.length===8&&!diaries[2]?.length&&!trials[2]?.length&&
        !Object.keys(state.sample?.drafts??s.drafts).some(key=>key.startsWith('2/'))
      if (canCopy()) items.push(action('copy-prefix','前四天和记录一做同样的决定，从第 5 天自己选',()=>{
        if (!canCopy()) return
        diaries[2]=diaries[0].slice(0,4).map(entry=>({...entry}))
        movements({day:5},'今天怎么判断0')
      }))
    }
    if (reviewing) return {items,formula:receiptNote,
      result:day===8?'这次试完了。手里还有 '+whole(receipt.shares)+' 股，合计 '+yuan(receipt.total)+'。原稿仍在。':
        '试走只看到第 '+day+' 天。'+(s.run===2?'选择留现金。':'这次先买，没买到就再下单。第 5 天决定卖出。')}
    if (current) {
      paper.append(note(statement(current,receipt.bar)))
      if (completed&&s.run===0&&day<8) items.push(action('fork','保留原来的决定，从这一天重新试',()=>{
        trials[s.group]=original.slice(0,day-1)
        movements({run:3,day})
      }))
      const order=day===8?'后面没有下一天的价格，只保存你最后写的那句话。':
        current.action==='买'?'决定明天买 100 股。':current.action==='卖'?'决定明天全部卖掉。':'决定明天拿着不动。'
      if (day===8&&s.run===0) {
        const left=choices.reduce((sum,i)=>sum+8-(diaries[i]?.length??0),0)
        const nextGroup=choices.find(i=>(diaries[i]?.length??0)<8)
        const next=nextGroup==null?'三份记录各写了八天，一共 24 天。现在可以去下一节对照着看了。':
          '还剩 '+left+' 天要写。点“'+ledgers[nextGroup]+'”接着写。'+
          (s.group===0?'最后会比较记录一和记录三。两份记录前五天的行情相同。记录三还没开始时，可以把记录一前四天做的决定填过来。':'')
        return {items,formula:receiptNote+reviewNote,result:ledgers[s.group]+'已经写完并保存了。再试时会保留你第一次写的话。'+next}
      }
      return {items,formula:receiptNote,result:order+reviewNote}
    }

    /** @type {import('./experiment.js').Judgment|undefined} */
    let availability
    if (day===2&&s.run===0) {
      const copy=labEntry(state,save,s,change,'available',[
        amount('今天可卖几股？','股',receipt.available,'当天刚买的股不能当天卖。','先去掉今天才买的股票，剩下的才是今天能卖的股数。')
      ],'核对可卖股数')
      if (!copy.ok) {
        items.push(copy.form)
        return {items,judgment:copy.judgment,formula:receiptNote,
          result:copy.message||reviewNote||'先看今天买进了多少股，再填今天能卖多少股。'}
      }
      availability=copy.judgment
    }
    const key=s.group+'/'+s.run+'/'+day
    const draft=s.drafts[key]??{view:-1,condition:-1}
    const amend=patch=>change({drafts:{...s.drafts,[key]:{...draft,...patch}},issue:'',issueAction:''})
    items.push(switches('今天怎么判断',[0,1,2,3,4],draft.view,view=>amend({view}),i=>views[i]))
    if (draft.view>=0) items.push(switches('明天何时重看',choices,draft.condition,condition=>amend({condition}),i=>conditions[i]))
    const lines=draft.view>=0&&draft.condition>=0?statement({...draft,action:'留'},receipt.bar):''
    if (lines) paper.append(note(lines))
    if (lines) {
      /** @param {Action} action */
      const choose=action=>{
        if (action==='买'&&receipt.shares||action==='卖'&&!receipt.shares) {
          const issue=action==='买'?'你手里已经有一份了，这次不能再买。选「拿着不动」或「全部卖掉」。':'手里还没有股票，不能卖。可以选「买 100 股」或「拿着不动」。'
          return change.answer({issue,issueAction:action},'明天做什么'+(action==='买'?0:2))
        }
        const next=saved.concat({...draft,action})
        if (s.run===3) trials[s.group]=next
        else diaries[s.group]=next
        movements({day:Math.min(8,day+1)},day<8?'今天怎么判断0':'')
      }
      if (day===8) items.push(action('save-end','保存最后一句',()=>choose('留'),true))
      else items.push(switches('明天做什么',/** @type {Action[]} */ (['买','留','卖']),null,choose,
        v=>v==='买'?'买 100 股':v==='卖'?'全部卖掉':'拿着不动'))
    }
    if (receipt.shares&&!receipt.available&&day<8&&s.run===0) items.push(action('sell-now','现在卖',()=>change.answer({
      issue:'你今天刚买，今天还不能卖。可以选「全部卖掉」，记下明天开盘卖出的决定。',issueAction:''
    },'sell-now')))
    const judgment=s.issue?judged(false,'',s.issue,s.issueAction?'明天做什么'+(s.issueAction==='买'?0:2):'sell-now'):availability
    return {items,judgment,formula:receiptNote,result:reviewNote+(day===8?'后面没有下一天的行情了。点「保存最后一句」就好。':
      draft.view<0?'先选今天的判断。':draft.condition<0?'再选一下，明天收盘时遇到什么情况要重新判断。':day===1?'第一天示范到这里，给明天选一个动作。':'写清楚了，再选明早做什么。')}
  },()=>diariesReady(diaries))
}
