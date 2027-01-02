import {reply,notice,pair} from './response-scenes.js'
import {basics} from './money-basics.js'

const scenes = [
  notice('银行记录','到账 500 元','转入 5,000 元'),
  pair('半年后交首付',{交钱的日子:'定好了',股票的价格:'可能在跌'}),
  pair('每月必要开销 8,000 元',{留作应急:'3 万元',找工作:'四到六个月'}),
  pair('年利率',{信用卡:'15%',助学贷款:'3%'}),
  pair('每月收支',{收租:'3,000 元',还贷:'4,200 元'}),
  pair('假设股票跌一半',{闲钱:'5 万元',最多能接受亏:'5,000 元'})
]

/** 与题目共用定稿批语。选错时先解释该选项，再给依据。
 * @type {import('./response-scenes.js').ChapterReplies} */
export const moneyReplies = {}
for (const [i,scene] of scenes.entries()) {
  const {guess} = basics.parts[i+1]
  moneyReplies[i+1] = Object.fromEntries(guess.options.map((label,index)=>{
    return [label,index===guess.answer ? reply(scene,guess.why,'') : reply(scene,guess.mistakes[index],guess.why)]
  }))
}
