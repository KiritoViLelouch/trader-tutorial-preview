import {button, el, jump, keepInView} from './dom.js'
import {money} from './numbers.js'
import {numericText} from './trial-five-demo-common.js'

/** @typedef {Record<string, any>} Draft */
/** @typedef {[string,string]} Option */

export const actions = {buy:'买', sell:'卖', hold:'持有', wait:'等'}

export function dated(date) {
  return date || '待确认'
}

const explanations = {
  '请核对日期。':'日期没有填，或者日历里没有这一天。请点日期框，重新选一天。',
  '数量须为非负整数。':'数量只能填 0 或正整数。请去掉负号和小数，最多填 12 位数字。',
  '先选普通股票或宽基。':'还没有选要跟踪哪一种。请先选普通股票或宽基指数基金。',
  '每批数量须大于零。':'每一批至少要有 1 股或 1 份。请再看一遍两本账各填了多少。',
  '本练习的主板股票按百股买入。':'这里的主板股票每 100 股买一批。请把每批股数改成 100 或 100 的整数倍。',
  '同一只宽基请核对品种、每批份数和买费。':'两本账里填的是同一只基金。请选择宽基指数基金，把每批份数和买入费用也填成一样。',
  '价格须大于零，请回原行核对。':'价格要大于 0。请再看一眼报价，回到价格那一格改好。',
  '在当地周五收盘后至周日签下周单。先补齐前账并解除暂停。':'现在还不能写下周的单。请先把漏掉的账补齐。如果暂停过，先恢复记账。再在当地周五收盘后到周日之间写单。',
  '更正影响了后续月结，先回到待核的周账重核。':'改过的数字影响了后面的月账。请先回到标出来的那一周，再对一遍账。',
  '依据日期不能在签字之后。':'你填的资料日期比今天还晚。请回到写理由的地方，核对当时已经看到的资料和日期。',
  '不能借款。':'这次练习只能用自己的钱。请把买入数量调低，直到手里的现金够用。',
  '请按整批填买入数量。':'买入数量要够一整批，也不能多出零头。请先看每批有多少，再按整批填。',
  '买入价款须至少有一分。':'这笔买入的钱还不到一分。请看看单价和数量有没有填错。',
  '卖出量须为正且不能超过可卖数量。':'卖出数量要大于 0，也不能超过你手里能卖的数量。请先查手里有多少，再改数量。',
  '持有或等待时，数量和本次新增的上限都填零。':'你选了持有或等，这次不再买。请把数量和这次新买的各项上限都填成 0。',
  '抄录时点应在当地收盘后，且不晚于这次记录。':'抄价的时间对不上。请核对设备上的日期和时间，等当地收盘后再抄这一天的价格。',
  '拆股比例或零头待核，暂停结算。':'按填的比例拆股后，数量算不清。请先查公告里的拆股比例和零头怎么处理，再回来对账。',
  '已交收现金不足以付费。':'已经到账的钱还不够付这笔费用。请核对上周剩下的钱和这次的费用。',
  '尚未到当地周五收盘。':'当地还没到周五收盘。请等收盘后再对这一周的账。',
  '请从最早的缺周开始。':'前面还有空着的周。请回到最早漏掉的那一周，从那里开始补。',
  '同一只基金请用相同来源、价格、状态和拆分比例。':'两本账记的是同一只基金。请回到抄价那一步，核对报价来源、价格、能不能交易和拆股比例。两边要一致。',
  '请选照做或破例。':'还没有说明你是不是按单子做了。请回到这一周的回单，选照做或破例。',
  '文件损坏，不能读成练习副本。':'文件损坏，没能读出账本。请重新选一份从这里下载的副本。原来的账还在。',
  '未知版本。':'这个版本的文件打不开。请重新选一份从这里下载的账本副本。',
  '请选同一市场的本人账本，不能导入示范。':'这份文件不是你在这条路线记的账。请选同一市场里你自己的账本副本，示范账不能用。',
  '余额、版本、签单或流水重算不符。':'按文件里的记录重新算了一遍，结果对不上。请先保留本机的账，再找一份完整的副本。',
  '账本标识有误。':'这份文件里的账本编号不对。请重新选一份完整的副本。',
  '流水不完整。':'这份文件里少了记账记录。请回到原设备，重新下载一份账本副本。',
  '币种或时区不符。':'文件里的货币或当地时间和这条路线对不上。请核对市场，再选一份副本。',
  '时间在未来。':'文件里有一笔记录的时间比现在还晚。请先检查设备的日期和时间，再打开副本。',
  '起始日请选择当地的周五。':'开始日期要选当地的周五。请回到日期那一格，改成周五。',
  '停新增的回撤比例须大于 0 且不超过 100%。':'亏到要停手的比例填错了。请填大于 0、最多 100 的百分数。',
  '已触停手线或有重大破例。先停新增，查明原因后另开一本重练。':'已经亏到约定的停手线，或者有过大的破例。先不要再买。查清原因后，从“另开一本账”重新练。',
  '已交收的现金不够，不能借钱或动用待收款。':'实际到账的现金不够。请少买一些，或等卖款到账再下单。',
  '最高价含费支出超过预算或全损上限。':'按最高买价算，连费用要花的钱超过了你写的花费上限，或超过你能承受的整笔损失。请少买一些，再核对这张单。',
  '按预案退出会超过计划损失上限。':'按你写的价格卖出，会亏得比你写的上限还多。请减少买入数量，再核对这张单。',
  '请核对两张是否同日收盘。':'两张回单用的日期没有对上。请回到抄价那一步，两样都选同一个交易日。',
  '两本尚未开始。请保留原单，另约未来的共同起点。':'这周没开市，两本账都还不能开始。请保留原单，另选一个能一起开始的日期。',
  '起点须能共同核价并正常交易，请另约起点。':'第一次记账时，两样东西都要有收盘价，而且都能正常交易。请另约一个日期一起开始。',
  '两次价格不一致。':'两次填的收盘价不一样。请对照报价来源，改错的那一次。要改第一次，就点“改第一次抄的内容”。',
  '两次日期须一致，并在本周一至周五。':'两次填的日期没有对上，或者不在本周。请选本周一到周五之间的同一个交易日。',
  '要抄普通未调价收盘，不用指数点数、调整价或盘后价。':'抄错了报价栏目。请找到常规交易时段的普通收盘价，再把两次抄录都改好。',
  '交易状态待核。':'还没填对当时能不能交易。请回到第一次抄价，按查到的情况选择。',
  '从上周总值推算有差异，请核对流水。':'这周的总值从上周往下算对不上。请回到上周的账，逐项检查价格、收款和费用。'
}

