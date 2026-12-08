/* R04: tempo, organização e registros; a ordenação continua em MesaCerta.rankAll. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MesaR04=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  const safeKey=k=>!['__proto__','prototype','constructor'].includes(k);
  const clone=x=>JSON.parse(JSON.stringify(x));
  const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
  const stamp=x=>String(x?.atualizadoEm||x?.iniciadaEm||'');
  const bounded=x=>Math.max(0,Math.min(100,x));
  function editorialIndex(data,profile,people,points){
    const anchors=data.modeloAdequacaoEditorial?.contextos?.[profile]?.[people];
    if(!anchors?.length)throw Error('Calibração editorial ausente para esta mesa.');
    const list=anchors[0].pontos>0?[{pontos:0,indice:0},...anchors]:anchors;
    if(points<=list[0].pontos)return bounded(list[0].indice);
    for(let i=1;i<list.length;i++)if(points<=list[i].pontos){const a=list[i-1],b=list[i];return bounded(a.indice+(b.indice-a.indice)*(points-a.pontos)/(b.pontos-a.pontos));}
    return bounded(list.at(-1).indice);
  }
  function family(data){const f=data.skullKingFamiliar;if(!f)throw Error('Configuração familiar ausente.');return f;}
  function syncFamily(data){const f=family(data),g=data.jogos.find(g=>g.id==='skull-king'),m=data.modalidades.find(m=>m.id==='skull-familiar');
    const total=Object.values(f.composicao).reduce((a,b)=>a+b,0);if(total!==f.cartas||f.bonus||Object.values(f.modulos).some(Boolean))throw Error('Composição ou módulos familiares inconsistentes.');
    data.regrasDaCasa.regras[0]={regra:`Rodadas com ${f.pessoasMin}–7 pessoas`,padrao:f.rodadas.join(', ')+' cartas',nota:'Cinco rodadas; recolher e embaralhar TODAS as cartas a cada rodada.'};
    data.regrasDaCasa.regras[1]={regra:'Rodadas com 8 pessoas',padrao:f.rodadasOito.join(', ')+' cartas',nota:`O baralho simplificado de ${f.cartas} cartas não comporta 8 × 9.`};
    data.skullKingR04.formatos.familia.cartas=f.rodadas.slice();
    m.configuracoes=Array.from({length:f.pessoasMax-f.pessoasMin+1},(_,i)=>({...(m.configuracoes.find(c=>c.pessoas===i+f.pessoasMin)||{}),pessoas:i+f.pessoasMin}));
    const c=f.composicao;g.consultaRapida.preparacao=`Para ${f.pessoasMin}–${f.pessoasMax} pessoas, use ${f.cartas} cartas: ${c.numeradas} numeradas, ${c.fugas} Fugas, ${c.piratas} Piratas, ${c.sereias} Sereias e ${c.skullKing} Skull King. Rodadas ${f.rodadas.join(', ')} cartas; com oito pessoas, ${f.rodadasOito.join(', ')}. Recolha e embaralhe tudo após cada rodada.`;
    return data;
  }
  function migrate(raw){const r=object(raw),out={...r,versao:1};
    for(const field of ['favoritos','partidas','campanhas','planos','preferencias','mesasSkull','mesasRivais','sorteios']){out[field]={};for(const [id,value] of Object.entries(object(r[field]))){
      if(safeKey(id)&&value&&typeof value==='object'&&!Array.isArray(value))out[field][id]=value;
      else {out.naoAplicados={...object(out.naoAplicados),[field]:{...object(out.naoAplicados?.[field]),[id]:value}};}
    }}return out;}
  function mergeRecord(a,b){
    if(!a)return clone(b);if(JSON.stringify(a)===JSON.stringify(b))return a;
    const newer=stamp(b)>stamp(a)?b:a,older=newer===b?a:b;
    const history=[...(Array.isArray(a.historicoImportacao)?a.historicoImportacao:[]),...(Array.isArray(b.historicoImportacao)?b.historicoImportacao:[])];
    const prior={...older};delete prior.historicoImportacao;
    const current={...newer};delete current.historicoImportacao;
    if(JSON.stringify(prior)!==JSON.stringify(current))history.push(prior);
    const unique=history.filter((x,i,all)=>all.findIndex(v=>JSON.stringify(v)===JSON.stringify(x))===i);
    return {...older,...newer,...(unique.length?{historicoImportacao:unique}:{})};
  }
  function merge(a,b){const out=migrate(a),incoming=migrate(b);for(const field of ['favoritos','partidas','campanhas','planos','preferencias','mesasSkull','mesasRivais','sorteios','naoAplicados']){
    out[field]={...out[field]};for(const [id,entry] of Object.entries(incoming[field]||{}))if(safeKey(id)&&entry&&typeof entry==='object'&&!Array.isArray(entry))out[field][id]=mergeRecord(out[field][id],entry);
  }for(const [k,v] of Object.entries(incoming))if(safeKey(k)&&!Object.hasOwn(out,k))out[k]=v;return out;}
  function estimate(game,mode,people=4,experience='misto'){
    const cfg={...game.planejamento,...mode?.planejamento};
    if(!Number.isFinite(cfg.partidaMax))return null;
    const factor=cfg.ajustarPorPessoas===false?1:people===1?(mode?.campanhaId?1:.85):Math.max(.8,1+(people-4)*.07);
    const play=Math.ceil(cfg.partidaMax*factor/5)*5;
    const teach=Math.ceil((cfg.ensino||0)*({iniciantes:1.25,casuais:.8,experientes:.25,misto:1}[experience]??1));
    const total=play+(cfg.preparacao||0)+teach,chapters=cfg.capitulosParaConclusao;
    return {partida:play,preparo:cfg.preparacao||0,ensino:teach,total,natureza:'Estimativa editorial, não cronometrada',complexidade:cfg.complexidade||2,unidade:cfg.unidade||'partida',campanha:chapters?{capitulos:chapters,min:Math.ceil((cfg.partidaMin||cfg.partidaMax)+ (cfg.preparacao||0)+teach)*chapters,max:total*chapters,nota:'Percurso mínimo sem derrotas, repetições ou pausas; não é duração garantida.'}:null};
  }
  function matches(data,game,mode,people,filters={},personal={}){
    const time=estimate(game,mode,people,filters.experiencia||'misto');
    if(filters.busca&&!normalize(game.nome).includes(normalize(filters.busca)))return false;
    if(Array.isArray(filters.excluidos)&&filters.excluidos.includes(game.id))return false;
    if(filters.favoritos&&!personal.r04?.favoritos?.[game.id]?.ativo)return false;
    if(Number(filters.tempo)>0&&(!time||time.total>Number(filters.tempo)))return false;
    if(filters.experiencia==='iniciantes'&&time?.complexidade>2)return false;
    const desire=filters.intencao||'',tags=mode.tags||[],types=mode.tipos||[];
    const map={confronto:tags.includes('confronto'),equipes:types.includes('equipes'),boss:tags.includes('boss'),cooperativo:types.includes('cooperativo'),semicooperativo:types.includes('semicooperativo'),dados:tags.includes('dados'),caos:(game.planejamento?.caos||0)>=4,estrategia:(game.planejamento?.estrategia||0)>=4,campanha:people===1&&!!mode.campanhaId};
    return !desire||map[desire]===true;
  }
  function explain(g,n,experience){const t=estimate(g,g.mode,n,experience);return `${g.mode.nome} funciona com ${n} pessoa(s). ${t?`Reserve cerca de ${t.total} min: ${t.preparo} de preparo, ${t.ensino} de explicação e ${t.partida} de ${t.unidade}.`:'Duração não documentada.'} ${g.personalIndex===null?'Adequação editorial; sem avaliação pessoal aplicada.':'Inclui as avaliações pessoais disponíveis para esta mesa.'}`;}
  function plan(ranked,config){
    const excluded=new Set(config.excluidos||[]),required=[...new Set(config.obrigatorios||[])],budget=Number(config.tempo),warnings=[];
    const pool=ranked.filter(g=>!excluded.has(g.id)).map(g=>({jogoId:g.id,modalidadeId:g.mode.id,modalidade:g.mode.nome,nome:g.nome,tags:g.mode.tags||[],score:g.score,tempo:estimate(g,g.mode,config.pessoas,config.experiencia)})).filter(x=>x.tempo).sort((a,b)=>b.score-a.score);
    let chosen=[];
    for(const id of required)if(!pool.some(x=>x.jogoId===id))warnings.push(`Jogo obrigatório ${id} está excluído, incompatível ou fora dos critérios desta mesa.`);
    if(required.length>4)warnings.push('Use até quatro jogos obrigatórios por sessão.');
    if(!Number.isFinite(budget)||budget<15||budget>720)warnings.push('Use um tempo total de 15 a 720 minutos.');
    let best=null;function combine(i,items,time,score){if(time>budget)return;if(i===required.length){if(!best||score>best.score)best={items,score};return;}for(const x of pool.filter(x=>x.jogoId===required[i]))combine(i+1,[...items,x],time+x.tempo.total,score+x.score);}
    if(!warnings.length)combine(0,[],0,0);if(best)chosen=best.items;else if(!warnings.length)warnings.push('Os jogos obrigatórios excedem o tempo disponível, mesmo nas modalidades alternativas.');
    let spent=chosen.reduce((s,x)=>s+x.tempo.total,0);
    if(warnings.length)return {itens:[],avisos:warnings,total:0,config};
    while(chosen.length<4){const candidates=pool.filter(x=>!chosen.some(y=>y.jogoId===x.jogoId)&&spent+x.tempo.total<=budget);
      candidates.sort((a,b)=>{const adjusted=x=>x.score-12*chosen.reduce((sum,y)=>sum+x.tags.filter(t=>y.tags.includes(t)).length/Math.max(1,x.tags.length),0);return adjusted(b)-adjusted(a)||a.nome.localeCompare(b.nome);});
      if(!candidates.length)break;chosen.push(candidates[0]);spent+=candidates[0].tempo.total;
    }
    const main=chosen.slice().sort((a,b)=>b.tempo.partida-a.tempo.partida)[0];
    const rest=chosen.filter(x=>x!==main).sort((a,b)=>a.tempo.total-b.tempo.total);
    const ordered=rest.length?[rest[0],main,...rest.slice(1)]:main?[main]:[];
    const labels=ordered.length===1?['Jogo principal']:ordered.length===2?['Aquecimento','Jogo principal']:ordered.length===3?['Aquecimento','Jogo principal','Encerramento']:['Aquecimento','Jogo principal','Experiência complementar','Encerramento'];
    return {itens:ordered.map((x,i)=>({...x,etapa:labels[i]})),avisos:ordered.length?[]:['Nenhum jogo cabe no tempo e nos critérios escolhidos.'],total:spent,config};
  }
  function statistics(data,r04){
    const records=Object.values(migrate(r04).partidas).filter(p=>!p.removida&&data.jogos.some(g=>g.id===p.jogoId));
    const counts=data.jogos.filter(g=>g.adquirido).map(g=>({id:g.id,nome:g.nome,total:records.filter(p=>p.jogoId===g.id).length}));
    const decided=records.filter(p=>['vitoria','derrota','empate'].includes(p.resultado)),wins=decided.filter(p=>p.resultado==='vitoria').length;
    function group(field){const groups=Object.create(null);for(const p of records){const key=String(p[field]||'');if(!key)continue;groups[key]??={nome:key,total:0,vitorias:0,comResultado:0};groups[key].total++;if(['vitoria','derrota','empate'].includes(p.resultado))groups[key].comResultado++;if(p.resultado==='vitoria')groups[key].vitorias++;}return Object.values(groups).sort((a,b)=>b.total-a.total||a.nome.localeCompare(b.nome));}
    const reception=[];for(const p of data.perfis)for(const g of data.jogos){const rows=records.filter(r=>r.perfil===p.id&&r.jogoId===g.id&&Number(r.diversao)>=1&&Number(r.diversao)<=5);if(rows.length)reception.push({perfil:p.nome,jogo:g.nome,media:rows.reduce((s,x)=>s+Number(x.diversao),0)/rows.length,partidas:rows.length});}
    return {total:records.length,comResultado:decided.length,vitorias:wins,taxa:decided.length?wins/decided.length:null,mais:counts.slice().sort((a,b)=>b.total-a.total),menos:counts.slice().sort((a,b)=>a.total-b.total),modalidades:group('modalidadeId'),viloes:group('vilao'),personagens:group('personagem'),recepcao:reception.sort((a,b)=>b.media-a.media)};
  }
  function validatePlay(data,entry,eligible){
    const g=data.jogos.find(g=>g.id===entry.jogoId),m=data.modalidades.find(m=>m.id===entry.modalidadeId&&m.jogoId===entry.jogoId);
    if(!g||!m||!eligible(data,g,Number(entry.pessoas),true,{modeId:m.id}).length)throw Error('Jogo, modalidade e participantes incompatíveis.');
    if(!validDate(entry.data))throw Error('Informe uma data válida.');
    if(!data.perfis.some(p=>p.id===entry.perfil))throw Error('Perfil inválido.');
    if(!['vitoria','derrota','empate','sem-resultado'].includes(entry.resultado))throw Error('Resultado inválido.');
    for(const f of ['duracao','pontuacao'])if(entry[f]!==''&&entry[f]!==null&&entry[f]!==undefined&&!Number.isFinite(Number(entry[f])))throw Error('Valor numérico inválido.');
    if(Number(entry.duracao)<0||Number(entry.duracao)>1440)throw Error('Duração fora de 0–1440 minutos.');
    if(entry.diversao!==''&&entry.diversao!==null&&entry.diversao!==undefined&&(!Number.isInteger(Number(entry.diversao))||entry.diversao<1||entry.diversao>5))throw Error('Diversão deve estar entre 1 e 5, ou vazia.');
    return {...entry,pessoas:Number(entry.pessoas)};
  }
  function campaignState(data,r04,campaignId,runId){
    const c=data.campanhas.find(c=>c.id===campaignId);if(!c)return null;
    const r=migrate(r04),runs=Object.values(r.campanhas).filter(x=>x.campanhaId===campaignId),run=runId?r.campanhas[runId]:runs.filter(x=>!x.arquivada).sort((a,b)=>stamp(b).localeCompare(stamp(a)))[0];
    const records=run?Object.values(r.partidas).filter(p=>!p.removida&&p.execucaoId===run.id).sort((a,b)=>String(a.criadoEm).localeCompare(String(b.criadoEm))||String(a.id).localeCompare(String(b.id))):[];
    const chapters=c.diario?.capitulos||[],won=n=>records.some(p=>p.capitulo===n&&(p.resultado==='vitoria'||c.id==='guerra-casas'&&p.resultado==='empate'));
    const seen=n=>records.some(p=>p.capitulo===n),last=n=>records.filter(p=>p.capitulo===n).at(-1);
    let unlocked=[],repeatable=[],complete=false,victory=false,message='',progress=0;
    const type=c.diario?.tipo;
    if(type==='pendente'){message='O PDF de progressão ainda não foi fornecido. Registro indisponível para evitar regras inventadas.';}
    else if(type==='manual-app'){unlocked=chapters.filter(n=>!won(n.numero)).map(n=>n.numero);progress=chapters.filter(n=>won(n.numero)).length;complete=progress===chapters.length;victory=complete;message='O aplicativo oficial decide os desbloqueios. Confirme nele antes de registrar; o diário apenas acompanha.';}
    else if(type==='marvel'){
      const graph=c.desbloqueios||Object.fromEntries(chapters.map((n,i)=>[n.numero,i?[chapters[i-1].numero]:[]]));
      let prior=true;if(c.id==='fendas-multiverso'){const link=run?.vinculo;prior=!!link&&campaignState(data,r04,'protocolo-alianca',link)?.concluida;}
      unlocked=prior?chapters.filter(n=>!won(n.numero)&&(graph[n.numero]||[]).every(won)).map(n=>n.numero):[];
      repeatable=prior&&c.diario.repetirParaDistincao?chapters.filter(n=>won(n.numero)).map(n=>n.numero):[];
      progress=chapters.filter(n=>won(n.numero)).length;complete=progress===chapters.length;victory=complete;message=prior?'Repita capítulos abertos, inclusive vencidos, para buscar a distinção. Só a primeira vitória concede progresso e direito a recrutamento; a campanha continua concluída após novas tentativas.':'Compatível com o jogo, mas bloqueado no diário: conclua Protocolo Aliança antes de iniciar este arco.';
    }else if(type==='casas'){
      const alliance=[2,3].find(won),reinforcement=[4,5].find(won);
      unlocked=!won(1)?[1]:!alliance?[2,3]:!reinforcement?[4,5]:!won(6)?[6]:[];progress=[won(1),!!alliance,!!reinforcement,won(6)].filter(Boolean).length;complete=won(6);victory=complete;message=`Empate permite avançar. A primeira vitória ou empate fixa a rota. Aliança: ${alliance||'a escolher'}; reforço: ${reinforcement||'a escolher'}. Brasão exige vitória por pontos e a façanha.`;
    }else if(type){
      const first=chapters.find(n=>!seen(n.numero));if(first)unlocked=[first.numero];progress=chapters.filter(n=>seen(n.numero)).length;complete=progress===chapters.length;
      if(type==='revanche'){
        const recent=records.at(-1),used=records.some(x=>x.revanche);if(recent&&!used&&['derrota','empate'].includes(recent.resultado))unlocked.push(recent.capitulo);
        const points=chapters.reduce((sum,n)=>sum+(last(n.numero)?.resultado==='vitoria'?(n.numero===3?2:1):0),0);victory=complete&&points>=3;message=`${points}/4 pontos. Uma única revanche imediata para toda a campanha; o novo resultado substitui o anterior no placar.`;
      }else{
        const finals=chapters.map(n=>last(n.numero)).filter(Boolean),wins=finals.filter(p=>p.resultado==='vitoria').length,missions=finals.filter(p=>p.missao).length;
        if(type==='missoes')victory=complete&&wins>=2&&missions>=2;
        if(type==='vitorias')victory=complete&&wins>=2;
        if(type==='promessas')victory=complete&&(wins>=3||wins===2&&finals.filter(p=>p.missao).length>=3);
        if(type==='final')victory=complete&&last(3)?.resultado==='vitoria';
        if(type==='selos')victory=complete&&finals.reduce((sum,p)=>sum+(p.resultado==='vitoria'?1:0)+(p.missao?1:0),0)>=4&&finals.some(p=>p.fuga);
        message=c.diario?.regra||c.progressao;
        if(type==='final')message+=` Próxima força Murloc: ${14+finals.filter(p=>p.capitulo<3).reduce((sum,p)=>sum+(p.resultado==='vitoria'?1:-1),0)}; batedores: ${finals.filter(p=>p.capitulo<3&&p.missao).length}.`;
      }
    }
    const chapterState=chapters.map(ch=>{const attempts=records.filter(p=>p.capitulo===ch.numero),first=attempts.find(p=>p.resultado==='vitoria'),distinction=attempts.find(p=>p.resultado==='vitoria'&&p.missao),recruit=type==='marvel'&&first&&(c.id==='protocolo-alianca'?ch.numero<=6:ch.numero>=8&&ch.numero<=10);return {numero:ch.numero,tentativas:attempts.length,primeiraVitoriaId:first?.id||null,distincaoId:distinction?.id||null,recrutamento:recruit?{primeiraVitoriaId:first.id,heroi:run?.recrutas?.[ch.numero]||''}:null};});
    const recruits=chapterState.filter(ch=>ch.recrutamento).map(ch=>({capitulo:ch.numero,...ch.recrutamento}));
    if(type==='marvel'&&c.id==='fendas-multiverso'&&run?.vinculo&&campaignState(data,r04,'protocolo-alianca',run.vinculo)?.concluida)recruits.unshift({capitulo:'abertura',primeiraVitoriaId:null,heroi:run.recrutas?.abertura||''});
    return {campanha:c,execucao:run,registros:records,desbloqueados:[...new Set(unlocked)],repetiveis:repeatable,tentaveis:[...new Set([...unlocked,...repeatable])].sort((a,b)=>a-b),capitulos:chapterState,recrutamentos:recruits,progresso:progress,total:type==='casas'?4:chapters.length,concluida:complete,vitoria:victory,mensagem:message};
  }
  function validateChapter(data,r04,cid,rid,entry){const state=campaignState(data,r04,cid,rid);if(!state?.execucao||state.execucao.arquivada)throw Error('Inicie uma campanha ativa.');if(!state.tentaveis.includes(Number(entry.capitulo)))throw Error('Capítulo bloqueado ou já registrado.');
    if(state.campanha.diario.tipo==='marvel'&&entry.missao&&entry.resultado!=='vitoria')throw Error('Distinção exige vitória e façanha na mesma tentativa.');
    if(state.campanha.diario.tipo==='manual-app'&&!entry.confirmadoNoApp)throw Error('Confirme o desbloqueio no aplicativo oficial.');
    if(state.campanha.diario.tipo==='promessas'){
      const faction=normalize(entry.promessa).trim(),allowed=state.campanha.diario.capitulos.find(c=>c.numero===Number(entry.capitulo))?.faccoes||[];
      if(!faction||!allowed.some(x=>normalize(x)===faction))throw Error('Escolha uma facção do cenário para a promessa.');
      if(state.registros.some(p=>normalize(p.promessa)===faction))throw Error('Esta facção já foi prometida nesta campanha.');
    }
    if(state.campanha.diario.tipo==='casas'&&entry.missao&&entry.resultado!=='vitoria')throw Error('Brasão exige vitória por pontos; empate só permite avançar.');
    const chapter=state.capitulos.find(c=>c.numero===Number(entry.capitulo)),first=entry.resultado==='vitoria'&&!chapter?.primeiraVitoriaId;
    return {...entry,capitulo:Number(entry.capitulo),primeiraVitoria:first,recrutamentoConcedido:state.campanha.diario.tipo==='marvel'&&first&&(cid==='protocolo-alianca'?Number(entry.capitulo)<=6:Number(entry.capitulo)>=8&&Number(entry.capitulo)<=10),distincaoConquistada:entry.resultado==='vitoria'&&!!entry.missao&&!chapter?.distincaoId,revanche:state.campanha.diario.tipo==='revanche'&&state.registros.some(p=>p.capitulo===Number(entry.capitulo))};
  }
  function skullConfig(data,input={},people=4){
    const preset=input.preset||'familiar',family=preset==='familiar';
    const cfg=family?{preset,tigresa:false,kraken:false,baleia:false,saque:false,poderes:false,bonus:false,sistema:'classica',rodadas:'familia'}:preset==='classico'?{preset,tigresa:true,kraken:false,baleia:false,saque:false,poderes:false,bonus:true,sistema:'classica',rodadas:'classicas'}:{preset:'avancado',tigresa:!!input.tigresa,kraken:!!input.kraken,baleia:!!input.baleia,saque:!!input.saque,poderes:!!input.poderes,bonus:!!input.bonus,sistema:['classica','patife','canhao'].includes(input.sistema)?input.sistema:'classica',rodadas:Object.hasOwn(data.skullKingR04.formatos,input.rodadas)?input.rodadas:'classicas'};
    const f=data.skullKingFamiliar,cards=f.cartas+Number(cfg.tigresa)+Number(cfg.kraken)+Number(cfg.baleia)+2*Number(cfg.saque),hands=people===2?3:people,capacity=Math.floor(cards/hands),errors=[],warnings=[];
    let rounds=family?(people===8?f.rodadasOito.slice():f.rodadas.slice()):data.skullKingR04.formatos[cfg.rodadas].cartas.slice();
    if(!Number.isInteger(people)||people<2||people>8)errors.push('Selecione de duas a oito pessoas.');
    if(cfg.rodadas==='familia'&&people===8)rounds=f.rodadasOito.slice();
    if(family&&people===2)errors.push('Nossa variante familiar foi documentada para 3–8 pessoas. Para duas, consulte o modo oficial com Barba Cinzenta.');
    if(!family&&rounds.some(n=>n>capacity)){if(cfg.rodadas==='classicas'){rounds=rounds.map(n=>Math.min(n,capacity));warnings.push('Rodadas finais repetem o máximo distribuível igualmente, conforme o manual.');}else errors.push(`Este formato exige mais cartas que as ${cards} disponíveis. Escolha outro formato.`);}
    if(cfg.saque&&!cfg.bonus)errors.push('Saque usa a bonificação de aliança. Habilite os bônus ou retire Saque.');
    if(cfg.poderes&&rounds.some(n=>cards-hands*n<2))warnings.push('Bendt exige comprar duas cartas. Nas rodadas sem duas cartas restantes, consulte essa limitação antes de ativar os poderes; Juanita também pode não ter cartas para examinar.');
    return {config:cfg,cartas:cards,rodadas:rounds,erros:errors,avisos:warnings,maos:hands};
  }
  function skullScore({sistema='classica',cartas,aposta,vazas,bonus=0,alianca=0,apostaPatife=0}){
    if(![cartas,aposta,vazas,bonus,alianca,apostaPatife].every(Number.isFinite)||cartas<1||aposta<0||vazas<0||aposta>cartas||vazas>cartas)throw Error('Exemplo de pontuação inválido.');
    const delta=Math.abs(aposta-vazas),exact=delta===0;let base=0,extra=0;
    if(sistema==='classica'){base=exact?(aposta===0?10*cartas:20*aposta):(aposta===0?-10*cartas:-10*delta);extra=exact?bonus:0;}
    else if(sistema==='patife'){const factor=exact?1:delta===1?.5:0;base=10*cartas*factor;extra=bonus*factor;}
    else if(sistema==='canhao'){base=exact?15*cartas:0;extra=exact?bonus:0;}
    else throw Error('Sistema de pontuação desconhecido.');
    return {base,bonus:extra,alianca:exact?alianca:0,patife:exact?apostaPatife:-apostaPatife,total:base+extra+(exact?alianca:0)+(exact?apostaPatife:-apostaPatife)};
  }
  const routes=['mesa','jogo','solo','guias','avaliacoes','rapida','planejador','comparar','historico','campanha','skull','placar','rivais','sortear','offline'];
  function url(data,state,current){const u=new URL(current);u.search='';u.searchParams.set('modo',routes.includes(state.mode)?state.mode:'mesa');u.searchParams.set('perfil',state.perfil);u.searchParams.set('jogadores',String(state.pessoas));u.searchParams.set('variantes',state.variantes?'1':'0');
    if(['mesa','solo','rapida'].includes(state.mode))for(const [key,value] of Object.entries(state.filters||{})){const val=Array.isArray(value)?value.join(','):value===true?'1':value===false?'':String(value??'');if(val)u.searchParams.set(key==='modeId'?'modalidade':key,val);}
    if(state.mode==='jogo'&&data.jogos.some(g=>g.id===state.gameId)){u.searchParams.set('jogo',state.gameId);if(data.modalidades.some(m=>m.id===state.filters?.modeId&&m.jogoId===state.gameId))u.searchParams.set('modalidade',state.filters.modeId);}
    if(state.mode==='guias'){const game=data.jogos.find(g=>g.id===state.guideGame);if(game){u.searchParams.set('regras',game.id);if(data.guias.some(g=>g.id===state.guideDoc&&g.jogos.includes(game.id)))u.searchParams.set('guia',state.guideDoc);}}
    if(state.mode==='comparar'&&state.compareIds?.length)u.searchParams.set('comparar',state.compareIds.slice(0,3).join(','));
    if(state.mode==='campanha'&&data.campanhas.some(c=>c.id===state.campaignId))u.searchParams.set('campanhaId',state.campaignId);
    u.hash='';return u.toString();
  }
  return {migrate,merge,estimate,matches,explain,plan,statistics,validatePlay,campaignState,validateChapter,skullConfig,skullScore,url,routes,normalize,editorialIndex,bounded,family,syncFamily};
});
