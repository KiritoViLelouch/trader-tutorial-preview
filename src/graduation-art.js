import {preflightLab} from './preflight-art.js'
import {tenDayLab} from './ten-day-art.js'
import {auditLab} from './audit-art.js'
import {demoA,newRun} from './graduation-math.js'
import {previousSheet} from './final-account.js'

const labs={1:preflightLab,...tenDayLab,...auditLab}
const before=[0,0,0,6,14,20,20]

export function needsA(db,part) {
  const run=db.graduation?.A?.runs?.at(-1)
  return part>1&&(!run?.aim||run.moves.length<before[part])
}

export function graduationLab(part,state,save,db,demo) {
  let run
  if(demo) {
    run=state.demoRun??=demoA(0,false,before[part])
  } else {
    const records=db.graduation??={}
    const book=records.A??={runs:[newRun()]}
    run=book.runs.at(-1)
  }
  const prior=demo?undefined:previousSheet(db,run)
  return labs[part](state,save,{run,prior,demo,save})
}

export {newRun}
