// 只在本地核对虚构样例。不读设备位置，不接受真实号码。
export const firms = [
  {name:'溪石证券',id:'801001',address:'松街',phone:'3100',active:true},
  {name:'溪石咨询',id:'801002',address:'柳街',phone:'3200',active:false}
]

/** @param {string} input */
export function searchSample(input) {
  if (input==='溪石') return {matches:firms,message:'找到两家名字相近的公司，请用全名和登记号码分清是哪一家。'}
  if (input==='溪石证券') input=firms[0].id
  if (!/^[0-9]{6}$/.test(input) || Number(input)===0) {
    return {matches:[],message:'还没有查询。这个例子要填六位数字，不能留空，也不能全是零。'}
  }
  const matches = firms.filter(f=>f.id===input)
  return {matches,message:matches.length ? '找到一家。点公司名称打开它的登记记录。' : '没有找到相符的公司。先停下核实。只凭查不到，还不能说对方在骗人。'}
}

/** @param {typeof firms[number]} firm @param {string} id @param {string} phone
 * @param {string} address @param {string} [reply] */
export function verifyFirm(firm,id,phone,address,reply='') {
  if (id!==firm.id || !firm.active) return '公司登记对不上，先停下来。查公司全名、登记号码和登记现在是否有效。'
  if (firm.address!==address || firm.phone!==phone) return '先停下核实。'+(firm.address!==address?'公司的办公地址':'电话最后四位')+'对不上。不要用来电人给的号码。'
  if (reply==='否认') return '先停下来。你打的是自己查到的电话，公司说没有联系过你。'
  if (reply==='确认') return '公司确认打过电话。开户或转钱以前，还要查它能不能在你住的地方为客户服务。'
  return '地址和电话对上了。还要查公司能做哪些业务、有没有公开的争议记录，再用自己查到的号码打回去。'
}

/** 以分计算差额，百分比到显示时才取舍。无同一时点的有效净值就不算。
 * @param {number} paid @param {number|null} nav @param {boolean} [sameTime] */
export function fundPremium(paid,nav,sameTime=true) {
  if (!sameTime || !Number.isFinite(nav) || nav<=0 || !Number.isFinite(paid) || paid<=0) return null
  const difference = paid-nav
  return {difference,rate:difference*100/nav,profit:nav-paid,returnRate:(nav-paid)*100/paid}
}

/** 每美元折几单位本币，只有实际兑换才扣题中这笔费用。
 * @param {number} usd @param {number|null} rate @param {number} [cost]
 * @param {number} [initial] @param {number} [initialRate] */
export function exchange(usd,rate,cost=0,initial=100,initialRate=7) {
  if (![usd,rate,cost,initial,initialRate].every(n=>Number.isFinite(n)&&n>=0) || !rate || !initialRate) return null
  const start = initial*initialRate
  const fee = usd>0 ? cost : 0
  const net = usd*rate-fee
  return {start,fee,net,profit:net-start}
}

/** 甲、乙账本均用分，第一天只能照卖方开价买。只有第二天才出现净值这个成交价。 */
export function fundTrial(index,path) {
  const start = index ? 21000 : 11000
  const nav = index ? 200 : 100
  const ask = index ? 220 : 110
  const cost = ask*100
  const applied = path[0]===1 && path[1]===0
  const shortage = applied ? Math.max(0,cost-start) : 0
  const bought = applied && !shortage
  let cash = start-(bought?cost:0)
  let held = bought ? 100 : 0
  if (path[0]===1 && path[2]===0) {
    cash += (bought ? 1 : -1)*100*nav
    held = bought ? 0 : 100
  }
  const value = cash+held*(path.length<2?ask:nav)
  return {start,nav,ask,cost,shortage,bought,cash,held,value,profit:value-start}
}
