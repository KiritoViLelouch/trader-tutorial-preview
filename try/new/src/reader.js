import {trialPage} from './trial-frame.js'
import {nightCourse,needsU,newNight} from './overnight-art.js'
import {delistingLab} from './delisting-art.js'
import {arrivalQuestion} from './options.js'
import {optionsLab,showValueParts} from './options-art.js'
import {sampleStart,replayAccount,appendCertificates} from './final-account.js'
import {graduationLab,needsA,newRun} from './graduation-art.js'
import {creditLab} from './credit-art.js'
import {prepareCreditStory} from './credit-story.js'
import {conditionsLab} from './conditions-art.js'
import {gridLab} from './grid-art.js'
import {activeLadder} from './ladder-art.js'
import {activeRuleOrder,rulesLab} from './rules-art.js'
import {screenLab} from './screen-art.js'
import {leverageLab} from './leverage-art.js'
import {distributionsLab} from './distributions-art.js'
import {candidateLab} from './candidate-art.js'
import {phasesLab} from './phases-art.js'
import {diariesReady} from './phases-math.js'
import {tracesLab} from './traces-art.js'
import {payoutLab} from './payout-art.js'
import {rankingsLab} from './rankings-art.js'
import {queueingLab,fourReceipts} from './queueing-art.js'
import {rotationLab} from './rotation-art.js'
import {leadersLab} from './leaders-art.js'
import {sentimentLab} from './sentiment-art.js'
import {climateLab} from './climate-art.js'
import {noticesLab} from './notices-art.js'
import {lockedLab} from './locked-art.js'
import {fundsLab} from './funds-art.js'
import {nightsLab} from './nights-art.js'
import {exitsLab} from './exits-art.js'
import {turnsLab} from './turns-art.js'
import {trendsLab} from './trends-art.js'
import {indicatorsLab,showVarianceDraft} from './indicators-art.js'
import {averagesLab} from './averages-art.js'
import {tradesLab} from './trades-art.js'
import {patternsLab} from './patterns-art.js'
import {lookup} from './candle-book.js'
import {foldAnswered,foldWorkedExample} from './chart-tools.js'
import {tradesQuestion} from './trades-response.js'
import {patternsQuestion} from './patterns-response.js'
import {weekQuestion} from './week-response.js'
import {weekLab} from './week-art.js'
import {watchStory} from './watch-story.js'
import {watchLab,reconnectCheck} from './watch-art.js'
import {intradayLab} from './intraday-art.js'
import {quotesLab} from './quotes-art.js'
import {triggerLab} from './trigger-art.js'
import {settleLab} from './settle-art.js'
import {marketLab} from './market-art.js'
import {isUsTrial,chapterNote} from './us-trial.js'
import {accessLab} from './access-art.js'
import {chargesLab,roundingDetails} from './charges-art.js'
import {resaleLab} from './resale-art.js'
import {sessionLab} from './session-art.js'
import {entryLab} from './entry-art.js'
import {trial,trialNote,initialAccount,isTrial,isObservation} from './entry-math.js'
import {responses} from './responses.js'
import {addReceipts} from './drop-art.js'
import {sortReceipts} from './net-art.js'
import {compareReplays} from './replay-art.js'
import {tryMany} from './forecast-art.js'
import {compareReport} from './report-art.js'
import {checkNext} from './self-art.js'
import {scoreSheet} from './score-sheet.js'
import {el, button, link, jump, keepInView} from './dom.js'
import {db, save, snapshot} from './store.js'
import {chapterPage, historyPage} from './outline.js'
import {forkPage} from './fork.js'
import {mapPage} from './atlas.js'
import {findChapter, studyPath, volumeFor, volumeByKey} from './catalog.js'
import {stageCheck} from './stage-check.js'
import {progress, oldPath, restoreTools, storyPath, rememberPlace, stageChecks} from './progress.js'
import {upgradeFoundation, answerRecord} from './chapter-upgrade.js'
import {units, available, bookUnit, partsOf} from './units.js'
import {exam, predict, delayedPrediction, independent} from './assessment.js'
import {previousExercise,prepareMoney,prepareLesson} from './foundation-history.js'
import {endings} from './ending.js'
import {decisionSheet} from './decision.js'
import {vignette} from './story-end.js'
import {pricingArt} from './pricing-art.js'
import {pauseOrder} from './impulse-art.js'
import {compareWaiting} from './waiting-art.js'
import {traceMessages} from './crowd-art.js'
import {diaryArt} from './diary-art.js'
import {moveWindow} from './rolling-art.js'
import {compareLevel} from './level-art.js'
import {drawLevels} from './pivot-art.js'
import {testEvidence} from './evidence-art.js'
import {candleArt} from './candle-art.js'
import {economyArt} from './economy-art.js'
import {companyArt,prepareDrawer} from './company-art.js'
import {timingArt} from './timing-art.js'
import {basketArt} from './basket-art.js'
import {usArt} from './us-art.js'
import {chinaArt} from './china-art.js'
import {pnlArt} from './pnl-art.js'
import {stockArt} from './stock-art.js'
import {listingArt} from './listing-art.js'
import {works} from './tea.js'
import {revisit,followReview,chartGuide} from './revisit.js'
import {references} from './references.js'
import {practice} from './practice.js'
import {radioOptions} from './widgets.js'
import {portfolio, averaging, compareAveraging} from './portfolio.js'
import {reactionArt, disciplineArt} from './discipline-art.js'
import {scamPanels, caseNote, verifyNote} from './money-basics.js'
import {scamArt} from './scam-art.js'
import {envelopesArt, runwayArt, debtArt, carArt, sleepArt, personalRisk} from './cash-art.js'
import {negotiate, tapeArt, offersArt, wholeCompany} from './price-art.js'
import {expectationArt} from './expectation-art.js'
import {news} from './price.js'
import {tripsArt} from './fee-art.js'
import {limitOrder} from './limit.js'
import {depth, stopDemo} from './execution.js'
import {toolbox} from './workshop.js'

