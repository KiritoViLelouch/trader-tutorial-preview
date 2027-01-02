import {plate} from './alert.js'
import {el} from './dom.js'
import {money} from './numbers.js'
import {feedback} from './tasks.js'
import {chooseReason,journalReport,meanTask,netTask} from './methods-story.js'

/** @typedef {import('./methods-story.js').Report} Report */
const note = text=>el('p','note',text)
const signed = n=>money(n,0,true)

/** 先只给选中的一行，平均数算对才显示两行。
 * @param {Report} report @param {number} column @param {boolean} show */
function figures(report,column,show) {
  const table = el('table','report-original')
  table.append(el('caption','',report.label+' · 每笔盈亏（元）'))
  const head = table.createTHead().insertRow()
  for (const title of ['费用','一','二','三','四',...(show?['平均']:[])]) head.append(el('th','',title))
  const body = table.createTBody()
  function line(label,values,mean) {
    const row = body.insertRow()
    const title = el('th','',label)
    title.scope = 'row'
    row.append(title)
    for (const n of values) row.append(el('td','',signed(n)))
    if (show) row.append(el('td','',signed(mean)))
  }
  if (show || column===0) line('未扣',report.raw,report.before.average)
  if (show || column===1) line('已扣',report.net,report.after.average)
  return table
}

// 这里只呈现本人提交的成绩单，不用后来的金额规则、文字自查重新评判。
export function previousSheet(area,ending,key,index,choices,original) {
  const [period,column,,action] = choices
  const reading = ending.readings?.[[index,period,column].join('/')]
  const fields = ending.sheets?.[key]
  const {answers=[],passed} = ending.reviews[key]
  const report = journalReport(index,period)
  const {path,actions,label,after,drop,followed,rate} = report
  const task = meanTask(report,column,original)
  area.append(figures(report,column,true),el('h3','',task.prompt),note(task.hint))
  if (reading?.draft!=null) area.append(note('你的答案　'+reading.draft+' 元'),note(feedback(task,reading.draft).text))
  area.append(note('四笔共扣 '+4*report.fee+' 元。'+
    (original?'按已扣费一行，从 100 元出发，点出回撤最深的低处。':'用扣费后的连续余额量回撤。')))
  if (!original) area.append(note('最大一段跌幅从哪里开始？先点下跌前的高点，起点也能选。'))
  if (reading?.low===0) area.append(note('没有回撤'),note(original?'每一步都创了新高。':'找对了。余额从没跌到此前最高额以下。'))
  else if (reading?.low!=null) {
    if (!original) area.append(note('高点找到了，是 '+path.high+' 元。再点它后面跌到的低点。'))
    area.append(note('第 '+reading.low+' 笔'),note(original?'找到了。从 '+path.high+' 元跌到 '+path.low+' 元。':
      '找对了。从 '+path.high+' 元跌到 '+path.low+' 元。下一步用少掉的钱除以高点的余额。'))
  }
  const net = netTask(report)
  area.append(el('strong','',label+'，净合计 '+signed(after.net)+' 元。这四笔只说明本段结果。'),
    el('h3','',net.prompt),note(net.hint),note('你的答案　'+answers[0]+' 元'),
    note('余额（元）'+path.balances.join(' → ')+'。最大回撤用少掉的金额除以此前最高额，填百分数，四舍五入到两位小数。'),
    note('四次决定依次为'+actions.join('、')+'。执行率用照做次数除以 4，填整数百分数。'),
    note('最大回撤（%）　'+answers[1]),note('照做几次　'+answers[2]),note('执行率（%）　'+answers[3]))
  if (action===2) area.append(note((original?'含费金额':'模拟试算含费金额')+'（0 或 11 元）　'+answers[4]))
  if (fields) {
    area.append(el('h3','',chooseReason[action]),note(fields.reason),
      el('h3','','下一笔若没有事先记录哪一项，就只记观察？'),note(fields.stop))
  }
  if (!passed) return
  const result = el('p','answer-mark',original?'核对通过。':'数字已核对，文字已由你自查。')
  plate(result,true)
  area.append(result,note('净平均每笔 '+signed(after.average)+' 元，最大回撤 '+
    money(drop,drop?2:0)+'%。照做 '+followed+' 次，执行率 '+rate+'%。'))
  if (fields && original) area.append(el('p','bench-formula','第一笔设为 '+answers[4]+' 元。'+fields.reason+'。下一笔若没有事先记录'+fields.stop+'，就只记观察。'))
  if (fields && !original) area.append(el('p','bench-formula','模拟一股的试算金额为 '+answers[4]+' 元。'),
    note('你写的理由 · '+fields.reason),note('你写的停下条件 · '+fields.stop))
  area.append(note('共同基础到这里结束。你可以继续模拟，也可以暂不交易。'))
}
