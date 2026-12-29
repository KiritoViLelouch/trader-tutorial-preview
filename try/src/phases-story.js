import {choice,amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {phaseStoryRows,tradeMarks} from './phases-math.js'
import {phaseChart} from './phases-visuals.js'

const help=(part,label)=>({id:'A24',part,label})
const holdings=day=>'现金 '+whole(day.cash)+' 元，持股 '+day.shares+' 股。'
const sale=day=>day.status==='未成'?'前面有 300 股，只成交 200 股，没轮到你。':
  day.status==='无效'?'已空仓，无股可卖，不再扣费。':day.order==='留'?'没报卖。':
  '按 '+money(day.price)+' 元卖出 100 股，扣 5 元。'

/** @param {import('./phases-math.js').Daily[]} rows */
function figure(rows) {
  const day=rows.at(-1).day
  // 开局就选了买入日，不能把“等一天”画成看到第一天收盘才决定。
  const marks=tradeMarks(rows).filter(m=>m.action==='卖'||m.filled)
  const ranges=day===4?[{from:1,to:1,label:'走出'},{from:2,to:2,label:'回落'},
    {from:3,to:4,label:rows[2].bar.close<20?'转弱':'重新走高'}]:undefined
  return ()=>phaseChart({bars:rows.map(r=>r.bar),day,marks,ranges,selected:day})
}

/** @type {import('./story-end.js').StoryModel} */
export const phasesStory={
  title:'把两个空心点对到成交那天',steps:3,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const log=[]
    const [wait,stay,retry]=path
    if(!path.length) return {log,story:'试算 · '+(group?'乙组':'甲组')+'。只知道前收 20 元。现金 3,000 元，每次 100 股，每笔成交扣 5 元。',
      prompt:'现在选好开盘买的日子，买进当天不能卖。',choices:['第 1 天开盘买','等到第 2 天开盘买'],
      highlight:'两组各核一次，再看一次排不到和一次空仓报卖。最后要有第 3 节的三份原稿。'}
    const rows=phaseStoryRows(group,path)
    const [,two,three,four]=rows
    const bought=rows[wait]
    log.push('第 '+bought.day+' 天开盘按 '+money(bought.price)+' 元买 100 股，扣 5 元。')
    if (path.length===1) return {log,story:log[0]+holdings(two)+'第 2 天最低 20 元，收盘 20 元。今天能卖 '+two.available+' 股。',
      figure:figure(rows),work:[amount('写下条件。明天收盘低于几元就重看？','元',20,'用今天最低价，填到分。','今天最低 20 元，明天收得更低才提醒，正好 20 元不算。')],
      checkWork:true,prompt:'提醒只用来复查。另记明天的动作。',choices:['明早离场','继续拿']}
    log.push('第 2 天晚上决定'+(stay?'继续拿。':'离场。')+'第 3 天'+sale(three))
    const notice=three.bar.close<20?'低于 20 元，提醒重看。':'没有低于 20 元。'
    const receipt='第 3 天'+sale(three)+'收盘 '+money(three.bar.close)+' 元，'+notice
    if (path.length===2) return {log,story:receipt+holdings(three),
      figure:figure(rows),prompt:'这是最后一次决定。即使已经空仓，也能试着再报卖。',choices:['明早卖清','留到收盘估值']}
    log.push('第 3 天晚上决定'+(retry?'留到收盘估值。':'卖清。')+'第 4 天'+sale(four))
    const sold=rows.find(r=>r.order==='卖'&&r.status==='成交')
    const when=sold?'第 '+sold.day+' 天卖清。':'还持有 100 股，按收盘价估值。'
    return {log,story:'第 4 天'+sale(four)+holdings(four)+'收盘 '+money(four.bar.close)+' 元。',
      figure:figure(rows),prompt:'空心点记卖出决定，实心点记成交。每笔成交扣 5 元。',
      choices:[],checks:[
        choice('实际卖出日是哪天？',['第 3 天','第 4 天','还持有'],sold?sold.day-3:2,when),
        amount('第 4 天总值多少？','元',four.total,'现金 ＋ 持股 × 收盘价。费用已扣，填整数。',holdings(four)+'合计 '+whole(four.total)+' 元。'),
        choice('哪项的决定与成交跨了两段？',['第 2 天决定，次日卖成','第 3 天决定，次日卖成','第 2 天决定，次日没有卖成'],0,
          '第 2 天回落。第 3 天已是另一段，真能在这天卖成才算跨段。没卖成不补实心点。')],
      findings:[when+'共扣 '+four.fees+' 元。','未成交不扣费，也不自动重报。'],
      help:[help(3,'回看成交'),help(5,'回看对账'),help(4,'回看分段')],
      passedText:'两组都要尝试。甲组排不到，乙组空仓后再试卖。'}
  }
}
