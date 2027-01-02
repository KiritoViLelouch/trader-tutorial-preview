import {el} from './dom.js'
import {actions, facts, fold, grid, heading} from './trial-five-weekly-controls.js'

/** @typedef {ReturnType<import('./trial-five-weekly-controls.js').fields>} Fields */
/** @typedef {ReturnType<import('./trial-five-ledger.js').schedule>} Schedule */
/** @typedef {import('./trial-records.js').Ledger} Ledger */
/** @typedef {Record<string, any>} Draft */

export const setupPages = ['选两本账各记什么','选从哪天开始、两本各用多少钱','写下模拟买卖的数量和费用','写下亏到什么时候先停手']
export const signPages = ['选下周打算怎么做','写理由和日期','写数量和金额','写下什么时候卖掉或撤回下周的单','写下什么时候再看']

/** @param {Fields} ui @param {Draft} config @param {number} page @param {string} unit @param {string} market */
export function setupSheet(ui,config,page,unit,market) {
  const box = el('div','s5w-stack')
  if (page===0) {
    box.append(heading(setupPages[page]),grid(
      ui.field(config,'symbol','想跟踪的股票或基金代码'),
      ui.choose(config,'kind','你跟踪的是哪一种？',[['stock','普通股票'],['fund','宽基指数基金']]),
      ui.field(config,'base','对照用的宽基指数基金代码')
    ),el('p','note','两样东西都要在同一个市场，用同一种货币。只想看宽基基金时，两格可以写同一只。'))
  } else if (page===1) {
    box.append(heading(setupPages[page],'每周五收盘后对账。从当地周五收盘到周日，可以写下周的单。遇到休市，先去看公告。'),
      grid(ui.field(config,'start','起始周五（'+(market==='A'?'当地交易日':'美东当地日期')+'）','date'),
        ui.field(config,'capital','两本账各从多少模拟资金开始（'+unit+'）','number','填 0 就只观察。练习中，两本账都不要往里加钱，也不要取钱。')))
  } else if (page===2) {
    box.append(heading(setupPages[page],'写下练习时每批有多少股或份，以及一笔买卖要花多少。把税和费用都算上。'),
      grid(ui.field(config,'lot','你跟踪的股票或基金，一批有多少？','integer'),
        ui.field(config,'baseLot','做对照的基金，一批有几份？','integer'),
        ui.field(config,'buyFee','你的账里，每次买入要付多少（'+unit+'）','number'),
        ui.field(config,'sellFee','你的账里，每次卖出要付多少（'+unit+'）','number'),
        ui.field(config,'baseFee','只买基金的账，每次买入要付多少（'+unit+'）','number')),
      ui.sentence(config,'tax','这两本练习账怎么算税和费用？',[
        '两本账都按提前写好的费用来练习。我填的金额已经包含模拟税费。','我把税算进了费用里。没有买到或卖掉，就不扣费用。'
      ]))
  } else {
    box.append(heading(setupPages[page],'想想账户从最高的时候跌多少，你会先停下新的买入。把这个数写下来。'),
      ui.field(config,'stop','从最高的时候跌了百分之几，就先不再买（%）','number'),
      fold('看看两本账的设置有没有写错',facts([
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
    box.append(heading('写下周的单','这张单只给下周用，约在 '+when.nextDate+' 查。本机会记下每一版和保存时间，你仍然可以自己改记录。'))
    if (ledger.paused) box.append(el('p','note','你在这台设备上留过暂停记录。'+ledger.paused))
    box.append(ui.choose(order,'action','我打算',Object.entries(actions)))
  } else if (page===1) {
    box.append(heading(signPages[page]),
      ui.sentence(order,'reason','我为什么这样做？',[
        '我查过了，条件还符合。我按原计划做。','我先继续持有，下周再看原来的条件。','资料还不齐。我等查到以后再决定。'
      ]),
      ui.field(order,'evidenceDate','你用来判断的消息是哪天的？','date'))
  } else if (page===2) {
    if (order.action==='hold'||order.action==='wait') {
      box.append(heading('这周不买也不卖'),
        facts([['买卖数量','0 '+quantity],['连费用一共付多少','0 '+unit]]))
    } else {
      const buy = order.action==='buy'
      box.append(heading(signPages[page],'每批是 '+config.lot+' '+quantity+'。整张买单如果超过你写的上限，这次就不买。'),
        grid(ui.field(order,'qty','数量（'+quantity+'）','integer'),
          ui.field(order,'price',buy?'买入最高价（'+unit+'／'+quantity+'）':'卖出最低价（'+unit+'／'+quantity+'）','number',buy?'到约好的那天，只用收盘价来判断。':'不设最低卖价就填 0。'),
          ui.field(order,'cap','连费用一共最多花多少（'+unit+'）','number',buy?'把这次买入要付的费用也算上。':'只卖出时，没有买入支出，可以填 0。')),
        ui.check(order,'borrowed','这张单需要借钱或借股'))
    }
  } else if (page===3) {
    box.append(heading(signPages[page]))
    if (order.action==='buy') {
      box.append(grid(
        ui.field(order,'exitPrice','假如按计划卖出，每股或每份卖多少（'+unit+'／'+quantity+'）','number'),
        ui.field(order,'lossLimit','按计划卖出，你最多能接受亏多少（'+unit+'）','number'),
        ui.field(order,'fullLimit','这笔钱全没了，你最多受得了多少（'+unit+'）','number')
      ),el('p','note','用你填的卖价估计会亏多少。到时可能卖得更低，还要想想能不能承受整笔都亏掉。'))
    }
    box.append(ui.sentence(order,'exit','什么情况要卖掉、撤回这张单，或回来再看？',[
      '当初让我做这个决定的事要是变了，我先停下，重新去查。','如果已经亏到我写好的那条线，我先不再买。','到下次检查的日子，我再看公告和原计划。'
    ]))
  } else {
    box.append(heading(signPages[page]),
      ui.sentence(order,'unfilled','没有买到或卖掉，怎么办？',[
        '我先留着手里的，下周重查，再写一张单。','我不追着价格买。到下次检查的日子再看。','继续等，先把缺的资料找齐。'
      ]),
      ui.field(order,'review','下次哪一天再看？','date','约好下一个周五查账，日期是'+when.nextDate+'。'))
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
