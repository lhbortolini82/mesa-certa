/* Mesa Certa R06. ID 33 retired. Cloud preferences stay in the private app. */
(function(root){
'use strict';
const storage='mesa-certa-minha-ordem-r05.1',keyPref='mesa-certa-rotina-r06';
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'{}')}catch{return {}}};
let rows={},cfg=read(keyPref)||{},local={},server=[];
function validWeight(n){return Number.isInteger(n)&&n>=0&&n<=25}
function weight(){return validWeight(cfg.community)?cfg.community:10}
function settings(){return {...cfg,community:weight()}}
function save(c){localStorage.setItem(keyPref,JSON.stringify(c));cfg=c}
function refresh(){
 local=read(storage)||{};
 const data={...(local.db||{})};
 for(const r of server)if(!local.dirty?.includes(r.key)&&(!data[r.key]||r.rev>(local.rev?.[r.key]||0)))data[r.key]=r;
 rows={};
 for(const [k,o] of Object.entries(data)){
  if(!o||![o.s,o.v,o.j||[]].every(Array.isArray))continue;
  const ids=xs=>xs.filter(i=>Number.isInteger(i)&&i>0&&i<=51&&i!==33);
  const s=ids(o.s),v=ids(o.v),j=ids(o.j||[]);
  if(new Set([...s,...v,...j]).size!==s.length+v.length+j.length)continue;
  rows[k]={s,v,j};
 }
}
function useRemote(data){server=data;refresh()}
function choice(g,p,n){
 const row=rows[p+'-'+n],id=g.ordemId;
 if(!row)return {zone:'p'};
 const index=row.s.indexOf(id);
 if(index<0)return {zone:row.v.includes(id)?'v':row.j.includes(id)?'j':'p'};
 return {zone:'s',position:index+1,size:row.s.length,percent:100*(row.s.length-index)/row.s.length}
}
function community(g,n,variant){
 const bg=g.preferenciaComunidade;
 if(!bg||variant||g.ordemId===50&&n>3||g.ordemId===42&&n>4||g.ordemId===11&&n>2)return null;
 return bg.melhorCom.includes(n)?100:bg.recomendadoCom.includes(n)?70:35
}
function combine(base,c){return c===null?base:base+(c-base)*weight()/100}
function rate(g,p,n,base){
 const pref=choice(g,p,n),bgg=community(g,n,g.mode?.naoOficial);
 const score=combine(pref.zone==='s'?pref.percent:base,bgg);
 return {score,ordem:pref,comunidade:bgg,grupo:pref.zone==='s'?0:pref.zone==='j'?2:1}
}
function records(data,personal){
 const cases=data.perfis.flatMap(p=>Array.from({length:7},(_,i)=>p.id+'-'+(i+2)));
 const plays=Object.values(personal.r04?.partidas||{}).filter(p=>!p.removida);
 const count=Object.fromEntries(cases.map(k=>[k,0]));
 for(const a of plays){const k=a.perfil+'-'+a.pessoas;if(Object.hasOwn(count,k))count[k]++}
 const hand=Object.fromEntries(cases.map(k=>[k,Number.isSafeInteger(cfg.freq?.[k])&&cfg.freq[k]>0?Math.min(999,cfg.freq[k]):0]));
 const has=c=>Object.values(c).some(Boolean);
 const mode=cfg.mode==='manual'&&has(hand)?'manual':cfg.mode==='equal'?'equal':has(count)?'history':'equal';
 const freq=mode==='manual'?hand:mode==='history'?count:Object.fromEntries(cases.map(k=>[k,1]));
 return {mode,hand,freq,count,plays,total:Object.values(freq).reduce((a,b)=>a+b,0)}
}
// Each encounter is one opportunity. Unknown outcomes are left as an interval.
function general(data,personal,variants=true){
 const r=records(data,personal),modes=new Map(),all=[];
 for(const m of data.modalidades){
  if(m.jogavel===false)continue;
  const official=['oficial','oficial-app','oficial-expansao'].includes(m.origem);
  if(!variants&&!official)continue;
  for(const {pessoas:n} of m.configuracoes){
   const key=m.jogoId+'|'+n;
   if(root.MesaV5&&!modes.has(key)){
    const g=data.jogos.find(x=>x.id===m.jogoId);
    const opts=root.MesaV5.eligibleModes(data,g,n,variants,{},personal);
    if(opts.length)modes.set(key,opts.some(x=>!x.naoOficial))
   }else if(!root.MesaV5)modes.set(key,modes.get(key)||official)
  }
 }
 for(const g of data.jogos){
  let score=0,unrated=0,unplayed=0,can=0,recommended=0,avoid=0,top=0;const best=[];
  for(const [k,f] of Object.entries(r.freq)){
   const n=+k.slice(-1),p=k.slice(0,-2),mk=g.id+'|'+n;
   if(!f||!modes.has(mk))continue;
   can+=f;const q=choice(g,p,n);
   if(q.zone==='s'){
    const value=combine(q.percent,community(g,n,!modes.get(mk)));
    score+=f*value;recommended+=f;if(q.position<=3)top+=f;
    best.push({p,n,order:q.position,contribution:f*value})
   }else if(q.zone==='v')avoid+=f;
   else {unrated+=f;if(q.zone==='j')unplayed+=f}
  }
  const played=r.plays.filter(x=>x.jogoId===g.id).length,low=score/r.total,high=low+100*unrated/r.total;
  const solo=modes.has(g.id+'|1');
  const status=unrated&&(!recommended||unrated>can*.2)?'Avaliar':!can?'Fora da rotina':!unrated&&(!recommended||high<15)&&!top?'Revisar':top?'Top 3':recommended?'Recomendado':'Avaliar';
  all.push({g,low,high,can,unrated,unplayed,recommended,top,avoid,played,solo,status,best:best.sort((a,b)=>b.contribution-a.contribution)[0]})
 }
 return {...r,all:all.sort((a,b)=>b.low-a.low||b.top-a.top||b.recommended-a.recommended||a.g.nome.localeCompare(b.g.nome,'pt-BR'))}
}
refresh();
const api={storage,refresh,useRemote,choice,community,rate,settings,save,records,general,weight};
if(typeof module!=='undefined')module.exports=api;else root.MesaOrdem=api;
})(typeof window==='undefined'?globalThis:window);

