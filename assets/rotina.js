(()=>{
'use strict';
const A=window.MesaCerta,E=window.MesaOrdem,D=()=>A.data,s=A.state,$=i=>document.getElementById(i),esc=A.esc;
const title=k=>D().perfis.find(x=>x.id===k)?.nome||k;
const frame=$('r6frame'),editor=$('orderView'),report=$('reportView');
const priv=document.documentElement.hasAttribute('data-owner-app');
const label={history:'Partidas registradas',manual:'Sua frequência estimada',equal:'Simulação com pesos iguais'};
const nfmt=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:1});
const button=(action,caption,extra='')=>'<button type="button" class="r6btn" data-r6="'+action+'" '+extra+'>'+caption+'</button>';
function table(){
 $('r6bar').textContent=priv?'Quadro privado • sua conta':'Quadro local • neste navegador';
 const box=$('orderInfo');box.hidden=s.pessoas<2;if(box.hidden)return;
 const q=D().jogos.map(g=>[g,E.choice(g,s.perfil,s.pessoas)]);
 const count=z=>q.filter(t=>t[1].zone===z).length;
 const games=q.filter(t=>t[1].zone==='j'&&MesaV5.eligibleModes(D(),t[0],s.pessoas,s.variantes,s.filters,A.personal).length);
 box.innerHTML='<div class="r6line"><strong>'+count('s')+(count('s')===1?' recomendado':' recomendados')+'</strong><span>'+count('v')+' fora • '+count('j')+' sem jogar</span>'+button('sort','Editar esta mesa')+'</div>'+
 (games.length?'<details><summary>Para experimentar • '+games.length+'</summary><div class="r6line">'+games.map(([g])=>button('game',esc(g.nome),'data-game-r6="'+g.id+'"')).join('')+'</div></details>':'')
}
function game(g,all){
 const top=all.filter(x=>x.eligible&&x.user.zone==='s').sort((a,b)=>b.desirability-a.desirability||a.rank-b.rank);
 const hints=top.length?top:all.filter(x=>x.eligible).sort((a,b)=>b.desirability-a.desirability);
 const bg=g.preferenciaComunidade;
 const groups=new Set();let examples=[];
 for(const a of hints){if(groups.has(a.perfil))continue;groups.add(a.perfil);examples.push(button('jump',esc(a.profile.nome)+' · '+a.pessoas+' pessoas • '+a.rank+'º','data-key="'+a.perfil+'-'+a.pessoas+'"'));if(examples.length===3)break}
 $('orderGame').innerHTML='<div class="r6context"><strong>'+(top.length?'Melhores mesas que você recomendou':'Mesas sugeridas para conhecer')+'</strong><div class="r6line">'+(examples.join('')||'Nenhuma sugestão com as opções atuais.')+'</div>'+
 (bg?'<p><a href="'+esc(bg.fonte)+'" rel="noopener" target="_blank">BoardGameGeek</a> • Melhor com <b>'+bg.melhorCom.join(' ou ')+'</b> • Recomendado com '+bg.recomendadoCom.join(', ')+'. '+esc(bg.escopo)+'.</p>':'<p>Sem preferência de quantidade confirmada para esta edição. O ajuste da comunidade fica neutro.</p>')+
 '<p>Mesas recomendadas por você • '+top.length+'. A matriz abaixo mostra as posições por perfil e quantidade.</p>'+button('sort','Abrir minha ordem')+'</div>';
}
function openEditor(k){
 if(report.open)report.close();
 if(!k)k=s.pessoas>=2?s.perfil+'-'+s.pessoas:'geral';
 if(!frame.srcdoc){
  frame.srcdoc=window.MesaQuadro.replace('<html lang="pt-BR">','<html lang="pt-BR" data-mesa="'+esc(k)+'">');
 }else if(frame.contentWindow?.mesaIr)frame.contentWindow.mesaIr(k);
 editor.showModal()
}
function finish(){E.refresh();A.render()}
editor.addEventListener('close',finish);
window.addEventListener('storage',e=>{if(e.key===E.storage&&!editor.open){finish();if(report.open)showReport()}});
let filter='all',snapshot;
function showReport(config=false){
 const r=snapshot=E.general(D(),A.personal,s.variantes),o=E.settings();
 const reviewed=r.all.filter(x=>!x.unrated&&x.can).length;
 const options=[['history','Partidas registradas'],['manual','Preencher frequências'],['equal','Pesos iguais']];
 const keys=Object.keys(r.freq);
 const matrix=D().perfis.map(p=>'<div class="r6freqrow"><b>'+esc(p.nome)+'</b>'+[2,3,4,5,6,7,8].map(n=>{
  const k=p.id+'-'+n;return '<input data-freq="'+k+'" type="number" inputmode="numeric" min="0" max="999" step="1" aria-label="'+esc(p.nome)+' com '+n+'" value="'+(r.hand[k]||'')+'" placeholder="0">'
 }).join('')+'</div>').join('');
 const status=r.mode==='equal'?'Cada uma das 35 combinações pesa o mesmo. Preencha sua rotina para refletir os grupos que mais se reúnem.':r.mode==='history'?'Cada partida de grupo registrada no app vale uma ocorrência.':'O peso de cada mesa é proporcional ao total informado por você.';
 const num=keys.filter(k=>r.freq[k]).length;
 $('reportBody').innerHTML='<section class="r6summary"><div class="r6meta">'+label[r.mode]+'</div><h2>O que mais combina com sua rotina?</h2><p>'+status+'</p><p><b>'+num+' mesas com peso</b> • '+reviewed+' jogos avaliados em todas as mesas compatíveis com peso • Variantes '+(s.variantes?'ligadas':'desligadas')+'</p></section>'+
 '<details id="r6settings" '+(config?'open':'')+'><summary>Configurar frequência e peso da comunidade</summary>'+
 '<form id="r6form"><label>Origem das frequências<select id="r6mode">'+options.map(([id,n])=>'<option '+(id===r.mode?'selected':'')+' value="'+id+'">'+n+'</option>').join('')+'</select></label>'+
 '<p>Para preencher manualmente, informe quantas vezes cada perfil se reúne com cada número de pessoas no mesmo período. Por exemplo, em 10 encontros. Deixe em branco as mesas que não acontecem.</p>'+
 '<div class="r6freq"><div class="r6freqrow"><b>Jogadores</b>'+[2,3,4,5,6,7,8].map(n=>'<b>'+n+'</b>').join('')+'</div>'+matrix+'</div>'+
 '<label>Comunidade <output id="r6w">'+o.community+'%</output><input id="r6weight" type="range" value="'+o.community+'" min="0" max="25" step="5"></label>'+
 '<p>Use 0% para manter a ordem exata que você definiu em cada mesa. Estes ajustes ficam neste navegador.</p><button class="r6btn bright">Salvar e calcular</button> <span role="status" id="r6warn"></span></form></details>'+
 '<details><summary>Como interpretar o resultado</summary><p>Cada mesa tem sua própria escala. O 1º recebe 100. Em 10 recomendados, o 2º recebe 90 e o 10º recebe 10. A comunidade entra com '+o.community+'% do cálculo quando há indicação para o jogo. O ajuste usa 100 para a quantidade preferida, 70 para outra indicada e 35 fora dessa faixa. São pesos do app, sem relação com a porcentagem de votos. Variantes e dados ausentes ficam neutros.</p>'+
 '<p>O índice geral soma esses pontos conforme a frequência de cada encontro e divide pelo total de encontros. Mesas incompatíveis ou recusadas representam zero oportunidades. “Não joguei” e pendências deixam um intervalo em aberto. A lista é ordenada pelo mínimo confirmado. Sua lista manual Geral permanece separada.</p>'+
 '<p>“Revisar” só aparece com avaliação completa nas mesas compatíveis e sem indicação positiva, ou abaixo de 15 pontos sem nenhum top 3. “Fora da rotina” significa que a quantidade não é compatível. Confira o uso solo e as partidas registradas antes de decidir o que manter. O índice estima encaixe, sem prever o número de partidas.</p></details>'+
 '<div id="r6tabs" class="r6line">'+[['all','Coleção'],['top','Top 3'],['review','Revisar'],['pending','A avaliar']].map(([id,n])=>button('filter',n,'data-opt="'+id+'"')).join('')+'</div><div id="r6rows"></div>';
 $('r6form').oninput=e=>{
  if(e.target.hasAttribute('data-freq'))$('r6mode').value='manual';
  $('r6w').textContent=$('r6weight').value+'%'
 };
 $('r6form').onsubmit=e=>{
  e.preventDefault();
  const freq=Object.fromEntries(Array.from($('r6form').querySelectorAll('[data-freq]'),el=>[el.dataset.freq,Number(el.value)]));
  const mode=$('r6mode').value;
  if(mode==='manual'&&!Object.values(freq).some(Boolean)){$('r6warn').textContent='Preencha ao menos uma mesa.';return}
  if(mode==='history'&&!Object.values(r.count).some(Boolean)){$('r6warn').textContent='Ainda não há partidas de grupo. Use as frequências manuais.';return}
  try{E.save({mode,freq,community:Number($('r6weight').value)})}catch{$('r6warn').textContent='O navegador bloqueou o salvamento.';return}
  A.render();filter='all';showReport()
 };
 renderRows();if(!report.open)report.showModal();$('reportBody').scrollTop=0;
}
function renderRows(){
 const r=snapshot;
 document.querySelectorAll('#r6tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.opt===filter)));
 $('r6rows').innerHTML=r.all.map((x,i)=>{
  if(filter==='top'&&!x.top||filter==='review'&&!['Revisar','Fora da rotina'].includes(x.status)||filter==='pending'&&!x.unrated)return '';
  const best=x.best?esc(title(x.best.p))+' com '+x.best.n+' • sua '+x.best.order+'ª escolha':!x.can?'Nenhuma mesa compatível com peso':x.unrated?'Classificação em aberto':'Fora das suas sugestões';
  const t=x.unrated?' • Avaliação incompleta':'';
  const val=x.unrated&&!x.avoid&&!x.recommended?'Pendente':!x.can?'Sem mesa':nfmt(x.low)+(x.unrated?'–'+nfmt(x.high):'');
  return '<button type="button" class="r6row" data-r6="game" data-game-r6="'+x.g.id+'"><b class="r6num">'+(x.recommended?i+1:'·')+'</b><span><b>'+esc(x.g.nome)+'</b><small>'+best+t+'</small><small>'+x.played+' partidas registradas'+(x.solo?' • Tem solo':'')+(x.unplayed?' • Ainda por jogar':'')+'</small></span><span class="r6value"><b>'+val+'</b><small>'+x.status+'</small></span></button>'
 }).join('')||'<p>Nenhum jogo nessa categoria com os dados atuais.</p>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-r6]');if(!b)return;
 const op=b.dataset.r6;
 if(op==='sort')openEditor();
 if(op==='report'){filter='all';showReport()}
 if(op==='back')editor.close();
 if(op==='backReport')report.close();
 if(op==='filter'){filter=b.dataset.opt;renderRows()}
 if(op==='game'){if(report.open)report.close();A.openGame(b.dataset.gameR6)}
 if(op==='jump'){s.perfil=b.dataset.key.slice(0,-2);s.pessoas=Number(b.dataset.key.slice(-1));s.filters={tags:[]};s.mode='mesa';A.render();A.showMode('mesa',true)}
});
window.MesaR06={game,table};
if(!priv){
  const hint=document.createElement('details');
  hint.className='r6context';hint.innerHTML='<summary>Trazer meu quadro privado</summary><p>No quadro privado, abra Arquivo e exporte o JSON para o Mesa Certa. Aqui, abra Minha ordem, toque em Arquivo e escolha Importar preferências. O ranking muda assim que fechar o quadro. As edições desta cópia ficam neste navegador.</p>';
  document.querySelector('.orderBar').after(hint)
}
table();if(s.mode==='jogo')A.renderGameView();
if(priv)fetch('/api/ordens',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(o=>{E.useRemote(o.mesas);A.render();if(report.open)showReport()}).catch(()=>{$('r6bar').textContent='Cópia local • abra Minha ordem para sincronizar'});
})();

