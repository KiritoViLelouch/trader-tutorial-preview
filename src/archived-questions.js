// 只读对照用 1071cb4 的原句。旧档没有题面版本，不能靠日期或别章的记录来猜。
// 键为章号和从 1 开始的题号，依次放首考、补考与后来版本不同的部分。
/** @typedef {{title?:string,prompt?:string,options?:string[],hint?:string,why?:string}} Wording */
/** @type {Record<string, (Wording|null)[]>} */
const previous = {
  'F4/2': same({title:'六股一起卖'}),
  'F4/4': same({title:'同样赚二十元'}),
  'F4/5': same({title:'跌掉一半以后'}),
  'F6/1': [
    {prompt:'分两次买入，又一次卖完。每笔佣金 3 元，合计多少？'},
    {prompt:'一次买进，分三次卖完。每笔佣金 2 元，一共付多少？'}
  ],
  'F14/1': [
    {prompt:'成交价依次 6、9、5、8 元。按开高低收排，是哪一组？'},
    {prompt:'成交价依次 8、6、10、7 元。按开高低收排，是哪一组？'}
  ],
  'F15/1': same({hint:'三日均价＝含当天在内最近三个收盘价之和 ÷ 3。填整数。'}),
  'F16/1': [
    {prompt:'写好最多出 8 元，后来怕错过，花了 9 元，收在 11 元。'},
    {prompt:'写好最多出 12 元，后来怕错过，花了 13 元，收在 10 元。'}
  ],
  'A10/4': [
    {
      prompt:'向下空在 49 到 52 元之间。后来最高先到 51 元，再到 50 元。还余多少？',
      hint:'取后来最高值。余宽＝上边减这个值，最低为零，填整数元。'
    },
    {
      prompt:'向下空在 46 到 50 元之间。后来最高先到 47 元，再到 48 元。还余多少？',
      hint:'取后来最高值。余宽＝上边减这个值，最低为零，填整数元。'
    }
  ],
  'A12/2': [
    {why:'短线从下到上，今天中长相等，还没排齐。'},
    null
  ],
  'A12/3': same({options:['法则二', '法则三', '法则四']}),
  'A13/1': same({hint:'两日 RSI 初值＝涨额合计 ÷ 两日涨跌金额合计 × 100，填整数。'}),
  'A16/5': [
    {
      prompt:'旧线 53 元，最高收过 56 元，今天收 55 元。线离最高收盘 2 元，只上不下，明天在哪？',
      why:'最高收盘仍是 56 元，56 − 2 ＝ 54 元，不能跟着回落。'
    },
    {
      prompt:'旧线 55 元，最高收过 57 元，今天收 56 元。与最高收盘差 2 元，明天的线在哪？',
      why:'57 − 2 ＝ 55 元，旧线不往下挪。'
    }
  ],
  'A18/1': same({title:'两家公司都亏了，哪一行还能改变判断？'}),
  'A18/2': same({title:'两家公司都亏了，哪一行还能改变判断？'}),
  'A19/3': same({title:'同样从 100 到 101，哪段路更颠？'}),
  'A20/1': [
    {
      hint:'上涨占比＝上涨家数 ÷ 可比家数 × 100%。平盘算进分母，停牌不算。百分数保留两位小数。',
      why:'平盘有收盘，停牌没有。6 ÷（6 ＋ 3 ＋ 1）＝ 60%。'
    },
    {hint:'上涨占比＝上涨家数 ÷ 可比家数 × 100%。平盘算进分母，停牌不算。百分数保留两位小数。'}
  ],
  'A29/3': [
    {
      prompt:'深主板日均合格市值 19,999 元，公告限 2,000 股，其他条件满足。能报多少？',
      hint:'日均至少 10,000 元，每满 5,000 元给 500 股，不能超过公告上限。舍去不足一份的部分。'
    },
    {
      prompt:'深主板日均合格市值 9,999 元，公告限 2,000 股，其他条件满足。能报多少？',
      hint:'日均至少 10,000 元，每满 5,000 元给 500 股，不能超过公告上限。舍去不足一份的部分。'
    }
  ],
  'A33/5': [
    {prompt:'普通个人首次按中金所一般路径申请。该期货公司保证金账户连续五个交易日结算后可用依次为 49、51、52、53、54 万元。'},
    {prompt:'普通个人首次按中金所一般路径申请。该期货公司保证金账户连续五个交易日结算后可用依次为 50、51、52、53、54 万元。'}
  ],
  'U1/1': [
    null,
    {
      prompt:'境内个人把金额减到 5 美元，能用这笔便利化购汇款直买境外股票吗？',
      options:['不能', '金额小就能', '朋友用过就能'],
      why:'金额变小、朋友能操作，都没改变购汇用途。'
    }
  ],
  'U3/2': [
    {prompt:'前 5 分钟均价 40 美元，上下各 5%。全国最低卖价刚好降到 38 美元，15 秒过去，线上还有卖单。接下来呢？'},
    {prompt:'前 5 分钟均价 30 美元，上下各 10%。全国最低卖价降到 27 美元，第 8 秒，线上的卖单全部成交，最低卖价回到 28 美元。这次要停多久？'}
  ],
  'U4/4': same({hint:'按美东 2026 年 12 月。题中电子市场晚间夜盘算下一营业日，再数一个营业日。周末跳过。填几日。'}),
  'U10/5': [
    {why:'100 ＋ 30 × 100 − 45 × 100 ＝ −1,400 美元。'},
    {why:'100 ＋ 30 × 100 − 60 × 100 ＝ −2,900 美元。'}
  ],
  'U11/4': [
    {
      prompt:'18 个月前只并过一次，210 合 1。如今两边都触发普通一美元条件。只看累计例外，哪家不给普通整改期？',
      why:'过去一年没有并股。两年内累计倍数达到 200 要查纽交所，达到 250 还要查纳斯达克。'
    },
    {
      prompt:'18 个月前只并过一次，260 合 1。如今两边都触发普通一美元条件。只看累计例外，哪家不给普通整改期？',
      why:'过去一年没有并股。两年内累计倍数达到 200 要查纽交所，达到 250 还要查纳斯达克。'
    }
  ]
}

