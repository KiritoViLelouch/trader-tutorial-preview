import {difference,segments} from './chart-data.js'

/** 仅用于本册的示例尺，三个量都按元计。每个名字有一个默认样本，反查时允许一图多名。
 * @typedef {{delta:number,upper:number,lower:number}} Shape
 * @typedef {Shape & {name:string,note:string,test:(s:Shape)=>boolean}} Entry */

/** @param {Shape} shape @returns {import('./chart-data.js').Day} */
export function example({delta,upper,lower}) {
  const close=difference(50,-delta)
  return {label:'样本',open:50,high:difference(Math.max(50,close),-upper),
    low:difference(Math.min(50,close),lower),close,volume:400}
}

/** @param {import('./candle-math.js').Candle} day @returns {Shape} */
export function readShape(day) {
  const {upper,lower}=segments(day)
  return {delta:difference(day.close,day.open),upper,lower}
}

/** @type {Entry[]} */
export const names=[]
for (const sign of [1,-1]) {
  const side=sign===1?'阳':'阴'
  names.push(
    {name:'小'+side+'星',delta:sign*.2,upper:1,lower:1,note:'实体很短，上下都有影线',
      test:s=>s.delta===sign*.2 && s.upper>0 && s.lower>0},
    {name:'小'+side+'线',delta:sign,upper:1,lower:1,note:'实体短，有没有影线都行',
      test:s=>s.delta===sign},
    {name:'上影'+side+'线',delta:sign,upper:3,lower:0,note:'只有上面有影线',
      test:s=>s.delta*sign>0 && s.upper>0 && s.lower===0},
    {name:'下影'+side+'线',delta:sign,upper:0,lower:3,note:'只有下面有影线',
      test:s=>s.delta*sign>0 && s.lower>0 && s.upper===0},
    {name:'光头'+side+'线',delta:sign,upper:0,lower:1,note:'没有上影线，有没有下影线都行',
      test:s=>s.delta*sign>0 && !s.upper})
}
names.push(
  {name:'穿头破脚阳线',delta:3,upper:1,lower:1,note:'这根阳线上下都有影线',
    test:s=>s.delta>0 && s.upper>0 && s.lower>0},
  {name:'光脚阴线',delta:-1,upper:1,lower:0,note:'没有下影线，有没有上影线都行',
    test:s=>s.delta<0 && !s.lower},
  {name:'光头光脚阳线',delta:3,upper:0,lower:0,note:'这根阳线上下都没有影线',
    test:s=>s.delta>0 && !s.upper && !s.lower},
  {name:'光头光脚大阴线',delta:-3,upper:0,lower:0,note:'这根阴线的实体长，上下都没有影线',
    test:s=>s.delta===-3 && !s.upper && !s.lower},
  {name:'T 形线',delta:0,upper:0,lower:3,note:'开盘价和收盘价相同，只有下面有影线',
    test:s=>!s.delta && !s.upper && s.lower>0},
  {name:'倒 T 形线',delta:0,upper:3,lower:0,note:'开盘价和收盘价相同，只有上面有影线',
    test:s=>!s.delta && s.upper>0 && !s.lower},
  {name:'十字星',delta:0,upper:1,lower:1,note:'开盘价和收盘价相同，上下都有影线',
    test:s=>!s.delta && s.upper>0 && s.lower>0},
  {name:'下影十字星',delta:0,upper:1,lower:3,note:'这根十字星的下影线比上影线长',
    test:s=>!s.delta && s.upper>0 && s.lower>s.upper},
  {name:'上吊阳线',delta:1,upper:0,lower:3,note:'阳线的实体短，下影线长。还要看前面是否涨过',
    test:s=>s.delta===1 && !s.upper && s.lower===3}
)

/** @param {Shape} shape */
export const matches=shape=>names.filter(entry=>entry.test(shape))

export const startFilter={direction:1,length:1,up:0,down:3}
/** @typedef {typeof startFilter} Filter */
/** -1 表示长度或影子不限，方向 2 表示不限。
 * @param {Filter} filter */
export function filtered({direction,length,up,down}) {
  const conflict=direction===0 && length>0 || Math.abs(direction)===1 && length===0
  if (conflict) return {conflict:true,shape:null,entries:[]}
  const candidates=[]
  for (const delta of [1,-1,0,.2,-.2,3,-3]) {
    if (direction!==2 && Math.sign(delta)!==direction || length>=0 && Math.abs(delta)!==length) continue
    for (const upper of [0,1,3]) for (const lower of [3,1,0]) {
      if ((up<0 || upper===up) && (down<0 || lower===down)) candidates.push({delta,upper,lower})
    }
  }
  return {conflict:false,shape:candidates[0],entries:names.filter(entry=>candidates.some(entry.test))}
}