import {applyPalette, bindMenu, openMenu} from './menu.js'
import {home, refreshBar} from './hud.js'
import {startSky, sceneChanged} from './sky.js'
import {startMusic} from './music.js'
import {showWindow, remember, restore} from './window.js'

const main = document.getElementById('page')
const cover = document.getElementById('home')
const win = document.querySelector('.win')
const rail = document.querySelector('.shortcuts-rail')
const narrowReader = matchMedia('(max-width: 370px)')
/** @type {(() => void) | undefined} */
let syncMoneyGuess
const skip = document.querySelector('.skip-link')

function settings() {
  const page = el('section','narrow')
  page.append(el('h1','','涨跌配色'),
    el('p','lead','共同基础用实心和空心区分赚亏。默认 A 股红涨绿跌，美股绿涨红跌。改配色只影响这两个板块。'),
    radioOptions('palette',[
      {value:'',label:'跟随课程'},
      {value:'us',label:'绿涨红跌'},
      {value:'cn',label:'红涨绿跌'}
    ],{letters:false,value:db.palette || '',onChange:value => {
      snapshot('palette',value)
      applyPalette()
    }}),link('0','返回学习 →','text-link'))
  return page
}

/** @param {import('./story.js').Section} lesson
 * @param {import('./progress.js').SectionProgress} record @param {number} part */
