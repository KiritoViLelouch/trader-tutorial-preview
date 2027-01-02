import {el} from './dom.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {levelChart} from './level-chart.js'
import {linePosition} from './lines-math.js'
import {levels} from './lines.js'

/** @typedef {{touch?:boolean,above?:boolean}} Votes */
/** @typedef {{page:number,votes:Record<number,Votes>}} Pages */

/** @type {import('./story.js').Lab} */
export function compareLevel(state,save) {
  /** @type {Pages} */
  const start = {page:0,votes:{}}
  return experiment(state,save,start,null,({page,votes},change)=>{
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
      items.push(switches('换个第 5 天的收盘价再试',[2,3,4],page,i=>change({page:i}),
        i=>'收盘价改成 '+(i===4?'10.50':levels[i].close)+' 元'))
    }
    /** @param {keyof Votes} key @param {string} prompt */
    function query(key,prompt) {
      const group = el('div','level-query')
      group.append(el('span','',prompt),switches(prompt,[true,false],voted[key],
        value=>change.answer({votes:{...votes,[page]:{...voted,[key]:value}}}),v=>v?'是':'否'))
      return group
    }
    items.push(query('touch','今天的价格碰到均线了吗？'),query('above','收盘价站上均线了吗？'))
    const formula = '（' + values.join(' ＋ ') + '）÷ 3 ' +
      (mean===Number(mean.toFixed(2))?'＝ ':'≈ ') + mean.toFixed(2) + ' 元'
    if (!answered) return {items,formula,result:'两题都选完，再看连续几天站上均线。图上的均价只显示两位小数，判断时用没四舍五入的数。'}
    const feedback = []
    if (voted.touch!==touches) feedback.push('均价在最低价和最高价之间，就算碰到了。等于其中一个也算。请重选第一题。')
    if (voted.above!==above) feedback.push('收盘价要高于均线才算站上，刚好相等也不算。请重选第二题。')
    const position = above ? '高于' : close===mean ? '等于' : '低于'
    const result = '今天的价格'+(touches?'碰到了':'没碰到')+'均线，收盘价'+position+
      '均线。连续站上均线的天数是 '+streak+' 天。'
    const judgment=judged(!feedback.length,'两题都选对了。',feedback.length===2?'两题都选错了。':voted.touch!==touches?'第一题选错了。':'第二题选错了。')
    return {items,judgment,formula,result:result+feedback.join('')+
      (streak>=2?'按这次的规则，站稳了。换一个收盘价再试试。':'')}
  },s=>s.page>=2 && s.votes[s.page]?.touch!=null && s.votes[s.page]?.above!=null)
}
