import {graduation} from './graduation.js'
import {credit} from './credit.js'
import {conditions} from './conditions.js'
import {grid} from './grid.js'
import {rules} from './rules.js'
import {screen} from './screen.js'
import {queueing} from './queueing.js'
import {rankings} from './rankings.js'
import {payout} from './payout.js'
import {traces} from './traces.js'
import {phases} from './phases.js'
import {candidate} from './candidate.js'
import {rotation} from './rotation.js'
import {leaders} from './leaders.js'
import {sentiment} from './sentiment.js'
import {climate} from './climate.js'
import {notices} from './notices.js'
import {locked} from './locked.js'
import {exits} from './exits.js'
import {turns} from './turns.js'
import {trends} from './trends.js'
import {indicators} from './indicators.js'
import {averages} from './averages.js'
import {trades} from './trades.js'
import {patterns} from './patterns.js'
import {week} from './week.js'
import {watch} from './watch.js'
import {intraday} from './intraday.js'
import {quotes} from './quotes.js'
import {charges} from './charges.js'
import {china} from './china.js'
import {resale} from './resale.js'
import {session} from './session.js'
import {entry} from './entry.js'
// 旧卷的出题小节、回看小节和加试题位置各自独立。题头也要用交卷时的目录。
/** @param {import('./story.js').Unit} unit @param {string[]} titles */
export function archive(unit,titles) {
  const {reflection,check,secondReflection,reflectionPart,reflectionPoints,checkSummary} = unit
  const sources = unit.quizParts ?? titles.map((_,i)=>i+1)
  const questions = sources.map((source,i)=>{
    const part = unit.reviewParts?.[i] ?? source
    return {part,topic:titles[part-1],quiz:unit.parts[source].quiz}
  })
  for (const extra of unit.extraQuiz ?? []) {
    if (extra.position) questions.splice(extra.position-1,0,extra)
    else questions.push(extra)
  }
  return {reflection,check,secondReflection,reflectionPart,reflectionPoints,checkSummary,questions}
}

