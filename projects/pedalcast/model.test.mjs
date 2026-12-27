import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {evaluate,checkRows,busiest,volume,keys,error,tune,predict,summarize,daytype,weekday} from './model.mjs'

const input=JSON.parse(readFileSync(new URL('./data/seoul.json',import.meta.url),'utf-8'))
const {rows,stats,validation}=evaluate(input)
const day=s=>rows.find(r=>r.target.date===s)

test('the calendar is a contiguous year with one count per hour and explicit closures',()=>{
  assert.equal(input.length,365)
  assert.equal(input[0].date,'2017-12-01')
  assert.equal(input.at(-1).date,'2018-11-30')
  assert.equal(input.flatMap(r=>r.closed).length,295)
  assert.equal(input.flatMap(r=>r.counts).reduce((a,b)=>a+b),6172314)
  assert.equal(input.filter(d=>d.holiday).length,18)
  assert.equal(rows.length,61)
  assert.equal(rows[0].target.date,'2018-10-01')
})
test('reject invalid dates, missing values, contradictions and duplicates',()=>{
  const edit=patch=>[Object.assign({},input[0],patch),...input.slice(1)]
  assert.throws(()=>checkRows(input.slice(1)))
  assert.throws(()=>checkRows(edit({date:input[1].date})))
  assert.throws(()=>checkRows(edit({counts:Array(24).fill(null)})))
  assert.throws(()=>checkRows(edit({closed:[1]})))
  assert.throws(()=>checkRows(edit({holiday:1})))
})
test('selection uses only September and earlier days',()=>{
  assert.equal(validation.length,12)
  assert.deepEqual(validation[0],{k:5,penalty:12,loss:272551})
  const altered=structuredClone(input)
  for(const row of altered.slice(-61)){
    row.counts.fill(980)
    row.closed=[]
    row.holiday=!row.holiday
  }
  assert.deepEqual(tune(altered),validation)
})
test('forecasts ignore current and all later counts, service flags and weather',()=>{
  const altered=structuredClone(input)
  const n=altered.findIndex(d=>d.date==='2018-11-16')
  for(const row of altered.slice(n)){
    row.counts.fill(0)
    row.closed=Array.from({length:24},(_,h)=>h)
    row.weather='snow'
  }
  const compare=evaluate(altered).rows.find(d=>d.target.date==='2018-11-16')
  for(const key of keys)assert.deepEqual(compare[key],day(compare.target.date)[key])
  assert.throws(()=>predict(input.slice(0,n+1),input[n],validation[0]))
  assert.throws(()=>predict(input.slice(0,n),input[n],{k:2,penalty:2}))
})
test('all five neighbors are eligible and the prediction is the middle count',()=>{
  for(const r of rows){
    const date=r.target.date
    assert.equal(r.prior.length,5)
    assert.equal(new Set(r.prior).size,5)
    for(const prior of r.prior){
      assert.ok(prior.date<date)
      assert.equal(prior.closed.length,0)
      assert.equal([0,6].includes(daytype(prior)),[0,6].includes(daytype(r.target)))
    }
    assert.ok(weekday(input.find(d=>d.date===r.sourceDates.openWeek))===weekday(r.target))
    for(let h=0;h<24;h++){
      const a=r.prior.map(d=>d.counts[h]),p=r.peers[h]
      assert.ok(a.includes(p)&&a.filter(v=>v<p).length<=2&&a.filter(v=>v>p).length<=2)
    }
  }
})
test('busiest block stops at midnight, resolves ties by earliest start',()=>{
  const a=Array(24).fill(0)
  assert.equal(busiest(a),0)
  a[0]=10;a[23]=11
  assert.equal(busiest(a),22)
  assert.equal(volume(a,22),11)
  assert.throws(()=>volume(a,23))
  assert.throws(()=>volume(a,-1))
  assert.throws(()=>volume(a,5.5))
})
test('all hours count in absolute error, only full days enter the peak comparison',()=>{
  assert.deepEqual(keys.map(k=>stats[k].miss),[374002,554404,526075,472238])
  assert.deepEqual(keys.map(k=>stats[k].exact),[27,22,12,24])
  assert.equal(stats.peers.active,54)
  assert.equal(stats.peers.better,40)
  assert.equal(stats.peers.mae,374002/1464)
  const gaps=summarize(rows.filter(d=>d.target.closed.length))
  assert.equal(gaps.gap,null)
  assert.equal(gaps.active,0)
  assert.ok(gaps.relative<0)
  const partial=day('2018-10-06')
  assert.equal(partial.target.closed.length,7)
  assert.equal(summarize([partial]).mae,error(partial.target.counts,partial.peers)/24)
  assert.throws(()=>summarize([]))
})
test('the weekly-match comparator skips service gaps and the raw weekly comparator preserves zeros',()=>{
  const r=day('2018-11-16')
  assert.equal(r.sourceDates.week,'2018-11-09')
  assert.equal(r.sourceDates.openWeek,'2018-11-02')
  assert.equal(r.week.reduce((a,b)=>a+b),0)
  assert.equal(busiest(r.peers),17)
  assert.equal(volume(r.target.counts,17),3302)
  assert.equal(volume(r.peers,17),3631)
  assert.equal(volume(day('2018-11-08').target.counts,17),70)
})
