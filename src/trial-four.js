import {manuscript} from './trial-four-text.js'
import {oldQuestions} from './trial-old-questions.js'
import {outcome} from './trial-four-outcome.js'
import {questions} from './trial-four-exam.js'
import {lab as family} from './trial-four-family.js'
import {lab as estate} from './trial-four-estate.js'
import {lab as doors} from './trial-four-doors.js'
import {lab as cover} from './trial-four-cover.js'
import {fold,source} from './trial-three-reader.js'
import {sources} from './trial-four-index.js'
import {lab as check} from './trial-four-check.js'
// 旧卷离线核算也会载入这里，避免在 Node 里初始化浏览器存档。
const edition=typeof document==='undefined' ? null : await import('./trial-edition.js')
const lesson=(ctx,text,content)=>edition.activity(ctx,text,content,fold)


const cite = (part,index,label) => source(label,sources[part][index])
const statute = () => cite(1,3,'证券法')
const procedure = () => cite(1,4,'证券公司风险处置条例')

function custody(a) {
  if (a) return fold('找接手方',
    fold('股票和交易现金分开找','股票查中国结算的登记。交易资金查存管银行，银行按客户名义单独立户。这两项都不属于券商自有财产，破产清算时排除在外。客户自身欠债等法定例外另查。',
      fold('查条文','2020-03-01 施行，第 131、150、151 条。',statute())),
    fold('谁接手，业务还能办吗？','托管组维持业务。转去哪家、如何转，先查本案公告。试读 2020 年第 45 号公告的前三项，找托管机构和交易安排。这个案例已经结束，不能拿旧公告申报。',
      cite(1,0,'证监会第 45 号公告'),cite(1,1,'当时的问答，第 2、4 问'),cite(1,2,'接管结束公告'),
      fold('查条文','2023-07-20 修订，第 7、9、18、22、24 条。',procedure())))
  return fold('找接手方',
    fold('先查是哪一家会员','用对账单上的机构全称查美国证券投资者保护公司（SIPC）会员名单。清算时要查清财产和欠款，再按规则交还、分配。经手的人叫受托人。',cite(1,5,'SIPC 会员名单')),
    fold('本人名下的股票','清算申请日已登记在本人名下，或正按券商指令这样登记，还要确认没有因签字转让等变成可流通形式。符合法定条件且不欠券商钱的，应交还。券商代持不能直接套用。',
      cite(1,7,'清算法 §78fff-2(c)、§78lll(3)')),
    fold('余下的钱和股票','应还的现金和证券扣掉你欠券商的款，余下叫净权益。共同客户财产先偿还为追回特定证券依法垫的钱，再按客户净权益比例分。仍缺的合格部分才查垫付上限。',cite(1,6,'受托人怎样核算')),
    fold('已经转户','经 SIPC 事先批准，可以先转到另一家会员券商。对照转入清单，再按受托人的通知确认是否还需申报。',cite(1,7,'清算法 §78fff-2(f)')))
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function render(ctx) {
  const {unit:u} = ctx
  const a = ctx.market==='A'
  const note = '办事资料核对于 2026-12-29。办理前请查本案最新通知。'
  const text=edition.localText(ctx,manuscript)
  if (ctx.step==='exam') return edition.revisedExam(ctx,text,()=>oldQuestions(ctx,questions(ctx.market)))
  if (ctx.step==='story') return edition.revisedStory(ctx,text,outcome)
  if (ctx.part===5) return lesson(ctx,text,{
    lab:family,
    rules:a?fold('身故后，证券怎样过户？',
      '由接收证券的人申请，先问托管券商或中国结算，通过代理机构或中国结算办理。核对过户申请、死亡证明、有效身份证明和能证明证券该归谁的文件。',
      '这类文件叫权属证明。生效法院文书也可证明权属，公证是其中一种途径。',
      '中国结算非交易过户细则第 4、5、12 条。按配套指南定位到 2025-03-28，未见附件单独效力页，办理前另核最新版。',cite(5,0,'中国结算非交易过户细则')):
      fold('身故后，家人先办什么？','及时通知券商。按账户类型核对死亡证明、法院指派遗产执行人的文件等。材料只交给核实过的办理机构。',cite(5,1,'FINRA 身故办理说明')),
    note
  })
  if (ctx.part===4) return lesson(ctx,text,{
    lab:estate,
    rules:fold('美国案例适用于谁？',
      fold('身份与住所','按 2025 年 9 月版说明，通常适用于死亡时非美国公民、遗产税意义的住所也不在美国的人。看实际居住及有无明确迁离打算，不能只凭护照、天数或所得税身份判断。'),
      fold('哪些股票算在内','逝者直接持有的股票，发行公司在美国境内或依美国法律设立，通常算美国境内财产。不能只看上市地、托管地或币种。美国属地公民、特定放弃国籍情形、间接持有和死亡日适用条约另查。'),
      fold('要合计什么','按去世当天的合理市价合计美国境内财产，包括其他账户和应计房产，先不扣债。再加两项已核实的赠与相关金额。超过 60,000 美元一般须交美国联邦遗产税申报表 Form 706-NA。刚好相等不触发这一条。',
        fold('哪两项','1976-09-09 至 1976-12-31 获准的特定赠与税豁免额，以及 1976-12-31 后调整后应税赠与额。请专业人士核数，不能把所有转账相加。')),
      fold('谁来办，什么时候办','遗产执行人或管理人等通常在死亡后 9 个月内申报。申报延期和缴款延期分别核。若在美国无人获任、合资格且履职，持有逝者财产的人也可能有申报义务。',
        '扣除、抵免和条约都影响实缴。60,000 美元是这里的申报判断线，不能当成统一免税额。'),
      fold('查美国国税局原文','2025-09-29 上网。第 2 页查身份和经办人，第 3 页查申报条件，第 3–4 页查条约，第 5 页查股票，第 7–8 页查税额。2026-12-29 核对。',
        cite(4,0,'706-NA 填表说明'),cite(4,1,'非公民非居民遗产税说明'))),
    note:'这里仅练习识别申报问题，不提供税务意见。资料核对于 2026-12-29。'
  })
  if (ctx.part===3) return lesson(ctx,text,{
    lab:doors,
    note:a?'深圳证监局防假平台提示，2026-12-28 核对。先查证监会合法机构名录，备案不能证明平台合法。':
      '美国金融业监管局（FINRA）及美国证监会（SEC）说明，2026-12-29 核对。未经授权的成交要立即质询。',
    sources:a?[cite(3,1,'深圳证监局防假平台提示')]:[cite(3,0,'BrokerCheck 机构登记查询'),cite(3,2,'账户接管提示'),cite(3,3,'发现异常后的处置'),cite(3,4,'怎样书面投诉')],
    reviews:a?[['F1',1,'识别骗局']]:[['U1',2,'从哪里核实券商']]
  })
  if (ctx.part===2) return lesson(ctx,text,{
    lab:cover,
    rules:a?fold('证券投资者保护基金怎样处理？',
      fold('谁能申请','券商被撤销、关闭、破产、接管或托管经营等，按政策和批准方案处理。未查到个人通用的固定额度。',
        '证券法第 126 条。保护基金管理办法第 3、4、7、19、20 条，2016-06-01 施行。',statute(),cite(2,0,'保护基金管理办法')),
      fold('要交什么','向公告指定机构核实，备好对账单和成交记录。缺股不能假定按市价赔。交易结算资金确有缺口，由行政清理组清账，经审计和监管认定后申请弥补。'),
      fold('哪天前交','只在行政清理这项债权登记中，符合条件的人从公告日起 90 日内持证明向清理组申报，登记后再核资格。法院破产程序另看法院通知。查条例第 22、27、28、53 条。',procedure())):
      fold('美国证券投资者保护公司（SIPC）怎样处理？',
        fold('谁能申请','查会员券商和合格客户的财产短缺，不要求是美国居民。同一家清算券商、同一身份的账户合并。符合条件的联名户等另核。',cite(2,1,'SIPC 保护范围'),cite(2,2,'多个账户如何合并')),
        fold('哪些钱','用来买证券或卖证券所得的现金才按这里的现金算。货币市场共同基金算证券。错误建议、外汇交易和跌价不在保护内。原物能完整交还时，不受垫付上限限制。'),
        fold('要交什么','选本案投资者表，列明现金和证券，附旧账、成交确认和往来副本。交给负责清算的受托人并留回执。',cite(2,3,'查看案件表单说明')),
        fold('哪天前交','按本案通知尽早送达。法院可定公告刊登后不超过 60 日的较早期限，迟交可能失去分配。一般最迟为刊登日起 6 个月，少数例外另核。',cite(2,4,'申报期限')),
        fold('认定有误怎么办','按认定信核实。办事说明列的是从认定信日期起 30 日内向法院书面提出异议，与首次申报分开记。',cite(2,5,'认定和异议'))),
    note
  })
  return lesson(ctx,text,{
    lab:check,
    rules:custody(a),
    note
  })
}