function activity(lesson, record, part, id, example=false) {
  const spec = lesson.activity
  if (typeof spec === 'function') return spec(record.art ??= {},save)
  if (spec === 'access') return accessLab(part,record.art ??= {},save)
  if (spec === 'market') return marketLab(part,record.art ??= {},save)
  if (spec === 'settle') return settleLab(part,record.art ??= {},save)
  if (spec === 'trigger') return triggerLab(part,record.art ??= {},save)
  if (spec === 'race') return forkPage(record)
  if (spec === 'scam') return scamArt(record.art ??= {},save,scamPanels)
  if (spec === 'envelopes') return envelopesArt(record.art ??= {},save)
  if (spec === 'runway') return runwayArt(record.art ??= {},save)
  if (spec === 'debt') return debtArt(record.art ??= {},save)
  if (spec === 'car') return carArt(record.art ??= {},save)
  if (spec === 'sleep') return sleepArt(record.art ??= {},save)
  if (id === 'F7' && part === 3) {
    const limit = db.study?.['F1/6']?.art?.limit
    if (Number.isSafeInteger(limit) && limit >= 0) return personalRisk(record,limit,save)
  }
  if (spec === 'negotiate') return negotiate(record.art ??= {},save)
  if (spec === 'tape') return tapeArt(record.art ??= {},save)
  if (spec === 'offers') return offersArt(record.art ??= {},save)
  if (spec === 'expectation') return expectationArt(record.art ??= {},save,news)
  if (spec === 'wholeCompany') return wholeCompany(record.art ??= {},save)
  if (spec === 'pricing') return pricingArt[part](record.art ??= {},save)
  if (spec === 'methods') {
    if (part===6) return checkNext(record.art ??= {},save,db.study?.['F16/4']?.art?.diary)
    const lab = {1:addReceipts,2:sortReceipts,3:compareReplays,4:tryMany,5:compareReport}
    return lab[part](record.art ??= {},save)
  }
  if (spec === 'habits') {
    const lab = {1:pauseOrder,2:compareWaiting,3:traceMessages,4:diaryArt}
    return lab[part](record.art ??= {},save)
  }
  if (spec === 'lines') {
    const lab = {1:moveWindow,2:compareLevel,3:drawLevels,4:testEvidence}
    return lab[part](record.art ??= {},save)
  }
  if (spec === 'candles') return candleArt[part](record.art ??= {},save)
  if (spec === 'economy') return economyArt[part](record.art ??= {},save)
  if (spec === 'company') return companyArt[part](record.art ??= {},save)
  if (spec === 'timing') return timingArt(part,record.art ??= {},save)
  if (spec === 'basket') return basketArt(part,record.art ??= {},save)
  if (spec === 'entry') return entryLab[part](record.art ??= {},save)
  if (spec === 'quotes') return quotesLab[part](record.art ??= {},save)
  if (spec === 'intraday') return intradayLab[part](record.art ??= {},save)
  if (spec === 'watch') return watchLab[part](record.art ??= {},save)
  if (spec === 'week') return weekLab[part](record.art ??= {},save)
  if (spec === 'patterns') return patternsLab[part](record.art ??= {},save)
  if (spec === 'trades') return tradesLab[part](record.art ??= {},save)
  if (spec === 'indicators') return indicatorsLab[part](record.art ??= {},save)
  if (spec === 'trends') return trendsLab[part](record.art ??= {},save)
  if (spec === 'turns') return turnsLab[part](record.art ??= {},save)
  if (spec === 'locked') return lockedLab[part](record.art ??= {},save)
  if (spec === 'notices') return noticesLab[part](record.art ??= {},save)
  if (spec === 'climate') return climateLab[part](record.art ??= {},save)
  if (spec === 'sentiment') return sentimentLab[part](record.art ??= {},save)
  if (spec === 'leaders') return leadersLab[part](record.art ??= {},save)
  if (spec === 'candidate') {
    if (part===1) return candidateLab[1](record.art ??= {},save,db.study?.['A23/6']?.art)
    if (part===6) return candidateLab[6](record.art ??= {},save,db.study?.['A23/1']?.art)
    return candidateLab[part](record.art ??= {},save)
  }
  if (spec === 'phases') {
    if (part===4||part===5) return phasesLab[part](record.art ??= {},save,db.study?.['A24/3']?.art,example)
    return phasesLab[part](record.art ??= {},save)
  }
  if (spec === 'traces') return tracesLab[part](record.art ??= {},save)
  if (spec === 'payout') return payoutLab[part](record.art ??= {},save,{
    cash:!!db.study?.['U8/1']?.done,shares:!!db.study?.['U8/3']?.done
  })
  if (spec === 'rankings') {
    if (part===5) return rankingsLab[5](record.art ??= {},save,db.study?.['A27/4']?.art)
    return rankingsLab[part](record.art ??= {},save)
  }
  if (spec === 'queueing') {
    if (part===4) return queueingLab[4](record.art ??= {},save,db.study?.['A28/2']?.art,example)
    return queueingLab[part](record.art ??= {},save)
  }
  if (spec === 'rotation') return rotationLab[part](record.art ??= {},save)
  if (spec === 'screen') return screenLab[part](record.art ??= {},save)
  if (spec === 'rules') {
    if (part===3 || part===4) return rulesLab[part](record.art ??= {},save,activeRuleOrder(db.study?.['A30/1']?.art))
    return rulesLab[part](record.art ??= {},save)
  }
  if (spec === 'grid') {
    if (part===5) return gridLab[5](record.art ??= {},save,activeLadder(db.study?.['A31/4']?.art))
    return gridLab[part](record.art ??= {},save)
  }
  if (spec === 'conditions') return conditionsLab[part](record.art ??= {},save)
  if (spec === 'credit') return creditLab[part](record.art ??= {},save)
  if (spec === 'graduation') return graduationLab(part,record.art ??= {},save,db,example)
  if (spec === 'options') return optionsLab[part](record.art ??= {},save)
  if (spec === 'delisting') {
    if (part===2) return delistingLab[2](record.art ??= {},save,!!db.study?.['A29/1']?.done)
    return delistingLab[part](record.art ??= {},save)
  }
  if (spec === 'overnight') return nightCourse(part,record.art ??= {},save,db,example)
  if (spec === 'leverage') return leverageLab[part](record.art ??= {},save)
  if (spec === 'distributions') return distributionsLab[part](record.art ??= {},save)
  if (spec === 'exits') return exitsLab[part](record.art ??= {},save)
  if (spec === 'nights') return nightsLab[part](record.art ??= {},save)
  if (spec === 'funds') return fundsLab[part](record.art ??= {},save)
  if (spec === 'averages') return averagesLab[part](record.art ??= {},save)
  if (spec === 'charges') return chargesLab(part,record.art ??= {},save)
  if (spec === 'resale') return resaleLab[part](record.art ??= {},save)
  if (spec === 'session') return sessionLab[part](record.art ??= {},save)
  if (spec === 'us') return usArt(part,record.art ??= {},save)
  if (spec === 'china') return chinaArt(part,record.art ??= {},save)
  if (spec === 'pnl') return pnlArt(part,record.art ??= {},save)
  if (spec === 'stock') return stockArt(part, record.art ??= {}, save)
  if (spec === 'listing') return listingArt(record.art ??= {},save,works)
  if (spec === 'portfolio') return portfolio(db['position-base'] ??= {}, save)
  if (spec === 'averaging') return averaging(db['position-base'] ??= {}, save)
  if (spec === 'compareAveraging') return compareAveraging(db['position-base'] ??= {}, save)
  if (spec === 'reaction') return reactionArt(record.art ??= {},save)
  if (spec === 'discipline') return disciplineArt(record.art ??= {},save)
  if (spec === 'rounds') return tripsArt(record.art ??= {},save)
  if (spec === 'limit') return limitOrder(db['chart-base'] ??= {}, save)
  if (spec === 'depth') return depth(true)
  if (spec === 'stop') return stopDemo()
  return practice(spec, record, save)
}

