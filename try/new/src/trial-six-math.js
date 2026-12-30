// 数值按题面单位比较。允许等值写法，拒绝空白、残缺千分位和被浮点舍入吞掉的尾数。
function decimal(raw) {
  const value = String(raw).normalize('NFKC').trim().replace('−','-')
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(value)) return null
  const [whole,tail=''] = value.replace(/^[+-]|,/g,'').split('.')
  const integer = whole.replace(/^0+/,'') || '0'
  const fraction = tail.replace(/0+$/,'')
  const negative = value.startsWith('-') && (integer!=='0' || fraction)
  return (negative?'-':'')+integer+'.'+fraction
}

export function matches(raw,expected) {
  return typeof expected==='number' ? decimal(raw)===decimal(expected) : raw===expected
}

export const unfilled = filled=>6-filled

/** 只核题面要求的数字和单选，开放题按原话逐项自核。
 * @returns {(number|string)[]} */
export function keyFor(n,market,version) {
  const a = market==='A'
  const pick = (first,second)=>version ? second : first
  switch (n) {
    case 1: return [0]
    case 2: return [pick(9000,12000)-pick(3000,4000)-pick(4000,5000)-pick(1500,2000)]
    case 3: return [a?'B':'C']
    case 4: return [0]
    case 5: {
      const cost = pick(80,120)
      return [pick(100,160)-cost,pick(65,110)-cost]
    }
    case 6: return [pick(150,200)/100*10,pick(200,300)/100*10]
    case 7: return a ? [] : [(pick(22,18)-pick(25,16))/10]
    case 8: {
      if (a) {
        const shares = 1000+100*pick(2,5)
        const cash = 1000*0.2
        return [shares,cash,(1000*pick(12.2,15.2)-cash)/shares]
      }
      const count = pick(20,30), price = pick(60,80), ratio = pick(3,4)
      return [count*ratio,price/ratio,count*price]
    }
    case 9: return [(pick(4000,6000)*pick(.25,.2)+pick(1000,800))*pick(.30,.15)]
    case 10: {
      const {old,limit,fee} = exposure(100,version)
      const risk = Math.floor((limit-old-fee)/old)
      return [old,100*batches(3,risk)]
    }
    case 11: {
      if (a) {
        const cost = 100*pick(10,20)
        const commission = Math.max(500,Math.round(cost*.00025*100))
        const transfer = Math.round(cost*.00001*100)
        return [(cost*100+commission+transfer-pick(1005,2005)*100)/100]
      }
      const available = pick(47,42)-3, price = pick(15,12)
      const shares = Math.floor(available/price)
      return [shares,available-price*shares]
    }
    case 12: {
      const debt = pick(5000,10000)
      return [a ? (5000+debt)*pick(.8,.9)-debt : pick(6000,9000)-pick(4000,6500)]
    }
    case 13: return [pick(8+10+12,15+12+9)/3]
    case 14: {
      const gap = pick(2,3)
      return [0,gap*100,pick(20,30)-gap]
    }
    case 15: {
      if (!a) return [pick(400,600)-pick(300,400)]
      const yesterday = pick(300,500)
      return [yesterday+200,yesterday-pick(200,300)]
    }
    case 16: {
      const order = a ? pick(300,500) : pick(5,8)
      const available = a ? Math.max(0,pick(700,300)-pick(600,400)) : (pick(46,47)>=47?3:0)
      const filled = Math.min(order,available)
      return [filled,order-filled]
    }
    case 17: {
      const peak = pick(1200,1000), low = pick(900,800)
      return [percent(peak-low,peak),percent(peak-low,low)]
    }
    case 18: return [pick(9+5-4-6,8+4-3-5)/4-pick(2,3)]
    case 19: return [a ? percent(pick(4,2),10-pick(2,4)) : (Math.max(0,pick(42,45)-40)-pick(3,2))*100]
    case 20: return [a ? Math.max(0,pick(10,11.5)-11) : (pick(14,12)-pick(16,15))*10]
    case 21: return [pick(500,600)*2,800-pick(600,500)]
    case 22: return [pick(10400,9800)-pick(10200,10000),0]
    case 23: return [a ? pick(300,500)-pick(200,600) : 40000+pick(20000,20100)]
    case 24: {
      if (a) return [4000-pick(3200,2900),100*10+6]
      const keep = Math.floor(pick(160,240)/40)
      const held = pick(5,8)
      return [keep,held-keep,held+2-keep]
    }
    default: throw RangeError('无此题号')
  }
}

export const signedPercent = signed=>signed==null ? null : signed*20

export const batches = (cash,risk,company=Infinity)=>Math.min(cash,risk,company)

export function exposure(added,version) {
  const gap = version ? 15-12 : 12-10
  const old = 100*gap, extra = added*gap
  const fee = added>0 ? 10 : 0
  return {old,extra,fee,total:old+extra+fee,limit:version?910:609}
}

export const holding = filled=>9-filled

const percent = (part,total)=>Math.round(part*10000/total)/100

export function record(last) {
  if (last==null) return null
  const sum = 2+2+2+last
  return {sum,mean:sum/4}
}

export function passes(scores,starWrong,pending=false) {
  return !starWrong && !pending && scores.length===3 &&
    scores.every(n=>Number.isInteger(n) && n>=6 && n<=8) &&
    scores.reduce((sum,n)=>sum+n,0)>=20
}

export function overnight(version,verified,reserved) {
  const balance = version ? 2500 : 1500
  const short = Math.max(0,1000-(balance-1000))
  return {held:verified?(version?0:100):null,free:balance-(reserved?1000:0),short,
    allowed:verified && reserved && short===0}
}
