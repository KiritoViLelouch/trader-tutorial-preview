import {confirmTrade} from './dialog.js'
import {el} from './dom.js'
import {artAction,artFrame,artStepper,live,whole,yuan} from './stock-art.js'
import {handshake,latest,messages,walkOffers,totalValue} from './price-math.js'
import {range} from './widgets.js'

/** @typedef {{offer?:number,asked?:boolean,step?:number,accepts?:boolean[],shares?:number}} PriceState */

/** @param {PriceState} state @param {()=>void} save */
export function negotiate(state,save) {
  const card = el('div','measure widget-card art-card')
  const ask = el('strong','art-subnumber','小岚要 10 元')
  const bid = artStepper('我出多少',delta=>{
    state.offer=(state.offer ?? 8)+delta
    state.asked=false
    render()
    save()
  })
  const confirm = artAction('问小岚愿不愿意',()=>{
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
    response.textContent = !state.asked ? '还没谈好。' :
      price ? '你付 10 元拿到 1 股，这一笔就叫成交。' :
      '小岚说：“' + offer + ' 元我不卖。”'
  }
  render()
  return card
}

/** @param {PriceState} state @param {()=>void} save */
export function tapeArt(state,save) {
  const {node,card,side} = artFrame('刚才的消息')
  const price = live(el('strong','art-subnumber'))
  const event = live(el('p','art-explain'))
  const next = artAction('下一条消息',()=>move((state.step ?? 0)+1))
  const back = artAction('上一条消息',()=>move(state.step-1),'secondary')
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
      ? ' 这只是意愿，屏幕没变。' : ' 这已经是第 ' + count + ' 笔实际成交。')
    next.setAttribute('aria-disabled',String(i===messages.length-1))
    back.setAttribute('aria-disabled',String(!i))
    side.update(messages.slice(0,i+1).map((item,n)=>({
      label:'第 ' + (n+1) + ' 条',value:item.price ? '成交 '+yuan(item.price) : '没成交'
    })))
  }
  render()
  return node
}

/** @param {PriceState} state @param {()=>void} save */
export function offersArt(state,save) {
  const {node,card,side} = artFrame('只记谈成的买卖')
  const current = live(el('p','art-explain'))
  const price = live(el('strong','art-subnumber'))
  const actions = el('div','art-actions')
  const buy = artAction('接受要价',()=>act(true))
  const decline = artAction('只出 9 元',()=>act(false),'secondary')
  const revise = artAction('让第一个买家改出 10 元',()=>{
    state.accepts = [true]
    render()
    buy.focus({preventScroll:true})
    save()
  },'secondary')
  const restart = artAction('从头再来',()=>{
    state.accepts=[]
    render()
    save()
  },'text')
  actions.append(buy,decline)
  card.append(el('span','widget-label','最近一次成交价'),price,current,actions,revise,restart)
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
      ? '刚按 ' + yuan(last) + '卖掉 1 股。' : '第 ' + sequence.length + ' 个买家只出 9 元，没买到。'
    current.textContent = response + (end ? '来了 ' + sequence.length + ' 个买家，共卖掉 ' + sales.length + ' 股。'
      : '第 ' + (sequence.length+1) + ' 个买家来了。这位卖家只卖 1 股，要 ' + yuan(ask) + '。')
    actions.hidden=end
    revise.hidden=sequence.length!==1 || sequence[0]!==false
    restart.hidden=!sequence.length
    if (ask != null) buy.textContent='愿付 ' + yuan(ask)
    side.update([10,11,12].map((value,i)=>({label:'卖家 ' + (i+1)+' · '+yuan(value),
      value:sales.includes(value) ? '已卖出' : ask===value ? '在等买家' : '还没轮到'})))
  }
  render()
  return node
}

/** @param {PriceState} state @param {()=>void} save */
export function wholeCompany(state,save) {
  const {node,card,side} = artFrame('全部股票合起来值多少')
  const pair = live(el('div','art-two-readings'))
  const title = el('p','widget-label','每股的价钱保持不变')
  const info = el('p','practice-detail')
  const dial = range({
    label:'河畔面包坊一共分了多少股',min:1000,max:10000,step:1000,value:state.shares ?? 10000,
    ticks:[1000,5000,10000],stepper:true,format:n=>whole(n)+' 股',
    onInput:n=>{state.shares=n; render(); save()}
  })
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
    info.textContent = bread === tea ? '这次两家全部股票的总价一样。' :
      (tea>bread?'晴天茶铺':'河畔面包坊') + '全部股票的总价更高，相差 ' + yuan(Math.abs(tea-bread)) + '。'
    side.update([{label:'茶铺　100 × 100',value:yuan(tea)},
      {label:'面包坊　5 × '+whole(shares),value:yuan(bread),total:true}])
  }
  render()
  return node
}