/** @param {import('./catalog.js').Chapter} chapter @param {number} part */
function readSection(chapter, part) {
  const {id} = chapter
  const book = volumeFor(id,part)
  const unit = bookUnit(book)
  const lesson = unit.parts[part]
  const own = progress(db,id,part)
  // 只有本人完成的资料才用于正式回放。示范有自己的作答、进度和图，不生成前一节的记录。
  const diary = id==='A24' && part>=4 && !diariesReady(db.study?.['A24/3']?.art?.diaries)
  const queue = id==='A28' && part===4 && !fourReceipts(db.study?.['A28/2']?.art)
  const finalExample=id==='A34'&&needsA(db,part)||id==='U12'&&needsU(db,part)
  const example = diary || queue || finalExample
  if(finalExample&&!own.example) return sampleStart(id,part,()=>{
    own.example={}
    save()
    render()
  })
  if (example && !own.example) {
    const gate=el('article','lesson measure')
    const view=button(diary?'用准备好的三份记录往下看':'用算好的四张回单往下看',()=>{
      own.example={}
      save()
      render()
    },'button-primary')
    view.dataset.example='start'
    gate.append(el('h2','section-title',diary?'要对照哪三份日记？':'要对照哪四张回单？'),
      el('p','scene',diary?'可以先写完三份八天的日记，也可以先看示范。':'可以先走完四次排队，也可以先看示范。'),
      el('p','note','示范记录另存。自己做完后，这里就会用你的记录。'),view,
      link(studyPath(id,diary?3:2),diary?'回到第 3 节写日记':'回第 2 节补齐四张回单','button-secondary'))
    return gate
  }
  const record = example ? own.example : own
  if (id==='F11' && part===5) prepareDrawer(record)
  const answers = answerRecord(db,id,part,record)
  if (id==='F1') prepareMoney(answers)
  const scripted = !!lesson.guess.verbatim
  prepareLesson(id,answers)
  const priorExercise = scripted ? undefined : previousExercise(id,part,answers)
  const trip = db.reviewTrip
  if (!trip&&!example) rememberPlace(db,{id,part})
  save()
  if (lesson.activity === 'race') return activity(lesson,record,part,id)
  const page = el('article','lesson')
  // 已经在另一地完成同一笔净额练习，先给一句回想，仍能独立展开这里的原题。
  const otherMarket=id==='A33'?'U9':id==='U9'?'A33':null
  if (otherMarket&&part===1&&db.study?.[otherMarket+'/1']?.done&&!record.openedLoan&&answers.guess==null) {
    const recap=el('header','measure')
    const show=button('展开原题',()=>{
      record.openedLoan=true
      save()
      render()
      const choice=document.querySelector('.lesson .predict input[name=guess]')
      if (choice instanceof HTMLInputElement) choice.focus()
    })
    show.dataset.loan='full'
    recap.append(el('small','note',lesson.notice),el('h2','section-title',lesson.question),
      el('p','scene','还掉借来的钱，股价变动造成的差额都留给自己。'),
      revisit({id:otherMarket,part:1,label:'回看'+(otherMarket==='U9'?'美股':'A 股')+'的那笔账'},'第 '+id.slice(1)+' 章第 1 节'))
    const actions=el('nav','section-nav')
    actions.append(show,link(studyPath(id,2),'接着查'+(id==='A33'?'沪市':'美股')+'的规则','button-primary next-section'))
    page.append(recap,actions)
    return page
  }
  const sketch = id==='A9'?weekQuestion(part):id==='A10'?patternsQuestion(part):id==='A11'?tradesQuestion(part):null
  const chartLesson = /^A(?:9|10|11|12|13|14|15|16)$/.test(id)
  const compactExperiment=chartLesson || (id==='A8' && part===2) || (isObservation(id) && Number(id.slice(1))>=17) ||
    (isUsTrial(id) && Number(id.slice(1))>=6)
  if (compactExperiment) page.classList.add('chart-lesson')
  const intro = el('header','measure')
  const first = book.parts[0] === part
  const compactMoney = id==='F1' && part>=2 && part<=5
  const foldMoney = scripted || compactMoney || (id==='F1' && first)
  if (foldMoney) page.classList.add('money-opening')
  const fromCredit=id==='U10'&&first&&trip?.from==='learn/A33/6'
  if (first) {
    intro.append(el('p','lead',unit.intro ?? chapter.goal + '。'))
    const recall = el('details','recall')
    if (lesson.remember) recall.classList.add('short-options')
    if(fromCredit) {
      recall.open=true
      recall.append(el('summary','','先想一想'),predict(arrivalQuestion,'arrival',record.arrival??={},'recall'))
    } else recall.append(el('summary','','开始前，先回想一下'),predict(unit.recall,'recall',record,'recall'))
    if (id === 'F1' || scripted) {
      recall.open = answers.guess == null
      recall.querySelector('summary').textContent = '开章题 · 模拟情境'
      if (id==='F1') intro.append(link(studyPath('F2',1),'直接看「股票是什么」 →','text-link note'))
    }
    intro.append(recall)
  }
  if (lesson.remember || lesson.related) {
    const bridge = el('p','bridge')
    if (lesson.remember) bridge.append(el('span','reminder',lesson.remember))
    for (const target of fromCredit?[]:[lesson.review,lesson.related]) {
      if (target) bridge.append(' ',revisit(target,'第 ' + id.slice(1) + ' 章第 ' + part + ' 节'))
    }
    if (id==='U6' && part===1) bridge.append(' ',chartGuide('美股第 6 章第 1 节'))
    if (chartLesson) bridge.append(' ',lookup(db.chartLookup ??= {},save))
    intro.append(bridge)
  }
  intro.append(el('small','note',lesson.notice ?? (id === 'F2' && part === 6 ? '资料实例' : '模拟数据')),
    el('h2','section-title',lesson.question),el('p','scene',lesson.scene))
  if (id==='F17'&&part===6) appendCertificates(intro,db)
  if (example) intro.prepend(el('p','note','示范记录 · 与你自己的记录分开'))
  if (id==='A33' && part===6 && available('U10')) {
    intro.querySelector('.scene').append(' ',revisit({id:'U10',part:1,label:'先看期权是什么'},'第 33 章第 6 节'))
  }
  if (lesson.condition) intro.append(el('p','bench-formula',lesson.condition))
  if (sketch) intro.append(sketch)
  const replies = responses[id]?.[part]
  const instruction = el('p','instruction',lesson.action)
  const lab = el('div','lab')
  const outcome = el('div','measure outcome')
  const reason = el('details','reason')
  const why = el('p','why',lesson.why)
  reason.append(el('summary','','动手后，记住这一点'),why)
  // 只从当前试算重读例子，避免刷新、退一步或换方案后留下旧数字。
  function refreshExample() {
    if (lesson.exampleNow) why.textContent = lesson.exampleNow(record,db) + lesson.why
  }
  let finalCase
  function updateReason() {
    // 早期的作品卡和感受选择没有单独的开头题，续读时仍能直接看已做的部分。
    const continuing = (lesson.activity==='listing' && Object.keys(record.art?.listing ?? {}).length>0) ||
      (lesson.activity==='reaction' && record.art?.thought!=null)
    const waiting = answers.guess == null && (scripted || !continuing)
    instruction.hidden = lab.hidden = outcome.hidden = waiting
    if (finalCase) finalCase.hidden = waiting
    if (sketch) sketch.hidden = !waiting
    if (waiting) return
    if (lesson.remember) {
      outcome.hidden = !record.tried
      reason.hidden = !record.tried || !!record.art?.filling
    }
    if (lesson.activity === 'listing') {
      outcome.hidden = Object.keys(record.art?.listing ?? {}).length < works.length
    } else if (id === 'F2' && part === 4) {
      outcome.hidden = ![1,2,3,4].every(i=>record.art?.can?.[i]!=null)
    } else if (lesson.activity === 'reaction') {
      outcome.hidden = record.art?.later == null
    }
    if (lesson.activity === 'expectation') {
      // 先留出比较两个数的机会，由读者自己点开原因。
      reason.open = false
      return
    }
    if (record.tried) reason.open = true
  }
  const held = lesson.revealAtResult
    ? delayedPrediction(lesson.guess,answers,replies,!!record.art?.tried)
    : null
  const guess = held?.box ?? predict(lesson.guess,'guess',answers,'guess',replies)
  if (id==='F1' || scripted) guess.classList.remove('short-options')
  guess.addEventListener('change',() => {
    if ((id==='F1' || scripted) && first) intro.querySelector('details.recall').removeAttribute('open')
    updateReason()
    refreshBar()
    keepInView(guess)
  })
  intro.append(guess)
  const marketLesson = id==='A4' || id==='U3'
  const foldGuess = (compactExperiment || foldMoney || marketLesson) ? foldAnswered(intro,guess,lab,record,lesson.guess,save) : null
  // 第 17 章开始核对金额时，窄屏给两本账让出空间，仍能原地改选。
  let selfGuessReady = false
  function foldPassedSelfGuess() {
    if (id!=='F17' || part!==6 || selfGuessReady || record.guess==null ||
        !matchMedia('(max-width: 420px)').matches ||
        !lab.querySelector('.bench-surface > [data-real-money-gate="open"]')) return
    selfGuessReady = true
    page.classList.add('self-check-lesson')
    const keepOpen = !!record.guessOpen
    const close = foldAnswered(intro,guess,lab,record,lesson.guess,save,keepOpen)
    if (!keepOpen) close()
  }
  if (compactMoney) {
    const toggle = /** @type {HTMLButtonElement} */ (intro.querySelector('.guess-toggle'))
    const scene = /** @type {HTMLElement} */ (intro.querySelector('.scene'))
    syncMoneyGuess = () => {
      if (narrowReader.matches) {
        if (!record.tried || record.guess==null) return
        if (record.guessOpen) toggle.hidden = false
        else {
          const hadFocus = guess.contains(document.activeElement)
          foldGuess?.()
          if (hadFocus) toggle.focus({preventScroll:true})
        }
      } else {
        const hadFocus = toggle===document.activeElement
        guess.hidden = scene.hidden = false
        toggle.hidden = true
        const selected = guess.querySelector('input:checked')
        if (hadFocus && selected instanceof HTMLInputElement) selected.focus({preventScroll:true})
      }
    }
    syncMoneyGuess()
  }
  intro.append(instruction)
  page.append(intro)
  if (['depth','stop'].includes(String(lesson.activity))) lab.classList.add('measure')
  lab.append(activity(lesson,record,part,id,example))
  foldPassedSelfGuess()
  refreshExample()
  // 同图换经过时，第四次搭配只开放练习。把收起猜题提前到“合上两种经过”，避免挪动报价。
  const compareStories=lesson.activity==='traces' && part===3
  function foldBeforeComparison() {
    if (compareStories && record.art?.sample?.covered && !record.guessOpen) foldGuess?.()
  }
  foldBeforeComparison()
  if (held) lab.querySelector('.bench-result').after(held.anchor)
  /** @param {Event} event */
  function tried(event) {
    // 读对照资料或账本时保留刚才的答题反馈。
    if (id==='U3' && part===1 && event.target instanceof Element && event.target.closest('summary')) return
    if (document.querySelector('.trade[open]')) return
    refreshExample()
    refreshBar()
    if (foldMoney && (scripted || first || narrowReader.matches) && !record.guessOpen) foldGuess?.()
    foldPassedSelfGuess()
    if (lesson.remember) {
      foldBeforeComparison()
      if (!record.art?.tried) return
      if (!compareStories) foldGuess?.()
      held?.reveal()
      if (record.tried) {
        reason.hidden = !!record.art.filling
        return
      }
    }
    if (marketLesson && !record.tried) foldGuess?.()
    record.tried = true
    updateReason()
    save()
  }
  for (const event of ['change','input','click','submit','tradeconfirmed']) lab.addEventListener(event,tried)
  updateReason()
  page.append(lab)
  if (lesson.assumption) outcome.append(el('p','note',lesson.assumption))
  outcome.append(reason)
  if (lesson.terms) {
    const words = el('details','terms')
    words.append(el('summary','','再看一眼这些词'))
    for (const [name,meaning] of Object.entries(lesson.terms)) {
      const [first,...rest] = Array.isArray(meaning) ? meaning : [meaning]
      const line = el('p')
      line.append(el('strong','',name + '　'),first)
      words.append(line,...rest.map(text=>el('p','',text)))
    }
    outcome.append(words)
  }
  for (const insight of [lesson.insight,...(lesson.extraInsights ?? [])]) {
    if (!insight) continue
    const more = el('details','terms')
    more.append(el('summary','',insight.title),el('p','',insight.text))
    outcome.append(more)
  }
  if (lesson.review && !lesson.remember) {
    const {id,part,label} = lesson.review
    outcome.append(link(studyPath(id,part),label + ' →','text-link'))
  }
  if (lesson.activity === 'scam') {
    const real = el('details','terms')
    real.append(el('summary','','真实案例 · 一分钱的课，后来发生了什么'),el('p','',caseNote))
    const verify = el('details','terms')
    verify.append(el('summary','','到哪里核实或举报'),el('p','',verifyNote))
    outcome.append(real,verify)
  }
  const sources = references(id,part)
  const afterFeedback = id==='F6' && part===4
  if (sources && !afterFeedback) outcome.append(sources)
  const exercise=independent(lesson.exercise,answers,record)
  if (id==='U3' || scripted) {
    // 也可以跳过演示直接答题。只收起猜题，不把这次答题记成操作图表。
    if (!record.tried && record.message && !record.guessOpen) foldGuess?.()
    exercise.addEventListener('submit',()=>foldGuess?.(),true)
  }
  if (id==='F1' || scripted) exercise.classList.remove('short-options')
  outcome.append(exercise)
  if (sources && afterFeedback) {
    // 论文的说明会直接提示练习答案。按这次作答的批语恢复，旧完成标记不代替答题。
    const showSource = ()=>{
      if (answers.message) exercise.after(sources)
      else sources.remove()
    }
    exercise.addEventListener('submit',showSource)
    showSource()
  }
  if (priorExercise) {
    const earlier = el('details','terms')
    earlier.append(el('summary','','查看上次的旧题记录'),
      el('p','',priorExercise.prompt), el('p','','当时填写或选择了「'+priorExercise.display+'」。'))
    if (priorExercise.message) earlier.append(el('p','',priorExercise.message))
    outcome.append(earlier)
  }
  if (id==='A13' && part===4) showVarianceDraft(exercise)
  if(id==='U10'&&part===4) showValueParts(exercise,lesson.exercise)
  if (id==='A8' && part===2) outcome.append(reconnectCheck(record.art ??= {},save))
  if (compactExperiment) {
    page.classList.add('worked-lesson')
    foldWorkedExample(lab,exercise)
  }
  const parts = book.parts
  const index = parts.indexOf(part)
  const next = parts[index+1]
  const previous = parts[index-1]
  const ending = id==='A8' ? '' : storyPath(book.key)
  if (!next && endings[id] && !ending) {
    page.append(outcome)
    finalCase = el('section','vignette')
    finalCase.hidden = lab.hidden
    finalCase.append(el('h2','','串起来试试'),el('p','note','模拟数据 · 做完可以换一组数字重来。'),
      vignette(record.ending ??= {},save,endings[id]))
    page.append(finalCase)
  }
  const tail = el('div','measure outcome')
  const footer = el('nav','section-nav')
  if (previous) footer.append(link(studyPath(id,previous),'上一节','button-secondary'))
  if (next) {
    const forward = link(studyPath(id,next),'','button-primary next-section')
    forward.append(el('small','','下一节'),el('span','',chapter.sections[next-1] + ' →'))
    footer.append(forward)
  } else {
    footer.append(ending ? link(ending,'章末小情景　串起来试试 →','button-primary') :
      link('exam/' + book.key,'做小考 →','button-primary'))
  }
  if((id==='A34'||id==='U12')&&!example) tail.append(replayAccount(db,id,id==='U12'?newNight:newRun,path=>{
    save()
    if(location.hash==='#'+path) render()
    else location.hash=path
  }))
  tail.append(footer)
  const links = el('nav','shortcuts')
  links.append(link('chapter/' + id,'小节目录'),link('exam/' + book.key,'直接做题'),link('map','课程地图'))
  tail.append(links)
  if (!outcome.parentElement) page.append(outcome)
  page.append(tail)
  // 同一时间只展开一份补充说明。切换时保留回想题的作答与互动数据。
  if (lesson.remember) {
    for (const note of page.querySelectorAll('details')) note.setAttribute('name','lesson-note')
  } else if (id==='U3') {
    for (const note of page.querySelectorAll('details:not(.reason)')) note.setAttribute('name','lesson-note')
  }
  return page
}

