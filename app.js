import {TAGS,DESTS} from './data.js';
import firebaseConfig from './firebase-config.js';

const DEL=Symbol('apagar');
const FB='https://www.gstatic.com/firebasejs/10.12.2/';
const $=id=>document.getElementById(id);
const view=$('view');
const qs=new URLSearchParams(location.search);
const BASE=location.origin+location.pathname;
const gid=(qs.get('g')||'').replace(/[^A-Za-z0-9]/g,'').slice(0,40);

let G=null,META={},loaded=false,loadErr=false,store=null,cloud=null;
let me=null,voter=null,pendingRender=false,focusKey=null;
const F={park:'all',can:false,sens:false};
const UI={del:null,copy:'',copyText:'',linkMsg:{},err:''};

/* ---------- utilidades ---------- */
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nm=m=>m&&m.name&&m.name.trim()?m.name.trim():'Sem nome';
const cm=n=>n>=100?Math.floor(n/100)+','+String(n%100).padStart(2,'0')+' m':n+' cm';
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function parse(s){const p=String(s||'').split('-');if(p.length!==3)return null;const d=new Date(+p[0],+p[1]-1,+p[2]);return isNaN(d)?null:d}
function rid(n){const a='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',b=new Uint8Array(n);crypto.getRandomValues(b);return Array.from(b,x=>a[x%a.length]).join('')}
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}

/* ---------- onde os dados moram ---------- */
function setPath(o,path,val){
  const p=path.split('.');let x=o;
  for(let i=0;i<p.length-1;i++){if(typeof x[p[i]]!=='object'||x[p[i]]===null)x[p[i]]={};x=x[p[i]]}
  if(val===DEL)delete x[p[p.length-1]];else x[p[p.length-1]]=val;
}
function localStore(id){
  const key='caravana:grupo:'+id;let cb=null,data=null;
  try{data=JSON.parse(lsGet(key))}catch(e){data=null}
  const write=()=>lsSet(key,JSON.stringify(data));
  return{kind:'local',
    create(d){data=d;write();if(cb)cb(data,{});return Promise.resolve()},
    subscribe(f){cb=f;f(data,{});return()=>{cb=null}},
    update(patch){if(!data)return Promise.resolve();for(const k in patch)setPath(data,k,patch[k]);write();if(cb)cb(data,{});return Promise.resolve()}};
}
async function loadCloud(config){
  const {initializeApp}=await import(FB+'firebase-app.js');
  const fs=await import(FB+'firebase-firestore.js');
  const app=initializeApp(config);
  let db;
  try{db=fs.initializeFirestore(app,{localCache:fs.persistentLocalCache({tabManager:fs.persistentMultipleTabManager()})})}
  catch(e){db=fs.getFirestore(app)}
  return{store(id){
    const ref=fs.doc(db,'groups',id);
    return{kind:'nuvem',
      create(d){return fs.setDoc(ref,Object.assign({},d,{created:fs.serverTimestamp()}))},
      subscribe(f,onErr){return fs.onSnapshot(ref,{includeMetadataChanges:true},s=>f(s.exists()?s.data():null,{fromCache:s.metadata.fromCache,pending:s.metadata.hasPendingWrites}),onErr)},
      update(patch){const p={};for(const k in patch)p[k]=patch[k]===DEL?fs.deleteField():patch[k];return fs.updateDoc(ref,p)}};
  }};
}

