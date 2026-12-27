import {evaluate,keys,labels,hours,daytype,summarize,volume,busiest,error,total} from './model.mjs'
const el=id=>document.getElementById(id)
const visible=(id,yes)=>el(id).hidden=!yes
const say=(id,value)=>el(id).textContent=value
const integer=n=>n.toLocaleString('en-US')
const dec=n=>n.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})
const dayFormatter=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric'})
const display=date=>dayFormatter.format(new Date(date+'T00:00Z'))
const short=date=>display(date).slice(0,-5)
const clock=h=>String(h).padStart(2,'0')+':00'
const block=h=>clock(h)+'–'+clock(h+2)
const buttons=(selector,action)=>document.querySelectorAll(selector).forEach(node=>node.onclick=()=>action(node))
const showMode=['replay','results','method']
let rows,current,key='peers',start,shown=false,view='replay',filter='all',subset,inspect,chart
const tint='#123bec',rust='#aa3e0b',ink='#102443'
function draw(){
  if(view!=='replay'||!current)return
  const plot=el('plot'), w=plot.clientWidth, h=plot.clientHeight
  if(w<100||h<80)return
  const compact=w<540
  const left=compact?39:56,top=12,bottom=h-(compact?26:36),width=w-left-3
  const tick=width/24, x=i=>left+tick*(i+.5),y=n=>bottom-n*(bottom-top)/3200
  const slider=el('slider')
  chart={x,left,top,tick,w}
  Object.assign(slider.style,{left:left+'px',top:'0',width:width+'px',height:bottom+'px'})
  slider.value=start
  slider.setAttribute('aria-valuetext',block(start))
  plot.setAttribute('viewBox','0 0 '+w+' '+h)
  const axis=(x1,y1,x2,y2,c)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'"/>'
  const text=(str,tx,ty,anchor)=>'<text x="'+tx+'" y="'+ty+'" text-anchor="'+anchor+'" font-size="'+(compact?11:Math.round(Math.min(17,w/50+3)))+'" fill="'+ink+'">'+str+'</text>'
  let svg='<defs><linearGradient x1="0" x2="0" y1="0" y2="1" id="water"><stop offset="0%" stop-color="#649cff" stop-opacity=".43"/><stop offset="100%" stop-color="#649cff" stop-opacity=".08"/></linearGradient></defs>'
  svg+='<rect id="selection" x="'+(left+tick*start)+'" y="'+top+'" width="'+(2*tick)+'" height="'+(bottom-top)+'" fill="#fff3a4"/>'
  for(let i=0;i<=3200;i+=800){
    svg+=axis(left,y(i),left+width,y(i),i===0?ink:'#c8d6e8')
    svg+=text(integer(i),left-(compact?7:12),y(i)+5,'end')
  }
  for(let i=0;i<24;i+=compact?4:w<710?3:2)svg+=text(clock(i),x(i),bottom+(compact?21:26),'middle')
  const points=counts=>counts.map((n,i)=>x(i)+','+y(n)).join(' ')
  const curve=(counts,actual)=>{
    const color=actual?rust:tint
    const d=points(counts)
    let out=actual?'':'<polygon points="'+x(0)+','+bottom+' '+d+' '+x(23)+','+bottom+'" fill="url(#water)"/>'
    out+='<polyline points="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+(compact?2.35:3.5)+'" stroke-linejoin="round" '+(actual?'stroke-dasharray="8 5"':'')+'/>'
    const r=compact?2.27:4.1
    for(const [i,n] of counts.entries()){
      const detail=clock(i)+' · '+integer(n)+' rentals'
      out+=actual?'<rect x="'+(x(i)-r)+'" y="'+(y(n)-r)+'" width="'+(2*r)+'" height="'+(2*r)+'" fill="'+rust+'"><title>'+detail+'</title></rect>':
        '<circle cx="'+x(i)+'" cy="'+y(n)+'" r="'+r+'" stroke="'+color+'" stroke-width="'+(compact?1.5:2.2)+'" fill="white"><title>'+detail+'</title></circle>'
    }
    return out
  }
  svg+=curve(current[key],false)
  if(shown)svg+=curve(current.target.counts,true)
  plot.innerHTML=svg
  plot.setAttribute('aria-label','Rentals by hour on '+current.target.date+' in Seoul. '+labels[key]+'. '+(shown?'Records shown. ':'Forecast only. ')+'Open Hourly data for all values.')
  visible('hint',false)
}
function describe(){
  const f=current[key],truth=current.target.counts
  const closed=current.target.closed.length
  const dead=total(f)===0
  const most=busiest(f)
  const value=volume(f,start)
  const observed=volume(truth,start)
  const actualPeak=busiest(truth)
  const gap=volume(truth,actualPeak)-observed
  const mode=dead?'Your selection':most===start?'Forecast peak':'Your selection'
  say('mode',mode+' · KST')
  say('window',block(start))
  say('fc',integer(value)+' rentals')
  say('real',shown?integer(observed)+' rentals':'')
  say('reveal',shown?'Hide actuals':'Reveal actuals')
  say('peak',dead?'No peak forecast':most===start?'At forecast peak':'Use forecast peak')
  el('earlier').disabled=start===0
  el('later').disabled=start===22
  el('peak').disabled=dead||most===start
  visible('moves',!shown)
  for(const id of ['actualKey','observed','verdict'])visible(id,shown)
  el('ticket').classList.toggle('revealed',shown)
  let reason=''
  if(shown){
    if(closed===24)reason='Out of service all day. No peak to score.'
    else if(closed>0)reason=closed+' hours out of service. Excluded from peak scores.'
    else if(gap===0)reason='You found the busiest two hours.'
    else reason='Peak '+block(actualPeak)+' had '+integer(gap)+' more rentals.'
  }
  say('verdict',reason)
  const help=dead?'This earlier day recorded zero rentals.':shown?'Select any block to compare.':'Move the yellow band to choose two hours.'
  say('hourTip',help)
  el('export').title='Download '+current.target.date+' hourly '+(shown?'forecast and records':'forecast only')
  draw()
}
function selectDay(i){
  current=rows[i]
  el('date').value=i
  el('prev').disabled=i===0
  el('next').disabled=i===rows.length-1
  start=total(current[key])?busiest(current[key]):17
  shown=false
  say('downloadText','')
  describe()
}
function move(h){
  start=Math.min(22,Math.max(0,h))
  describe()
}
function table(){
  const counts=current.target.counts
  say('caption',display(current.target.date)+' · '+labels[key]+' · Seoul time')
  const head=el('byHour').tHead
  const body=el('byHour').tBodies[0]
  head.innerHTML='<tr><th>Hour</th><th>Forecast</th>'+(shown?'<th>Recorded</th><th>Service</th>':'')+'</tr>'
  body.innerHTML=hours.map(h=>'<tr class="'+([start,start+1].includes(h)?'selected':'')+'"><th scope="row">'+clock(h)+'</th><td>'+integer(current[key][h])+'</td>'+(shown?'<td>'+integer(counts[h])+'</td><td>'+(current.target.closed.includes(h)?'Off':'On')+'</td>':'')+'</tr>').join('')
  el('drawer').showModal()
  el('drawer').scrollTop=0
}
function scores(){
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)))
  const rules={all:()=>true,oct:r=>r.target.date.slice(5,7)==='10',nov:r=>r.target.date.slice(5,7)==='11',
    full:r=>!r.target.closed.length,off:r=>r.target.closed.length>0}
  subset=rows.filter(r=>rules[filter](r))
  const stats=keys.map(k=>summarize(subset,k))
  const [m,b]=stats
  const direction=m.mae>b.mae?'higher':'lower'
  say('lead','Similar days had '+dec(Math.abs(m.relative)*100)+'% '+direction+' hourly error than Last week.')
  say('scope',subset.length+' days · '+integer(subset.length*24)+' hours · '+m.active+' full days of service · '+m.better+' days with lower error than Last week')
  el('scores').tBodies[0].innerHTML=stats.map((s,i)=>'<tr><th scope="row">'+labels[keys[i]]+'</th><td>'+dec(s.mae)+'</td><td>'+(s.active?s.exact+' / '+s.active:'—')+'</td><td>'+(s.active?dec(s.gap):'—')+'</td></tr>').join('')
  say('terms','Hourly error is the mean absolute error in rentals per hour, including service gaps. '+(m.active?'Peak hits count exact matches on full days. Peak gap averages how many fewer rentals the forecast block had than the busiest block on those days.':'No full-service days in this selection, so peak scores are unavailable.'))
  el('calendar').tBodies[0].innerHTML=subset.map(r=>'<tr><th scope="row"><button data-day="'+rows.indexOf(r)+'">'+short(r.target.date)+'</button></th><td>'+dec(error(r.target.counts,r.peers)/24)+'</td><td>'+dec(error(r.target.counts,r.week)/24)+'</td><td>'+(24-r.target.closed.length)+'</td></tr>').join('')
  el('export').title='Export all four methods and records for '+subset.length+' days'
  buttons('[data-day]',b=>{
    key='peers';el('algorithm').value=key
    selectDay(Number(b.dataset.day));show('replay')
    el('date').focus()
  })
}
function explain(){
  const date=current.target.date
  const n=current.peers[inspect]
  const b=current.prior.map(row=>{
    const age=(Date.parse(date)-Date.parse(row.date))/86400000
    const penalty=daytype(row)===daytype(current.target)?0:12
    const val=row.counts[inspect]
    return '<tr class="'+(val===n?'picked':'')+'"><th scope="row">'+short(row.date)+'</th><td>'+age+'</td><td>'+penalty+'</td><td>'+integer(val)+'</td></tr>'
  })
  el('history').tBodies[0].innerHTML=b.join('')
  say('forDay','Similar days for '+display(date)+(current.target.holiday?' · Holiday':''))
  say('median','At '+clock(inspect)+', the middle count is '+integer(n)+' rentals.')
  el('inspect').value=inspect
  el('export').title='Export the five days behind this forecast'
}
function show(next){
  view=next
  for(const mode of showMode)visible(mode,mode===view)
  document.querySelectorAll('[data-view]').forEach(node=>{
    if(node.dataset.view===next)node.setAttribute('aria-current','page')
    else node.removeAttribute('aria-current')
  })
  say('downloadText','')
  if(view==='replay')describe()
  if(view==='results')scores()
  if(view==='method'){
    inspect=start
    explain()
  }
  window.scrollTo(0,0)
}
function download(){
  const data=[],name=view==='results'?filter:current.target.date
  if(view==='results'){
    data.push(['date','hour_kst','recorded_rentals','in_service','similar_days','last_week','yesterday','prior_match'])
    for(const r of subset)for(const h of hours)data.push([r.target.date,h,r.target.counts[h],Number(!r.target.closed.includes(h)),...keys.map(k=>r[k][h])])
  }else if(view==='method'){
    data.push(['target_date','past_date','hour_kst','rental_count','median_forecast'])
    for(const d of current.prior)for(const h of hours)data.push([current.target.date,d.date,h,d.counts[h],current.peers[h]])
  }else{
    data.push(['date','hour_kst','method','forecast_rentals','selected',...(shown?['recorded_rentals','in_service']:[])])
    for(const h of hours)data.push([current.target.date,h,key,current[key][h],Number([start,start+1].includes(h)),...(shown?[current.target.counts[h],Number(!current.target.closed.includes(h))]:[])])
  }
  const url=URL.createObjectURL(new Blob([data.map(r=>r.join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download='pedalcast-'+view+'-'+name+'.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
  say('downloadText','CSV created · '+integer(data.length-1)+' rows')
}
function wireChart(){
  const slider=el('slider')
  slider.oninput=()=>move(Number(slider.value))
  let selected=false
  const hourAt=event=>Math.min(23,Math.max(0,Math.floor((event.clientX-slider.getBoundingClientRect().left)/chart.tick)))
  const pointer=event=>{
    const h=hourAt(event)
    if(selected)move(h)
    if(event.pointerType==='touch')return
    const hint=el('hint')
    hint.textContent=clock(h)+' · '+integer(current[key][h])+' forecast'+(shown?' · '+integer(current.target.counts[h])+' recorded':'')
    visible('hint',true)
    hint.style.left=Math.max(0,Math.min(chart.w-hint.offsetWidth,chart.x(h)-hint.offsetWidth/2))+'px'
  }
  slider.onpointerdown=e=>{
    e.preventDefault()
    slider.focus({preventScroll:true})
    slider.setPointerCapture(e.pointerId)
    selected=true
    pointer(e)
  }
  slider.onpointermove=pointer
  slider.onpointerup=slider.onpointercancel=()=>{selected=false}
  slider.onpointerleave=()=>visible('hint',false)
  new ResizeObserver(draw).observe(el('graph'))
}
async function init(){
  const response=await fetch('./data/seoul.json')
  if(!response.ok)throw Error('Could not load data.')
  rows=evaluate(await response.json()).rows
  const fill=(id,list)=>list.forEach(([key,label])=>el(id).add(new Option(label,key)))
  fill('date',rows.map((r,i)=>[i,display(r.target.date)]))
  fill('algorithm',keys.map(k=>[k,labels[k]]))
  fill('inspect',hours.map(h=>[h,clock(h)]))
  visible('loading',false)
  visible('replay',true)
  el('date').onchange=e=>selectDay(Number(e.target.value))
  el('prev').onclick=()=>selectDay(Number(el('date').value)-1)
  el('next').onclick=()=>selectDay(Number(el('date').value)+1)
  el('algorithm').onchange=e=>{key=e.target.value;selectDay(rows.indexOf(current))}
  el('earlier').onclick=()=>move(start-1)
  el('later').onclick=()=>move(start+1)
  el('peak').onclick=()=>move(busiest(current[key]))
  el('reveal').onclick=()=>{shown=!shown;describe()}
  el('hourTable').onclick=table
  el('inspect').onchange=e=>{inspect=Number(e.target.value);explain()}
  el('return').onclick=()=>{show('replay');el('dayView').focus()}
  el('export').onclick=download
  buttons('[data-view]',node=>show(node.dataset.view))
  buttons('[data-filter]',node=>{filter=node.dataset.filter;scores();say('downloadText','')})
  wireChart()
  selectDay(rows.findIndex(r=>r.target.date==='2018-11-16'))
  el('export').disabled=false
}
init().catch(()=>{
  visible('loading',true)
  for(const id of showMode)visible(id,false)
  document.querySelectorAll('header button').forEach(b=>b.disabled=true)
  say('loading','The hourly data could not be verified. Check that the local data file is available, then reload.')
})
