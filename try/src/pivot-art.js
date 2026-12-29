import {action,experiment,row,switches,adjusters} from './experiment.js'
import {makePivotChart} from './pivot-chart.js'
import {turningPoint,levelResult} from './lines-math.js'
import {oldPath,continuations,pivotGap} from './lines.js'

/** @typedef {'support'|'resistance'} Line */
/** @typedef {{selected:number[],support:number|null,resistance:number|null,editing:Line,
 *   branch:number,note:string}} Sketch */
const sides = {support:'低点',resistance:'高点'}
const turns = oldPath.map((_,i)=>turningPoint(oldPath,i))

/** @param {Line} side @param {number} price */
function describe(side,price) {
  const name = side==='support' ? '支撑' : '压力'
  if (price==null) return name+'未画'
  const {hits} = levelResult(oldPath,price,[])
  return name+' '+price+' 元 · '+hits+' 次'
}

/** @type {import('./story.js').Lab} */
export function drawLevels(state,save) {
  /** @type {Sketch} */
  const start = {selected:[],support:null,resistance:null,editing:'support',branch:-1,note:''}
  const current = ()=> /** @type {Sketch} */ (state.sample ?? start)
  /** @type {ReturnType<typeof makePivotChart>} */
  let chart
  return experiment(state,save,start,pivotGap,(s,change)=>{
    const {editing,support,resistance,selected,branch} = s
    const visible = branch>=0
    const future = visible ? continuations[branch] : []
    function setLine(price) {
      const side = current().editing
      change({[side]:price,note:''})
    }
    function choose(index) {
      const now = current()
      const side = now.editing
      if (turns[index]!==side) {
        change({note:side==='support'?'找左右两笔都比它高的点。':'找左右两笔都比它低的点。'})
        return
      }
      const picked = now.selected.includes(index)
        ? now.selected.filter(i=>i!==index) : [...now.selected,index]
      if (picked.filter(i=>turns[i]===side).length===3) {
        const other = side==='support'?'resistance':'support'
        change({selected:picked,[side]:oldPath[index],editing:other,note:''})
      } else change({selected:picked,note:''})
    }
    chart ??= makePivotChart(choose,setLine)
    chart.update({prices:oldPath,selected,support,resistance,editing,future})
    const items = [chart.node]
    if (!visible) {
      const price = s[editing] ?? 10
      const sidesList = /** @type {Line[]} */ (['support','resistance'])
      items.push(switches('调整哪条线',sidesList,editing,
        value=>change({editing:value,note:''}),side=>describe(side,s[side])))
      const down = action('down','下移 1 元',()=>setLine(price-1))
      const up = action('up','上移 1 元',()=>setLine(price+1))
      down.disabled = price<=6
      up.disabled = price>=14
      items.push(adjusters('挪动当前这条线',down,action('align','对齐'+sides[editing],
        ()=>setLine(oldPath[turns.indexOf(editing)])),up))
      const draw = support!=null && resistance!=null
      if (draw) items.push(row(action('reveal','揭开第一段',()=>change({branch:0}),true)))
      const count = selected.filter(i=>turns[i]===editing).length
      let guide = draw ? '两条线会留在图上。揭开后看最后一笔落在哪儿。'
        : '点'+sides[editing]+'（'+count+' / 3），也能用上下键调线，再切换另一条。'
      if (s[editing]!=null && !levelResult(oldPath,price,[]).hits) guide = '这个价没对上旧转折。可对齐，也可以保留。'
      return {items,result:s.note || guide}
    }
    const level = branch===3 ? resistance : support
    const {hits,end,difference} = levelResult(oldPath,level,future)
    const relation = difference===0 ? '正好落在线上' :
      (difference>0?'高出':'低于')+'这条线 '+Math.abs(difference)+' 元'
    const back = action('hide','收起后续',()=>change({branch:-1}))
    const previous = action('prev','上一段',()=>change({branch:branch-1}))
    const next = action('next','下一段',()=>change({branch:branch+1}),true)
    previous.disabled = branch===0
    next.disabled = branch===continuations.length-1
    items.push(row(back,previous,next))
    const formula = '第 '+(branch+1)+' 种走法　10 → '+future.join(' → ')+' 元，和'+
      (branch===3?'压力':'支撑')+'线比'
    return {items,formula,result:'过去在 '+level+' 元回过头 '+hits+' 次。这次最后到 '+end+' 元，'+relation+'。'}
  },s=>s.branch>=0)
}
