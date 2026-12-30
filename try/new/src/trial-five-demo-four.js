import {el} from './dom.js'
import {decide} from './dialog.js'
import {demoFile,readDemo,replay} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,message,panel,signed,swap,view} from './trial-five-demo-common.js'

const scheme = 's5-demo-copy'
const maxSize = 64*1024

/** @param {string} filename @param {string} body */
function download(filename,body) {
  const objectUrl = URL.createObjectURL(new Blob([body],{type:'application/json;charset=utf-8'}))
  const link = el('a')
  link.href = objectUrl
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(objectUrl),5000)
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {stage:'phone',rows:[],preview:null,error:'',duplicate:false,damaged:false,finished:false,exported:false}
  const root = panel('换手机后恢复模拟账')
  const host = el('div')
  root.append(host)
  const market = ctx.market==='A'?'A 股':'美股'
  const zone = ctx.market==='A'?'当地交易日':'美东当地日期'
  const money = n => fmt(n)+' '+ctx.unit
  const persist = () => {ctx.save();swap(host,render())}
  const raw = () => JSON.stringify({type:scheme,version:1,market:ctx.market,unit:ctx.unit,payload:demoFile()},null,2)
  let readAttempt = 0

  /** @param {string} text */
  function preview(text) {
    try {
      if (text.length>maxSize) throw Error('副本太大。请用本节导出的示范副本。')
      let decoded
      try {decoded=JSON.parse(text)} catch {
        d.damaged = true
        throw Error('第一行无法读成 JSON。请再找一份完好的练习副本。')
      }
      if (decoded?.type!==scheme) throw Error('第一行找不到示范副本标识。')
      if (decoded.version!==1) throw Error('第一行的副本版本未识别。')
      if (decoded.market!==ctx.market||decoded.unit!==ctx.unit) throw Error('第一行的市场或币种与这份纸本不同。')
      if (typeof decoded.payload!=='string') throw Error('副本缺少账本内容。')
      const checked = readDemo(decoded.payload)
      const conflict = checked.find(row=>{
        const old=d.rows.find(x=>x.week===row.week)
        return old && JSON.stringify(old)!==JSON.stringify(row)
      })
      const fresh = checked.filter(row=>!d.rows.some(old=>old.week===row.week))
      d.preview={rows:checked,newWeeks:fresh.length,conflict:conflict?.week??0}
      d.error=''
      d.stage='preview'
    } catch (err) {
      d.preview=null
      d.error=err instanceof Error?err.message:'读不到副本。请换一份文件。'
      d.stage='new'
    }
    persist()
  }

  function phone() {
    const body = view('先在旧手机上留副本','这是一份练习用的 JSON 文本。真练习的副本可能含私人想法，自己保管。')
    body.append(facts(fact('旧手机对到账','第 5 周'),fact('市场与币种',market+' · '+ctx.unit),fact('第 5 周本人总值',money(replay()[4].total))))
    const transfer = action('recover-download','导出练习副本',()=>{
      download('s5-demo-'+ctx.market+'.json',raw())
      d.exported=true;persist()
    },!d.exported)
    body.append(actions(transfer,...(d.exported?[action('recover-new-phone','打开空白示范档',()=>{d.stage='new';persist()},true)]:[])))
    return body
  }

  function newPhone() {
    const seen = d.rows.length
    const body = view(seen ? '新手机上已有 '+seen+' 行' : '新手机的示范档还是空白',
      seen?'再读同一份文件，看看会不会多出几行。':'选旧手机留下的 JSON，先核预览再合入。')
    if (d.error) body.append(message(d.error,true))
    const file = el('input')
    file.type='file'
    file.accept='.json,application/json'
    file.dataset.s5dField='recovery-file'
    file.addEventListener('change',async()=>{
      const current = ++readAttempt
      const picked = file.files?.item(0)
      if (!picked) return
      try {
        if(picked.size>maxSize) throw Error('副本太大。请选本节导出的练习副本。')
        const data = await picked.text()
        if(current===readAttempt&&file.isConnected)preview(data)
      } catch (err) {
        if(current!==readAttempt||!file.isConnected)return
        d.error=err instanceof Error?err.message:'无法读取这份本地文件。'
        persist()
      }
    })
    body.append(field('导入预览 · 选择本地 JSON',file))
    const picks = [
      action('recover-sample','用刚才的示范副本预览',()=>preview(raw()),!seen),
      action('recover-damaged','试一份损坏的副本',()=>preview('{"type":')),
    ]
    if (seen && d.duplicate && d.damaged) picks.push(action('recover-gap','先查最早的缺周',()=>{
      d.error='';d.stage='gap';persist()
    },true))
    if(!seen) picks.push(action('recover-old-phone','回旧手机',()=>{d.stage='phone';d.error='';persist()}))
    body.append(actions(...picks))
    if(seen && (!d.duplicate||!d.damaged)) {
      body.append(el('p','s5d-note','先试'+(!d.duplicate?'重读同一份副本':'一次损坏文件')+'，确认已有记录仍在。'))
    }
    return body
  }

  function filePreview() {
    const p = d.preview
    const latest = p.rows.at(-1)
    const body = view('导入前先核两本账','模拟副本已按流水重算。确认前，新手机的原账保持原样。')
    body.append(facts(fact('市场与币种',market+' · '+ctx.unit),fact('纸本区间','第 0 周签，第 1—'+latest.week+' 周核账'),
      fact('副本行数',String(p.rows.length)),fact('本人末值',money(latest.total)),fact('基准末值',money(latest.benchmark)),
      fact('缺项','第 6、7 周漏记，第 8 周尚待核'),fact('冲突',p.conflict?'第 '+p.conflict+' 周的内容不一致':'无'),
      fact('这次新增',p.newWeeks+' 行')))
    const cancel = ()=>{d.preview=null;d.stage='new';persist()}
    if(p.conflict) {
      body.append(message('两份内容都先保留，核清冲突前不能覆盖旧账。',true),actions(action('recover-cancel','取消导入',cancel)))
      return body
    }
    const confirmation = decide('确认合入',()=>{
      if(!p.newWeeks)d.duplicate=true
      d.rows=[...d.rows,...p.rows.filter(row=>!d.rows.some(old=>old.week===row.week))]
      d.lastImport='合入 '+p.newWeeks+' 行，现有 '+d.rows.length+' 行。'
      d.preview=null;d.stage='imported';persist()
    },'取消导入',cancel)
    const [accept,refuse] = confirmation.querySelectorAll('button')
    accept.dataset.s5dAction='recover-apply'
    refuse.dataset.s5dAction='recover-cancel'
    body.append(confirmation)
    return body
  }

  function imported() {
    const body = view('已核对示范副本',d.lastImport)
    const old = action('recover-repeat','再验一遍副本',()=>{d.stage='new';persist()},!d.duplicate)
    body.append(message('第 5 周末本人 '+money(replay()[4].total)+' · 基准 '+money(replay()[4].benchmark)+'。'))
    body.append(actions(old,...(d.duplicate&&d.damaged?[action('recover-gap','先查最早的缺周',()=>{d.stage='gap';persist()},true)]:[])))
    return body
  }

  function gap() {
    const week = d.rows.length+1
    const info = replay()[week-1]
    const last = d.rows.at(-1)
    if (week>8) return recovered()
    const start = week===6?'上次对到第 5 周，第 6、7 周空着，先从第 6 周查起。':
      week===7?'第 6 周已重算。第 7 周没有事前单，先核那天的价格。':'两周缺口已标出。现在结第 8 周，当天的决定从下一周开始。'
    const body = view('查第 '+week+' 周',start)
    body.append(facts(fact('上次持有',fmt(last.qty)+' 股'),fact('已有待收卖款',money(last.unsettled)),
      fact('先核风险线','从高点回落 8% 停新增'),fact('事前单',week===6?'第 5 周已签持有':'未找到'),
      fact('来源','模拟交易所 · '+zone+' · 当周普通收盘')))
    body.append(facts(fact('本人每股收盘',money(info.price)),fact('基准每份收盘',money(info.basePrice)),
      fact('净分配到账',money(info.dividend))))
    const save = action('recover-fill-'+week,week===6?'按原单复算并标成补记':week===7?'补记两价，保留缺签':'核今天的两价，保留缺签',()=>{
      d.rows.push({...info,recoveredAt:new Date().toISOString(),status:week===8?'按时':'补记',signedBefore:week===6})
      persist()
    },true)
    body.append(message(week===6?'可以按第 5 周的原单事后重算。当时有没有执行，现有材料查不到。':
      '没有事前单，本周不新增交易。原持有仍照当周价格记。若漏了退出，单列重大破例。'),actions(save))
    if(week>6)body.append(el('p','s5d-note','已补第 '+(week-1)+' 周 · 本人 '+money(last.total)+' · 基准 '+money(last.benchmark)))
    return body
  }

  function recovered() {
    const body = view('补回三行后，再核末值','第 6、7 周仍是补记。第 8 周到场，但缺当周的事前单。')
    const past=d.rows.at(-1)
    const attended = d.rows.filter(row=>(row.status??'按时')==='按时').length
    const followed = d.rows.filter(row=>!row.recoveredAt).length
    const total = d.rows.length
    body.append(facts(fact('原副本','5 行'),fact('恢复后',total+' 行'),fact('按时到场',attended+'／'+total+' · '+fmt(attended/total*100)+'%'),
      fact('最多按时照做',followed+'／'+total+' · '+fmt(followed/total*100)+'%'),
      fact('本人末值',money(past.total)),fact('基准末值',money(past.benchmark)),fact('本人减基准',signed(past.diff)+' '+ctx.unit)))
    body.append(el('p','s5d-note','第一张月结在第 5 周，沿用原副本。第二次月结要到第 9 周。'))
    const check = action('recover-compare','导出恢复核对表',()=>{
      download('s5-demo-check-'+ctx.market+'.json',JSON.stringify({type:'s5-demo-check',market:ctx.market,
        unit:ctx.unit,rows:d.rows,received:total,attended,followed},null,2))
      d.compared=true;persist()
    })
    const next = action('recover-sign-next','从今天签第 9 周的持有单',()=>{d.nextSigned=new Date().toISOString();persist()},true)
    const done = action('finish-four','完成恢复练习',()=>{
      d.finished=true
      ctx.book.recovered=true
      finish(ctx)
    },true)
    if(d.nextSigned)body.append(message('已留第 9 周的示范单。第 6—8 周的签署记录没有补写。'))
    body.append(actions(check,...(d.nextSigned ? (d.compared ? [done] : []) : [next])))
    return body
  }

  function render() {
    if(d.stage==='phone')return phone()
    if(d.stage==='preview')return filePreview()
    if(d.stage==='imported')return imported()
    if(d.stage==='gap')return gap()
    return newPhone()
  }
  host.append(render())
  return root
}
