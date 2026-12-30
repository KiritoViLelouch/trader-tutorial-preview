import {el} from './dom.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {levelChart} from './level-chart.js'
import {linePosition} from './lines-math.js'
import {levels,levelGap} from './lines.js'

/** @typedef {{touch?:boolean,above?:boolean}} Votes */
/** @typedef {{page:number,votes:Record<number,Votes>}} Pages */

/** @type {import('./story.js').Lab} */
export function compareLevel(state,save) {
  /** @type {Pages} */
  const start = {page:0,votes:{}}
  return experiment(state,save,start,levelGap,({page,votes},change)=>{
    const {day,low,high,close} = levels[page]
    const prices = [12,9,9,12,close]
    const {mean,touches,above,streak} = linePosition(prices,day,low,high)
    const values = prices.slice(day-3,day)
    const voted = votes[page] ?? {}
    const answered = voted.touch!=null && voted.above!=null
    const previous = action('flip-left','上一天',()=>change({page:day-4}))
    const next = action('flip-right','下一天',()=>change({page:page+1}),true)
    previous.disabled = day===3
    next.disabled = day===5 || !answered
    const turn = row(previous,el('span','','第 '+day+' 天'),next)
    turn.classList.add('level-turn')
    const items = [turn,levelChart({open:low,low,high,close},mean,'三日均价')]
    if (day===5) {
      items.push(switches('替换第五天的收盘价',[2,3,4],page,i=>change({page:i}),
        i=>'收 '+(i===4?'10.50':levels[i].close)+' 元'))
    }
    /** @param {keyof Votes} key @param {string} prompt */
    function query(key,prompt) {
      const group = el('div','level-query')
      group.append(el('span','',prompt),switches(prompt,[true,false],voted[key],
        value=>change.answer({votes:{...votes,[page]:{...voted,[key]:value}}}),v=>v?'是':'否'))
      return group
    }
    items.push(query('touch','日内范围含这条线吗'),query('above','收盘比线高吗'))
    const formula = '（' + values.join(' ＋ ') + '）÷ 3 ' +
      (mean===Number(mean.toFixed(2))?'＝ ':'≈ ') + mean.toFixed(2) + ' 元'
    if (!answered) return {items,formula,result:'两项都选好再数天数。按均价原值比，图上保留两位。'}
    const feedback = []
    if (voted.touch!==touches) feedback.push('碰到看最低到最高，端点也算。')
    if (voted.above!==above) feedback.push('站上只看收盘，等于也不算。')
    const position = above ? '高于' : close===mean ? '等于' : '低于'
    const result = '今天的价格范围'+(touches?'包含':'没有包含')+'均线，收盘'+position+
      '均线。连续收在线上方已有 '+streak+' 天。'
    const judgment=judged(!feedback.length,'两项都对了。',feedback.length===2?'两项都要再看。':voted.touch!==touches?'再看日内范围。':'再看收盘位置。')
    return {items,judgment,formula,result:result+feedback.join('')+
      (streak>=2?'按约定，站稳了。换一笔收盘价再试。':'')}
  },s=>s.page>=2 && s.votes[s.page]?.touch!=null && s.votes[s.page]?.above!=null)
}
