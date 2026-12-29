import {goods,names,events,today,supply,start,stats,withdraw,expand,resetWeights,demand,turn,traffic,simulate,audit} from './engine.mjs'
const $=id=>document.getElementById(id)
const rub=n=>n.toLocaleString('ru-RU')+' ₽'
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const key='harbour-market-v1'
let game,active=0,log=false,page=0
try{
  game=JSON.parse(localStorage.getItem(key))||start()
  if(!game.shops.every(audit))throw Error()
}catch{
  game=start()
  $('error').textContent='Не удалось прочитать сохранение. Игра открыта без сохранения. Для новой партии нажмите «Новая игра».'
}
const store=()=>game.shops[active]
function options(id,values){
  $(id).replaceChildren(...values.map((s,i)=>new Option(s,String(i))))
}
function filterReset(){
  page=0
  $('query').value=''
  options('filter',log?['Все операции','Продажа','Поставка','Автозаказ','Ушёл','Не хватило денег','В карман','Расширение','Капитал','Из центра','В филиал']:['Все товары','Мало или нет','В наличии','Нет на полке'])
}
function table(){
  const s=store(),search=$('query').value.trim().toLowerCase(),f=$('filter').selectedIndex
  const head=log?['День / точка','Событие','Товар','Кол-во','Осталось','Движение','Касса']:['Товар','Остаток','Закупка','Продажа','Продано¹','Вес¹ / сегодня','Заказать']
  const rows=[]
  let total=0
  if(log){
    const type=$('filter').selectedOptions[0].text
    for(let i=s.history.length-1;i>=0;i--){
      const r=s.history[i],item=goods[r.item]?.[0]||'—'
      if(f&&r.type!==type||!(r.type+' '+item+' '+r.day).toLowerCase().includes(search))continue
      total+=r.delta
      rows.push([r.day+' · '+names[r.shop],r.type,item,r.qty||'—',r.left??'—',rub(r.delta),rub(r.cash)])
    }
    $('total').textContent='Записей: '+rows.length+' · движение '+rub(total)
    $('hint').textContent=(audit(s)?'Касса и остатки сходятся с полным журналом.':'Ошибка сверки.')+' Показана сумма по всем найденным строкам, включая другие страницы. Самые новые записи сверху. Операции «Ушёл» и «Не хватило денег» не меняют кассу.'
  }else{
    goods.forEach(([name,buy,sell,icon],i)=>{
      const stock=s.stock[i]
      if(!name.toLowerCase().includes(search)||f===1&&stock>s.min||f===2&&!stock||f===3&&stock)return
      const buttons=[1,5,10].map(n=>'<button data-good="'+i+'" data-n="'+n+'" aria-label="'+name+', заказать '+n+' за '+(n*buy)+' рублей">+'+n+'</button>').join(' ')
      rows.push([icon+' '+name,stock,rub(buy),rub(sell),s.sold[i],s.weight[i]+' / '+demand(game,s)[i],buttons])
    })
    $('total').textContent='На полках '+s.stock.reduce((a,b)=>a+b)+' шт. всего'
    $('hint').textContent='¹ С последнего сброса. Вес спроса начинается с 10. Продажа даёт +2, уход без покупки −1. Границы от 4 до 30. Событие добавляет 18, местное предпочтение 8. Чем больше вес сегодня, тем чаще спрашивают товар. Сброс сохраняет кассу и историю.'
  }
  page=Math.max(0,Math.min(page,Math.ceil(rows.length/25)-1))
  $('table').innerHTML=rows.length?'<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(page*25,page*25+25).map(r=>'<tr>'+r.map((v,i)=>'<td><span>'+head[i]+'</span>'+(!log&&i===6?v:safe(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'Совпадений нет'
  $('pager').hidden=rows.length<=25
  $('page').textContent=(page+1)+' / '+Math.ceil(rows.length/25)
  $('prev').disabled=!page
  $('next').disabled=(page+1)*25>=rows.length
}
function render(message){
  const g=game,s=store(),a=stats(s),allTaken=g.shops.reduce((v,b)=>v+stats(b).taken,0)
  $('notice').textContent=message
  $('day').textContent='День '+g.day+' · Гостей осталось '+(traffic(g)-g.turn)
  options('shop',names.slice(0,g.shops.length))
  $('shop').selectedIndex=active
  $('sign').textContent=names[active].toUpperCase()
  $('shelf').textContent=goods.map((r,i)=>s.stock[i]?r[3]:'·').join('')
  $('crowd').style.display=g.stage?'':'none'
  $('level').textContent=['Ларёк','Магазин','Сеть · 2 точки','Сеть · 3 точки'][g.stage]
  $('event').textContent=events[today(g)]+' · '+goods[today(g)][0]+' ↑'
  const cost=[1500,3000,3500][g.stage]
  $('mission').textContent=cost?'В кассе «Причала» нужно '+rub(cost+1500)+'. Сейчас '+rub(g.shops[0].cash)+'. '+(g.stage?'Включая 1 000 ₽ на старт филиала и резерв 500 ₽.':'После расширения поток вырастет с 12 до 24 гостей в день.'):(allTaken>=50000?'Цель достигнута! Можно продолжать торговлю.':'Цель сети — собрать 50 000 ₽ в кармане.')
  $('progress').value=Math.min(1,cost?g.shops[0].cash/(cost+1500):allTaken/50000)
  $('progress').setAttribute('aria-label','Прогресс развития сети')
  $('expand').hidden=!cost
  $('expand').disabled=g.shops[0].cash<cost+1500
  $('expand').textContent=cost?['Открыть магазин','Открыть «Вокзал»','Открыть «Старый порт»'][g.stage]+' · '+rub(cost):''
  $('account').innerHTML=[['Касса',s.cash],['Выручка',a.revenue],['Расходы',a.spent],['Выведено',a.taken],['Карман сети',allTaken]].map(([k,v])=>'<div>'+k+'<b>'+rub(v)+'</b></div>').join('')
  $('take').disabled=!a.available
  $('take').textContent=a.available?'В карман · '+rub(Math.min(a.available,100)):'Для вывода нужна прибыль'
  $('auto').checked=s.auto
  $('min').value=s.min
  $('batch').value=s.batch
  const recent=s.history.findLast(h=>['Автозаказ','Не хватило денег'].includes(h.type))
  $('autoInfo').textContent=recent?'День '+recent.day+' · '+recent.type+' · '+goods[recent.item][0]+' +'+recent.qty+' шт. · '+rub(recent.delta):'После визита проверяем остаток запрошенного товара. Партия поступает сразу.'
  $('stockTab').setAttribute('aria-pressed',String(!log))
  $('logTab').setAttribute('aria-pressed',String(log))
  table()
}
function commit(message){
  page=0
  if(!$('error').textContent){
    try{localStorage.setItem(key,JSON.stringify(game))}
    catch{$('error').textContent='Недостаточно места для сохранения. Новые ходы останутся только в этой вкладке.'}
  }
  render(message)
}
$('serve').onclick=()=>{
  const {i,ok,extra}=turn(game)[active]
  commit(goods[i][0]+(ok?' · продано за '+rub(goods[i][2]):' · гость ушёл, полка пуста')+(extra?' · '+extra:''))
}
function run(n){
  const s=store(),prev=stats(s),cash=s.cash
  simulate(game,n)
  const now=stats(s)
  commit('Продаж '+(now.customers-prev.customers)+' · ушли '+(now.missed-prev.missed)+' · изменение кассы '+rub(s.cash-cash))
}
$('end').onclick=()=>run(1)
$('week').onclick=()=>run(7)
$('expand').onclick=()=>{if(expand(game)){active=game.shops.length-1;filterReset();commit('Расширение завершено! Проверьте запас и включите автозаказ для этой точки.')}}
$('take').onclick=()=>{const n=Math.min(100,stats(store()).available);if(withdraw(game,store(),n))commit('Из кассы в карман переведено '+rub(n))}
$('shop').onchange=()=>{active=$('shop').selectedIndex;filterReset();render('Сейчас открыта точка «'+names[active]+'».')}
$('table').onclick=e=>{
  const target=e.target.closest('button[data-good]')
  if(!target)return
  const i=+target.dataset.good,n=+target.dataset.n
  const amount=goods[i][1]*n
  const message=supply(game,store(),i,n)?goods[i][0]+' +'+n+' шт. · потрачено '+rub(amount):'Не хватает '+rub(amount-store().cash)+'. Выберите меньшую партию.'
  commit(message)
  const anchor=$('table').querySelector('button[data-good="'+i+'"][data-n="'+n+'"]')
  if(anchor){
    anchor.focus({preventScroll:true})
    const receipt=document.createElement('div')
    receipt.textContent=message
    anchor.parentElement.append(receipt)
  }else{
    $('total').textContent=message+' · '+$('total').textContent
    $('total').scrollIntoView({block:'nearest'})
  }
}
$('weights').onclick=()=>{resetWeights(store());commit('Базовый спрос и счётчик продаж сброшены для этой точки. Журнал сохранён.')}
for(const id of ['min','batch','auto'])$(id).onchange=()=>{
  const input=$(id)
  if(id!=='auto'&&(!input.value||!input.checkValidity()))return render('Нужны целые значения. Порог 0–50, партия 1–99.')
  store()[id]=id==='auto'?input.checked:+input.value
  commit(store().auto?'Автозаказ включён для этой точки.':'Автозаказ выключен для этой точки.')
}
for(const id of ['stockTab','logTab'])$(id).onclick=()=>{log=id==='logTab';filterReset();render(log?'История выбранной точки':'Поставка оплачивается из кассы этой точки.')}
$('filter').onchange=$('query').oninput=()=>{page=0;table()}
$('prev').onclick=()=>{page--;table()}
$('next').onclick=()=>{page++;table()}
$('restart').onclick=()=>{if(confirm('Начать заново? Сохранённая партия и журнал будут удалены.')){game=start();active=0;log=false;$('error').textContent='';filterReset();commit('Новая смена на причале. Запас уже на полках.')}}
filterReset()
render(game.day===1&&!game.turn?'Обслужите первого гостя. Следите за пустыми полками и спросом дня.':'Партия восстановлена. Продолжайте торговлю с точки «Причал».')
