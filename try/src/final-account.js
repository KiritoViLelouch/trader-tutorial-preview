import {el,button,link} from './dom.js'
import {selectOne} from './chart-tools.js'
import {certificateTitle,purposes} from './docket.js'

/** @typedef {import('./docket.js').Sheet} Sheet */
/** @typedef {import('./docket.js').Certificate} Certificate */

/** 只找签过的原话。示范记录没有进入个人账，两个账户也不合并。
 * @returns {Sheet|undefined} */
export function previousSheet(db,current) {
  const sheets=[]
  for(const book of Object.values(db.graduation??{})) {
    for(const run of book.runs) {
      if(run!==current&&run.versions.length) sheets.push(run.versions.at(-1).sheet)
    }
  }
  return sheets.sort((a,b)=>b.signedAt.localeCompare(a.signedAt))[0]
}

export function sampleStart(id,part,view) {
  const gate=el('article','lesson measure')
  const before=Math.min(part-1,4)
  const from=part===6?'先对平十天的收盘账':'回第 '+before+' 节，接着写自己的记录'
  const demo=button('用准备好的十天记录往下看',view,'button-primary')
  demo.dataset.example='start'
  gate.append(el('h2','section-title','用谁的记录往下看？'),
    el('p','scene','这一节会用到前面签过的记录。可以先看示范，也可以回去写自己的。'),
    el('p','note','示范记录只作试算。自己的进度接上以后，这里就用自己的账。'),
    demo,link('learn/'+id+'/'+(part-1),from,'button-secondary'))
  return gate
}

/** 重走时只收好本轮的表单。个人账、签过的各版、章末情景和小考都不回滚。 */
export function replayAccount(db,id,start,refresh) {
  const book=db.graduation[id[0]]
  const active=book.runs.at(-1)
  const info=el('details','chart-more')
  info.append(el('summary','','第 '+active.number+' 遍 · 旧单和重走'),
    el('p','note','另开一遍会换一套走势，从第 1 节重走。旧账保留，已签过的决定不能回头改。'))
  const versions=book.runs.flatMap(run=>run.versions.map(({sheet})=>({round:run.number,sheet}))).reverse()
  if(versions.length) {
    const page=el('div','note')
    const show=({sheet})=>page.replaceChildren(el('p','','签单理由 · '+sheet.reason),
      ...sheet.lines.map((text,i)=>el('p','',purposes[i]+' · '+text)))
    info.append(selectOne('查签过的计划',versions,versions[0],show,
      v=>'第 '+v.round+' 遍 · 第 '+v.sheet.version+' 版'),page)
    show(versions[0])
  }
  const reset=button('保留旧账，另开一遍',()=>{
    if(active!==book.runs.at(-1)) return
    book.runs.push(start(active.number+1))
    for(let part=1;part<=6;part++) {
      const record=db.study[id+'/'+part]
      if(!record) continue
      for(const key of ['art','example','tried','guessOpen','guess']) delete record[key]
    }
    refresh('learn/'+id+'/1')
  })
  reset.dataset.restart=id
  info.append(reset)
  return info
}

/** 不把记录写到地址或分享链接。只在本机回看签过的结论。
 * @param {HTMLElement} intro */
export function appendCertificates(intro,db) {
  for(const id of ['A','U']){
    /** @type {Certificate[]} */
    const list=(db.graduation?.[id]?.runs??[]).map(run=>run.certificate).filter(Boolean).reverse()
    if(!list.length) continue
    const details=el('details','chart-more')
    details.dataset.graduation=id
    const page=el('div','note')
    const show=record=>page.replaceChildren(...record.text.split('\n').map(line=>el('p','',line)))
    details.append(el('summary','','核对十天记录 · '+certificateTitle(list[0])))
    if(list.length>1) details.append(selectOne('翻看第几遍',list,list[0],show,certificateTitle))
    details.append(page)
    show(list[0])
    intro.append(details)
  }
}