/** @param {import('./catalog.js').Chapter} chapter */
function readStory(chapter,book) {
  const {id,title} = chapter
  const part = book.parts.at(-1)
  const record = progress(db,id,part)
  if (id==='F1') prepareMoney(record)
  prepareLesson(id,record)
  if (id==='A33') prepareCreditStory(record.ending ??= {})
  // 试算可随时从目录重开并续做，不挪动读课文的书签。
  if (!isUsTrial(id) && !isObservation(id)) rememberPlace(db,{id,part,story:true})
  save()
  const page = el('article','vignette')
  const footer = el('nav','section-nav')
  footer.append(link(studyPath(id,part),'上一节','button-secondary'),
    link('exam/' + book.key,'做小考 →','button-primary'))
  page.append(el('p','eyebrow',title + (book.label ? ' · '+book.label : '') + ' · ' + (chapter.task ?? '章末小情景')),el('h1','','串起来试试'),
    el('p','note',isUsTrial(id) ? chapterNote(id)+' · 约 3 至 5 分钟。只用题中人物的独立副本。' : id==='A1' ? trial+' · 约 3 至 5 分钟。只在纸上判断，不提交申请。' :
      id==='F1' ? '模拟数据 · 利率和涨跌幅都是假设，多取回的 100 元不算进余额。选完四步再看结果。' :
      isTrial(id) ? trialNote(id)+' · 约 3 至 5 分钟。换一组再试，不改变原账户。' : '模拟数据 · 约 3 到 5 分钟。看看每一步的结果，做完可以换一组数字重来。'),
    id==='F17' ? scoreSheet(record.ending ??= {},save) :
      vignette(record.ending ??= {}, save, endings[book.key]))
  const check = stageChecks[id]
  if (check) page.append(link(check.path,check.label+' →','text-link'))
  if (id==='A5') page.querySelector('.art-vignette-content').before(roundingDetails())
  if (id==='F10') page.append(decisionSheet(record.ending.plan ??= {draft:{}},save))
  page.append(footer)
  return page
}

