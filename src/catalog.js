/**
 * 路由和存档用固定 id。未开放的章只展示学习目标与节数。
 * @typedef {{id:string, title:string, group:string, level:string, count:number,
 *   goal:string, task?:string, sections:string[], planned?:string[], order?:number[], volumes?:{label:string, title:string, first:number, last:number}[]}} Chapter
 */
export const stages = [
  {id:'S1', title:'从零开始', level:'入门'},
  {id:'S2', title:'学会买卖', level:'基础'},
  {id:'S3', title:'不选股也能投', level:'基础'},
  {id:'S4', title:'看懂一家公司', level:'进阶'},
  {id:'S5', title:'看懂图', level:'进阶'},
  {id:'S6', title:'管住自己，检验方法', level:'高阶'}
]

// 新大纲只定了这些章的主题。没有确定小节时不猜节数，也不生成地址。
/** @returns {Chapter} */
function plannedA(number, title, level, goal) {
  return {id:'A' + number, group:'A', title, level, goal, count:0, sections:[]}
}

/** @type {Chapter[]} */
export const catalog = [
  {
    id:'F1', group:'S1', title:'先看看自己的钱', level:'入门', count:6,
    goal:'识别转钱陷阱，分清近期支出、应急的钱和能承受的损失',
    sections:['这个群能信吗', '存款里哪些钱要留出来', '没有收入能撑几个月', '欠的钱先还还是先投', '同一辆车，钱往哪边走', '亏多少会睡不着']
  },
  {
    id:'F2', group:'S1', title:'股票是什么', level:'入门', count:6,
    goal:'从一家小店的 100 份说起', sections:['奶茶店的一百份', '小店为什么要卖出一部分', '两笔钱从哪里来', '这一份能换一杯奶茶吗', '如果小店关门了', '作品背后的公司上市了吗']
  },
  {
    id:'F3', group:'S1', title:'股价为什么会动', level:'入门', count:5,
    goal:'看看两个人怎样谈成一个价格', sections:['一个想买，一个想卖', '屏幕上该写哪个数', '又来了五个买家', '好消息来了以后', '哪家公司的股票总价更高']
  },
  {
    id:'F4', group:'S1', title:'赚了还是亏了', level:'入门', count:5,
    goal:'从买 1 股算到跌价后要涨多少才能回来', sections:['先算一股', '六股一起卖', '还没卖，钱到手了吗', '同样赚二十元', '跌掉一半以后']
  },
  {
    id:'F5', group:'S2', title:'一笔交易怎么成交', level:'基础', count:5,
    goal:'找愿意卖的人，看最多能买到多少', sections:['买的和卖的怎么排队', '最靠前的两个价格', '想现在就买', '最多愿意出多少', '为什么只买到一部分']
  },
  {
    id:'F6', group:'S2', title:'手续费和回本价', level:'基础', count:4,
    goal:'算清买卖要花的钱和不亏的价格', sections:['买卖要付几次钱', '卖到多少才回本', '同一笔费用分给几股', '多做几次，钱去了哪里']
  },
  {
    id:'F7', group:'S2', title:'一次买多少', level:'基础', count:5,
    goal:'先给损失定上限，再决定数量', sections:['全买还是留点钱', '一只股票占多少', '从能亏的钱倒推股数', '原来那几股也会跌', '多买一股，重新验算']
  },
  {
    id:'F8', group:'S2', title:'跌了怎么办', level:'基础', count:5,
    // 地址保持为第一次开放时的编号。新节 5 插在原来的 2 和 3 之间。
    order:[1,2,5,3,4], goal:'把跌价时的打算写下来，再看不同结果',
    sections:['看到下跌，先想到什么', '多买几股，回本价怎么变', '准备在什么情况下卖', '留下自己的买卖计划', '再跌一次，两边差多少']
  },
  {
    id:'F9', group:'S3', title:'一次买一篮子', level:'基础', count:5,
    goal:'比较一家店和一个行业出事的损失，留够到期要用的钱',
    sections:['一家店关了，还剩多少', '新闻说涨了 5 点', '30 元能买几“点”', '四个名字，几件麻烦', '明天要交的钱放哪儿']
  },
  {
    id:'F10', group:'S3', title:'时间和费率', level:'基础', count:5, task:'第 3 阶段综合任务',
    goal:'算清费用和能买多少，按到账时间投入，再检查钱的分配',
    sections:['第二年还是多拿 10 元吗', '二十年后差多少', '钱还在，够吃几顿', '每月拿出 20 元', '一年没动，股票占得更多']
  },
  {
    id:'F11', group:'S4', title:'公司赚不赚钱', level:'进阶', count:9,
    goal:'找出一家店主要靠什么收钱，算清赚了多少，再查钱去了哪里',
    sections:['电脑里的生意','对面便宜一元','两次扣开销','纸厂的好年景','收银抽屉','月底的家底','同一张收据','谁用的家底少','年底多出来的钱'],
    volumes:[
      {label:'上篇',title:'店里最忙的柜台',first:1,last:4},
      {label:'下篇',title:'三张表里的同一张收据',first:5,last:9}
    ]
  },
  {
    id:'F12', group:'S4', title:'这个价格贵不贵', level:'进阶', count:6,
    goal:'选对比较的数，按不同假设算出几个价格，再找出判断会变的条件',
    sections:['利润摊到一股','换个年份比','扣掉欠款看家底','销售够不够用','报价离假设有多远','明年的钱今天值多少']
  },
  {
    id:'F13', group:'S4', title:'大环境', level:'进阶', count:3,
    task:'第 4 阶段综合任务',
    goal:'把利率、进价或销量的变化算进利润和报价，指出还需核实的条件',
    sections:['一百元的两种去处','面粉贵了','推迟的预约']
  },
  {
    id:'F14', group:'S5', title:'K 线和成交量', level:'进阶', count:4,
    goal:'把成交记录画成日 K 线，量出三段，分清两个涨跌起点，说清成交量和谁比',
    sections:['一天的价格，压成一根', '实体、上影、下影怎么量', '今天是阳线，为什么还是跌了', '成交量：放量是和谁比']
  },
  {
    id:'F15', group:'S5', title:'均线、支撑和压力', level:'进阶', count:4,
    task:'第 5 阶段综合任务',
    goal:'用最近三天的收盘价画线，区分碰线和收在上方，举出图形相同而后来结果不同的例子',
    sections:['移动三日均价框','碰到、站上和站稳','画支撑和压力','同一张图，三种结果']
  },
  {
    id:'F16', group:'S6', title:'管住自己', level:'高阶', count:4,
    goal:'分开事实、感受和计划，留下当时的证据，核对有没有照做',
    sections:['停在下单前','已花的钱和今天的选择','沿转发找出处','写交易日记']
  },
  {
    id:'F17', group:'S6', title:'一个方法靠不靠谱', level:'高阶', count:6,
    task:'第 6 阶段综合任务',
    goal:'重算扣费后的平均结果和最大回撤，找出偷看或挑过的答案，写下停手条件',
    sections:['沿余额看回撤','摊开每笔盈亏','带着记忆重来','留下全部纸条','回到原文查数字','决定下一步']
  },
  {
    id:'A1', group:'A', title:'进场之前', level:'基础', count:4,
    goal:'对照代码认板块，算出申请前 20 个交易日的日均资产，查交易经验和开通回执',
    sections:['账户与交易权限','六格股票代码','算清日均资产','对照交易经验']
  },
  {
    id:'A2', group:'A', title:'一天是怎么走的', level:'基础', count:4,
    goal:'顺着时刻表找出开盘价，判断普通竞价单能否撤回，分清收盘与盘后',
    sections:['认交易时段','试出开盘价','查撤单回执','另报盘后单']
  },
  {
    id:'A3', group:'A', title:'今天买的，今天能卖吗？', level:'基础', count:4,
    goal:'看逐笔记录，算清持有多少、还能另报卖出多少，分清可报与成交',
    sections:['翻到下一个交易日','持有与可卖','原卖单占了几股','哪些品种当天能再卖']
  },
  {
    id:'A4', group:'A', title:'涨停和跌停', level:'基础', count:4,
    goal:'算出价格边界，看看排队后能否卖出', sections:['今天最高、最低多少钱', '排在最高价上的队伍', '到了最低价却卖不掉', '新上市的前五个交易日']
  },
  {
    id:'A5', group:'A', title:'买 100 股要备多少钱？', level:'基础', count:5,
    goal:'先查整手和现金，再把佣金、过户费和印花税逐笔对到分，找出最低收费的分界',
    sections:['一手和零头','最低佣金','双方各付的过户费','卖方印花税','核对买卖交割单']
  },
  {
    id:'A6', group:'A', title:'屏幕上都是什么？', level:'基础', count:4,
    goal:'辨认指数和个股，数清五档买量，核对撤单和成交，解释换列后名次的变化', task:'给同一张图配一句话',
    sections:['大盘涨了，为什么我看的那一家却在跌？','这五行一共有人想买多少股？','最大的买单消失，谁把它买走了？','刚才排第一，换一列怎么就排到最后了？']
  },
  {
    id:'A7', group:'A', title:'一天的分时图', level:'基础', count:6,
    goal:'按时间放好成交价和均价两个点，用元和分钟量回落、快慢、间隔和已经走过的范围', task:'画到中午，再打开下午',
    sections:['屏幕上这一小段线，记的是哪几笔？','明明同样涨了一元，旁边的均价线为什么不一样？','从刚才的高处退了几步，今天还算涨吗？','同一段线变陡了，股价就涨得更快吗？','两次冲到高处，中间隔了多久？','今天到过的最高和最低，能框住后面吗？']
  },
  {
    id:'A8', group:'A', title:'今天有必要一直看盘吗？', level:'基础', count:4,
    goal:'按自己的问题挑时刻，区分试配和成交，核对三天里的每一笔决定', task:'三个交易日，我只挑几眼看',
    sections:['开盘前显示的那个价，我已经买到了吗？','开盘价和我的限价一样，为什么还要查一次？','上午还有事要办，哪几眼可以不看？','离收盘只剩几分钟，现在该查什么？']
  },
  {
    id:'A9', group:'A', title:'一根 K 线', level:'进阶', count:5,
    goal:'按日期合并日线，量三段查名字，分清前情和未知的后来', task:'只剩半张周报',
    sections:['五天挤成一根，周三冲到的价还在吗？','同一周横跨两个月，整根塞给哪个月？','大盘收红，手里的那一只也涨了吗？','这么多名字，要量哪几段才能查到？','把左边遮住，还能叫它上吊线吗？']
  },
  {
    id:'A10', group:'A', title:'几根 K 线和缺口', level:'进阶', count:5,
    goal:'并两天再拆开，量出全天的空档，逐日核对余宽和便签', task:'替两份记录写收盘便签',
    sections:['第二天跌了这么多，两天合起来也收阴吗？','合出来差不多，书上为什么分好几种？','今早一下高开 3 元，图上就一定有条缝吗？','今天就给缺口起名，过几天还叫这个吗？','连续两天只有一横，缝是怎么越跳越高的？']
  },
  {
    id:'A11', group:'A', title:'成交量和价格', level:'进阶', count:5,
    goal:'对齐时段读出价格和成交量，找出最热闹的一分钟，提出两种解释并说出还缺什么记录', task:'给“放量上涨”这句话加上时间',
    sections:['同样涨 2 元，怎么有时成交得多，有时又少？','一天总共成交一样多，最热闹的是同一分钟吗？','只成交 100 股，为什么买单还排这么长？','今天这根柱子扎眼，到底多出多少才算异常？','涨起来以前的那几天，能事先挑出来吗？']
  },
  {
    id:'A12', group:'A', title:'均线', level:'进阶', count:6,
    goal:'比较几条线的顺序，找出八种位置，逐笔核费用和漏选的记录', task:'圈对了，能给这笔画勾吗？',
    sections:['同一天多涨 4 元，哪条线先抬头？','刚画出金叉，三条线就排好了吗？','书上四个“买”字，指的是同一刻吗？','图上写“卖”，手里没股票也能照做吗？','猜对五次，交完钱还能剩下几次？','筛出两只以后，没留下的那几只呢？']
  },
  {
    id:'A13', group:'A', title:'常见指标', level:'进阶', count:5,
    goal:'找出同一段价格里两个读数走反的日子，改一个价消除分歧，选对能回答问题的算法', task:'明天的截图该不该留？',
    sections:['涨了 1 元，怎么一条往上，一条往下？','换个条件找股票，刚才那只还在吗？','同样写着“平均”，一根新线能把它拉多远？','同样高出 2 元，哪次算离得远？','柱子翻到上面，两条均线就换位了吗？']
  },
  {
    id:'A14', group:'A', title:'趋势和整理', level:'进阶', count:5,
    goal:'在同一张图上连出两条线，用后来的点检验，再按约定的天数查有没有越过边界', task:'把一条过早发出的消息改准',
    sections:['我们看同一张图，怎么连出了两条线？','只看每天收在哪里，能画出一条走廊吗？','上边不动，下边一点点抬高，书上叫什么？','同一小段往下斜，为什么有人叫它上升旗形？','下午冲了出去，隔两天回来看还算吗？']
  },
  {
    id:'A15', group:'A', title:'顶和底', level:'进阶', count:5,
    goal:'盖住右半张图，先说还缺什么，再量最早认出顶底那天离高低点有多远', task:'一张只有左半边的照片',
    sections:['两次都没过 54，这就到顶了吗？','又多了一次低点，什么时候才像头和肩？','都是从 46 回到 52，路上花了几天？','中间两天像一座岛，岸边要空出多少钱？','手机上说“到顶了”，他截的是一周还是几年？']
  },
  {
    id:'A16', group:'A', title:'止损和止盈', level:'进阶', count:5,
    goal:'先写退出条件，再核可卖股数、实际回单和分批扣费结果', task:'同一个 48，能填进哪张回单？',
    sections:['只差两元的两条线，会把我带到不同的哪一天？','我写的“最多亏 300”，怎么卖完还多了 12？','48 元就想卖，为什么回单上会写 43？','先卖一半，最后究竟多留下多少？','上面三笔都赚了，下面那笔还要翻开吗？']
  },
  {
    id:'A17', group:'A', title:'套牢以后', level:'进阶', count:5,
    goal:'从今天起给五种打算分别结账，查清没做成哪一步、还剩什么', task:'把明早用不到的那张单划掉',
    sections:['我还没卖，今天手里这笔钱值多少？','卖一半和全卖，明天还会差多少钱？','卖掉一份等低价，便宜几分就够了吗？','原来那只跌了，换过去就会好些吗？','如果今天才第一次看到这笔钱，我会先问什么？']
  },
  {
    id:'A18', group:'A', title:'先避开有问题的公司', level:'进阶', count:6,
    goal:'按公告能看到的时间，分清交易状态、警示、生效日和还缺的证据', task:'六个名字，哪条消息经得起核对？',
    sections:['报价还在，今天能按这个价卖吗？','两家公司都亏了，哪一行还能改变判断？','第十九次收在一元以下，明天哪一笔算数？','下周多了这么多股，原来的那一份变小了吗？','公告说最多卖 80 万股，现在已经卖了几股？','去年买店多付的钱，怎么会跑到今年的亏损里？']
  },
  {
    id:'A19', group:'A', title:'大盘在什么环境', level:'进阶', count:5,
    goal:'先写清从哪个月看到哪个月，再用月末点位、日均成交量和当时已公布的调查给图写说明', task:'替一张没写日期的图补好图注',
    sections:['两个人看同一张图，谁看见了下跌？','同样从 100 到 101，哪段路更颠？','这个月成交得更多，每天也更忙吗？','新闻里的数往上走，就能写“已经扩张”吗？','盖住日期和下一段，我敢给这张图起什么名字？']
  },
  {
    id:'A20', group:'A', title:'市场情绪', level:'进阶', count:6,
    goal:'拿一张收盘页，对齐名单和时间，找出一句有数字的判断和一条相反的证据', task:'给那张只截前两行的图回一句话',
    sections:['收盘页上有八个名字，分母就填八吗？','下跌的多，指数怎么还在涨？','今天碰过涨停，算连着几天了？','排在后面，就离自己的高处很远吗？','今天涨回去多少，才算盖住昨天那一段？','如果只截涨幅榜前两名，会把今天说成什么样？']
  },
  {
    id:'A21', group:'A', title:'大盘、主线和龙头', level:'高阶', count:5,
    goal:'从大盘查到一组再查到一家，给走强定条件，逐日核对，算出其余股票的成交额怎样变', task:'第三天晚上，这句话能发出去吗？',
    sections:['手里这只涨得最好，外面也这么热闹吗？','都写着“机器人”，哪几家能放到一起看？','第一天冲得最猛，哪一天才够叫主线？','这边多成交 200 万元，别处就一定少 200 万元吗？','每天都有人创新高，最前面是同一家公司吗？']
  },
  plannedA(22, '热点和板块轮动', '高阶', '热点的五个阶段，龙头卡位和异动'),
  plannedA(23, '龙头股怎么冒出来', '高阶', '辨识度、题材、流通盘、涨停'),
  plannedA(24, '龙头股的四个阶段', '高阶', '启动、拉升、分歧、退潮'),
  plannedA(25, '主力留下的痕迹', '高阶', '建仓、洗盘、试盘、拉升的说法从哪来'),
  plannedA(26, '骗线和出货', '高阶', '上下影线骗线、出货征兆、除权和填权'),
  plannedA(27, '龙虎榜', '高阶', '榜上有什么，游资和资金流怎么看'),
  plannedA(28, '涨停板', '高阶', '一字板、T 字板、打开和回封、逆势涨停'),
  plannedA(29, '短线选股', '高阶', '开盘半小时、黑马、新股和次新股'),
  plannedA(30, '龙头战法', '高阶', '打板、首阴、反包、切换、接力、二次启动'),
  plannedA(31, '做 T 和网格', '高阶', '为什么要先有底仓，网格怎么设'),
  plannedA(32, '不同行情，不同做法', '高阶', '四种市场各自的打法，短线口诀'),
  plannedA(33, '借钱、借股和期权', '高阶', '融资怎么放大亏损，什么时候会被强制卖出'),
  plannedA(34, '十天模拟账户', '综合', '把前面学的连起来用'),
  {
    id:'U1', group:'U', title:'进场之前，先查哪几件事？', level:'基础', count:5,
    goal:'分清钱能用在哪儿，核对接单机构、买价、折算结果和索表人', task:'这笔钱多花在哪儿？',
    sections:['朋友发来一个开户页面，我也能用吗？','查到同名的券商，电话就能信吗？','基金里的股票没动，我怎么还亏了？','美元赚了，换回家里用的钱呢？','这张英文税表是让我交钱吗？']
  },
  {
    id:'U2', group:'U', title:'今晚几点才开盘？', level:'基础', count:5,
    goal:'换算开收盘的日期和钟点，核对可参与的时段，算一算买齐要多付多少', task:'睡前的半小时',
    sections:['纽约周三开盘，我这里还是周三吗？','上个月好用的提醒，今天怎么晚了？','收盘之后，屏幕上为什么还有成交？','我醒着的时候，能赶上多久？','同样显示 10 美元，为什么夜里买更贵？']
  },
  {
    id:'U3', group:'U', title:'没有涨跌停', level:'基础', count:4,
    goal:'区分单只股票暂停和整个市场暂停', sections:['一天能跌多少', '一只股票为什么暂停', '整个市场什么时候暂停', '隔了一夜，价格跳过去了']
  },
  {
    id:'U4', group:'U', title:'今天买的能卖吗，卖完钱在哪儿？', level:'基础', count:5,
    goal:'看懂账户和订单说明，找出买款来源、当天能否试卖和钱与股票的交付日', task:'同一笔卖款能用几次？',
    sections:['一股 20 美元，我只有 7 美元怎么办？','上午买，下午就卖，先看账户哪一行？','旧书说要有 25,000 美元，我的账户也要吗？','周五看到成交，钱和股票哪天交清？','卖掉甲买了乙，为什么下午卖乙弹出警告？']
  },
  {
    id:'U5', group:'U', title:'写了 48 美元，最后能卖到多少？', level:'基础', count:5,
    goal:'读懂两种止损卖单的成交风险，找出移动止损线，分清到期、未启动和启动后没卖出', task:'过完这一夜，手上还有几股？',
    sections:['同一晚跳空，两张单各卖在哪儿？','没卖掉的两股，后来谁接走了？','涨到 24 又回到 23，那条线会跟回来吗？','昨天挂好的单，今天还在吗？','盘前已经跌过线，为什么没动静？']
  },
  {
    id:'U6', group:'U', title:'财报夜', level:'进阶', count:5,
    goal:'先记三个预期，核对原文的期间和口径，再把两种开盘下的总值算清', task:'明早要用的那笔钱还够吗？',
    sections:['今晚出了成绩，怎么找不到这季的表？','每股赚了两美元，为什么盘后还有人便宜卖？','这一页上有好几个每股数字，抄哪一个？','今天才看见的买卖，真是今天做的吗？','我睡着的时候，这几股能让我少多少钱？']
  },
  {
    id:'U7', group:'U', title:'指数和 ETF', level:'进阶', count:5,
    goal:'问清名单和算法，自己算出一家的合计金额和基金相对指数的差异', task:'把两张持仓单并成一张',
    sections:['新闻里说的“美股”，到底数了谁？','明明一家涨一家跌，三个人怎么报了三个答案？','同样涨一美元，贵的那股还更有分量吗？','已经买了芯片基金，又单买一家，到底押了多少在它身上？','费率低的那只，这一年一定跟得更紧吗？']
  },
  {
    id:'U8', group:'U', title:'分红、拆股、回购', level:'进阶', count:4,
    goal:'数一数手里的股数和钱', sections:[],
    planned:['除息日股价为什么会降', '拆股后有没有变富', '回购和每股利润', '预扣税']
  },
  {
    id:'U9', group:'U', title:'做空和杠杆', level:'高阶', count:4,
    goal:'先卖后买和借钱投资的风险', sections:[],
    planned:['先卖后买怎么赚钱', '亏损没有上限', '保证金', '杠杆 ETF 为什么会走样']
  },
  {
    id:'U10', group:'U', title:'期权', level:'高阶', count:5,
    goal:'约定未来买卖的权利和代价', sections:[],
    planned:['看涨和看跌', '到期那天值多少', '时间在帮谁', '波动率', '卖期权的风险']
  },
  {
    id:'U11', group:'U', title:'新股、低价股和退市', level:'高阶', count:4,
    goal:'从上市到退出交易的风险', sections:[],
    planned:['谁先拿到股票', '锁定期', '股价太低怎么办', '仙股骗局']
  },
  {
    id:'U12', group:'U', title:'美股模拟账户', level:'综合', count:3,
    goal:'用十个交易日练习计划与复盘', sections:[],
    planned:['走 10 个交易日', '中间有一次财报', '写计划、下单、复盘']
  }
]

