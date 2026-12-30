import {choice,amount} from './tasks.js'
import {el} from './dom.js'
import {lab,draftMenu} from './trial-two-lab.js'
import {checkClaim,later,priceChange} from './trial-two-math.js'
import {evidence} from './trial-one-math.js'
import {story} from './trial-two-story.js'
import {exam} from './trial-two-exam.js'
import {teach,question,ending,trialReview} from './trial-lesson.js'

function reviewDraft(ctx) {
  const box = el('div','stack')
  const shelf = ctx.book.draft
  const draft = shelf?.versions?.[shelf.activeVersion]
  if (!draft) return box
  const decision = ctx.papers.decisions.find(item=>item.version===draft.sealed) ?? draft.simSealed
  const columns = decision?.columns ?? draft.columns
  const names = ['我猜','凭什么','怎样算错','肯出多少','买多少','何时再看']
  const steps = [[1,2],[3],[4],[5,6],[]][ctx.part-1]
  if (steps.length) box.append(el('p','note',shelf.activeVersion?'证据纸条第 '+shelf.activeVersion+' 版':'纸盒厂样张 · 模拟数据'))
  for (const n of steps) {
    const line = el('details','trial-saved')
    line.setAttribute('name','recap')
    const needsCheck = !decision && draft.stale[n]
    line.append(el('summary','','第 '+n+' 栏 · '+names[n-1]+(needsCheck?' · 待复核':'')),
      el('p','',needsCheck?'条件有变，这栏还要重新核对。':columns[n-1] ?? '这一栏还没写完。'))
    box.append(line)
  }
  if (ctx.part===5 && ctx.state.lab?.finished) {
    const section = ctx.state.lab
    const data = later[ctx.market]
    const own = decision && shelf.activeVersion>0
    const row = data.series[own?decision.details.metric:2]
    const target = own ? decision.details.threshold : section.demoThreshold ?? (ctx.market==='A'?180:30)
    const outcome = checkClaim(row.after/data.divisor,target,!!(own && decision.details.rule==='le'))
    const date = data.quotes[section.laterQuote ?? 0]
    const change = date ? priceChange(evidence[ctx.market].quote.price,date.price,1) : null
    const price = change==null ? '后价缺证' : date.date+' 每股报价比当时'+(change>0?'高 ':'低 ')+Math.abs(change).toFixed(2)+' '+ctx.unit
    box.append(el('p','trial-saved',(own?'封存第 '+decision.version+' 版':'模拟条件')+' · '+row.label+'按 '+target+' 亿的界线核，'+outcome+'。'+price+'。'),
      el('p','note',data.company+' · 历史教学。'+(own && !decision.quantity?'你写的是零股，持股损益为零。':'是否成交要另查回单。')+
        '这是当时的资料，不是今天的建议。'))
    if (section.peek || decision?.previewed) box.append(el('p','note','已看后续。这次作为复习。'))
  }
  if (ctx.part===4 && decision) {
    const signed = el('p','','已封存第 '+decision.version+' 版，计划 '+decision.quantity+' 股。'+(decision.previewed?'写之前已看后续。':''))
    box.append(signed)
  }
  return box
}

function source(ctx) {
  const box = el('div','stack')
  const shelf = ctx.book.draft
  const note = ctx.papers.notes.find(item=>item.version===(shelf?.activeVersion ?? ctx.papers.notes.at(-1)?.version))
  if (note) {
    box.append(el('p','note','用的是第 '+note.version+' 版纸条。资料截至 '+note.cutoff+'，仅供历史练习。这是当时的资料，不是今天的建议。'),
      el('p','','你当时想弄清「'+note.missing+'」。'))
  } else box.append(el('p','note','纸盒厂是模拟数据。没有原件的格留作缺证，示范数字不写入个人纸条。'))
  box.append(trialReview(ctx,'S1',5,'回看证据纸条 →'))
  return box
}