function destination() {
  const [route,sub] = location.hash.slice(1).split('/')
  const old = oldPath(route,sub)
  if (old) history.replaceState(null,'','#' + old)
  return old || location.hash.slice(1) || '0'
}

function render() {
  syncMoneyGuess = undefined
  remember()
  const path = destination()
  followReview(path)
  const [route, sub, number] = path.split('/')
  const id = route === 'compare' ? 'compare' : sub
  const chapter = route!=='map' && route!=='progress' && available(id) ? findChapter(id) : null
  const part = route === 'compare' ? 1 : Number(number)
  const reading = route === 'learn' || route === 'compare'
  const key = chapter?.volumes ? id+'/'+number : id
  const book = chapter && volumeByKey(key)
  if (isTrial(chapter?.id) && !isObservation(chapter.id) && !db.aShare) {
    db.aShare = {...initialAccount}
    save()
  }
  const start = route === '0'
  document.body.classList.toggle('start',start)
  cover.hidden = !start
  for (const node of [win,rail,skip]) node.toggleAttribute('hidden',start)
  applyPalette()
  if (start) {
    document.title = 'Kirito投资小课堂'
    main.replaceChildren()
    home()
  } else {
    let page
    if (chapter && reading && Number.isInteger(part) && units[id].parts[part]) page = readSection(chapter,part)
    else if (chapter && route==='stage' && stageChecks[id]) {
      const record = progress(db,id,book.parts.at(-1))
      page = stageCheck(stageChecks[id],record.stageCheck ??= {},save)
    } else if (chapter && route === 'story' && id==='A8') page = watchStory(db,save)
    else if (chapter && route === 'story' && book && storyPath(key) && endings[key]) page = readStory(chapter,book)
    else if (chapter && route === 'exam' && book) page = exam(chapter,book)
    else if (chapter) page = chapterPage(chapter)
    else if (route === 'trial') page = trialPage(id,number)
    else if (route === 'tools') page = toolbox(sub)
    else if (route === 'desk') page = historyPage()
    else if (route === 'settings') page = settings()
    else page = mapPage(route === 'progress')
    if ((route==='story'||route==='exam') && /^A(?:9|10|11|12|13|14|15|16)$/.test(id) && chapter?.sections.length) {
      const shortcuts=el('div','chart-lookup')
      shortcuts.append(lookup(db.chartLookup ??= {},save))
      page.prepend(shortcuts)
    }
    main.replaceChildren(page)
    showWindow(page,chapter,part,route,book)
    main.focus({preventScroll:true})
    if (route !== 'trial') restore(path)
    else main.scrollTop = 0
    const quantity = page.querySelector('.quantity-review')
    if (quantity) keepInView(quantity)
    if (route === 'map' || route === 'progress') {
      const entry = document.getElementById('entry-' + sub)
      if (entry instanceof HTMLDetailsElement) entry.open = true
      const target = entry ?? document.getElementById('block-' + sub)
      if (target) jump(target)
    }
  }
  refreshBar()
  sceneChanged()
}

skip.addEventListener('click',event => { event.preventDefault(); jump(main) })
upgradeFoundation(db,partsOf)
for (const [key,section] of Object.entries(db.study ?? {})) prepareLesson(key.split('/')[0],section)
restoreTools(db)
bindMenu()
startSky(openMenu)
startMusic()
window.addEventListener('hashchange',render)
narrowReader.addEventListener('change',()=>syncMoneyGuess?.())
window.addEventListener('pagehide',event => { if (!event.persisted) remember() })
document.addEventListener('balancechange',refreshBar)
main.addEventListener('scroll',() => {
  if (main.querySelector('.lesson > .vignette')) refreshBar()
},{passive:true})
render()
