export const hours = Array.from({length:24},(_,i)=>i)
export const keys = ['peers','week','day','openWeek']
export const labels = {peers:'Similar days',week:'Last week',day:'Yesterday',openWeek:'Weekly match'}
export const grid = [3,5,7,9].flatMap(k=>[4,12,24].map(penalty=>({k,penalty})))
const fail=message=>{throw Error(message)}
export function checkRows(data){
  if(!Array.isArray(data)||data.length!==365)fail('Expected a full year of hourly counts.')
  for(const [i,row] of data.entries()){
    const wanted=new Date(Date.UTC(2017,11,1+i)).toISOString().slice(0,10)
    if(!row||row.date!==wanted||typeof row.holiday!=='boolean')fail('Date or calendar flag is invalid.')
    if(!Array.isArray(row.counts)||row.counts.length!==24||row.counts.some(n=>!Number.isSafeInteger(n)||n<0))fail('Each date must have 24 non-negative integer counts.')
    if(!Array.isArray(row.closed)||new Set(row.closed).size!==row.closed.length||row.closed.some(h=>!hours.includes(h)||row.counts[h]!==0))fail('Service status is invalid.')
  }
  return data
}
export const weekday=d=>new Date(d.date+'T00:00Z').getUTCDay()
export const daytype=d=>d.holiday?0:weekday(d)
export function predict(past,target,{k,penalty}){
  if(!Number.isInteger(k)||k<1||!(k%2)||penalty<0||!Number.isFinite(penalty))fail('Use an odd neighbor count and finite penalty.')
  const n=past.length
  if(n<7||past.at(-1).date>=target.date)fail('Use only earlier days.')
  const kind=daytype(target)
  const full=past.map((row,i)=>({row,age:n-i})).filter(d=>d.row.closed.length===0)
  const similar=full.filter(({row})=>[0,6].includes(daytype(row))===[0,6].includes(kind))
  for(const d of similar)d.score=d.age+(daytype(d.row)===kind?0:penalty)
  const matches=similar.sort((a,b)=>a.score-b.score||a.age-b.age).slice(0,k)
  const openWeek=full.filter(d=>weekday(d.row)===weekday(target)).at(-1)
  if(matches.length!==k||!openWeek)fail('Too few similar days.')
  const peers=hours.map(h=>matches.map(d=>d.row.counts[h]).sort((a,b)=>a-b)[(k-1)/2])
  return {peers,week:past[n-7].counts,day:past[n-1].counts,openWeek:openWeek.row.counts,
    prior:matches.map(m=>m.row),sourceDates:{week:past[n-7].date,day:past[n-1].date,openWeek:openWeek.row.date}}
}
export function busiest(counts){
  let start=0
  for(let h=1;h<23;h++)if(volume(counts,h)>volume(counts,start))start=h
  return start
}
export function volume(counts,h){
  if(!(Number.isInteger(h)&&h>=0&&h<23))fail('Choose a two-hour block within the day.')
  return counts[h]+counts[h+1]
}
export const total=values=>values.reduce((a,b)=>a+b,0)
export const error=(actual,estimate)=>total(actual.map((n,i)=>Math.abs(n-estimate[i])))
export function summarize(rows,key='peers'){
  let miss=0,exact=0,gap=0,active=0,baseline=0,better=0
  if(!rows.length||!keys.includes(key))fail('Unknown or empty comparison.')
  for(const r of rows){
    const truth=r.target.counts
    const delta=error(truth,r[key])
    const naive=error(truth,r.week)
    miss+=delta
    baseline+=naive
    better+=Number(delta<naive)
    if(r.target.closed.length===0){
      active++
      const difference=volume(truth,busiest(truth))-volume(truth,busiest(r[key]))
      exact+=Number(difference===0)
      gap+=difference
    }
  }
  return {miss,mae:miss/(24*rows.length),relative:baseline===0?null:1-miss/baseline,better,active,exact,gap:active?gap/active:null}
}
export function replay(data,first,end,params){
  if(first<1||end>data.length||first>=end)fail('Invalid date range.')
  return data.slice(first,end).map((target,i)=>({
    target,...predict(data.slice(0,i+first),{date:target.date,holiday:target.holiday},params)
  }))
}
export function tune(data){
  const from=data.findIndex(x=>x.date==='2018-09-01')
  const end=data.findIndex(x=>x.date==='2018-10-01')
  if(from<1||end-from!==30)fail('Missing September validation days.')
  return grid.map(p=>({...p,loss:summarize(replay(data,from,end,p)).miss})).sort((a,b)=>a.loss-b.loss||a.k-b.k||a.penalty-b.penalty)
}
export function evaluate(data){
  checkRows(data)
  const validation=tune(data)
  const rows=replay(data,data.findIndex(d=>d.date==='2018-10-01'),data.length,validation[0])
  return {validation,rows,stats:Object.fromEntries(keys.map(k=>[k,summarize(rows,k)]))}
}