/** @param {Wording} text */
function same(text) {
  return [text, text]
}

/** @typedef {import('./tasks.js').Mark} Mark */
/** @typedef {import('./tasks.js').Task} Task */

/** 只有未作答的题才按这次显示的题面记版号。补考保留答对题的原版号。
 * F1 至 F6 的题面由 paperEdition 先确定，这里不重写它的标记。
 * @param {string} id @param {import('./tasks.js').Paper} paper */
export function markNewWording(id, paper) {
  if (paper.submitted) return
  paper.marks.forEach((mark, i) => {
    if (mark.ok || mark.draft || mark.otherDrafts?.some(Boolean)) return
    if (mark.edition != null && !(mark.edition === 1 && mark.turn > 0)) return
    if (previous[id + '/' + (i + 1)]) mark.edition = 2
  })
}

/** 只为旧卷还原可核对的原文。保留题库、选项序号和批改规则。
 * @param {string} id @param {number} i @param {Mark} mark @param {Task} task */
export function earlierWording(id, i, mark, task) {
  if (mark.edition != null && mark.edition !== 1) return undefined
  const change = previous[id + '/' + (i + 1)]?.[mark.turn % 2]
  if (!change) return undefined
  const {title, ...fields} = change
  const earlier = {...task, ...fields}
  if (id === 'U4' && change.hint) {
    earlier.also = task.also?.map(field => ({...field, hint:change.hint}))
  }
  return {title, task:earlier}
}

// 本分支的旧题库直接保留正式版。4c7c2d7 的同一道题只有题干不同。
const laterCommission = [
  '买入用了两张单，卖完用了一张单。每笔佣金 3 元，合计多少？',
  '买入用了一张单，卖完用了三张单。每笔佣金 2 元，一共付多少？'
]

/** 已知版本直接用该版，保留的旧题和本次补考的新题分别判断。
 * @param {string} id @param {number} i @param {Mark} mark @param {Task} task
 * @param {string} topic @param {number} [version] */
