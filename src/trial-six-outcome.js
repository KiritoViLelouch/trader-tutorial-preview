import {difference} from './trial-outcome.js'

export function outcome(first,second,group,unit,notes) {
  const initial=[300,1500,0][first]
  const extra=initial?(second?initial:0):(second?0:300)
  const cost=initial+extra
  const after=initial*0.8+extra
  const value=Math.round(after*(extra?(group?1.3:0.7):1))-cost
  const summary='你一共放了 '+cost.toLocaleString('en-US')+' '+unit+'，最后'+difference(value,unit)
  const remarks=initial ? [second?notes[2][group]:notes[first][0]] : second?[notes[4][0]]:notes[3].slice(0,group?1:2)
  return {value,summary,notes:remarks}
}
