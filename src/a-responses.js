import {aUnits} from './a-units.js'
import {notice,reply} from './response-scenes.js'

// 卡片只引用本题的选项。动手图用的数字可能与先猜不同。
/** @param {import('./story.js').Unit} chapter
 * @returns {import('./response-scenes.js').ChapterReplies} */
export function choiceReplies(chapter) {
  return Object.fromEntries(Object.entries(chapter.parts).map(([part,{guess}])=>{
    const choices = guess.options.map((label,i)=>{
      const correct = guess.answer===i
      const scene = notice('你的选择',label,correct ? '' : '正确选项　'+guess.options[guess.answer])
      return [label,reply(scene,guess.mistakes[i],correct ? '' : guess.why)]
    })
    return [part,Object.fromEntries(choices)]
  }))
}

export const aResponses = Object.fromEntries(
  Object.entries(aUnits).map(([id,chapter])=>[id,choiceReplies(chapter)])
)