export const aPapers = {
  A1:archive(entry, ["账户与交易权限", "六格股票代码", "算清日均资产", "对照交易经验"]),
  A2:archive(session, ["认交易时段", "试出开盘价", "查撤单回执", "另报盘后单"]),
  A3:archive(resale, ["翻到下一个交易日", "持有与可卖", "原卖单占了几股", "哪些品种当天能再卖"]),
  A4:archive(china, ["今天最高、最低多少钱", "排在最高价上的队伍", "到了最低价却卖不掉", "新上市的前五个交易日"]),
  A5:archive(charges, ["一手和零头", "最低佣金", "双方各付的过户费", "卖方印花税", "核对买卖交割单"]),
  A6:archive(quotes, ["大盘涨了，为什么我看的那一家却在跌？", "这五行一共有人想买多少股？", "最大的买单消失，谁把它买走了？", "刚才排第一，换一列怎么就排到最后了？"]),
  A7:archive(intraday, ["屏幕上这一小段线，记的是哪几笔？", "明明同样涨了一元，旁边的均价线为什么不一样？", "从刚才的高处退了几步，今天还算涨吗？", "同一段线变陡了，股价就涨得更快吗？", "两次冲到高处，中间隔了多久？", "今天到过的最高和最低，能框住后面吗？"]),
  A8:archive(watch, ["开盘前显示的那个价，我已经买到了吗？", "开盘价和我的限价一样，为什么还要查一次？", "上午还有事要办，哪几眼可以不看？", "离收盘只剩几分钟，现在该查什么？"]),
  A9:archive(week, ["五天挤成一根，周三冲到的价还在吗？", "同一周横跨两个月，整根塞给哪个月？", "大盘收红，手里的那一只也涨了吗？", "这么多名字，要量哪几段才能查到？", "把左边遮住，还能叫它上吊线吗？"]),
  A10:archive(patterns, ["第二天跌了这么多，两天合起来也收阴吗？", "合出来差不多，书上为什么分好几种？", "今早开盘就比昨天收盘高 3 元，图上就一定有条缝吗？", "今天就给缺口起名，过几天还叫这个吗？", "连续两天只有一横，缝是怎么越跳越高的？"]),
  A11:archive(trades, ["同样涨 2 元，怎么有时成交得多，有时又少？", "一天总共成交一样多，最热闹的是同一分钟吗？", "只成交 100 股，为什么买单还排这么长？", "今天这根柱子扎眼，到底多出多少才算异常？", "涨起来以前的那几天，能事先挑出来吗？"]),
  A12:archive(averages, ["同一天多涨 4 元，哪条线先抬头？", "刚画出金叉，三条线就排好了吗？", "书上四个“买”字，指的是同一刻吗？", "图上写“卖”，手里没股票也能照做吗？", "猜对五次，交完钱还能剩下几次？", "筛出两只以后，没留下的那几只呢？"]),
  A13:archive(indicators, ["涨了 1 元，怎么一条往上，一条往下？", "换个条件找股票，刚才那只还在吗？", "同样写着“平均”，一根新线能把它拉多远？", "同样高出 2 元，哪次算离得远？", "柱子翻到上面，两条均线就换位了吗？"]),
  A14:archive(trends, ["我们看同一张图，怎么连出了两条线？", "只看每天收在哪里，能画出一条走廊吗？", "上边不动，下边一点点抬高，书上叫什么？", "同一小段往下斜，为什么有人叫它上升旗形？", "下午冲了出去，隔两天回来看还算吗？"]),
  A15:archive(turns, ["两次都没过 54，这就到顶了吗？", "又多了一次低点，什么时候才像头和肩？", "都是从 46 回到 52，路上花了几天？", "中间两天像一座岛，岸边要空出多少钱？", "手机上说“到顶了”，他截的是一周还是几年？"]),
  A16:archive(exits, ["只差两元的两条线，会把我带到不同的哪一天？", "我写的“最多亏 300”，怎么卖完还多了 12？", "48 元就想卖，为什么回单上会写 43？", "先卖一半，最后究竟多留下多少？", "上面三笔都赚了，下面那笔还要翻开吗？"]),
  A17:archive(locked, ["我还没卖，今天手里这笔钱值多少？", "卖一半和全卖，到最后一天收盘差多少钱？", "卖掉一份等低价，便宜几分就够了吗？", "原来那只跌了，换过去就会好些吗？", "如果今天才第一次看到这笔钱，我会先问什么？"]),
  A18:archive(notices, ["报价还在，今天能按这个价卖吗？", "净利润都是 100 万元，为什么还要看另外两行？", "第十九次收在一元以下，明天哪一笔算数？", "下周多了这么多股，原来的那一份变小了吗？", "公告说最多卖 80 万股，现在已经卖了几股？", "去年买店多付的钱，怎么会跑到今年的亏损里？"]),
  A19:archive(climate, ["两个人看同一张图，谁看见了下跌？", "同样从 100 到 101，哪段路更颠？", "这个月成交得更多，每天也更忙吗？", "新闻里的数往上走，就能写“已经扩张”吗？", "盖住日期和下一段，我敢给这张图起什么名字？"]),
  A20:archive(sentiment, ["收盘页上有八个名字，分母就填八吗？", "下跌的多，指数怎么还在涨？", "今天碰过涨停，算连着几天了？", "排在后面，就离自己的高处很远吗？", "今天涨回去多少，才算盖住昨天那一段？", "如果只截涨幅榜前两名，会把今天说成什么样？"]),
  A21:archive(leaders, ["手里这只涨得最好，外面也这么热闹吗？", "都写着“机器人”，哪几家能放到一起看？", "第一天冲得最猛，哪一天才够叫主线？", "这边多成交 200 万元，别处就一定少 200 万元吗？", "每天都有人创新高，最前面是同一家公司吗？"]),
  A22:archive(rotation, ["早上领头的那只，收盘时还在前面吗？", "一个新热点，哪天才值得写进连续记录？", "换了第一名，是这一只变了，还是整组都换了？", "等看清第一名再买，能拿到榜上那段涨幅吗？", "走完二十天，少掉的全是手续费吗？"]),
  A23:archive(candidate, ["十只都在一页上，你先记住了哪只？", "说有一百家店想用，究竟卖给了几家？", "明明有几万股能交易，为什么我只卖得掉一百股？", "涨停、量大、指标高，算不算三个人都说它好？", "有人说“这么多账户一起买，肯定都看好”，怎么核对？", "只看后来那只，第一天真有那么容易选吗？"]),
  A24:archive(phases, ["今天这根量柱，到底比平常高多少？", "今天只是停一下，还是已经走弱了？", "今天按了离场，明天手里还会有股吗？", "把后面三天遮住，那条分界还能画得那么准吗？", "都是第五天想走，卖成和没卖成差多少钱？"]),
  A25:archive(traces, ["少了两百户，谁拿走了他们的股票？", "三天买了六百股，手里就多了六百股吗？", "昨天那一下急跌，他是想吓谁吗？", "十元旁边那座小山，真有人在那儿等回本吗？", "有人发来一张“庄家名单”，我能查到哪一步？"]),
  A26:archive(payout, ["昨晚一股二十一，早上怎么只写十六？", "到账一百元，卖的时候还会扣吗？", "没回到原来的二十一元，我已经赚了吗？", "那根长影线，真是有人画来骗我的吗？", "跌了两天又涨回来，我那笔卖单算卖了吗？"]),
  A27:archive(rankings, ["同样涨了八个点，怎么有的在榜上，有的找不到？", "买得最多的那一行，是一个人买的吗？", "每一笔都有人卖，软件怎么还写着净流入？", "等我看到榜单，还来得及按二十七买到吗？", "三张榜看着都有人抢，算在一起呢？"]),
  A28:archive(queueing, ["早上就涨停和下午才涨停，收盘能看出区别吗？", "我也愿出二十二，前面还差多少才到我？", "队伍少了两百，怎么我还在原地？", "涨停的平均涨了多少，跟我买到的差多远？", "大盘在跌，它却涨停，这一回算刚开始吗？"]),
  A29:archive(screen, ["十点挑股票，哪几格现在就能填？", "前十天九天赚，接下来还能行吗？", "我有一万元现金，为什么一股新股也报不了？", "我报了一千五百股，周五要留多少钱？", "新股第一天涨了，为什么我却在亏？", "头五天没有涨跌停，怎么十点钟停住了？"]),
  A30:archive(rules, ["我说“抢最强的”，同桌会跟我买在同一刻吗？", "昨天没再封住，今天就算重新起来了吗？", "试了三次，日记里该贴几张买入回单？", "三十次做完，哪一段最难熬？", "另一个冲上来了，我手里这只怎么办？"]),
  A31:archive(grid, ["我下午卖的，真是早上那一百股吗？", "我确实卖得更贵，怎么钱还少了？", "少了或多了一百股，要等买回来才知道做错了吗？", "想在几个价位来回做，第一格从哪儿量？", "每趟都收到了差价，整本账也赢了吗？"]),
  A32:archive(conditions, ["“横盘不交易”，我和你会在同一天停手吗？", "同一句“不跳水不买”，怎么一个赚一个亏？", "连着涨了两天，跟进去以后哪天承认看错？", "跌了好几天，先少拿一点，什么时候才敢换回来？", "原地磨了几天，今天不动会吃亏吗？"]),
  A33:archive(credit, ["同样少了一成，我的钱怎么少了两成？", "账户里今天有五十万，这只就能借钱买吗？", "通知叫我补钱，补到刚碰线就够了吗？", "后来明明涨回去了，为什么我手上没股了？", "借来一百股卖掉，到时还一千元行吗？", "都写着“五十万”，带同一张余额单能过吗？"]),
  A34:archive(graduation, ["明早开盘前，先在纸上留下哪句话？", "第一天买到了，下午能换掉吗？", "几样东西一起跌，哪一笔会先让我停手？", "剩下三天，改主意那一刻怎么记？", "多赚的那一笔，也要记在破例里吗？", "下次还用模拟钱，还是给自己填个数？"]),
}
