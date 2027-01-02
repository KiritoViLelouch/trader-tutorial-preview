import {action,experiment,row} from './experiment.js'
import {forecastSlips} from './forecast-slips.js'
import {scoreSlips} from './method-math.js'

/** @type {import('./story.js').Lab} */
export function tryMany(state,save) {
  const start = {count:1,show:false,transferred:false}
  return experiment(state,save,start,null,({count,show,transferred},change)=>{
    const {slips,best,champion,nextScore} = scoreSlips(count,show,transferred)
    const board = forecastSlips({slips,champion,transferred})
    const items = [board]
    const controls = row()
    if (count<8) controls.append(action('grow','把纸条的数量翻一倍',()=>change({count:count*2})))
    if (!show) controls.append(action('grade','看看前三次是涨还是跌',()=>change({show:true}),true))
    if (champion!=null && !transferred) controls.append(action('transfer','拿全对的那张再猜三次',()=>change({transferred:true}),true))
    if (controls.childElementCount) items.push(controls)
    if (!show) {
      const formula = count===1?'从一张三次都猜涨的纸条开始。点「把纸条的数量翻一倍」，每有一张，就再配一张写法不同的。第一次加 1 张，第二次加 2 张，第三次加 4 张，一共 8 张。':count===2?'前两次都猜涨，第三次可以猜涨，也可以猜跌。':
        count===4?'第一次猜涨，后两次各有两种猜法。要写 2 × 2 ＝ 4 张。':'三次都可以猜涨或跌。写全所有猜法，要 2 × 2 × 2 ＝ 8 张。'
      return {items,formula,result:'现在有 '+count+' 张。这里只数可能的写法，没有假定现实里涨跌的机会各占一半。'}
    }
    if (!transferred) {
      const formula = '前三次的结果是跌、涨、跌。'+(count===8?'2 × 2 × 2 ＝ 8 张，只选全对的一张。':'把纸条的数量翻一倍，看看猜得最准的那张能对几次。')
      return {items,formula,result:'一共试了 '+count+' 张，最好的一张在这三次里对了 '+best+' 次。'}
    }
    return {items,formula:'纸条上写的是跌、涨、跌。接下来三次却是涨、跌、涨。',result:
      '那张前三次全猜对的纸条，用来猜接下来三次，猜对了 '+nextScore+' 次。现实里也有不涨不跌的日子。要事先写清楚怎么算，不能把这些日子偷偷删掉。'}
  },s=>s.transferred)
}