// 保持原账本和校验返回的文字不变，在呈现时解释读者可以怎么改。
const fieldNames = {
  '跟踪代码':'你跟踪的股票或基金代码','基准代码':'用来比较的基金代码',
  '退出或再看条件':'什么时候卖或再看一次','未成的处理':'没有买到或卖掉怎么办',
  '本人来源机构和栏目':'你抄价的网站和栏目','基准来源机构和栏目':'你抄基金价格的网站和栏目',
  '重大破例':'这次大的破例'
}

export function errorText(error) {
  const raw = error instanceof Error ? error.message : String(error)
  const line = raw.match(/^第 (\d+) 行 · /)?.[0] ?? ''
  const message = raw.slice(line.length)
  const field = message.match(/^请核对(.+)，不能为空或过长。$/)?.[1]
  if (field) return line+'“'+(fieldNames[field] ?? field)+'”没有填，或是写得太长。请回到这一栏，填上内容，最多写 2000 个字。'
  const date = message.match(/^只能签下周五 (.+) 的单。$/)?.[1]
  if (date) return line+'这张单是给下周用的。请把下次看账的日期改成 '+date+'。'
  const places = message.match(/^请填非负数，最多 (\d+) 位小数。$/)?.[1]
  if (places) return line+'数字没有填对。请填 0 或比 0 大的数，小数点后最多写 '+places+' 位。'
  const prefix = message.slice(0,2)
  const account = prefix==='本人'?'你的账':prefix==='基准'?'只买基金的账':''
  const explanation = explanations[message] ?? (account && explanations[message.slice(2)])
  return explanation ? line+(account?account+'里，':'')+explanation : raw
}

export function amount(cents, unit, signed = false) {
  return typeof cents==='number' ? money(cents/100,2,signed)+' '+unit : '还没有查到'
}

