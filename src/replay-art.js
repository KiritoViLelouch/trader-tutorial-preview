import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row} from './experiment.js'
import {returnCalendar} from './return-calendar.js'
import {replayDays} from './method-math.js'

/** @typedef {{round:number,selected:number|null,locked:boolean,shown:number,
 *  picks:(number|null)[],labels:string[]}} Runs */
/** @typedef {{seenOld?:boolean,seenNew?:boolean}} Memory */
const signed = n=>money(n,0,true)+' 元'

/** 记分条只写已完成的轮次，作决定之前不可从图或读屏知道结尾。
 * @param {Runs} s */
function recordStrip(s,seen) {
  const strip = el('div','run-record')
  for (const [round,title] of ['第一次','记得答案','换三天新价格'].entries()) {
    const day = s.picks[round]
    const cell = el('div')
    cell.append(el('span','',round===0 && seen && s.labels[0]!=='初见' ? '重播' : title))
    if (day==null || round>s.round || (round===s.round && s.shown<3)) {
      cell.append(el('strong','','—'))
    } else {
      const {net,skipped} = replayDays(round,day,3)
      cell.append(el('strong','',skipped?'未参与':signed(net)),el('span','',s.labels[round]))
    }
    strip.append(cell)
  }
  return strip
}

/** 已见过答案的标记不放进可撤销的步骤，换例、重播和刷新均保留它。
 * @param {import('./experiment.js').Experiment & Memory} state @param {()=>void} save */
export function compareReplays(state,save) {
  /** @type {Runs} */
  const start = {round:0,selected:null,locked:false,shown:0,picks:[],labels:[]}
  return experiment(state,save,start,null,(s,change)=>{
    const {round,selected,locked,shown} = s
    const current = round===2 ? 'seenNew' : 'seenOld'
    const day = round===2 ? s.picks[1] : selected
    const {closes,close,net,skipped} = replayDays(round,day,shown)
    const editable = !locked && round!==2
    const calendar = returnCalendar({closes,selected:day,locked},editable?n=>change({selected:n}):undefined)
    const items = [calendar,recordStrip(s,state.seenOld)]
    if (!locked) {
      const seal = action('seal',round===2?'用上一次的选择，不能再改':'确定选择，不再改',()=>{
        if (day==null) return
        const picks = [...s.picks]
        picks[round] = day
        const labels = [...s.labels]
        if (round===1) labels[round] = '已看过'
        change({picks,labels,locked:true})
      },true)
      seal.disabled = day==null
      items.push(editable?row(action('skip','跳过交易',()=>change({selected:0})),seal):row(seal))
      const tip = round===0 ? '先选一天，或者点「跳过交易」，再点「确定选择，不再改」。':
        round===1 ? '三天的收盘价你都看过了。现在可以重选一天，也可以跳过。':
        '这三天的价格换了，请再选一遍刚才的做法。比如上次选第 2 天，这次也选第 2 天。点「用上一次的选择，不能再改」就能确认。这样才看得出，同样的做法换了行情还管不管用。'
      return {items,result:(round!==1 && state[current]?'你已经看过这三天的价格了。':'')+tip}
    }
    if (shown<3) {
      items.push(row(action('reveal','揭开第 '+(shown+1)+' 天',()=>{
        const labels = [...s.labels]
        if (shown===0) {
          labels[round] = state[current]?'已看过':round===0?'初见':'新一段'
          state[current] = true
        }
        change({shown:shown+1,labels})
      },true)))
      const status = skipped?'这次跳过，记为未参与。':'你选了第 '+day+' 天。'
      return {items,result:status+'点「揭开」开头的按钮，每次看一天的收盘价。'}
    }
    if (round<2) {
      items.push(row(action('another',round===0?'再选一次':'换三天新价格',()=>{
        change({round:round+1,selected:null,locked:false,shown:round===0?3:0})
      },true)))
    }
    const result = skipped?'你这次没买卖，记为未参与。'+s.labels[round]+'。':
      '你选了第 '+day+' 天，花 10 元买入，按 '+close+' 元卖出，盈亏是 '+signed(net)+'。'+s.labels[round]+'。'
    return {items,formula:skipped?undefined:close+' − 10 ＝ '+signed(net),result}
  },s=>s.round===2 && s.locked && s.shown===3)
}