export function savedWording(id, i, mark, task, topic, version) {
  // A 股换卷前的交卷记录可能只有原答。没有题号版次和卷号时，用正式站的题面。
  const edition = mark.edition ?? version ?? (id.startsWith('A') ? 1 : undefined)
  if (id === 'F6' && i === 0) {
    const unknown = edition == null || (edition === 1 && mark.unknownWording)
    return {task, topic, otherPrompt:unknown ? laterCommission[mark.turn % 2] : undefined}
  }
  const old = earlierWording(id, i, {...mark, edition}, task)
  if (!old || (old.title != null && old.title === topic)) return {task, topic}
  if (id==='F14' || id==='F15' || id==='F16') {
    // 三道首题只有题干或公式提示换过，选项、答案和评分相同。
    const otherPrompt = edition==null || mark.unknownWording
      ? (old.task.prompt===task.prompt ? task.hint : task.prompt) : undefined
    return {task:old.task,topic,otherPrompt}
  }
  if (edition === 1) return {task:old.task, topic:old.title ?? topic}
  return {task, topic, old}
}

// 开放题不计分。参考文字曾修订过，原来的笔记和自查勾选仍留在原卷。
/** @type {Record<string,{check?:string,points?:string[],second?:string}>} */
const notes = {
  'F11/2': {check:'还不能断定。可能交了货，顾客约好以后再付款。找应收明细和随后的回款凭据，核对顾客、金额与时间。'},
  'F17': {second:'有闲钱也可以选 0 元。逐笔查费用、执行记录和回撤，再用没看过的记录检验。如果还没记下每笔费用，就先停下来补齐。'},
  'A3': {
    check:'先查交易所日历，周一休市，要等再下一个开市日。到时还要有人接受你的卖价。哪天能成交、能卖多少钱都没定，不能指望这笔钱按时付账。',
    second:'周三可以报卖。没有买家接就没有成交，账单不能指望靠这笔未成交的卖单来付。'
  },
  'A6': {
    check:'对照前后的成交量和最新成交价，有撤销回执也一起查。一行消失可能是撤单，也可能是成交，单凭这张图判断不了谁在怕什么。',
    points:['对过成交量、成交价或撤销回执', '分得清撤单和成交', '没有猜下单人的动机'],
    second:'卖家撤回了单子，或有人按这个价买走了股票。要核对回执和成交记录。'
  },
  'A11': {points:['只陈述已经成交的股数或变化', '同一幅图能讲出两种可能', '指出还缺哪条记录，不猜定动机或后日']},
  'A12': {points:['说清单线用收盘和中线比', '逐条比较短、中、长，指出哪道筛子漏掉它', '给出不同后日，分清过去和将来']},
  'A14': {points:['交代前段的方向', '分别看两条边，认出矩形', '给出两个不同的后日']},
  'A30': {check:'十点最近一笔正好 22 元，才按 22 元报买 100 股。预算至少 2,210 元。没成就作罢，成了次日开盘卖。卖不掉记待卖。换一段没看过的记录，扣费后再比。'},
  'U1': {
    check:'先查当地是否允许、这笔钱能否这样用，再独立核实机构及当地服务资格。每份多付 2.20 − 2 ＝ 0.20 元。',
    points:['适用地区和服务资格', '这笔钱的用途', '独立核对机构', '开价减净值，每份多付多少'],
    second:'先问当地监管机构和办理银行，确认适用规则和资金用途，再独立核实机构。3.15 − 3 ＝ 0.15 元。'
  }
}

/** @param {string} key @param {import('./tasks.js').Paper} paper @param {boolean} fresh */
export function earlierNotes(key, paper, fresh) {
  if (!notes[key]) return undefined
  if (fresh || (paper.reflectionEdition == null && !paper.submitted && !paper.attempts.length &&
      !paper.reflection?.trim() && !paper.secondNote?.trim())) paper.reflectionEdition = 2
  return paper.reflectionEdition == null || paper.reflectionEdition === 1 ? notes[key] : undefined
}
