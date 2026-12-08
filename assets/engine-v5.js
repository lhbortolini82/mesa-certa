/* Mesa Certa V5 — extensão do motor V4, sem dependências. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./r04-engine.js'):root.MesaR04);if(typeof module==='object'&&module.exports)module.exports=api;else root.MesaV5=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';
 const official=new Set(['oficial','oficial-app','oficial-expansao']);
 const cleanObject=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const rating=x=>Number.isInteger(Number(x))&&Number(x)>=1&&Number(x)<=5?Number(x):null;
 function migrate(raw){const p=cleanObject(raw);return {...p,schema:5,avaliacoes:cleanObject(p.avaliacoes),gerais:cleanObject(p.gerais),modalidades:cleanObject(p.modalidades),r04:R.migrate(p.r04)};}
 function notes(game,personal){return {...(game.minhasNotas||{}),...cleanObject(personal?.gerais?.[game.id]?.notas)};}
 function hasNotes(game,personal){return Object.values(notes(game,personal)).some(x=>rating(x));}
 function contents(data,game){return new Set([game.id,...(game.expansoes||[]).filter(x=>x.adquirido).map(x=>x.id),...(game.caixas||[]).filter(x=>x.adquirido).map(x=>x.id),...(data.recursos||[]).filter(x=>x.disponivel).map(x=>x.id)]);}
 function eligibleModes(data,game,people,variants,filters={},personal={}){
  if(!game.adquirido)return [];
  const have=contents(data,game),tags=filters.tags||[];
  return (data.modalidades||[]).filter(m=>m.jogoId===game.id).flatMap(m=>{
   if(m.jogavel===false||(!variants&&!official.has(m.origem)))return [];
   if(filters.modeId&&m.id!==filters.modeId)return [];
   if(filters.origem==='oficial'&&!official.has(m.origem))return [];
   if(filters.origem==='autoral'&&!['autoral','prototipo','comunitario','multimaos','criador'].includes(m.origem))return [];
   if(filters.origem&& !['oficial','autoral'].includes(filters.origem)&&m.origem!==filters.origem)return [];
   if(filters.tipo&&!m.tipos.includes(filters.tipo))return [];
   if(tags.some(t=>!m.tags.includes(t)))return [];
   if(filters.app==='nao'&&m.app||filters.app==='sim'&&!m.app)return [];
   if(filters.campanha&&!m.campanhaId)return [];
   if(filters.curta&&(!m.campanhaId||data.campanhas.find(c=>c.id===m.campanhaId)?.capitulos>3))return [];
   if((m.requer||[]).some(x=>!have.has(x)))return [];
   if(!R.matches(data,game,m,people,filters,personal))return [];
   if(filters.vilao&&m.viloes){const v=m.viloes.find(v=>v.id===filters.vilao);if(!v||v.estado==='incompativel'||v.estado==='pendente'&&!(variants&&filters.pendentes))return [];}
   const configs=m.configuracoes.filter(c=>c.pessoas===people&&(!filters.formato||c.formato===filters.formato)&&(!filters.herois||c.herois===Number(filters.herois))&&!(m.id==='mu-aliancas-rivais'&&filters.tipo==='um-contra-todos'&&c.vilao!=='humano')&&(c.requer||[]).every(x=>have.has(x)));
   return configs.map(config=>({...m,config,ajusteEditorial:config.ajusteEditorial||m.ajusteEditorial,naoOficial:!official.has(m.origem)}));
  });
 }
 function chooseMode(modes,profile,personal,data){
  const score=m=>{const editorial=70+(m.ajusteEditorial?.[profile]||0),local=data?modePersonal(personal,m.id,data.modeloNotas.pesosPorPerfil[profile],data.modeloNotas.alvosDeIntensidade,profile):null,w=(personal?.peso||0)/100;return local===null?editorial:editorial*(1-w)+local*w;};
  return modes.slice().sort((a,b)=>score(b)-score(a)||Number(a.naoOficial)-Number(b.naoOficial)||a.id.localeCompare(b.id,'pt-BR'))[0];
 }
 function soloScore(data,m){const weights=data.modeloSolo.pesos,values=m.editorialSolo||{};let sum=0,w=0;for(const [k,v] of Object.entries(weights))if(Number.isFinite(values[k])){sum+=values[k]/5*100*v;w+=v;}return w?sum/w:0;}
 function modePersonal(personal,id,weights,targets={},profile){const e=personal?.modalidades?.[id];let sum=0,w=0;for(const [k,v] of Object.entries(weights||{})){const n=rating(e?.notas?.[k]);if(n){const target=targets[k]?.[profile],value=target===null||target===undefined?(n-1)*25:Math.max(0,100-38*Math.abs(n-target));sum+=value*v;w+=v;}}return w?sum/w:null;}
 function rankSolo(data,personal,variants,filters={}){
  const weight=Number(personal.peso)/100;
  return data.jogos.flatMap(g=>{
   const modes=eligibleModes(data,g,1,variants,filters,personal).map(m=>{const editorial=soloScore(data,m),local=modePersonal(personal,m.id,data.modeloSolo.pesos);return {...m,score:local===null?editorial:editorial*(1-weight)+local*weight,editorialSoloIndex:editorial,personalSoloIndex:local};}).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
   if(!modes.length)return [];const best=modes[0];return [{...g,mode:best,score:best.score,editorialIndex:best.editorialSoloIndex,fitBase:best.personalSoloIndex,personalIndex:best.personalSoloIndex,my:{has:false},selectionStatus:best.naoOficial?'VAR. comunidade':'BOA',eligibleModes:modes,editorialPosition:0}];
  }).sort((a,b)=>b.score-a.score||a.nome.localeCompare(b.nome,'pt-BR'));
 }
 function validateNotes(raw,fields){const out={};for(const field of fields){const val=rating(raw?.[field]);if(val!==null)out[field]=val;}return out;}
 function mergeEntry(old,incoming){if(JSON.stringify(old)===JSON.stringify(incoming))return old;const merged={...cleanObject(old),...cleanObject(incoming)};if(old){const hist=[];const add=h=>{if(!hist.some(x=>JSON.stringify(x)===JSON.stringify(h)))hist.push(h);};for(const h of [...(Array.isArray(old.historico)?old.historico:[]),...(Array.isArray(incoming.historico)?incoming.historico:[])])add(h);const prior={...old};delete prior.historico;const next={...incoming};delete next.historico;if(JSON.stringify(prior)!==JSON.stringify(next))add(prior);if(hist.length)merged.historico=hist;}return merged;}
 function importBackup(current,backup,data){
  if(backup?.aplicativo!=='Mesa Certa'||![1,2].includes(backup.formato)||!Array.isArray(backup.avaliacoes))throw new Error('Formato de backup inválido.');
  const next=migrate(JSON.parse(JSON.stringify(current))),known=new Set(data.jogos.map(g=>g.id)),profiles=new Set(data.perfis.map(p=>p.id));let count=0,skipped=0;
  for(const a of backup.avaliacoes){const id=String(a?.jogoId||''),profile=String(a?.perfil||''),scope=String(a?.jogadores||''),key=[id,profile,scope].join('|');
   if(!known.has(id)||!profiles.has(profile)||!['geral','1','2','3','4','5','6','7','8'].includes(scope)){next.naoReconhecidas??=[];if(!next.naoReconhecidas.some(x=>JSON.stringify(x)===JSON.stringify(a)))next.naoReconhecidas.push(a);skipped++;continue;}
   const notas=validateNotes(a.notas,['diversao','facilidade','interacao','ritmo','encaixe']),observacao=String(a.observacao||'').slice(0,1500);
   if(!Object.keys(notas).length&&!observacao){skipped++;continue;}
   const {jogoId,jogo,perfil,jogadores,...rest}=a;next.avaliacoes[key]=mergeEntry(next.avaliacoes[key],{...rest,notas,observacao});count++;
  }
  for(const field of ['gerais','modalidades'])for(const [id,e] of Object.entries(cleanObject(backup[field]))){
   if(id==='__proto__'||id==='constructor'||id==='prototype'||!e||typeof e!=='object')continue;
   const fields=field==='gerais'?Object.keys(data.modeloNotas.criterios):[...Object.keys(data.modeloSolo.pesos),...Object.keys(data.modeloNotas.criterios)];
   next[field][id]=mergeEntry(next[field][id],{...e,notas:validateNotes(e.notas,fields),observacao:String(e.observacao||'').slice(0,3000)});count++;
  }
  // Campos futuros e históricos são preservados como dados inertes, nunca executados.
  for(const [key,value] of Object.entries(cleanObject(backup.extensoes)))if(!['__proto__','constructor','prototype','peso','schema','avaliacoes','gerais','modalidades'].includes(key)){
   if(key==='r04'){next.r04=R.merge(next.r04,value);continue;}
   if(!Object.hasOwn(next,key))next[key]=value;
   else if(JSON.stringify(next[key])!==JSON.stringify(value)){next.extensoesConflitantes??=[];const item={campo:key,valorImportado:value};if(!next.extensoesConflitantes.some(x=>JSON.stringify(x)===JSON.stringify(item)))next.extensoesConflitantes.push(item);}
  }
  if(Number.isFinite(Number(backup.pesoDasNotas)))next.peso=Math.max(0,Math.min(80,Math.round(Number(backup.pesoDasNotas)/10)*10));
  return {personal:next,count,skipped};
 }
 return {official,migrate,notes,hasNotes,contents,eligibleModes,chooseMode,rankSolo,soloScore,modePersonal,validateNotes,mergeEntry,importBackup};
});
