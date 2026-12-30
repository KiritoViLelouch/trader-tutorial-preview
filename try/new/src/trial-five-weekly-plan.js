import {el} from './dom.js'
import {actions, facts, fold, grid, heading} from './trial-five-weekly-controls.js'

/** @typedef {ReturnType<import('./trial-five-weekly-controls.js').fields>} Fields */
/** @typedef {ReturnType<import('./trial-five-ledger.js').schedule>} Schedule */
/** @typedef {import('./trial-records.js').Ledger} Ledger */
/** @typedef {Record<string, any>} Draft */

export const setupPages = ['选跟踪品种','约开始日和本金','写下模拟费表','定停手线']
export const signPages = ['选动作','写理由和日期','写数量和金额','设退出条件','约下次检查']

/** @param {Fields} ui @param {Draft} config @param {number} page @param {string} unit @param {string} market */
export function setupSheet(ui,config,page,unit,market) {
  const box = el('div','s5w-stack')
  if (page===0) {
    box.append(heading(setupPages[page]),grid(
      ui.field(config,'symbol','跟踪品种的代码'),
      ui.choose(config,'kind','跟踪品种类型',[['stock','普通股票'],['fund','宽基指数基金']]),
      ui.field(config,'base','对照用的宽基指数基金代码')
    ),el('p','note','两样都用同市场、同币种的品种。想只跟踪宽基，两格可填同一只。'))
  } else if (page===1) {
    box.append(heading(setupPages[page],'每周五收盘后核账。当地周五正常收盘后至周日能签未来单。休市先核公告。'),
      grid(ui.field(config,'start','起始周五（'+(market==='A'?'当地交易日':'美东当地日期')+'）','date'),
        ui.field(config,'capital','两本各放的模拟本金（'+unit+'）','number','填零只观察。期间两本都不另存入或取走。')))
  } else if (page===2) {
    box.append(heading(setupPages[page],'登记你练习时采用的整批单位和每笔假设费用，先把税费算进去。'),
      grid(ui.field(config,'lot','跟踪品种每批数量','integer'),
        ui.field(config,'baseLot','基准每批份数','integer'),
        ui.field(config,'buyFee','本人每次买入费用（'+unit+'）','number'),
        ui.field(config,'sellFee','本人每次卖出费用（'+unit+'）','number'),
        ui.field(config,'baseFee','基准买入费用（'+unit+'）','number')),
      ui.sentence(config,'tax','模拟税费口径',[
        '两边按事先抄好的总费用练习，金额已包含模拟税费。','本次假设费用含税，未成交不收。'
      ]))
  } else {
    box.append(heading(setupPages[page],'本金、单位和费率确定后，给账户定一条停止新增的线。'),
      ui.field(config,'stop','总值从高点跌到多少时停新增（%）','number'),
      fold('核对建账资料',facts([
        ['市场和币种',(market==='A'?'A 股':'美股')+' · '+unit],
        ['跟踪品种',config.symbol||'待填'],['对照基金',config.base||'待填'],
        ['起始周五',config.start||'待填'],['每本本金',config.capital?config.capital+' '+unit:'待填']
      ])))
  }
  return box
}

/** @param {Fields} ui @param {Draft} order @param {number} page @param {Schedule} when @param {Ledger} ledger @param {string} unit */
export function planSheet(ui,order,page,when,ledger,unit) {
  const box = el('div','s5w-stack')
  const config = ledger.details.config
  const quantity = config.kind==='fund'?'份':'股'
  if (page===0) {
    box.append(heading('写下周的单','只给未来一周签。约定日 '+when.nextDate+'。本机会保留每版和时间，不能防止人为改动。'))
    if (ledger.paused) box.append(el('p','note','本机留有暂停记录 · '+ledger.paused))
    box.append(ui.choose(order,'action','我打算',Object.entries(actions)))
  } else if (page===1) {
    box.append(heading(signPages[page]),
      ui.sentence(order,'reason','签单理由',[
        '仍符合已核对的条件，按原计划处理。','先维持持有，下周再对一次原条件。','资料还没齐，等查到后再判断。'
      ]),
      ui.field(order,'evidenceDate','这条依据的日期','date'))
  } else if (page===2) {
    if (order.action==='hold'||order.action==='wait') {
      box.append(heading('这周不增加买卖'),
        facts([['买卖数量','0 '+quantity],['含费总支出','0 '+unit]]))
    } else {
      const buy = order.action==='buy'
      box.append(heading(signPages[page],'跟踪品种每批 '+config.lot+' '+quantity+'。整单超限就照原条件留空。'),
        grid(ui.field(order,'qty','数量（'+quantity+'）','integer'),
          ui.field(order,'price',buy?'买入最高价（'+unit+'／'+quantity+'）':'卖出最低价（'+unit+'／'+quantity+'）','number',buy?'只按约定收盘判断。':'允许不设最低价时填 0。'),
          ui.field(order,'cap','含费总支出上限（'+unit+'）','number',buy?'算入本次费用。':'卖出没有买入支出可填 0。')),
        ui.check(order,'borrowed','这张单需要借钱或借股'))
    }
  } else if (page===3) {
    box.append(heading(signPages[page]))
    if (order.action==='buy') {
      box.append(grid(
        ui.field(order,'exitPrice','用于计算计划损失的退出价（'+unit+'／'+quantity+'）','number'),
        ui.field(order,'lossLimit','能接受的计划损失上限（'+unit+'）','number'),
        ui.field(order,'fullLimit','整笔拿不回来时，最多能承受多少（'+unit+'）','number')
      ),el('p','note','退出价用来估算计划损失。下次可能跌得更多，另按整笔损失把关。'))
    }
    box.append(ui.sentence(order,'exit','什么情况要退出、撤回或重新看',[
      '若支撑原决定的事实变化，先暂停并复查。','触及我定的停止新增线时，先停新增。','按下次检查日重看公告和原计划。'
    ]))
  } else {
    box.append(heading(signPages[page]),
      ui.sentence(order,'unfilled','这周没成交怎么办',[
        '保留原持仓，下周重新核查并重签。','不追价，到下次检查日再看。','继续等，先把缺的资料找齐。'
      ]),
      ui.field(order,'review','下次复查日','date','当前约定的未来周五是 '+when.nextDate+'。'))
  }
  return box
}

/** 不动的单保留理由。与交易数量和支出有关的数是零。 */
export function orderInput(draft) {
  const quiet = draft.action==='wait'||draft.action==='hold'
  const trade = {...draft,borrowed:!!draft.borrowed}
  if (quiet) Object.assign(trade,{qty:'0',price:'0',cap:'0',exitPrice:'0',lossLimit:'0',fullLimit:'0',borrowed:false})
  if (draft.action==='sell') Object.assign(trade,{exitPrice:'0',lossLimit:'0',fullLimit:'0'})
  return trade
}
