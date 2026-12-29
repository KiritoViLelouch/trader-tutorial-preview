import {amount} from './tasks.js'
import {aSwapCase} from './graduation-math.js'
import {graduationReceipt} from './graduation-visuals.js'
import {money} from './numbers.js'

const help=(part,label)=>({id:'A34',part,label})
const yuan=n=>money(n)+' 元'
const actions=[['先留钱','买原股'],['先不卖','报卖原股'],['不再买','买另一家']]
const reasons=[
  [['下月有支出','资料还不够'],['愿意承担这笔损失','先按原定手数试一次']],
  [['没等到退出条件','先看下一张回单'],['到了计划换股的日子','先核对自己能卖多少']],
  [['留下余款','还没等到条件'],['到了另买的时点','试试余款够不够']]
]

/** 每次选择后都先签理由，签完再揭下一张回单。
 * @type {import('./story-end.js').StoryModel} */
export const graduationStory={
  title:'想换一家，钱到了没有？',steps:6,chooseAtStart:true,variants:['甲组','乙组'],
  frame(group,path) {
    const [buy,,sell,,another]=path
    const {first,exit,entry,initial,after,original,other,value,account}=aSwapCase(group,buy,sell,another)
    const log=path.map((v,i)=>i%2?reasons[(i-1)/2][path[i-1]][v]+'。':actions[i/2][v]+'。')
    const sold=exit?.filled
    const exitText=!sell?'没有报卖。':!buy?'没有原股可卖，拒单。':sold?'卖成，到手 '+yuan(exit.net)+'。':'跌停价没有买家，报卖没成。'
    const entryText=!another?'没有另买。':entry.filled?'买到另一家 100 股。':'差 '+yuan(entry.short)+'，没买成。'
    const cash=path.length<2?2000:path.length<4?initial:path.length<6?after:account.cash
    const figure=()=>graduationReceipt({title:'试算 · 这一步的回单',fields:[
      {label:'现金',value:yuan(cash)},
      {label:'原股',value:(path.length<2?0:path.length<4?buy*100:account.held[0])+' 股'},
      ...(path.length>=6?[{label:'另股',value:account.held[1]+' 股'}]:[])
    ]})
    if(path.length%2) {
      const n=(path.length-1)/2,op=path.at(-1)
      return {log,story:'这一笔准备'+actions[n][op]+'。签好再看结果。',figure,
        prompt:'用哪句说明当时的理由？',choices:reasons[n][op]}
    }
    if(!path.length) return {log,story:'另给 2,000 元，起初没有股票。首日原股每股 10 元，一手 100 股，买入费 5.01 元。',
      prompt:'钱先留着，还是买一手？',figure,choices:actions[0],highlight:'每次签一句理由。两组都要核对。'}
    if(path.length===2) return {log,story:(first?'买入付了 '+yuan(first.net)+'。':'首日留着现金。')+
      '第二天原股报 '+yuan(original)+'。'+(group?'有人愿意买。':'封在跌停价，没有买家。'),
      prompt:'要报卖 100 股原股吗？',figure,choices:actions[1]}
    if(path.length===4) return {log,story:exitText+'另一家报 10 元一股，买一手要付 1,005.01 元。',
      prompt:'按回单上的现金决定，还要另买一手吗？',figure,choices:actions[2]}
    const summary='现金 '+yuan(account.cash)+'，原股 '+account.held[0]+' 股，另股 '+account.held[1]+' 股，净值 '+yuan(value)+'。'
    return {log,story:exitText+entryText+'原股收 '+yuan(original)+'，另股收 '+yuan(other)+'。',figure,choices:[],
      prompt:'只用实际成交的股数和到账的钱核对。',
      checks:[
        amount('报卖原股，净到账多少？','元',exit?.net??0,'没报或未成填 0。成交时股款减佣金 5 元、过户费 0.01 元、股款的 0.05% 印花税。填到分。',
          sold?'1,100 − 5 − 0.01 − 0.55 ＝ 1,094.44 元。':'原股没有卖出成交，到账为零。'),
        amount('还剩多少原股？','股',account.held[0],'首日买成的数量减去次日卖成的数量。','只扣成交的那一张。'+exitText),
        amount('现在总净值是多少？','元',value,'现金＋原股数量×原股收价＋另股数量×另股收价。填到分。',summary)
      ],help:[help(2,'回看到账'),help(2,'回看持有'),help(5,'回看净值')],findings:[summary],
      passedText:'已核对这组。两组都核对后，再查个人十天账和自查单。'}
  }
}
