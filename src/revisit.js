import {link} from './dom.js'
import {studyPath} from './catalog.js'
import {db,save} from './store.js'

/** 只接管本标签页内主动回看的往返。连续回看两节时，保留上一层入口。 */
export function revisit({id,part,label},fromLabel) {
  const target = studyPath(id,part)
  const go = link(target,label+' →','text-link')
  go.addEventListener('click',event=>{
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const from = location.hash.slice(1)
    if (from===target) return
    db.reviewTrip = {from,target,label:fromLabel,prior:db.reviewTrip}
    save()
  })
  return go
}

/** 从底栏返回或用浏览器后退都还原原位置。主动去别处时恢复正常续读。 */
export function followReview(path) {
  const trip = db.reviewTrip
  if (!trip || trip.target===path) return
  if (trip.from===path && trip.prior?.target===path) db.reviewTrip = trip.prior
  else delete db.reviewTrip
  save()
}