/* ---------- leitura dos dados ---------- */
const D=()=>DESTS[(G&&G.dest)||'paris']||DESTS.paris;
const A=()=>D().attractions;
const RO=()=>me==='ver';
function members(){
  const m=(G&&G.members)||{};
  return Object.keys(m).filter(id=>m[id]&&typeof m[id]==='object').map(id=>({id,name:m[id].name||'',kind:m[id].kind||'adulto',
    height:typeof m[id].height==='number'?m[id].height:null,avoid:Array.isArray(m[id].avoid)?m[id].avoid:[],ord:m[id].ord||0}))
    .sort((a,b)=>a.ord-b.ord||a.id.localeCompare(b.id));
}
function nDays(){return Math.max(1,Math.min(10,parseInt(G.trip.days,10)||1))}
function day(i){const p=(G.plan&&G.plan['d'+i])||{};return{park:p.park||'',len:p.len||'full',note:p.note||'',out:Array.isArray(p.out)?p.out:[]}}
function dayDate(i){const d=parse(G.trip.date);if(!d)return null;d.setDate(d.getDate()+i);return d}
function dayLabel(i){const d=dayDate(i);return d?d.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'}):'Dia '+(i+1)}
function closure(a,i){const d=dayDate(i);if(!d)return null;const s=iso(d);return D().closures.find(c=>c.id===a.id&&c.from<=s&&(!c.to||s<=c.to))||null}
function closedAll(a){let last=null;for(let i=0;i<nDays();i++){const c=closure(a,i);if(!c)return null;last=c}return last}
function closedSome(a){const out=[];for(let i=0;i<nDays();i++)if(closure(a,i))out.push(i);return out}
function ride(m,a){if(!a.min)return'ok';if(m.height==null)return m.kind==='crianca'?'unk':'ok';return m.height>=a.min?'ok':'no'}
const sens=(m,a)=>a.tags.filter(t=>m.avoid.indexOf(t)>=0);
const vote=(mid,aid)=>(G.votes&&G.votes[mid]&&G.votes[mid][aid])||0;
function tally(a,ms){const t={score:0,love:0,no:0,any:0};ms.forEach(m=>{const v=vote(m.id,a.id);if(v){t.any++;t.score+=v;if(v===2)t.love++;if(v===-1)t.no++}});return t}
function ranking(ms,park,dayIdx){
  return A().filter(a=>(!park||a.park===park)&&(dayIdx==null?!closedAll(a):!closure(a,dayIdx)))
    .map(a=>({a,t:tally(a,ms)})).filter(x=>x.t.any>0)
    .sort((x,y)=>y.t.score-x.t.score||y.t.love-x.t.love||x.a.name.localeCompare(y.a.name));
}
function mut(patch){
  if(RO()||!store)return;
  UI.err='';
  Promise.resolve(store.update(patch)).catch(()=>{UI.err='Não consegui salvar a última mudança. Confira a conexão e tente de novo.';render()});
}

/* ---------- contagem regressiva ---------- */
function tick(){
  if(!G){$('count').hidden=true;return}
  $('tripName').textContent=G.trip.name||'Nossa viagem';
  const first=parse(G.trip.date),w=$('cwhen'),now=Date.now();
  let dep=G.trip.depart?new Date(G.trip.depart):null;if(dep&&isNaN(dep))dep=null;
  const show=ms=>{$('cd').textContent=Math.floor(ms/864e5);$('ch').textContent=Math.floor(ms%864e5/36e5);$('cm').textContent=Math.floor(ms%36e5/6e4)};
  const dm=d=>d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  if(!first&&!dep){show(0);w.textContent='Defina a data da viagem na aba Grupo.';return}
  if(dep&&dep.getTime()>now){show(dep.getTime()-now);
    w.textContent='até o embarque, '+dm(dep)+' às '+String(dep.getHours()).padStart(2,'0')+'h'+String(dep.getMinutes()).padStart(2,'0')+(first?'. Primeiro dia de parque: '+dm(first)+'.':'.');return}
  if(first&&first.getTime()>now){show(first.getTime()-now);w.textContent='até o primeiro dia de parque, '+dm(first)+'.'+(dep?' A viagem já começou.':'');return}
  show(0);
  if(first){const n=Math.floor((now-first.getTime())/864e5)+1;w.textContent=n<=nDays()?'Hoje é o dia '+n+' de parque.':'Os dias de parque já passaram.'}
  else w.textContent='A viagem já começou.';
}

/* ---------- telas ---------- */
function preset(){
  try{const h=location.hash;if(h.indexOf('#p=')!==0)return null;
    const b=h.slice(3).replace(/-/g,'+').replace(/_/g,'/');
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0))))}catch(e){return null}
}
let PRE=null;
function viewCreate(){
  const p=PRE||{};
  const people=(p.people||[]).map(x=>x.name+(x.kind==='crianca'?', criança':'')).join('\n');
  return'<section><h2>Criar uma viagem</h2><p class="sub">Você cria a viagem, recebe um link e manda no grupo. Ninguém precisa instalar nada nem fazer cadastro.</p>'+
    (cloud?'':'<div class="banner">O banco de dados ainda não foi configurado. A viagem criada agora fica só neste aparelho, sem sincronizar.</div>')+
    '<div class="card stack">'+
    '<label class="field" for="c-name">Nome da viagem<input id="c-name" maxlength="40" value="'+esc(p.name||'')+'" placeholder="Ex.: Família Silva na Disney"></label>'+
    '<label class="field" for="c-dest">Destino<select id="c-dest"><option value="paris">Disneyland Paris</option></select></label>'+
    '<div class="row"><label class="field" for="c-date">Primeiro dia de parque<input id="c-date" type="date" value="'+esc(p.date||'')+'"></label>'+
    '<label class="field" for="c-days" style="max-width:130px">Dias de parque<input id="c-days" type="number" min="1" max="10" value="'+esc(p.days||3)+'"></label></div>'+
    '<label class="field" for="c-dep">Embarque (opcional, para a contagem regressiva)<input id="c-dep" type="datetime-local" value="'+esc(p.depart||'')+'"></label>'+
    '<label class="field" for="c-people">Quem vai (um nome por linha; escreva ", criança" depois do nome das crianças)<textarea id="c-people" placeholder="Ana&#10;Pedro&#10;Bia, criança">'+esc(people)+'</textarea></label>'+
    '<div class="row"><button class="btn" data-act="create">Criar viagem e gerar os links</button><span class="mini warn" id="c-err" role="alert" hidden></span></div>'+
    '</div></section>';
}
function viewWho(ms){
  return'<section><h2>Quem é você?</h2><p class="sub">Escolha seu nome para votar. O app lembra da escolha neste aparelho.</p><div class="stack">'+
    ms.map(m=>'<button class="btn ghost big" data-act="iam" data-id="'+m.id+'">'+esc(nm(m))+'</button>').join('')+
    '<button class="btn ghost big" data-act="iam" data-id="ver">Só quero acompanhar</button></div></section>';
}
function pips(a,ms){
  return'<div class="pips">'+ms.map(m=>{
    const v=vote(m.id,a.id),c=v===2?'v2':v===1?'v1':v===-1?'vn':'';
    return'<span class="pip '+c+'">'+esc(nm(m))+(ride(m,a)==='no'?' (sem altura)':'')+'</span>';
  }).join('')+'</div>';
}
function rankRows(list,ms){
  const P=D().parks;
  return list.map((x,i)=>'<div class="rank"><div class="pos">'+(i+1)+'</div><div><div class="name">'+esc(x.a.name)+'</div><div class="park">'+P[x.a.park]+' · '+esc(x.a.land)+'</div>'+pips(x.a,ms)+'</div><div class="pts" title="Pontos do grupo">'+x.t.score+'</div></div>').join('');
}
function liveLine(){
  if(store.kind==='local')return'<div class="live off"><i></i>Modo local: os dados ficam só neste aparelho.</div>';
  if(META.fromCache)return'<div class="live off"><i></i>Sem conexão: mostrando o que está salvo neste aparelho. As mudanças sobem quando a internet voltar.</div>';
  return'<div class="live"><i></i>Ao vivo: todo mundo vê as mudanças na hora.</div>';
}
function viewPainel(ms){
  const P=D().parks,votable=A().filter(a=>!closedAll(a)),ids={};votable.forEach(a=>ids[a.id]=1);
  let h=liveLine();
  if(UI.err)h+='<div class="banner" role="alert">'+esc(UI.err)+'</div>';
  if(!ms.length)return h+'<div class="card">Ainda não há ninguém na viagem. Cadastre quem vai na aba <a href="#familia">Grupo</a>.</div>';
  const r=ranking(ms),split=r.filter(x=>x.t.love>0&&x.t.no>0);
  h+='<section><h2>Quem já votou</h2><p class="sub">Todo mundo vê o andamento de todo mundo.</p><div class="card stack">'+
    ms.map(m=>{const n=Object.keys((G.votes&&G.votes[m.id])||{}).filter(k=>ids[k]).length,p=Math.round(n/votable.length*100);
      return'<div class="prog"><span><b>'+esc(nm(m))+'</b></span><span class="bar"><i style="width:'+p+'%"></i></span><span class="num">'+n+' de '+votable.length+'</span></div>'}).join('')+'</div></section>';
  h+='<section><h2>As preferidas do grupo</h2><p class="sub">Quero muito vale 2 pontos, Topo vale 1 e Prefiro não tira 1.</p>';
  if(!r.length)h+='<div class="card">Ninguém votou ainda. Abra a aba <a href="#atracoes">Atrações</a> e vote.</div>';
  else h+='<div class="legend"><span class="pip v2">quero muito</span><span class="pip v1">topo</span><span class="pip vn">prefiro não</span><span class="pip">não votou</span></div><div class="card">'+rankRows(r.slice(0,10),ms)+'</div>';
  h+='</section>';
  if(split.length)h+='<section><h2>Onde o grupo se divide</h2><p class="sub">Alguém quer muito e alguém prefere não ir. Vale conversar ou separar o grupo nessa hora.</p><div class="card">'+rankRows(split.slice(0,6),ms)+'</div></section>';
  const cl=A().map(a=>({a,all:closedAll(a),some:closedSome(a)})).filter(x=>x.some.length);
  if(cl.length)h+='<section><h2>Fechadas nos dias da viagem</h2><p class="sub">Segundo calendários de manutenção não oficiais, consultados em '+D().checked+'. Confirme no aplicativo do parque.</p><div class="card stack">'+
    cl.map(x=>{const c=x.all||closure(x.a,x.some[0]);return'<div><b>'+esc(x.a.name)+'</b> <span class="num">'+P[x.a.park]+'</span><div class="sub" style="margin:0">'+esc(c.text)+(x.all?' Fica fora da votação.':'')+'</div></div>'}).join('')+'</div></section>';
  h+='<section><h2>Mandar no grupo</h2><p class="sub">Um resumo em texto, pronto para colar no WhatsApp.</p><div class="row"><button class="btn" data-act="copy" data-key="copy">Copiar resumo</button><span class="num" role="status">'+esc(UI.copy)+'</span></div>'+
    (UI.copyText?'<p class="sub" style="margin-top:10px">Não consegui copiar sozinho. Selecione o texto abaixo e copie.</p><textarea readonly class="copybox">'+esc(UI.copyText)+'</textarea>':'')+'</section>';
  return h;
}
function viewFamilia(ms){
  const dis=RO()?' disabled':'';
  let h=RO()?'<div class="banner">Você está só acompanhando. Para alterar, toque em "trocar" no topo e escolha seu nome.</div>':'';
  h+='<section><h2>A viagem</h2><div class="card stack"><div class="row">'+
    '<label class="field" for="f-name">Nome da viagem<input id="f-name" data-f="trip.name" value="'+esc(G.trip.name||'')+'" maxlength="40"'+dis+'></label></div><div class="row">'+
    '<label class="field" for="f-date">Primeiro dia de parque<input id="f-date" type="date" data-f="trip.date" value="'+esc(G.trip.date||'')+'"'+dis+'></label>'+
    '<label class="field" for="f-days" style="max-width:130px">Dias de parque<input id="f-days" type="number" min="1" max="10" data-f="trip.days" value="'+nDays()+'"'+dis+'></label></div>'+
    '<label class="field" for="f-dep">Embarque (opcional)<input id="f-dep" type="datetime-local" data-f="trip.depart" value="'+esc(G.trip.depart||'')+'"'+dis+'></label>'+
    '</div></section>';
  h+='<section><h2>Quem vai</h2><p class="sub">A altura libera ou bloqueia atrações. Em "evitar", marque o que incomoda cada pessoa: o app avisa na votação e na hora de montar o dia.</p><div class="stack">';
  ms.forEach(m=>{
    h+='<div class="card stack"><div class="row">'+
      '<label class="field" for="n-'+m.id+'">Nome<input id="n-'+m.id+'" data-f="m.name" data-id="'+m.id+'" value="'+esc(m.name)+'" maxlength="30" placeholder="Nome ou apelido"'+dis+'></label>'+
      '<label class="field" for="k-'+m.id+'" style="max-width:130px">É<select id="k-'+m.id+'" data-key="k-'+m.id+'" data-f="m.kind" data-id="'+m.id+'"'+dis+'><option value="adulto"'+(m.kind==='adulto'?' selected':'')+'>Adulto</option><option value="crianca"'+(m.kind==='crianca'?' selected':'')+'>Criança</option></select></label>'+
      '<label class="field" for="h-'+m.id+'" style="max-width:130px">Altura (cm)<input id="h-'+m.id+'" type="number" inputmode="numeric" min="50" max="220" data-f="m.height" data-id="'+m.id+'" value="'+(m.height==null?'':m.height)+'" placeholder="opcional"'+dis+'></label>'+
      '</div><div><div class="sub" style="margin-bottom:6px">Evitar</div><div class="row">'+
      Object.keys(TAGS).map(t=>'<button class="chip" aria-pressed="'+(m.avoid.indexOf(t)>=0)+'" data-act="avoid" data-id="'+m.id+'" data-t="'+t+'" data-key="av-'+m.id+'-'+t+'"'+dis+'>'+TAGS[t]+'</button>').join('')+
      '</div></div>';
    if(!RO())h+='<div class="row">'+(UI.del===m.id?'<button class="btn danger" data-act="del-yes" data-id="'+m.id+'" data-key="del-'+m.id+'">Remover '+esc(nm(m))+' e os votos</button><button class="btn ghost" data-act="del-no">Cancelar</button>'
      :'<button class="btn ghost" data-act="del" data-id="'+m.id+'" data-key="del-'+m.id+'">Remover</button>')+'</div>';
    h+='</div>';
  });
  h+='</div>'+(RO()?'':'<div class="row" style="margin-top:12px"><button class="btn" data-act="add" data-key="add">Adicionar pessoa</button></div>')+'</section>';
  return h;
}
function viewAtracoes(ms){
  const P=D().parks,L=D().lands;
  if(!RO()){if(!ms.some(m=>m.id===voter))voter=ms.some(m=>m.id===me)?me:(ms[0]?ms[0].id:null)}
  const who=RO()?null:ms.find(m=>m.id===voter)||null;
  let h='<section style="margin-bottom:0"><h2>Votar nas atrações</h2><p class="sub">'+(RO()?'Você está só acompanhando: dá para ver a lista, mas não votar.':'Você vota como você. Para registrar o voto de quem não tem celular, troque o nome abaixo.')+'</p></section>';
  if(!RO()&&ms.length)h+='<div class="sticky-who"><div class="row" role="group" aria-label="Quem está votando">'+ms.map(m=>'<button class="chip" aria-pressed="'+(m.id===voter)+'" data-act="voter" data-id="'+m.id+'" data-key="vt-'+m.id+'">'+esc(nm(m))+'</button>').join('')+'</div></div>';
  h+='<div class="row" style="margin:12px 0 0">'+
    [['all','Os dois parques']].concat(Object.keys(P).map(k=>[k,P[k]])).map(p=>'<button class="chip" aria-pressed="'+(F.park===p[0])+'" data-act="fpark" data-p="'+p[0]+'" data-key="fp-'+p[0]+'">'+p[1]+'</button>').join('')+'</div>';
  if(who)h+='<div class="row" style="margin:8px 0 0"><button class="chip" aria-pressed="'+F.can+'" data-act="fcan" data-key="fcan">Só onde '+esc(nm(who))+' tem altura</button>'+
    '<button class="chip" aria-pressed="'+F.sens+'" data-act="fsens" data-key="fsens">Esconder o que está em "evitar"</button></div>';
  if(!RO()&&!ms.length)return h+'<div class="card" style="margin-top:14px">Cadastre alguém na aba <a href="#familia">Grupo</a> para votar.</div>';
  let shown=0;
  Object.keys(P).forEach(pk=>{
    if(F.park!=='all'&&F.park!==pk)return;
    L[pk].forEach(land=>{
      const list=A().filter(a=>a.park===pk&&a.land===land&&(!who||((!F.can||ride(who,a)!=='no')&&(!F.sens||!sens(who,a).length))));
      if(!list.length)return;
      h+='<div class="land">'+esc(land)+'<span class="park">'+P[pk]+'</span></div><div class="stack">';
      list.forEach(a=>{
        shown++;
        const all=closedAll(a),some=closedSome(a);let st='';
        if(all)st+='<span class="mini no">'+esc(all.text)+'</span>';
        else if(some.length)st+='<span class="mini warn">fechada em '+some.map(i=>{const d=dayDate(i);return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}).join(', ')+'</span>';
        if(!a.min)st+='<span class="mini">sem altura mínima</span>';
        else if(!who)st+='<span class="mini">mínimo '+cm(a.min)+'</span>';
        else{const rs=ride(who,a);
          st+=rs==='ok'?'<span class="mini ok">mínimo '+cm(a.min)+': pode ir</span>':rs==='unk'?'<span class="mini warn">mínimo '+cm(a.min)+': informe a altura na aba Grupo</span>':'<span class="mini no">mínimo '+cm(a.min)+': faltam '+(a.min-who.height)+' cm</span>'}
        const sv=who?sens(who,a):[];
        a.tags.forEach(t=>{st+=sv.indexOf(t)>=0?'<span class="mini warn">atenção: '+TAGS[t].toLowerCase()+'</span>':'<span class="mini">'+TAGS[t].toLowerCase()+'</span>'});
        h+='<article class="card attr"><h3>'+esc(a.name)+'</h3><div class="type">'+esc(a.type)+(a.note?'. '+esc(a.note):'')+'</div><div class="row" style="margin-top:8px;gap:6px">'+st+'</div>';
        if(all)h+='<div class="sub" style="margin:10px 0 0">Fora da votação: não funciona nos dias da viagem.</div>';
        else if(who){const v=vote(who.id,a.id);
          h+='<div class="votes" role="group" aria-label="Voto de '+esc(nm(who))+'">'+[[2,'v2','Quero muito'],[1,'v1','Topo'],[-1,'vn','Prefiro não']].map(o=>'<button class="vote '+o[1]+'" aria-pressed="'+(v===o[0])+'" data-act="vote" data-a="'+a.id+'" data-v="'+o[0]+'" data-key="v-'+a.id+'-'+o[0]+'">'+o[2]+'</button>').join('')+'</div>'}
        h+='</article>';
      });
      h+='</div>';
    });
  });
  if(!shown)h+='<div class="card" style="margin-top:14px">Nenhuma atração passa nesses filtros. Desligue um deles para ver mais.</div>';
  return h;
}
function viewDias(ms){
  const P=D().parks,L=D().lands,keys=Object.keys(P),dis=RO()?' disabled':'';
  const top=ranking(ms).slice(0,10),n0=top.filter(x=>x.a.park===keys[0]).length,n1=top.length-n0;
  let sub,h='';
  if(top.length){
    sub='Das '+top.length+' mais votadas pelo grupo, '+n0+' ficam no '+P[keys[0]]+' e '+n1+' no '+P[keys[1]]+'.';
    let full=false;for(let i=0;i<nDays();i++)if(day(i).len==='full')full=true;
    if(n0!==n1&&full)sub+=' Sugestão: reserve o dia inteiro para o '+(n0>n1?P[keys[0]]:P[keys[1]])+'.';
  }else sub='Depois da votação, o app mostra em qual parque estão as preferidas do grupo e sugere onde passar o dia inteiro.';
  h+='<section><h2>Qual parque em cada dia</h2><p class="sub">'+sub+'</p><div class="stack">';
  for(let i=0;i<nDays();i++){
    const d=day(i),present=ms.filter(m=>d.out.indexOf(m.id)<0),cap=d.len==='half'?5:8;
    h+='<div class="card day stack"><h3>'+esc(dayLabel(i))+'</h3><div class="row">'+
      '<label class="field" for="d-'+i+'">Programa do dia<select id="d-'+i+'" data-key="d-'+i+'" data-f="day.park" data-d="'+i+'"'+dis+'>'+
      [['','A definir']].concat(keys.map(k=>[k,P[k]])).concat([['off',D().off]]).map(o=>'<option value="'+o[0]+'"'+(d.park===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></label>'+
      '<label class="field" for="dl-'+i+'" style="max-width:150px">Tempo no parque<select id="dl-'+i+'" data-key="dl-'+i+'" data-f="day.len" data-d="'+i+'"'+dis+'><option value="full"'+(d.len==='full'?' selected':'')+'>Dia inteiro</option><option value="half"'+(d.len==='half'?' selected':'')+'>Meio dia</option></select></label></div>'+
      '<label class="field" for="dn-'+i+'">Lembrete do dia<textarea id="dn-'+i+'" data-f="day.note" data-d="'+i+'" maxlength="200" placeholder="Ex.: check-out até 11h"'+dis+'>'+esc(d.note)+'</textarea></label>'+
      '<div><div class="sub" style="margin-bottom:6px">Quem vai neste dia</div><div class="row">'+
      ms.map(m=>'<button class="chip" aria-pressed="'+(d.out.indexOf(m.id)<0)+'" data-act="presence" data-d="'+i+'" data-id="'+m.id+'" data-key="pr-'+i+'-'+m.id+'"'+dis+'>'+esc(nm(m))+'</button>').join('')+'</div></div>';
    if(P[d.park]){
      const r=ranking(present,d.park,i).filter(x=>x.t.score>0).slice(0,cap);
      r.sort((x,y)=>L[d.park].indexOf(x.a.land)-L[d.park].indexOf(y.a.land)||y.t.score-x.t.score);
      if(r.length){
        h+='<div><div class="sub" style="margin:0">Roteiro sugerido para '+(d.len==='half'?'meio dia':'o dia inteiro')+': as mais votadas por quem vai, agrupadas por área para andar menos.</div><ol class="route">'+
          r.map(x=>{let al='';
            present.forEach(m=>{const rs=ride(m,x.a);
              if(rs==='no'){al+='<span class="mini no">'+esc(nm(m))+' não tem altura</span> ';return}
              if(rs==='unk')al+='<span class="mini warn">'+esc(nm(m))+': conferir altura (mínimo '+cm(x.a.min)+')</span> ';
              const s=sens(m,x.a);if(s.length)al+='<span class="mini warn">'+esc(nm(m))+': '+s.map(t=>TAGS[t].toLowerCase()).join(', ')+'</span> '});
            return'<li><div><b>'+esc(x.a.name)+'</b> <span class="num">'+esc(x.a.land)+' · '+x.t.score+' pts</span>'+(al?'<div class="row" style="gap:6px;margin-top:4px">'+al+'</div>':'')+'</div></li>'}).join('')+'</ol></div>';
      }else h+='<div class="sub" style="margin:0">Ainda não há votos positivos para este parque entre quem vai neste dia.</div>';
    }
    h+='</div>';
  }
  return h+'</div></section>';
}
const groupUrl=()=>BASE+'?g='+gid;
function linkRow(key,label,url,text){
  return'<div class="person"><b>'+esc(label)+'</b><span class="row"><button class="btn ghost" data-act="copy-link" data-url="'+esc(url)+'" data-key="'+key+'">Copiar link</button>'+
    '<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(text+' '+url)+'">WhatsApp</a></span>'+
    (UI.linkMsg[key]?'<span class="num" role="status" style="flex-basis:100%">'+esc(UI.linkMsg[key])+'</span>':'')+'</div>';
}
function viewLinks(ms){
  const t=G.trip.name||'Nossa viagem';
  let h='';
  if(store.kind==='local')h+='<div class="banner">O banco de dados ainda não foi configurado, então estes links só funcionam neste aparelho. Com o banco ligado, eles passam a abrir a mesma viagem em qualquer celular.</div>';
  h+='<section><h2>Link do grupo</h2><p class="sub">Um link só para todo mundo. Cada pessoa abre, escolhe o próprio nome e vota.</p><div class="card stack">'+
    '<input class="url" readonly value="'+esc(groupUrl())+'" aria-label="Link do grupo">'+linkRow('g','Para o grupo inteiro',groupUrl(),t+': entre, escolha seu nome e vote nas atrações.')+'</div></section>';
  if(ms.length)h+='<section><h2>Link de cada pessoa</h2><p class="sub">Já abre com o nome da pessoa escolhido. É só abrir e votar.</p><div class="card">'+
    ms.map(m=>linkRow('p-'+m.id,nm(m),groupUrl()+'&eu='+m.id,nm(m)+', este é o seu link da viagem '+t+'. Abra e vote nas atrações.')).join('')+'</div></section>';
  h+='<section><h2>Link para acompanhar</h2><p class="sub">Para quem não vai na viagem, mas quer ver o painel ao vivo. Abre sem os botões de voto e de edição.</p><div class="card">'+
    linkRow('ver','Só acompanhar',groupUrl()+'&eu=ver','Acompanhe o painel da viagem '+t+'.')+'</div></section>';
  h+='<p class="sub">Quem tem qualquer um destes links consegue abrir a viagem. Mande só para quem faz parte.</p>';
  return h;
}
function summary(ms){
  const P=D().parks,L=['*'+(G.trip.name||'Nossa viagem')+'*'];
  let dep=G.trip.depart?new Date(G.trip.depart):null;if(dep&&isNaN(dep))dep=null;
  const useDep=dep&&dep.getTime()>Date.now(),d=useDep?dep:parse(G.trip.date);
  if(d){const diff=d.getTime()-Date.now();if(diff>0)L.push('Faltam '+Math.ceil(diff/864e5)+' dias para '+(useDep?'o embarque!':'o primeiro parque!'))}
  const r=ranking(ms).slice(0,8);
  if(r.length){L.push('','*As preferidas do grupo*');r.forEach((x,i)=>L.push((i+1)+'. '+x.a.name+' ('+P[x.a.park]+'), '+x.t.score+' pts'))}
  const pend=ms.filter(m=>!Object.keys((G.votes&&G.votes[m.id])||{}).length);
  if(pend.length)L.push('','Falta votar: '+pend.map(nm).join(', '));
  L.push('','*Dias de parque*');
  for(let i=0;i<nDays();i++){const p=day(i),out=ms.filter(m=>p.out.indexOf(m.id)>=0).map(nm);
    L.push(dayLabel(i)+': '+(p.park==='off'?D().off.toLowerCase():(P[p.park]||'a definir')+(p.len==='half'?', meio dia':''))+(out.length?' (sem '+out.join(', ')+')':''));
    if(p.note)L.push('  '+p.note)}
  if(store.kind==='nuvem')L.push('','Vote aqui: '+groupUrl());
  return L.join('\n');
}

/* ---------- desenhar ---------- */
const VIEWS={painel:viewPainel,familia:viewFamilia,atracoes:viewAtracoes,dias:viewDias,convites:viewLinks};
const current=()=>{const h=(location.hash||'').replace('#','');return VIEWS[h]?h:'painel'};
function isEditing(){
  const a=document.activeElement;
  if(!a||!view.contains(a)||a.readOnly||a.disabled)return false;
  return a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&/^(text|number|date|datetime-local|)$/.test(a.type));
}
function render(){
  if(gid&&isEditing()){pendingRender=true;return}
  pendingRender=false;
  const tabs=$('tabs'),iam=$('iam');
  if(!gid){tabs.hidden=true;$('count').hidden=true;iam.textContent='';view.innerHTML=viewCreate();return}
  if(loadErr){tabs.hidden=true;view.innerHTML='<div class="card">Não consegui abrir a viagem. Confira a conexão e recarregue a página.</div>';return}
  if(!loaded){view.innerHTML='<p class="sub">Carregando a viagem...</p>';return}
  if(!G){tabs.hidden=true;$('count').hidden=true;iam.textContent='';
    view.innerHTML='<div class="card stack"><b>Não encontrei esta viagem.</b><span>Confira se o link veio completo. Se a viagem foi criada em outro aparelho antes de o banco de dados estar ligado, ela existe só lá.</span><a class="btn" href="'+esc(BASE)+'">Criar uma viagem nova</a></div>';return}
  const ms=members();
  if(me&&me!=='ver'&&!ms.some(m=>m.id===me)){me=null;lsSet('caravana:eu:'+gid,null)}
  $('count').hidden=false;tick();
  if(!me&&ms.length){tabs.hidden=true;iam.textContent='';view.innerHTML=viewWho(ms);return}
  tabs.hidden=false;
  const v=current();
  document.querySelectorAll('.tabs a').forEach(a=>{if(a.dataset.tab===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  iam.innerHTML=me?'<span>'+(me==='ver'?'Só acompanhando':'Você: <b>'+esc(nm(ms.find(m=>m.id===me)))+'</b>')+'</span><button class="linkbtn" data-act="switch-me">trocar</button>':'';
  view.innerHTML=VIEWS[v](ms);
  $('footData').textContent='Alturas mínimas e lista de atrações conferidas em '+D().checked+' (fonte: tarifs.org). Datas e regras mudam: confirme no aplicativo oficial do parque antes de ir.';
  if(focusKey){const el=document.querySelector('[data-key="'+focusKey+'"]');if(el)el.focus({preventScroll:true});focusKey=null}
}

/* ---------- ações ---------- */
async function createTrip(){
  const err=$('c-err'),fail=t=>{err.textContent=t;err.hidden=false};
  const name=$('c-name').value.trim()||'Nossa viagem',date=$('c-date').value,days=Math.max(1,Math.min(10,parseInt($('c-days').value,10)||1));
  if(!parse(date))return fail('Informe o primeiro dia de parque.');
  const people=$('c-people').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,40).map(s=>{const p=s.split(',');return{name:p[0].trim().slice(0,30),kind:/crian/i.test(p.slice(1).join(','))?'crianca':'adulto'}});
  if(!people.length)return fail('Escreva pelo menos um nome em "Quem vai".');
  const data={v:1,dest:$('c-dest').value,trip:{name,date,days,depart:$('c-dep').value||''},members:{},votes:{},plan:{}};
  people.forEach((p,i)=>{data.members['m'+rid(6)]={name:p.name,kind:p.kind,height:null,avoid:[],ord:i+1}});
  ((PRE&&PRE.days_info)||[]).forEach((x,i)=>{if(i<days)data.plan['d'+i]={park:'',len:x.len==='half'?'half':'full',note:String(x.note||'').slice(0,200),out:[]}});
  const id=rid(22),st=cloud?cloud.store(id):localStore(id);
  err.hidden=false;err.textContent='Criando a viagem...';
  try{
    await Promise.race([st.create(data),new Promise((_,rej)=>setTimeout(()=>rej(new Error('tempo')),15000))]);
    location.href=BASE+'?g='+id+'#convites';
  }catch(e){fail('Não consegui criar a viagem. Confira a conexão e tente de novo.')}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const act=b.dataset.act,id=b.dataset.id,key=b.dataset.key||null;
  if(act==='create')return createTrip();
  if(!G)return;
  const ms=members(),m=ms.find(x=>x.id===id);
  if(act==='iam'){me=id;lsSet('caravana:eu:'+gid,id);voter=null;return render()}
  if(act==='switch-me'){me=null;lsSet('caravana:eu:'+gid,null);return render()}
  if(act==='fpark'){F.park=b.dataset.p;focusKey=key;return render()}
  if(act==='fcan'){F.can=!F.can;focusKey=key;return render()}
  if(act==='fsens'){F.sens=!F.sens;focusKey=key;return render()}
  if(act==='voter'){voter=id;focusKey=key;return render()}
  if(act==='copy'){
    const txt=summary(ms),done=()=>{UI.copy='Copiado. Agora é só colar no grupo.';UI.copyText='';focusKey=key;render()},fail=()=>{UI.copy='';UI.copyText=txt;render()};
    try{navigator.clipboard.writeText(txt).then(done,fail)}catch(x){fail()}return}
  if(act==='copy-link'){
    const url=b.dataset.url,done=()=>{UI.linkMsg={};UI.linkMsg[key]='Link copiado.';focusKey=key;render()},fail=()=>{UI.linkMsg={};UI.linkMsg[key]='Copie daqui: '+url;render()};
    try{navigator.clipboard.writeText(url).then(done,fail)}catch(x){fail()}return}
  if(RO())return;
  focusKey=key;
  if(act==='vote'){const a=A().find(x=>x.id===b.dataset.a),v=+b.dataset.v;if(!a||closedAll(a)||!ms.some(x=>x.id===voter))return;
    return mut({['votes.'+voter+'.'+a.id]:vote(voter,a.id)===v?DEL:v})}
  if(act==='avoid'&&m){const t=b.dataset.t,av=m.avoid.slice(),k=av.indexOf(t);if(k>=0)av.splice(k,1);else av.push(t);return mut({['members.'+m.id+'.avoid']:av})}
  if(act==='add'){const nid='m'+rid(6);focusKey=null;mut({['members.'+nid]:{name:'',kind:'adulto',height:null,avoid:[],ord:Date.now()}});const inp=$('n-'+nid);if(inp)inp.focus();return}
  if(act==='del'){UI.del=id;return render()}
  if(act==='del-no'){UI.del=null;return render()}
  if(act==='del-yes'&&m){UI.del=null;focusKey='add';return mut({['members.'+m.id]:DEL,['votes.'+m.id]:DEL})}
  if(act==='presence'&&m){const i=+b.dataset.d,out=day(i).out.slice(),j=out.indexOf(m.id);if(j>=0)out.splice(j,1);else out.push(m.id);return mut({['plan.d'+i+'.out']:out})}
});
view.addEventListener('change',e=>{
  const el=e.target,f=el.dataset.f;if(!f||!G||RO())return;
  const id=el.dataset.id,i=el.dataset.d,v=el.value;
  if(el.tagName==='SELECT')focusKey=el.dataset.key||null;
  if(f==='trip.name')mut({'trip.name':v.trim().slice(0,40)});
  else if(f==='trip.date'){if(parse(v))mut({'trip.date':v})}
  else if(f==='trip.days')mut({'trip.days':Math.max(1,Math.min(10,parseInt(v,10)||1))});
  else if(f==='trip.depart')mut({'trip.depart':v});
  else if(f==='m.name')mut({['members.'+id+'.name']:v.trim().slice(0,30)});
  else if(f==='m.kind')mut({['members.'+id+'.kind']:v==='crianca'?'crianca':'adulto'});
  else if(f==='m.height'){const h=parseInt(v,10);mut({['members.'+id+'.height']:(h>=50&&h<=220)?h:null})}
  else if(f==='day.park')mut({['plan.d'+i+'.park']:v});
  else if(f==='day.len')mut({['plan.d'+i+'.len']:v==='half'?'half':'full'});
  else if(f==='day.note')mut({['plan.d'+i+'.note']:v.trim().slice(0,200)});
});
view.addEventListener('focusout',()=>setTimeout(()=>{if(pendingRender&&!isEditing())render()},0));
window.addEventListener('hashchange',()=>{UI.del=null;UI.linkMsg={};if(gid){render();window.scrollTo(0,0)}});

/* ---------- início ---------- */
function normalize(d){
  if(!d||typeof d!=='object')return null;
  if(!d.trip||typeof d.trip!=='object')d.trip={};
  ['members','votes','plan'].forEach(k=>{if(!d[k]||typeof d[k]!=='object')d[k]={}});
  return d;
}
async function boot(){
  PRE=preset();
  if(firebaseConfig&&firebaseConfig.apiKey){try{cloud=await loadCloud(firebaseConfig)}catch(e){cloud=null}}
  if(!gid){render();return}
  const eu=(qs.get('eu')||'').replace(/[^A-Za-z0-9]/g,'');
  if(eu){lsSet('caravana:eu:'+gid,eu);try{history.replaceState(null,'',BASE+'?g='+gid+location.hash)}catch(e){}}
  me=eu||lsGet('caravana:eu:'+gid)||null;
  store=cloud?cloud.store(gid):localStore(gid);
  const timer=setTimeout(()=>{if(!loaded){loadErr=true;render()}},15000);
  store.subscribe((data,meta)=>{clearTimeout(timer);G=normalize(data);META=meta||{};loaded=true;loadErr=false;render()},()=>{clearTimeout(timer);loadErr=true;render()});
  setInterval(tick,30000);
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
boot();