/** @param {string} label @param {()=>void} fn */
export function go(label, fn) {
  return button(label,fn,'button-primary')
}

/** @param {string} title @param {...Node} children */
export function fold(title, ...children) {
  const node = el('details','s5w-fold')
  node.append(el('summary','',title),...children)
  return node
}

/** @param {[string,string][]} rows */
export function facts(rows) {
  const node = el('dl','s5w-facts')
  for (const [label,value] of rows) {
    const row = el('div')
    row.append(el('dt','',label),el('dd','',value))
    node.append(row)
  }
  return node
}

/**
 * 每个字段就地更新本机草稿。重新切页由调用方决定。
 * @param {()=>void} write
 */
export function fields(write) {
  /**
   * @param {Draft} data @param {string} key @param {string} title
   * @param {'text'|'number'|'integer'|'date'|'textarea'} [kind]
   * @param {string} [hint]
   */
  function field(data,key,title,kind='text',hint='') {
    const label = el('label','s5w-field')
    const input = kind==='textarea' ? el('textarea') : el('input')
    label.append(el('span','',title),input)
    if (input instanceof HTMLInputElement) {
      input.type = kind==='date' ? 'date' : 'text'
      if (kind==='number' || kind==='integer') input.inputMode = kind==='number'?'decimal':'numeric'
    } else input.rows = 2
    input.autocomplete = 'off'
    input.name = key
    input.value = data[key] ?? ''
    if (hint) label.append(el('small','',hint))
    input.addEventListener('input',()=>{
      data[key] = kind==='number' || kind==='integer' ? numericText(input.value) : input.value
      write()
    })
    return label
  }
  /**
   * @param {Draft} data @param {string} key @param {string} title
   * @param {Option[]} options @param {()=>void} [change]
   */
  function choose(data,key,title,options,change) {
    const label = el('label','s5w-field')
    const select = el('select')
    select.name = key
    select.append(el('option','','请选择'))
    select.options[0].value = ''
    for (const [value,name] of options) {
      const option = el('option','',name)
      option.value = value
      select.append(option)
    }
    select.value = data[key] ?? ''
    label.append(el('span','',title),select)
    select.addEventListener('change',()=>{
      data[key] = select.value
      write()
      change?.()
    })
    return label
  }
  /** @param {Draft} data @param {string} key @param {string} label @param {()=>void} [change] */
  function check(data,key,label,change) {
    const node = el('label','s5w-check')
    const input = el('input')
    input.type = 'checkbox'
    input.name = key
    input.checked = !!data[key]
    node.append(input,el('span','',label))
    input.addEventListener('change',()=>{
      data[key] = input.checked
      write()
      change?.()
    })
    return node
  }
  /** @param {Draft} data @param {string} key @param {string} label @param {string[]} options */
  function sentence(data,key,label,options) {
    const wrap = el('div','s5w-grid')
    const suggestions = choose({},key,label+'（选一句也可以）',options.map(value=>[value,value]))
    const writing = field(data,key,label,'textarea')
    const input = writing.querySelector('textarea')
    const select = suggestions.querySelector('select')
    select.options[0].textContent = '选一句，或在下面自己写'
    select.addEventListener('change',()=>{
      if (!select.value) return
      input.value = select.value
      data[key] = input.value
      write()
    })
    wrap.append(suggestions,writing)
    return wrap
  }
  return {field,choose,check,sentence}
}

export function grid(...children) {
  const node = el('div','s5w-grid s5w-pair')
  node.append(...children)
  return node
}

export function message() {
  const node = el('p','s5w-error feedback hexa hexa-no')
  node.setAttribute('role','alert')
  return {
    node,
    set(text) {
      node.textContent = text
      if (text) keepInView(node)
    }
  }
}

export function heading(title,body = '') {
  const node = el('div','s5w-heading')
  node.append(el('h3','',title))
  if (body) node.append(el('p','',body))
  return node
}

/** @param {HTMLElement} sheet */
export function focusSheet(sheet) {
  const title = sheet.querySelector('h3')
  if (title instanceof HTMLElement) jump(title)
}

export function download(content, name) {
  const url = URL.createObjectURL(new Blob([content],{type:'application/json;charset=utf-8'}))
  const anchor = el('a')
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
