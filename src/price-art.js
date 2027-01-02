import {confirmTrade} from './dialog.js'
import {el} from './dom.js'
import {artAction,artFrame,artStepper,live,whole,yuan} from './stock-art.js'
import {handshake,latest,messages,walkOffers,totalValue} from './price-math.js'
import {range} from './widgets.js'

/** @typedef {{offer?:number,asked?:boolean,step?:number,accepts?:boolean[],shares?:number}} PriceState */

/** @param {PriceState} state @param {()=>void} save */
export function negotiate(state,save) {
  const card = el('div','measure widget-card art-card')
  const ask = el('strong','art-subnumber','小岚想把这 1 股卖 10 元')
  const bid = artStepper('我的出价',delta=>{
    state.offer=(state.offer ?? 8)+delta
    state.asked=false
    render()
    save()
  })
  const confirm = artAction('问小岚肯不肯卖',()=>{
    function askSeller() {
      state.asked=true
      render()
      save()
    }
    const {price} = handshake(state.offer ?? 8)
    if (price) confirmTrade({side:'buy',plainLanguage:true,price,quantity:1,name:'茶铺股票',
      description:'小岚点头了，愿意按 10 元卖给你。'},askSeller)
    else askSeller()
  })
  const response = live(el('p','art-explain'))
  card.append(ask,bid.node,confirm,response)
  function render() {
    const {offer,price} = handshake(state.offer ?? 8)
    bid.sync(yuan(offer),offer===8,offer===10)
    response.textContent = !state.asked ? '选好出价，点“问小岚肯不肯卖”。' :
      price ? '你付 10 元拿到 1 股，这一笔就叫成交。' :
      '小岚说：“' + offer + ' 元我不卖。”点加号，多出 1 元，再问她一次。'
  }
  render()
  return card
}

/** @param {PriceState} state @param {()=>void} save */
export function tapeArt(state,save) {
  const {node,card,side} = artFrame('哪几条消息里，买卖双方真的成交了？')
  const price = live(el('strong','art-subnumber'))
  const event = live(el('p','art-explain'))
  const next = artAction('看下一条消息',()=>move((state.step ?? 0)+1))
  const back = artAction('回看上一条消息',()=>move(state.step-1),'secondary')
  card.append(el('span','widget-label','屏幕上显示的股价'),price,event,next,back)
  function move(to) {
    state.step=to
    render()
    save()
  }
  function render() {
    const i = state.step ?? 0
    const {price:amount,count,update} = latest(i)
    price.textContent = yuan(amount)
    event.textContent = '第 ' + (i+1) + ' 条　' + update.news + (update.price == null
      ? ' 只有一方开了价。买卖没谈成，屏幕上的股价就没变。' : ' 这是今天第 ' + count + ' 笔成交。')
    next.setAttribute('aria-disabled',String(i===messages.length-1))
    back.setAttribute('aria-disabled',String(!i))
    side.update(messages.slice(0,i+1).map((item,n)=>({
      label:'第 ' + (n+1) + ' 条',value:item.price ? '每股成交价是 '+yuan(item.price) : '没成交'
    })))
  }
  render()
  return node
}

/** @param {PriceState} state @param {()=>void} save */
export function offersArt(state,save) {
  const {node,card,side} = artFrame('三个人各卖 1 股，谁的股票卖掉了？')
  const current = live(el('p','art-explain'))
  const price = live(el('strong','art-subnumber'))
  const actions = el('div','art-actions')
  const buy = artAction('按卖家要的价钱买',()=>act(true))
  const decline = artAction('让买家只出 9 元',()=>act(false),'secondary')
  const revise = artAction('让第一个买家改出 10 元',()=>{
    state.accepts = [true]
    render()
    buy.focus({preventScroll:true})
    save()
  },'secondary')
  const restart = artAction('回到第一个买家出价前',()=>{
    state.accepts=[]
    render()
    save()
  },'text')
  actions.append(buy,decline)
  card.append(el('span','widget-label','上一笔买卖每股多少钱'),price,current,actions,revise,restart)
  function act(yes) {
    const sequence = state.accepts ??= []
    if (sequence.length>=5 || walkOffers(sequence).ask==null) return
    sequence.push(yes)
    render()
    save()
  }
  function render() {
    const sequence = state.accepts ?? []
    const {last,sales,ask} = walkOffers(sequence)
    const end = ask==null || sequence.length===5
    price.textContent = yuan(last)
    const response = !sequence.length ? '' : sequence.at(-1)
      ? '刚才的买家花 ' + yuan(last) + '买到了 1 股。' : '第 ' + sequence.length + ' 个买家只出 9 元，没买到。'
    current.textContent = response + (end ? '来了 ' + sequence.length + ' 个买家，共卖掉 ' + sales.length + ' 股。'
      : '第 ' + (sequence.length+1) + ' 个买家来了。现在最便宜的 1 股要 ' + yuan(ask) + '。')
    actions.hidden=end
    revise.hidden=sequence.length!==1 || sequence[0]!==false
    restart.hidden=!sequence.length
    if (ask != null) buy.textContent='让买家出 ' + yuan(ask)
    side.update([10,11,12].map((value,i)=>({label:'卖家 ' + (i+1)+' · '+yuan(value),
      value:sales.includes(value) ? '已经卖掉了' : ask===value ? '正等人出价' : '还没轮到他卖'})))
  }
  render()
  return node
}

/** @param {PriceState} state @param {()=>void} save */
export function wholeCompany(state,save) {
  const {node,card,side} = artFrame('把两家店各自的股价乘以股数，总价是多少？')
  const pair = live(el('div','art-two-readings'))
  const title = el('p','widget-label','这里改用 5 元和 100 元来比。只改面包坊的股数，看看两家店的总价。')
  const info = el('p','practice-detail')
  const dial = range({
    label:'河畔面包坊的总股数',min:1000,max:10000,step:1000,value:state.shares ?? 10000,
    ticks:[1000,5000,10000],stepper:true,format:n=>whole(n)+' 股',
    onInput:n=>{state.shares=n; render(); save()}
  })
  const [minus,plus] = dial.node.querySelectorAll('button')
  minus.setAttribute('aria-label','把面包坊的总股数减少 1,000 股')
  plus.setAttribute('aria-label','把面包坊的总股数增加 1,000 股')
  card.append(title,pair,dial.node,info)
  function render() {
    const shares=dial.input.valueAsNumber
    const tea = totalValue(100,100)
    const bread = totalValue(5,shares)
    pair.replaceChildren()
    for (const {name,price,value} of [{name:'晴天茶铺',price:100,value:tea},{name:'河畔面包坊',price:5,value:bread}]) {
      const item=el('div')
      item.append(el('strong','',name),el('p','widget-note','每股 '+yuan(price)),
        el('strong','art-subnumber',yuan(value)))
      pair.append(item)
    }
    info.textContent = bread === tea ? '两家店的股价不同，全部股票的总价一样。' :
      (tea>bread?'晴天茶铺':'河畔面包坊') + '全部股票的总价更高，相差 ' + yuan(Math.abs(tea-bread)) + '。'
    info.textContent += '只看股价和总价，看不出谁更容易翻倍。'
    side.update([{label:'茶铺　100 元 × 100 股',value:yuan(tea)},
      {label:'面包坊　5 元 × '+whole(shares)+' 股',value:yuan(bread),total:true}])
  }
  render()
  return node
}
