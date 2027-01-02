import {link} from './dom.js'
import {studyPath} from './catalog.js'
import {db,save} from './store.js'

/** 只接管本标签页内主动回看的往返。连续回看两节时，保留上一层入口。 */
export function revisit({id,part,label},fromLabel,charts=false) {
  return revisitPath(studyPath(id,part),label+' →',fromLabel,charts)
}

// 也接受独立的 trial 路径。回查材料和主动换课要区分开，前者保留原来读到的位置。
export function revisitPath(target,text,fromLabel,charts=false) {
  const go = link(target,text,'text-link')
  go.addEventListener('click',event=>{
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const from = location.hash.slice(1)
    if (from===target) return
    db.reviewTrip = {from,target,label:fromLabel,prior:db.reviewTrip,charts}
    save()
  })
  return go
}

/** 从底栏返回或用浏览器后退都还原原位置。主动去别处时恢复正常续读。 */
export function followReview(path) {
  const trip = db.reviewTrip
  if (!trip || trip.target===path) return
  // 从美股主动去学整段看图，换节、情景和小考不替换美股书签。
  if (trip.charts && /^(?:learn|chapter|story|exam)\/A(?:9|1[0-5])(?:\/|$)/.test(path)) {
    trip.target=path
    save()
    return
  }
  if (trip.from===path && trip.prior?.target===path) db.reviewTrip = trip.prior
  else delete db.reviewTrip
  save()
}

/** 只在美股目录和财报夜的入口给出这条指路。 */
export function chartGuide(fromLabel) {
  const target={id:'A9',part:1,label:'想深入看图，去 A 股第 9 到 15 章，看图的方法两边通用，学完回到这里'}
  const item=revisit(target,fromLabel,true)
  item.classList.add('chart-guide')
  return item
}
