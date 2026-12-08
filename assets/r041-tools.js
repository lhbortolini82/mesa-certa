/* Ferramentas opcionais. Regras puras, sem acesso a armazenamento ou rede. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./r04-engine.js'):root.MesaR04);if(typeof module==='object'&&module.exports)module.exports=api;else root.MesaR041=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R){
  'use strict';
  const copy=x=>JSON.parse(JSON.stringify(x));
  function integer(value,min,max,label){const n=Number(value);if(value===''||value===null||!Number.isInteger(n)||n<min||n>max)throw Error(`${label}: informe um inteiro de ${min} a ${max}.`);return n;}
  function createSkull(data,names,config={preset:'familiar'}){
    if(!Array.isArray(names))throw Error('Informe os participantes.');
    names=names.map(x=>String(x).trim());const c=R.skullConfig(data,config,names.length);
    if(c.erros.length)throw Error(c.erros.join(' '));
    if(names.some(x=>!x||x.length>60)||new Set(names.map(R.normalize)).size!==names.length)throw Error('Use nomes distintos, de 1 a 60 caracteres.');
    return {nomes:names,config:c.config,rodadas:c.rodadas,cartas:c.cartas,lancamentos:{},historicoAlteracoes:[]};
  }
  function scoreSkullRound(data,session,number,input){
    const c=R.skullConfig(data,session.config,session.nomes.length);if(c.erros.length)throw Error(c.erros.join(' '));
    number=integer(number,1,c.rodadas.length,'Rodada');const cards=c.rodadas[number-1];
    if(!Array.isArray(input.jogadores)||input.jogadores.length!==session.nomes.length)throw Error('Registre todos os participantes.');
    const destroyed=integer(input.destruidas??0,0,Math.min(cards,Number(c.config.kraken)+Number(c.config.baleia)),'Vazas destruídas');
    const ghost=integer(input.fantasma??0,0,session.nomes.length===2?cards:0,'Vazas do Barba Cinzenta');
    const players=input.jogadores.map((p,i)=>{
      const aposta=integer(p.aposta,0,cards,'Aposta'),vazas=integer(p.vazas,0,cards,'Vazas realizadas');
      const bonus=integer(p.bonus??0,0,c.config.bonus?1000:0,'Bônus comum');if(bonus%10)throw Error('Informe o bônus comum antes de aplicar o sistema, em múltiplos de 10.');
      const alianca=integer(p.alianca??0,0,c.config.saque?40:0,'Aliança de Saque');if(alianca%20)throw Error('Aliança de Saque é 0, 20 ou 40.');
      const apostaPatife=integer(p.apostaPatife??0,0,c.config.poderes?20:0,'Aposta do poder do Patife');if(apostaPatife%10)throw Error('O poder do Patife usa 0, 10 ou 20.');
      const sistema=c.config.sistema==='canhao'?p.sistema||'canhao':c.config.sistema;
      if(c.config.sistema==='canhao'&&!['canhao','patife'].includes(sistema))throw Error('Escolha canhão ou metralha para cada participante.');
      return {nome:session.nomes[i],aposta,vazas,bonusInformado:bonus,aliancaInformada:alianca,apostaPatife,sistema,...R.skullScore({sistema,cartas:cards,aposta,vazas,bonus,alianca,apostaPatife})};
    });
    if(players.reduce((sum,p)=>sum+p.vazas,0)+ghost+destroyed!==cards)throw Error(`A soma das vazas realizadas, do fantasma e destruídas deve ser ${cards}. A soma das apostas é livre.`);
    return {numero:number,cartas:cards,jogadores:players,destruidas:destroyed,fantasma:ghost};
  }
  function saveSkullRound(data,session,number,input){
    const next=copy(session),result=scoreSkullRound(data,next,number,input);
    for(let n=1;n<number;n++)if(!next.lancamentos[n])throw Error('Registre as rodadas anteriores primeiro.');
    if(next.lancamentos[number])next.historicoAlteracoes.push({rodada:Number(number),anterior:next.lancamentos[number]});
    next.lancamentos[number]=result;return next;
  }
  function skullTotals(session){const rows=Object.values(session.lancamentos||{});const totals=session.nomes.map((nome,i)=>({nome,pontos:rows.reduce((sum,r)=>sum+r.jogadores[i].total,0)}));return {totais:totals,concluido:rows.length===session.rodadas.length,lideres:totals.filter(x=>x.pontos===Math.max(...totals.map(x=>x.pontos))).map(x=>x.nome)};}
  function rivalsConfig(data,people,villain){
    const mode=data.modalidades.find(m=>m.id==='mu-aliancas-rivais'),config=mode.configuracoes.find(c=>c.pessoas===Number(people)),v=mode.viloes.find(v=>v.id===villain);
    if(!config||!v||!['compativel','ajustes'].includes(v.estado))throw Error('Configuração ou vilão não homologado para este painel.');
    const game=data.jogos.find(g=>g.id==='marvel-united'),have=new Set([game.id,...game.caixas.filter(c=>c.adquirido).map(c=>c.id),...data.recursos.filter(r=>r.disponivel).map(r=>r.id)]);
    if(!game.adquirido||mode.requer.some(id=>!have.has(id)))throw Error('Conteúdo necessário não adquirido ou kit ausente.');
    return {mode,config,v};
  }
  function createRivals(data,{pessoas,vilao,vida,iniciativa='azul',acelerado=false}){
    const {config}=rivalsConfig(data,pessoas,vilao);integer(vida,1,999,'Vida do vilão na escala de quatro heróis');
    if(!['azul','vermelha'].includes(iniciativa))throw Error('Iniciativa inválida.');
    return {pessoas:Number(pessoas),vilao,vidaInicial:Number(vida),iniciativaInicial:iniciativa,acelerado:!!acelerado,heroisPorEquipe:config.equipes[0],eventos:[],historicoAlteracoes:[]};
  }
  const opposite=t=>t==='azul'?'vermelha':'azul';
  function rivalsState(data,session){
    const cfg=rivalsConfig(data,session.pessoas,session.vilao).config;integer(session.vidaInicial,1,999,'Vida inicial');if(session.heroisPorEquipe!==cfg.equipes[0])throw Error('Quantidade de heróis incompatível.');
    if(!['azul','vermelha'].includes(session.iniciativaInicial)||!Array.isArray(session.eventos))throw Error('Registro de iniciativa ou histórico inválido.');
    const spec=data.ferramentasR041.rivais;
    const state={missoes:{azul:{civis:0,bandidos:0,ameacas:0},vermelha:{civis:0,bandidos:0,ameacas:0}},dano:{azul:0,vermelha:0},turnos:{azul:0,vermelha:0},acoes:{azul:0,vermelha:0},iniciativa:session.iniciativaInicial,planos:0,vida:Number(session.vidaInicial),resultado:null,ultimoGolpe:null,overkill:0,encerrada:false};
    state.ritmo=0;state.recuperada=0;
    const missions=t=>Object.entries(spec.metas).filter(([k,max])=>state.missoes[t][k]===max).length;
    const baseLimit=()=>{const pressure=missions('azul')+missions('vermelha')>0;return (session.acelerado?spec.acelerado:spec.normal)[pressure?1:0];};
    // O efeito altera uma carta heroica; a execução ainda espera a igualdade do kit.
    const threshold=()=>Math.max(1,2*baseLimit()+state.ritmo);
    const limit=()=>Math.ceil(threshold()/2);
    const nextTeam=()=>state.turnos.azul===state.turnos.vermelha?state.iniciativa:state.turnos.azul<state.turnos.vermelha?'azul':'vermelha';
    for(const e of session.eventos||[]){
      if(state.encerrada)throw Error('Encerramento confirmado. Desfaça a confirmação explicitamente antes de corrigir.');
      if(state.resultado&&e.tipo!=='encerrar'&&!(e.tipo==='dano'&&e.equipe===state.ultimoGolpe))throw Error('Turno final: registre somente o dano restante da equipe do último golpe ou confirme o encerramento.');
      if(['missao','dano','heroi'].includes(e.tipo)&&!['azul','vermelha'].includes(e.equipe))throw Error('Equipe inválida.');
      if(e.tipo==='missao'){
        if(!Object.hasOwn(spec.metas,e.missao))throw Error('Missão inválida.');state.missoes[e.equipe][e.missao]=integer(e.valor,0,spec.metas[e.missao],'Progresso da missão');
      }else if(e.tipo==='dano'){
        if(missions(e.equipe)<2)throw Error('A equipe precisa concluir duas missões antes de atacar o vilão.');
        const damage=integer(e.quantidade,1,999,'Dano ao vilão');state.dano[e.equipe]+=damage;state.overkill+=Math.max(0,damage-state.vida);state.vida=Math.max(0,state.vida-damage);
        if(state.vida===0){state.ultimoGolpe=e.equipe;state.resultado=state.dano.azul===state.dano.vermelha?e.equipe:state.dano.azul>state.dano.vermelha?'azul':'vermelha';}
      }else if(e.tipo==='ritmo'){
        if(!state.planos)throw Error('O vilão deve abrir a partida antes dos efeitos de ritmo.');
        if(!['acelerar','atrasar'].includes(e.efeito))throw Error('Efeito de ritmo inválido.');
        const delta=e.efeito==='acelerar'?-1:1;
        if(state.ritmo===delta)throw Error('Já existe esse marcador. Empilhamento não é automatizado; confira a carta e o guia.');
        state.ritmo+=delta;
      }else if(e.tipo==='recuperar'){
        if(e.confirmado!==true||typeof e.motivo!=='string'||!e.motivo.trim()||e.motivo.length>200)throw Error('Confirme o efeito físico e informe a carta ou motivo da recuperação.');
        const amount=integer(e.quantidade,1,999,'Vida recuperada');
        if(state.vida+amount>Number(session.vidaInicial))throw Error('Este painel suporta recuperação somente até a vida inicial. Efeitos que ultrapassem esse limite exigem conferência manual.');
        state.vida+=amount;state.recuperada+=amount;
      }else if(e.tipo==='vilao'){
        if(state.turnos.azul!==state.turnos.vermelha)throw Error('Iguale os turnos das equipes antes do Grande Plano, inclusive no turno extra.');
        if(state.planos&&state.turnos.azul<limit()&&!e.extra)throw Error('Faltam turnos heroicos; turno extra exige um efeito do jogo.');
        state.iniciativa=opposite(state.iniciativa);state.turnos={azul:0,vermelha:0};state.planos++;state.ritmo=0;
      }else if(e.tipo==='heroi'){
        if(!state.planos)throw Error('O vilão abre a partida.');
        if(state.turnos.azul===state.turnos.vermelha&&state.turnos.azul>=limit())throw Error('É a vez do vilão.');
        if(e.equipe!==nextTeam())throw Error('Alterne as equipes respeitando a iniciativa.');
        state.turnos[e.equipe]++;state.acoes[e.equipe]++;
      }else if(e.tipo==='encerrar'){
        if(!state.resultado)throw Error('Não há resultado para confirmar.');state.encerrada=true;
      }else if(e.tipo==='derrota'){state.resultado='vilao';state.ultimoGolpe=null;}
      else throw Error('Lançamento desconhecido.');
    }
    state.completas={azul:missions('azul'),vermelha:missions('vermelha')};state.limite=limit();state.limiteBase=baseLimit();state.limiarCartas=threshold();state.pressao=missions('azul')+missions('vermelha')>0;
    state.fase=state.encerrada?'encerrada':state.resultado?(state.ultimoGolpe?'turno-final':'confirmar-derrota'):'em-jogo';
    state.vez=state.resultado?'fim':!state.planos||state.turnos.azul===state.turnos.vermelha&&state.turnos.azul>=limit()?'vilao':nextTeam();
    state.proximoHeroi={azul:state.acoes.azul%session.heroisPorEquipe+1,vermelha:state.acoes.vermelha%session.heroisPorEquipe+1};
    return state;
  }
  function applyRivals(data,session,event){const next=copy(session);next.eventos.push(copy(event));rivalsState(data,next);return next;}
  function undoRivals(session){const next=copy(session),event=next.eventos.pop();if(event)next.historicoAlteracoes.push(event);return next;}
  function shuffle(list,random=Math.random){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function drawMarvel(data,settings,random=Math.random){
    if(settings.excluidos!==undefined&&!Array.isArray(settings.excluidos))throw Error('Exclusões devem ser uma lista de heróis.');
    const spec=data.ferramentasR041.marvel,mode=data.modalidades.find(m=>m.id===settings.modalidadeId),game=data.jogos.find(g=>g.id==='marvel-united');
    const config=mode?.configuracoes.find(c=>c.pessoas===Number(settings.pessoas));
    if(!mode||mode.jogoId!==game.id||!spec.modalidadesSeguras.includes(mode.id)||!config||!game.adquirido)throw Error('Este modo ainda não está habilitado no sorteador seguro.');
    if(mode.origem!=='oficial'&&mode.origem!=='oficial-expansao'&&!settings.variantes)throw Error('Habilite variantes para sortear esta modalidade.');
    const owned=new Set(game.caixas.filter(c=>c.adquirido).map(c=>c.id));if(mode.requer.some(id=>!owned.has(id)&&!data.recursos.some(r=>r.id===id&&r.disponivel)))throw Error('Caixa ou recurso necessário indisponível.');
    const teamOnly=mode.id.includes('clash')||mode.id.includes('registration');
    let villains=teamOnly?[]:spec.viloes.filter(v=>owned.has(v.caixa));
    if(mode.id==='mu-aliancas-rivais')villains=villains.filter(v=>mode.viloes.some(x=>x.id===v.id&&['compativel','ajustes'].includes(x.estado)));
    if(settings.vilaoId)villains=villains.filter(v=>v.id===settings.vilaoId);
    if(!teamOnly&&!villains.length)throw Error('Nenhum vilão compatível nesta seleção.');
    const villain=villains.length?shuffle(villains,random)[0]:null;
    let available=spec.herois.filter(h=>owned.has(h.caixa)&&h.identidade!==villain?.identidade&&!settings.excluidos?.includes(h.id));
    const sizes=config.equipes||[config.herois],teams=[];
    for(const size of sizes){const team=[];for(const hero of shuffle(available,random)){if(team.length>=size)break;if(team.some(h=>h.identidade===hero.identidade))continue;team.push(hero);}if(team.length!==size)throw Error('Heróis elegíveis insuficientes. Reveja as exclusões.');teams.push(team);available=available.filter(h=>!team.some(t=>t.id===h.id));}
    const seats=[],humans=Number(settings.pessoas)-(config.vilao==='humano'?1:0),seatCounts=teams.length===2?[Math.floor(humans/2),Math.ceil(humans/2)]:[humans];
    teams.forEach((team,i)=>{const group=Array.from({length:seatCounts[i]},()=>({pessoa:seats.length+1,papel:teams.length>1?(i===0?'Azul':'Vermelha'):humans===1?'Solo':'Herói',herois:[]}));team.forEach((h,j)=>group[j%group.length].herois.push(h.nome));group.forEach(x=>{x.pessoa=seats.length+1;seats.push(x);});});
    if(config.vilao==='humano')seats.push({pessoa:Number(settings.pessoas),papel:'Supervilão',herois:[]});
    const names=settings.nomes?.length?settings.nomes.map(x=>String(x).trim()):Array.from({length:Number(settings.pessoas)},(_,i)=>'Pessoa '+(i+1));
    if(names.length!==Number(settings.pessoas)||names.some(x=>!x||x.length>60)||new Set(names.map(R.normalize)).size!==names.length)throw Error('Informe um nome distinto para cada pessoa, ou deixe todos vazios.');
    const assigned=shuffle(names,random);seats.forEach((seat,i)=>seat.nome=assigned[i]);
    return {modalidadeId:mode.id,pessoas:Number(settings.pessoas),configuracao:config,vilao:villain,equipes:teams,lugares:seats,nota:'Distribuição de componentes documentados; confira efeitos específicos das cartas no guia. Não é validação de equilíbrio ou de combinações carta a carta.'};
  }
  return {integer,createSkull,scoreSkullRound,saveSkullRound,skullTotals,rivalsConfig,createRivals,rivalsState,applyRivals,undoRivals,shuffle,drawMarvel};
});
