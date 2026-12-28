import {action,experiment,row} from './experiment.js'
import {forecastSlips} from './forecast-slips.js'
import {forecastGap} from './methods.js'
import {scoreSlips} from './method-math.js'

/** @type {import('./story.js').Lab} */
export function tryMany(state,save) {
  const start = {count:1,show:false,transferred:false}
  return experiment(state,save,start,forecastGap,({count,show,transferred},change)=>{
    const {slips,best,champion,nextScore} = scoreSlips(count,show,transferred)
    const board = forecastSlips({slips,champion,transferred})
    const items = [board]
    const controls = row()
    if (count<8) controls.append(action('grow','再多准备一批',()=>change({count:count*2})))
    if (!show) controls.append(action('grade','揭晓旧段',()=>change({show:true}),true))
    if (champion!=null && !transferred) controls.append(action('transfer','原样送到新段',()=>change({transferred:true}),true))
    if (controls.childElementCount) items.push(controls)
    if (!show) {
      const formula = count===1?'先写一张，三次都猜涨。':count===2?'末位有两种写法。':
        count===4?'后两位都放开，2 × 2 ＝ 4 张。':'全部放开，2 × 2 × 2 ＝ 8 张。'
      return {items,formula,result:'现在有 '+count+' 张。这里只数可能的写法，没有假定现实里涨跌的机会各占一半。'}
    }
    if (!transferred) {
      const formula = '旧段 · 跌涨跌。'+(count===8?'2 × 2 × 2 ＝ 8 张，只选全对的一张。':'再多试一批，比较同一段里的最高次数。')
      return {items,formula,result:'一共试了 '+count+' 张，最好的一张在这三次里对了 '+best+' 次。'}
    }
    return {items,formula:'纸条仍是跌涨跌。新段是涨跌涨。三格逐一比较。',result:
      '那张旧段全对的纸条，在新段对了 '+nextScore+' 次。若有平盘，本题不适用，得先写明怎么处理，不能偷偷丢掉。'}
  },s=>s.transferred)
}
