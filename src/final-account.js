import {el,button,link} from './dom.js'
import {selectOne} from './chart-tools.js'
import {aimLines} from './graduation-math.js'
import {graduationSheet} from './graduation-visuals.js'
import {certificateSections,certificateTexts,certificateTitle,purposes} from './docket.js'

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
  const from=id==='U12'?'回第 '+(part-1)+' 节，接着核对自己的回单':part===6?'先对平十天的收盘账':'回第 '+before+' 节，接着写自己的记录'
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
    el('p','note','两套走势轮流用，第三遍回到第一套。熟悉行情后的重做只算练习，不能当成独立检验。从第 1 节重走，旧账保留，已签决定不能改。'))
  const versions=book.runs.flatMap(run=>run.versions.map(({sheet})=>({round:run.number,sheet}))).reverse()
  if(versions.length) {
    const page=el('div','note')
    const show=({sheet})=>page.replaceChildren(
      el('p','','签署时间 · '+new Date(sheet.signedAt).toLocaleString('zh-CN')),
      el('p','','签单理由 · '+sheet.reason),
      ...sheet.lines.flatMap((text,i)=>text?[el('p','',purposes[i]+' · '+text)]:[]))
    info.append(selectOne('查签过的计划',versions,versions[0],show,
      v=>'第 '+v.round+' 遍 · 第 '+v.sheet.version+' 版'),page)
    show(versions[0])
  }
  const archived=id==='A34'?book.runs.filter(run=>run!==active&&aimLines(run.aim).length).reverse():[]
  if (archived.length) {
    const originals=el('div','grad-aim-archive')
    const paper=el('div')
    const show=run=>{
      const sheet=graduationSheet({title:'第 '+run.number+' 遍 · 事前原话',signed:true,fields:aimLines(run.aim)})
      sheet.classList.add('grad-aim-sheet')
      paper.replaceChildren(sheet)
    }
    if (archived.length>1) originals.append(selectOne('查哪一遍的事前原话',archived,archived[0],show,run=>'第 '+run.number+' 遍'))
    originals.append(paper)
    show(archived[0])
    info.append(originals)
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
    const summary=el('summary')
    /** @param {Certificate} record */
    function show(record) {
      summary.textContent=certificateTitle(record)
      summary.setAttribute('aria-label','核对十天记录 · '+summary.textContent)
      const sections=certificateSections(record)
      const content=el('p','certificate-lines')
      content.setAttribute('role','status')
      const pick=section=>{content.textContent=section.text}
      const select=selectOne('核对哪一段',sections,sections[0],pick,section=>section.title)
      page.replaceChildren(...(sections.length>1?[select]:[]),content)
      pick(sections[0])
    }
    details.append(summary)
    if(list.length>1) details.append(selectOne('翻看第几遍',list,list[0],show,certificateTitle))
    details.append(page)
    show(list[0])
    intro.append(details)
  }
}

/** 本人完成自查并交过小考以后，留一张能折起的末页。示范、旧遍和没签的草稿都不会自动代入。
 * @param {import('./docket.js').Certificate} record */
export function lastDecision(record) {
  const end=el('details','prose')
  end.dataset.lastDecision='U'
  end.append(el('summary','','读我的决定 · '+record.closing.date+' 复查'))
  for(const line of certificateTexts(record).decision.split('\n')) end.append(el('p','',line))
  const tail=el('p')
  tail.append('把这张单留在你下次能找到的地方。到了你写的那天，先看这笔钱什么时候要用。第一次拿着股票等财报，睡前翻回 ',
    link('learn/U6/5','美股第 6 章第 5 节','text-link'),'。公司说要拆股，再看 ',
    link('learn/U8/3','美股第 8 章第 3 节','text-link'),'。要是动了原来留给生活的钱，就先停下来，回 ',
    link('learn/F17/6','共同基础第 17 章第 6 节','text-link'),' 重算。下次只想留现金，也可以把理由和日期写在这里。')
  end.append(tail)
  return end
}
