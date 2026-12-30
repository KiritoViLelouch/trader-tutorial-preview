import {fiveMonths,stockBudget} from './cash-math.js'
import {format} from './story.js'
import {profitStory} from './foundation-stories.js'

/** @typedef {import('./story-end.js').StoryFrame} Frame */
/** @typedef {import('./story-end.js').StoryModel} StoryModel */

const decisions = [
  {story:'小周有 6 万元存款，每月必要开销 6,000 元。她想开始买股票。公司最近在传裁员。',
    prompt:'应急金留几个月？',choices:['三个月，1.8 万元','六个月，3.6 万元']},
  {story:'',prompt:'信用卡还欠 8,000 元，年利率 15%。先还吗？',choices:['先还清','先不还，都留着投资']},
  {story:'群里的老师让她试转 1,000 元，三天后取回了 1,100 元。现在请她转 1 万元进“内部通道”。',
    prompt:'这 1 万元转不转？',choices:['转 1 万元','不转，退出这个群']},
  {story:'',prompt:'拿多少去买股票？',choices:['全部放进去','只放一半，另一半留着']}
]

/** @returns {Frame} */
function savings(index,choices) {
  const log = choices.map((pick,i)=>decisions[i].choices[pick])
  const step = decisions[choices.length]
  if (choices.length===3) {
    const {remaining} = stockBudget(choices)
    return {...step,story:'留好应急金以后，还剩 '+format(remaining)+'可以用。',log}
  }
  if (step) return {...step,story:step.story || '上一步选了“'+log.at(-1)+'”。',log}

  const result = fiveMonths(index,choices)
  const {gap,sale,cost,loss,interest,frozen,invested,spare,change} = result
  const story = index
    ? '她一直在上班，股票涨了 20%。这次放得多的人赚得多，因为没丢工作，股票也涨了。她做决定的时候并不知道会这样。结果好，不等于当初的安排就好。'
    : '小周丢了工作，五个月后才找到新的，这段时间股票跌了 40%。生活费要 3 万元，先用应急金和没投的钱，不够就按跌后的价钱卖股票补上。'
  if (!index) log[0] += gap ? '。五个月还差 '+format(gap)+'。' : '。够用五个月。'
  if (interest) log[1] += '。五个月多付约 '+format(interest)+'利息（8,000 × 15% × 5 ÷ 12）。'
  if (frozen) log[2] += '。这 1 万元取不出来。取回 1,100 元那一次，是为了让她放心转这 1 万元。'
  log[3] = '买了 '+format(invested)+'股票。'+(index
    ? '股票涨了 '+format(change)+'。'
    : sale ? '卖出 '+format(sale)+'补生活费。这部分当初花了 '+format(cost)+'，亏了 '+format(loss)+'。'
    : (gap ? '没投的 '+format(spare)+'够补差额，' : '')+'不用卖股票。')
  return {story,prompt:'换几个选择，再走一遍'+(index?'第一组':'第二组')+'。',choices:[],log}
}

/** @type {Record<string,StoryModel>} */
export const startingStories = {
  F1:{title:'同一个人，两种结局',variants:['第一组','第二组'],steps:4,frame:savings},
  F3:profitStory
}