// 分岔口单列。分篇开放的章只计一次，只累计真正能学的小节。
export const openChapters = catalog.filter(chapter => chapter.sections.length>0)
export const openSections = openChapters.reduce((n,chapter) => n+chapter.sections.length,0)

export const chaptersIn = prefix => catalog.filter(chapter => chapter.id.startsWith(prefix))

export const fork = {
  id:'compare', title:'A 股和美股，哪里不一样？', group:'compare', level:'基础',
  goal:'让同一笔买卖在两个市场各走一次', count:1, sections:['同一笔买卖，两种结果']
}
export const findChapter = id => id === fork.id ? fork : catalog.find(item => item.id === id)

export function numberFor(id) {
  return id.startsWith('F') ? id.slice(1).padStart(2, '0') : id
}

export function blockName(id) {
  if (id === fork.id) return '分岔口'
  if (id.startsWith('A')) return 'A 股'
  if (id.startsWith('U')) return '美股'
  return '共同基础'
}

/** 阅读顺序只影响展示。网址、存档和标题均使用稳定的小节编号。
 * @param {Chapter} chapter @returns {number[]} */
export function readingOrder(chapter) {
  return chapter.order ?? Array.from({length:chapter.count}, (_,i) => i + 1)
}

export function ordinal(chapter, part) {
  return readingOrder(chapter).indexOf(part) + 1
}

export const sectionKey = (id, part) => id + '/' + part
export const studyPath = (id, part) => id === fork.id ? 'compare' : 'learn/' + sectionKey(id, part)

/** 章号只标识目录与进度。仅分篇的章给情景与试卷加篇号。
 * @param {Chapter} chapter */
export function volumes(chapter) {
  const {id,sections} = chapter
  const order = readingOrder(chapter)
  if (!chapter.volumes) return [{id,key:id,label:'',title:chapter.title,parts:order}]
  return chapter.volumes.map(({label,title,first,last},i)=>({
    id,key:id+'/'+(i+1),label,title,
    parts:order.filter(n=>n>=first && n<=last && sections[n-1])
  }))
}

export function volumeFor(id, part) {
  const chapter = findChapter(id)
  return chapter && volumes(chapter).find(v=>v.parts.includes(part))
}

export function volumeByKey(key) {
  const chapter = findChapter(key.split('/')[0])
  return chapter && volumes(chapter).find(v=>v.key===key && v.parts.length)
}
