import {choice,amount} from './tasks.js'
import {money} from './numbers.js'
import {compareCloses} from './candle-math.js'
import {threeDayMean,ticketNet} from './lines-math.js'
import {levelChart} from './level-chart.js'

const pictures = [
  {name:'甲',previous:12,bar:{open:9,low:8,high:13,close:11},volume:60,yesterday:80,nextOpen:11,up:14,down:10},
  {name:'乙',previous:8,bar:{open:11,low:7,high:12,close:9},volume:40,yesterday:20,nextOpen:9,up:10,down:6}
]
const tests = ['比昨收高','比三日均价高']
const moves = ['开盘后走高','开盘后走低']
const verdicts = ['成立','不成立']
const sign = n=>money(n,0,true)+' 元'

/** 决定是否模拟成交时只看选定的条件，不能让读者事后的判断改写成交记录。 */
export function settlePicture(index,earlier,test,move) {
  const picture = pictures[index]
  const {previous,bar,nextOpen,up,down,volume,yesterday} = picture
  const mean = threeDayMean([earlier,previous,bar.close],3)
  const base = test===0 ? previous : mean
  const qualifies = bar.close>base
  const nextClose = move===0 ? up : down
  const hypothetical = ticketNet(nextOpen,nextClose,2)
  return {mean,base,qualifies,nextClose,hypothetical,
    paid:qualifies?2:0,net:qualifies?hypothetical:null,
    day:compareCloses(bar,previous),volumeChange:volume-yesterday}
}

/** @type {import('./story-end.js').StoryModel} */
export const linesStory = {
  title:'替一张截图补上左边和右边',
  steps:4,variants:['甲的截图','乙的截图'],
  frame(index,path) {
    const {name,previous,bar,volume,yesterday,nextOpen} = pictures[index]
    const {open,low,high,close} = bar
    const log = []
    const story = name+'昨收 '+previous+' 元。今开 '+open+'，最低 '+low+'，最高 '+high+'，收 '+close+' 元，成交 '+volume+' 股。'
    if (!path.length) return {story,prompt:'截图左边少了一天。找到了哪张原始小票？',
      choices:['前天收 7 元','前天收 13 元'],log}
    const earlier = path[0]===0?7:13
    log.push('前天收 '+earlier+' 元。昨收仍是 '+previous+' 元。')
    const history = name+'连续三天收 '+[earlier,previous,close].join('、')+' 元。'
    if (path.length===1) return {story:history+'今天开 '+open+' 元。',prompt:'先检验哪一句？',choices:tests,log}
    const test = path[1]
    const {mean,base,qualifies,nextClose,net,day,paid,hypothetical,volumeChange} = settlePicture(index,earlier,test,path[3])
    const reference = test===0?'昨收':'三日均价'
    const figure = ()=>levelChart(bar,base,reference)
    log.push('选「'+tests[test]+'」，从'+reference+' '+base+' 元量起。')
    if (path.length===2) return {story:history+'相等不算高。',figure,
      prompt:'今天收盘'+tests[test]+'，这句话成立吗？',choices:verdicts,log}
    const correct = (path[2]===0)===qualifies
    const judgment = close+' 元'+(qualifies?'高于':close===base?'等于':'低于')+reference+' '+base+' 元，条件'+
      verdicts[Number(!qualifies)]+'。'
    log.push('你选了「'+verdicts[path[2]]+'」。'+judgment)
    if (path.length===3) return {story:(correct?'判断一致。':'再看比较起点。')+judgment+
      '模拟中允许当天买卖。明天按开盘价买、收盘价卖，来回共付 2 元。',figure,
      related:{id:'compare',part:1,label:'对照两地当天能否卖出'},
      prompt:'假如只在刚才那句成立时，明早才买一股，接下来会怎样？',choices:moves,log}
    const calculation = nextClose+' − '+nextOpen+' − 2 ＝ '+sign(hypothetical)
    const outcome = qualifies ? '按条件交易，'+calculation+'。'
      : '条件不成立，不交易，费用 '+paid+' 元。若交易才是 '+calculation+'。'
    log.push(moves[path[3]]+'，明天开盘 '+nextOpen+' 元，收 '+nextClose+' 元。'+outcome)
    const movement = day.kind+'，日'+(day.change>0?'涨':'跌')+' '+Math.abs(day.change)+' 元'
    const amountChange = volumeChange>0 ? '多 20 股' : '少 20 股'
    const scene = {story:history+'今开 '+open+' 元。成交量昨天 '+yesterday+' 股，今天 '+volume+' 股。',
      figure,prompt:outcome,choices:[],log}
    if (!correct) return {...scene,highlight:judgment+'请回到上一步，再退一步，改判这句话。'}
    return {...scene,
      checks:[
        amount('三日均价','元',mean,'三个收盘价相加除以 3，填整数。',
          '（'+earlier+' ＋ '+previous+' ＋ '+close+'）÷ 3 ＝ '+mean+' 元。不要把今天的开盘价放进来。'),
        choice('今天的线形和日涨跌怎样写？',['阳线，日跌 1 元','阴线，日涨 1 元','日涨跌要等前天的票才能算'],index,
          '开 '+open+' 元，收 '+close+' 元，和昨收 '+previous+' 元比，是'+movement+'。补前天的价不改变日涨跌。'),
        choice('今天的量和昨天比怎样？',['多 20 股','少 20 股','一样多'],Number(volumeChange<0),
          '用今天 '+volume+' 股减去昨天 '+yesterday+' 股，今天'+amountChange+'。'),
        choice('这张截图能证明下一笔能赚吗？',['能，条件成立就能赚','不能，后续和费用都会影响结果'],1,
          '同一张截图可以接上两种走法。实际能否成交、买卖价和费用都要查。')
      ],
      readings:{count:1,hint:'把前天、昨天、今天的收盘价相加除以 3，填整数。'},
      help:[
        {id:'F15',part:1,label:'回看三日框'}, {id:'F14',part:3,label:'回看两个起点'},
        {id:'F14',part:4,label:'回看成交量'}, {id:'F15',part:4,label:'回看三张小票'}
      ],
      passedText:movement+'，三日均价 '+mean+' 元，今天成交'+amountChange+'。'+
        (net==null?'这次没有交易。':'本次净盈亏 '+sign(net)+'。')+'看对比较起点，仍不能保证下一笔能赚。'
    }
  }
}
