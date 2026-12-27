import {el, link} from './dom.js'
import {examKey} from './exam.js'
import {db} from './store.js'

// 菜单序号可变。sample 是已保存的答卷、进度和收藏链接使用的固定编号。
/** @type {Array<{title:string, goal:string, sample?:1|2}>} */
const outline = [
  {title:'动真钱之前', goal:'先算应急金、负债和能承受的损失'},
  {title:'股市基本运行逻辑', goal:'股票是什么，股价为什么变，买了以后去哪儿看盈亏'},
  {sample:2, title:'交易实操', goal:'看懂市价单、限价单和止损单，逐档算成交额'},
  {sample:1, title:'持仓与补仓', goal:'算持仓盈亏，判断补仓后能否承受再跌'},
  {title:'仓位管理', goal:'按风险预算决定股数与退出条件'},
  {title:'基金与指数投资', goal:'分散持仓，安排定投和再平衡'},
  {title:'技术分析', goal:'读价格和成交量，检验证据强弱'},
  {title:'基本面分析', goal:'从三张报表判断公司怎样赚钱'},
  {title:'股票估值', goal:'用不同假设估出价格区间'},
  {title:'宏观经济', goal:'理解利率、通胀与经济周期'},
  {title:'做空与杠杆', goal:'计算借钱交易会放大多少损失'},
  {title:'期权', goal:'分清权利、义务与时间价值'},
  {title:'投资心理学', goal:'辨别追涨、从众与沉没成本'},
  {title:'量化投资', goal:'检查回测、概率和过拟合'},
  {title:'人工智能辅助投资', goal:'查资料、核实来源、识别错误'},
  {title:'A 股实战专题', goal:'在风险约束下检验交易规则'},
  {title:'综合模拟实战', goal:'记录两地模拟账户，按规则复盘'}
]

export function mapPage(progress) {
  const root = el('section')
  root.append(el('h1','',progress ? '建设进度' : '课程列表'))
  if (progress) root.append(el('p','','两课已开放，其余课程准备中。'))
  const list = el('ol','course-list')
  outline.forEach(({title, goal, sample}, i) => {
    const entry = el('li')
    const row = sample ? link('lesson/' + sample,'','course-row') : el('div','course-row')
    const copy = el('div')
    copy.append(el('strong','',title),el('small','',goal))
    const done = sample && db[examKey(sample, db.market ?? 'us')]?.passed
    row.append(el('span','number', String(i).padStart(2,'0')), copy,
      el('small','',sample ? done ? '✓ 已通过' : db.lastSample === sample ? '继续学习' : '开始学习' : '准备中'))
    entry.append(row)
    list.append(entry)
  })
  root.append(list)
  return root
}

export function historyPage() {
  const root = el('section')
  root.append(el('h1','','学习档案'),el('p','note','仅保存在本机浏览器。两地练习独立记录。'))
  for (const {title, sample:lesson} of outline) {
    if (!lesson) continue
    root.append(el('h2','',title))
    for (const market of ['us','cn']) {
      const data = db[examKey(lesson,market)]
      const region = market === 'us' ? '美股' : 'A 股'
      root.append(link('lesson/' + lesson + '/' + market,region + ' · ' +
        (data?.passed ? '已通过' : data ? '继续练习' : '开始学习')))
      for (const attempt of data?.attempts ?? []) {
        const n = Object.values(attempt.results).filter(item => item.ok).length
        root.append(el('p','note',new Date(attempt.at).toLocaleString('zh-CN') + '　' + n + ' / 6 正确'))
      }
    }
  }
  if (db.history.length) root.append(el('p','note','已保留旧版答题记录 ' + db.history.length + ' 条。'))
  return root
}
