import {difference} from './trial-outcome.js'

export function outcome(first,second,group,unit,notes) {
  const passed=first===0 && second===0
  const price=[0,10,11][first]
  const value=price?100*((group?8:13)-price)-2:0
  const summary=(first===1?'这笔买入是补写的，不算数。账上':'这一格最后')+difference(value,unit)
  const remarks=[]
  if (first || !second) remarks.push(notes[first][0])
  if (passed && !group) remarks.push(notes[0][1])
  if (second) remarks.push(notes[3][0])
  return {value,summary,passed,notes:remarks}
}
