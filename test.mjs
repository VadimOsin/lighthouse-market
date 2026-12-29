import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,goods,visit,simulate,audit,stats,expand,withdraw,supply,resetWeights,demand,turn} from './engine.mjs'
test('закупка, продажа, нулевой остаток, нехватка денег',()=>{
  const g=start(),s=g.shops[0],cash=s.cash
  assert.ok(supply(g,s,0,1))
  assert.equal(s.cash,cash-18)
  for(let i=0;i<4;i++)assert.ok(visit(g,s,0))
  assert.equal(s.cash,cash-18+4*35)
  assert.equal(visit(g,s,0),false)
  const before=structuredClone(s)
  assert.equal(supply(g,s,5,99),false)
  assert.equal(supply(g,s,5,-1),false)
  assert.equal(supply(g,s,5,1.1),false)
  assert.deepEqual(s,before)
  assert.ok(audit(s))
})
test('автозаказ и отказы оставляют след',()=>{
  const g=start(),s=g.shops[0]
  s.auto=true
  visit(g,s,1)
  assert.equal(s.stock[1],8)
  assert.equal(s.history.at(-1).type,'Автозаказ')
  s.batch=99
  visit(g,s,5)
  assert.equal(s.stock[5],2)
  assert.equal(s.history.at(-1).type,'Не хватило денег')
  assert.ok(audit(s))
})
test('адаптация, предел веса и сброс не изменяют историю',()=>{
  const g=start(),s=g.shops[0],before=demand(g,s)
  s.auto=true
  for(let i=0;i<20;i++)visit(g,s,0)
  assert.equal(s.weight[0],30)
  assert.ok(demand(g,s)[0]>before[0])
  const h=structuredClone(s.history)
  resetWeights(s)
  assert.deepEqual(demand(g,s),before)
  assert.deepEqual(s.history,h)
})
test('сеть, кассы, вывод, восстановление и сверка потока',()=>{
  let g=start()
  assert.equal(expand(g),false)
  assert.equal(withdraw(g,g.shops[0],1),false)
  for(let i=0;i<50;i++){
    g.shops.forEach(s=>s.auto=true)
    simulate(g,1)
    expand(g)
  }
  assert.equal(g.shops.length,3)
  assert.equal(expand(g),false)
  const after50=g.shops.reduce((n,s)=>n+s.history.length,0)
  assert.equal(g.day,51)
  assert.ok(after50>2500)
  console.log(after50,'записей после 50 полных дней')
  const copy=JSON.parse(JSON.stringify(g))
  assert.deepEqual(turn(g),turn(copy))
  assert.deepEqual(g,copy)
  for(const s of g.shops){
    const cash=s.cash,a=stats(s)
    assert.ok(a.available>100)
    assert.ok(!withdraw(g,s,a.available+1))
    assert.ok(withdraw(g,s,100))
    assert.equal(stats(s).taken,100)
    assert.equal(s.cash,cash-100)
    assert.ok(audit(s))
    assert.equal(s.cash,s.history.reduce((a,r)=>a+r.delta,0))
  }
  const lines=g.shops.flatMap(s=>s.history)
  console.log(lines.length,'записей с контрольным ходом и выводами')
  assert.equal(lines.reduce((a,r)=>a+r.delta,0),g.shops.reduce((a,s)=>a+s.cash,0))
  g.shops[1].stock[2]++
  assert.ok(!audit(g.shops[1]))
})
