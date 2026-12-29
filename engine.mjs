export const goods=[
  ['Вода',18,35,'💧'],['Булочка',32,55,'🥐'],['Яблоко',23,46,'🍎'],
  ['Чай',41,76,'🍵'],['Рыба',80,134,'🐟'],['Фонарь',120,210,'🔦']
]
export const names=['Причал','Вокзал','Старый порт']
export const events=['Регата','Утренний рейс','Ярмарка','Туман','Рыбный день','Ночная вахта']
export const initial=()=>({day:1,stage:0,turn:0,shops:[shop(0)],seed:31})
function shop(id){
  return {id,cash:0,stock:goods.map(()=>0),weight:goods.map(()=>10),sold:goods.map(()=>0),history:[],auto:false,min:2,batch:6}
}
export const today=g=>(g.day-1+Math.floor(g.day/7))%goods.length
export function record(s,day,type,item,qty,delta){
  if(delta+s.cash<0 || (item!=null && s.stock[item]+qty<0))return false
  s.cash+=delta
  if(item!=null)s.stock[item]+=qty
  s.history.push({day,shop:s.id,type,item,qty,delta,cash:s.cash,left:item==null?null:s.stock[item]})
  return true
}
export function supply(g,s,i,n,auto=false){
  if(!goods[i]||!Number.isInteger(n)||n<1||n>99)return false
  const cost=goods[i][1]*n
  if(cost>s.cash){
    if(auto)record(s,g.day,'Не хватило денег',i,0,0)
    return false
  }
  return record(s,g.day,auto?'Автозаказ':'Поставка',i,n,-cost)
}
export function start(){
  const g=initial(),s=g.shops[0]
  record(s,1,'Капитал',null,0,3000)
  goods.forEach((_,i)=>supply(g,s,i,3))
  return g
}
export function stats(s){
  const result={revenue:0,spent:0,taken:0,customers:0,missed:0}
  for(const h of s.history){
    if(h.type==='Продажа'){result.revenue+=h.delta;result.customers++}
    if(h.type==='Ушёл')result.missed++
    if(h.type==='В карман')result.taken-=h.delta
    if(['Поставка','Автозаказ','Расширение'].includes(h.type))result.spent-=h.delta
  }
  result.available=Math.min(s.cash,Math.max(0,result.revenue-result.spent-result.taken))
  return result
}
export function withdraw(g,s,n){
  if(!Number.isInteger(n)||n<1||n>stats(s).available)return false
  return record(s,g.day,'В карман',null,0,-n)
}
export function expand(g){
  const cost=[1500,3000,3500][g.stage],s=g.shops[0]
  if(!cost||s.cash<cost+1500)return false
  record(s,g.day,'Расширение',null,0,-cost)
  if(g.stage>0){
    const next=shop(g.shops.length)
    record(s,g.day,'В филиал',null,0,-1000)
    record(next,g.day,'Из центра',null,0,1000)
    g.shops.push(next)
    goods.forEach((_,i)=>supply(g,next,i,2))
  }
  g.stage++
  return true
}
export function resetWeights(s){
  s.weight.fill(10)
  s.sold.fill(0)
}
export function demand(g,s){
  return s.weight.map((v,i)=>v+(today(g)===i?18:0)+(s.id===1&&i===1||s.id===2&&i===4?8:0))
}
export function choose(g,s){
  const weights=demand(g,s)
  g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0
  let value=g.seed/4294967296*weights.reduce((a,b)=>a+b)
  return weights.findIndex(v=>(value-=v)<0)
}
export function visit(g,s,i){
  const ok=s.stock[i]>0
  if(ok){
    record(s,g.day,'Продажа',i,-1,goods[i][2])
    s.sold[i]++
    s.weight[i]=Math.min(30,s.weight[i]+2)
  }else{
    record(s,g.day,'Ушёл',i,0,0)
    s.weight[i]=Math.max(4,s.weight[i]-1)
  }
  if(s.auto && s.stock[i]<=s.min)supply(g,s,i,s.batch,true)
  return ok
}
export const traffic=g=>g.stage?24:12
export function turn(g){
  const result=[]
  for(const s of g.shops){
    const i=choose(g,s),first=s.history.length
    const ok=visit(g,s,i)
    result.push({i,ok,extra:s.history.length>first+1?s.history.at(-1).type:''})
  }
  if(++g.turn>=traffic(g)){g.day++;g.turn=0}
  return result
}
export function simulate(g,n){
  const stop=g.day+n
  while(g.day<stop)turn(g)
}
export function audit(s){
  let cash=0,stock=goods.map(()=>0)
  for(const r of s.history){
    cash+=r.delta
    if(r.item!==null)stock[r.item]+=r.qty
    if(cash!==r.cash||r.shop!==s.id||cash<0||
        (r.item!==null&&(stock[r.item]!==r.left||r.left<0)))return false
  }
  return s.cash===cash&&stock.every((v,i)=>s.stock[i]===v)
}