/** @param {import('./trial-frame.js').TrialContext} ctx @returns {import('./trial-lesson.js').Lesson[]} */
function lessons(ctx) {
  const a = ctx.market==='A'
  const unit = ctx.unit
  const bn = '亿'+unit
  return [
    {
      scene:'一张便条写着「收入从 80 亿到 100 亿，增长 25%。三篇报道都说订单稳，明年每股能赚 2。我按 12 倍，最多出 24。没涨就多等一年，年报公布后复查。」三篇报道用的却是同一张没日期的图。',
      goal:'把理由连回原件，给自己的判断各找一条支持和不利的材料',
      recall:choice('纸盒厂经营净现金从 10 亿降到 4 亿。「少了 6 亿，明年一定反弹。」哪部分是事实？',
        ['少了 6 亿','明年会反弹','整句'],0,'10 减 4 是 6。明年的钱还没收到。'),
      guess:question('纸盒厂的年报能查到两年收入。便条上哪句现在就能核？',
        ['收入增长 25%','订单稳','明年每股赚 2'],0),
      visuals:[
        ['能回到两年的原数。','收入增加 20 亿，除以上年的 80 亿是 25%。','上年 80','今年 100','增幅 25%'],
        ['三次转发只回到一张图。','图上没有日期，仍然缺订单原件。','三篇报道','同一张图','日期不明'],
        ['日期越过今天了。','可以写成预测，不能当作已经赚到的钱。','今天','下一年','尚未公布']
      ],
      explain:'先当审稿人。能查到日期、内容和出处的第一手材料，才算原件。把自己根据事实想到的那一步单独写成「我猜」。',
      practice:[
        amount('五条消息都引用同一份有日期、能找到的公告，另有一条只写「听说」。有几份可核的独立原件？','份',1,
          '同一份只数一次，找不到出处的不计，填整数。','五条都回到一份公告。「听说」找不到原件。'),
        choice('原公告只写「开始试产」。可以给「已经量产」打勾吗？',
          ['可以','还缺证据'],1,'试着生产和大批量生产是两件事，要再查产量或交付记录。')
      ],
      takeaway:'收入增长能算出来，订单稳不稳还得另查。把不利材料也写上，下一步才知道什么会推翻自己的话。',
      reviews:[['S1',2,'回到三年报表'],['F16',3,'回看原件与转发'],['F17',5,'回看事前记录']]
    },
    {
      scene:'纸盒厂全年赚了 9 亿，做生意实际收到的钱扣掉支出，却只剩 4 亿。你猜下一年收款会好些。到时看到什么结果，才肯撤回这句话？',
      goal:'定好日期、报表行和界线，把刚好相等、低于目标和缺报分开处理',
      recall:choice('三家媒体转载同一份已核公告，能找到几份独立原件？',
        ['一份','三份','找不到'],0,'三条消息都来自同一处。要核的是这份公告写了什么。'),
      guess:question('你写了「下一年经营净现金至少 6 亿，否则撤回判断」。正好是 6 亿呢？',
        ['猜错了','达到了','看股价再说'],1),
      visuals:[
        ['少看了一个「至」字。','至少包含相等。只有不到 6 亿才要撤回。','读到 6','相差 0','没有低于'],
        ['正好贴在界线上。','只要同一期、同一范围，正好 6 亿也算达到。','约好至少 6','读到 6','达到'],
        ['这张报价不能替代报表。','你约的是经营净现金，涨跌回答不了收了多少钱。','去掉报价','查现金行','与 6 比']
      ],
      explain:'利润里可能还有没收到的货款。把利润和经营净现金放在一起看，想查的是两者能否靠近。先按原来写好的条件判，别临时换行。',
      practice:[
        amount('下一年，费用 9 '+bn+'，收入 100 '+bn+'。费用占收入多少？','%',9,
          '同一年的费用除以收入，乘 100。保留两位小数。','9 ÷ 100 × 100 ＝ 9%。分母用收入。'),
        choice('你约的是「费用占比不超过 8%」。刚算出 9%，下一步呢？',
          ['看涨了多少再定','撤回判断，暂不新买，查原因','没触发，继续观察'],1,'9% 比 8% 高 1 个百分点。原判断没成立，先暂停加钱。')
      ],
      takeaway:'经营条件没达到，先撤回当时那句话。已有的持仓按事先的风险计划处理。不能等到年报出来才管损失。',
      reviews:[['F16',4,'回看能检验的判断'],['F8',4,'回看退出计划']]
    },
    {
      scene:'你给纸盒厂写了两种可能的每股盈利，朋友只看了较大的那个数。要是实际赚得少一些，你还肯花多少钱？',
      goal:'用两种假设算出价格范围，给低于下沿、在范围内和高于上沿各定一个行动',
      recall:choice('原约定是现金低于 6 亿才撤回。到了核对日，报表还没公布。怎么办？',
        ['当作已达到','当作零','暂停并重查'],2,'没有可比的数，先记未定，到约定日暂停新增。'),
      guess:question('只在 18 到 24 之间考虑，跌出下沿就重查。今天报价 17，你怎么做？',
        ['低了就多买','把下沿改成 17','先查新消息'],2),
      visuals:[
        ['便宜了一点，原因还不知道。','可能连原来打算用的盈利都得重估。还没核风险和数量。','报价 17','低于 18','预算未核'],
        ['旧的下沿仍是 18。','先看价再改条件，就无法检查当初定的规则。','原下沿 18','看到 17','临时挪线'],
        ['先做约好的事。','查公告与原假设，决定是否要重估。','报价 17','跌出下沿','重查']
      ],
      explain:'先把每股盈利乘上自己愿付的倍数。低端和高端各算一遍，暂时合起报价。这里把跌出下沿当作重查信号，是这次为自己定的约定。',
      practice:[
        amount('保守时每股赚 2 '+unit+'，愿付 8 倍。低端是多少？',unit,16,
          '每股盈利乘愿付的倍数，到分。','低端用保守那一组。2 × 8 ＝ 16。'),
        amount('另一种情形每股赚 2.5 '+unit+'，愿付 10 倍。高端是多少？',unit,25,
          '用同组的每股盈利乘倍数，到分。','高端用回升那一组。2.5 × 10 ＝ 25。'),
        amount('报价 26 '+unit+'，比刚算的上沿 25 '+unit+' 高多少？',unit,1,
          '报价减上沿，到分。','26 − 25 ＝ 1。超过上沿，按约等待。'),
        choice('这笔报价高过原先的上沿，照约定怎么做？',['等待','把倍数调高'],0,'保留原假设。若有新材料，另写一版并说明原因。')
      ],
      takeaway:'这个范围只说在你的假设下，你愿意怎么做。即使落在里面，也可以等或不买。',
      reviews:[['F12',5,'回看两种假设下的估价']]
    },
    {
      scene:'「买一点试试。」如果整笔都拿不回来，这个「一点」是多少？先拿已经扣掉旧持仓和别的占用、用不着借的钱来算。',
      goal:'用现金、单家公司限额和能承受的全损一起卡住数量，再核费用与退出风险',
      recall:choice('报价落在你写好的范围内，可你决定等下一份年报。这次填几股？',
        ['按现金把额度用完','零股','先买一股'],1,'在范围内只代表可以再考虑。既然决定等，数量就写零。'),
      guess:question('每股 24 '+unit+'，整笔最多能失去 2,400 '+unit+'。买费另从这个上限扣 6 '+unit+'，能买 100 股吗？',
        ['能','不能','借 6 补上'],1),
      visuals:[
        ['收据多出一笔钱。','100 股要 2,400，加上买费要 2,406，已经超限。','股款 2,400','买费 6','超出 6'],
        ['买费也从上限里出。','先扣 6，能用于买股的只剩 2,394。数量还要按交易单位向下取。','上限 2,400','扣 6','余 2,394'],
        ['多了一笔欠款。','借钱不能增加能承受的损失。放不下就少买，或填零。','原有上限','借 6','新增欠款']
      ],
      explain:'先看三道限制中最小的金额。全损指投入的钱全部拿不回来。再试算按计划卖出会损失多少，用买入总支出减卖出净收。这里费用全是模拟预留，真的操作前还要重查费表。'+
        (a?'本题只练沪深普通主板买入，按 100 股一手。':'本题假设只收整股。'),
      practice:[
        amount('每股 20 '+unit+'，三道限制里最小的是 2,005 '+unit+'。一次买费预留 6 '+unit+'。计划损失已另核。最多买几股？','股',a?0:99,
          '先从上限扣费，再除以每股价格。'+(a?'向下取到 100 的整数倍。':'向下取到整股。')+'零股不扣费。',
          '2,005 − 6 ＝ 1,999，除以 20 是 99.95。'+(a?'不够一手，填零。':'只取整数，最多 99 股。')),
        amount('如果决定等下一份报告，这次写多少股？','股',0,'不执行买入就不发生买费，填整数。','决定等待，数量就是零。写下原因和复查时间。')
      ],
      takeaway:'最紧的限制决定能不能动。想在某个价位卖，可能卖不掉，也可能成交得更差。所以先核整笔都拿不回来的情形。',
      reviews:[['F7',5,'回看数量与风险'],[a?'A5':'U4',1,'回看交易单位'],['F8',3,'回看退出与成交']]
    },
    {
      scene:'先给原来的理由打勾，再拆信。生意怎么样，股价怎么样，分两次看。后来赚了，能补上当初漏写的那一条吗？',
      goal:'分开复核原先的理由、经营预测、价格变化和实际执行',
      recall:choice('一页决定封存以后，想改原来的数量上限，该怎么做？',
        ['直接擦掉旧数','另开一页，保留原稿','挑盈利多的那版留下'],1,'先把当时的决定留下。新想法写在另一页，才能和原话对照。'),
      guess:question('第一封写齐了六栏，第二封只写「朋友懂行」。谁的依据可复查？',
        ['第一封','后来赚钱的','两封都行'],0),
      visuals:[
        ['能找到原件，也能核对认错条件。','哪怕后来亏了，仍能检查当时依据够不够。','原话','两条出处','可核条件'],
        ['结果还没拆开。','评的是当时留下的理由。后来赚了钱也补不回缺项。','封存日','结果未开','先看依据'],
        ['第二封缺了核对的线。','朋友怎样算看错了？信里没有一句能拿去和报表比。','朋友懂行','没有条件','无法复核']
      ],
      explain:'',
      practice:[
        amount('没写数量上限，假设按每股 10 '+unit+' 买了 200 股，后来每股 11 '+unit+'。只看价格差，多了多少？',unit,200,
          '后价减买价，再乘股数。暂不计费用、税和分红，到分。','（11 − 10）× 200 ＝ 200。只反映这两个报价的差。'),
        choice('这笔价格差为正，当初的理由完整了吗？',['完整','仍不完整，需要另开一页补上限'],1,'没有上限便无法核对当时能承担多少，价格上涨没把条件补齐。')
      ],
      takeaway:'证据齐全也会碰到亏损。没有买入时，错过的上涨不能记成账户亏损。要核执行，得另找回单。',
      reviews:[['F17',3,'回看结果和过程的区别'],[a?'A34':'U12',4,'回看复盘记录']]
    }
  ]
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function render(ctx) {
  if (ctx.step==='story') return ending(ctx,story)
  if (ctx.step==='exam') return exam(ctx)
  const lesson = lessons(ctx)[ctx.part-1]
  const body = teach(ctx,{...lesson,source:()=>source(ctx),summary:()=>reviewDraft(ctx)},lab)
  const drafts = draftMenu(ctx)
  if (drafts) body.append(drafts)
  return body
}
