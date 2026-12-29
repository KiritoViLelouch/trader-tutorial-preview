import {bedtimeLab} from './bedtime-art.js'
import {nightLab} from './night-art.js'
import {overnightReview} from './overnight-review-art.js'
import {newNight,demoU,needsU,priorDays} from './overnight-math.js'
import {previousSheet} from './final-account.js'

const labs={1:bedtimeLab,...nightLab,6:overnightReview}

export function nightCourse(part,state,save,db,demo) {
  let run
  if(demo) {
    run=state.demoRun??=demoU(0,'stop',priorDays[part])
  } else {
    const records=db.graduation??={}
    const book=records.U??={runs:[newNight()]}
    run=book.runs.at(-1)
  }
  const prior=demo?undefined:previousSheet(db,run)
  return labs[part](state,save,{run,prior,demo,save})
}

export {newNight,needsU}
