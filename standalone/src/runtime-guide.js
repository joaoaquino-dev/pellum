const connectBeforeGuide=window.AURA_CONNECT;
window.AURA_CONNECT=function(options){
 connectBeforeGuide(options);
 const {cloud}=options;
 const key='pellum-start-'+cloud.clinic.id;
 let progress={step:0,seen:false};
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&Number.isInteger(saved.step)&&saved.step>=0&&saved.step<=4)progress={step:saved.step,seen:!!saved.seen}}catch{}
 const remember=()=>{try{localStorage.setItem(key,JSON.stringify(progress))}catch{}};
 const countPatients=()=>state.patients.filter(p=>!p.deleted).length;
 const countAppointments=()=>(state.appointments||[]).filter(a=>!a.deleted).length;
 const activeIds=()=>window.AURA_TEAM_MODEL.activeProfessionalIds(state);
 const isFresh=()=>state.records.length===0&&state.patients.length===0&&state.products.length===0&&activeIds().every(i=>/^(Minha profissional|Profissional responsável|Profissional \d+|Nova profissional)$/.test(state.names[i]));
 const hasClinicActivity=()=>state.records.length>0||countPatients()>0||state.products.length>0||countAppointments()>0;
 const shouldShowDashboardGuide=()=>!progress.seen&&!hasClinicActivity();
 const dismissDashboardGuide=()=>{progress.seen=true;remember();document.querySelector('#app .guide')?.remove()};
 const renderDashboardGuide=()=>{if(page!=='inicio'||!shouldShowDashboardGuide()||document.querySelector('#app .guide'))return;$('#app').insertAdjacentHTML('afterbegin',`<div class="hint guide"><div class="guide-head"><div><small>PRIMEIRO ACESSO</small><h2>Por onde começar?</h2></div><button type="button" class="textbtn" id="dismissStart">Ocultar da tela inicial</button></div><p>1. Cadastre a paciente → 2. Agende o horário → 3. Calcule os valores e registre o atendimento. Depois de ocultar, você encontra este guia e as dúvidas frequentes em “Como usar”.</p><div class="toolbar"><a class="button" href="#comecar">Abrir primeiros passos</a><a class="button secondary" href="#pacientes">1 · Pacientes</a><a class="button secondary" href="#agenda">2 · Agenda</a><a class="button secondary" href="#calcular">3 · Calcular valores</a><a class="button secondary" href="#ajuda">Como usar e FAQ</a></div></div>`);if($('#dismissStart'))$('#dismissStart').onclick=dismissDashboardGuide};
 const go=step=>{progress.step=step;remember();renderStart()};
 function renderStart(){
  const step=progress.step;
  const content=[
   `<h2>Vamos começar?</h2><p>Em poucos passos, deixe a Pellum com a sua cara. Você pode trabalhar por conta própria e adicionar uma equipe quando precisar.</p><div class="hint sectiongap"><p>Primeiro, quem atende. Depois, os produtos e insumos e a primeira paciente. Você pode fazer o restante mais tarde.</p></div><div class="actions sectiongap"><button id="startNext">Configurar minha clínica</button><button class="secondary" id="startLater">Fazer depois</button></div>`,
   `<h2>Quem atende na clínica?</h2><p>Comece com o seu nome. Em Configurações, você poderá adicionar outras pessoas quando precisar.</p><form id="startProfile"><label class="field sectiongap">Nome profissional<input name="professional" maxlength="60" value="${esc(isFresh()?'':state.names[activeIds()[0]])}" placeholder="Como você quer aparecer na agenda?" required></label><small>Sua clínica começa com uma pessoa. Não é necessário cadastrar uma parceria.</small><div class="actions sectiongap"><button>Salvar e continuar</button><button type="button" class="secondary" id="startLater">Fazer depois</button></div></form>`,
   `<h2>Quais produtos e insumos você usa?</h2><p>Cadastre o valor da caixa, a quantidade que vem nela e quem comprou. A Pellum calcula o custo por unidade.</p><div class="hint sectiongap"><p>Exemplo: uma caixa com 100 luvas por R$ 50 custa R$ 0,50 por luva. No procedimento, informe apenas a quantidade utilizada.</p></div><p class="sectiongap">${state.products.length} item(ns) cadastrado(s).</p><button class="secondary" id="startProduct">＋ Cadastrar produto ou insumo</button><div class="actions sectiongap"><button id="startNext">${state.products.length?'Continuar':'Fazer isso depois'}</button><button class="textbtn" id="startBack">Voltar</button></div>`,
   `<h2>Adicione sua primeira paciente</h2><p>O cadastro permite agendar horários e registrar os atendimentos. Preencha somente as informações necessárias para a rotina da clínica.</p><p class="sectiongap">${countPatients()} paciente(s) cadastrado(s).</p><button class="secondary" id="startPatient">＋ Cadastrar paciente</button><div class="actions sectiongap"><button id="startNext">${countPatients()?'Continuar':'Fazer isso depois'}</button><button class="textbtn" id="startBack">Voltar</button></div>`,
   `<h2>Seu espaço está pronto para começar.</h2><p>Escolha o próximo passo. Você pode voltar a este guia pelo menu “Como usar”.</p><div class="actions sectiongap"><a class="button" href="#agenda" data-finish-start>Agendar um horário</a><a class="button secondary" href="#calcular" data-finish-start>Registrar ou simular atendimento</a></div><div class="hint sectiongap"><h3>Dica rápida para o dia a dia</h3><p>Defina o preço padrão dos seus procedimentos uma vez em Configurações (ou no primeiro lançamento). Assim a Agenda já mostra o valor previsto, permite concluir em poucos toques e guarda no histórico quando você der desconto.</p></div><button class="secondary sectiongap" id="startFinish">Ir para a visão geral</button>`
  ];
  $('#app').innerHTML=head('Seu espaço começa aqui.','Um passo de cada vez, no seu ritmo.')+`<div class="card" style="max-width:720px"><small>PRIMEIROS PASSOS · ${step+1} DE 5</small><div class="progress sectiongap" role="progressbar" aria-label="Configuração inicial" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${step+1}"><span style="width:${(step+1)*20}%"></span></div><div class="sectiongap">${content[step]}</div></div>`;
  if($('#startNext'))$('#startNext').onclick=()=>go(Math.min(step+1,4));
  if($('#startBack'))$('#startBack').onclick=()=>go(Math.max(step-1,0));
  if($('#startLater'))$('#startLater').onclick=finish;
  if($('#startFinish'))$('#startFinish').onclick=finish;
  document.querySelectorAll('[data-finish-start]').forEach(a=>a.onclick=()=>{progress.seen=true;remember()});
  if($('#startProfile'))$('#startProfile').onsubmit=e=>{e.preventDefault();const name=new FormData(e.target).get('professional').trim();if(!name)return;state.names[activeIds()[0]]=name;if(persist('Configuração inicial da profissional')===false)return;go(2)};
  for(const [id,open] of [['startProduct',()=>window.productForm()],['startPatient',()=>window.patientForm()]])if($('#'+id))$('#'+id).onclick=()=>{open();const f=$('#dialogbody form');if(!f)return;const submit=f.onsubmit;f.onsubmit=e=>{submit(e);if(!$('#modal').open)renderStart()}};
 }
 function finish(){progress.seen=true;remember();location.hash='inicio'}
 function help(){
  const faqs=[
   ['Como trabalhar sozinha ou em parceria?','A clínica começa configurada para uma profissional. Se atender em parceria, abra Configurações para adicionar outra profissional e definir o percentual padrão da divisão. O histórico anterior permanece intacto.'],
   ['Como o custo dos produtos entra no cálculo?','Cadastre o valor da embalagem e a quantidade que vem nela em Estoque. A Pellum calcula o custo por unidade e desconta de quem forneceu o material. Editar valores no financeiro não altera movimentações passadas do estoque.'],
   ['Como simular sublocação de clínica ou sala por hora?','Na tela de Atendimentos, abra “Sublocação de clínica” e informe o valor por hora e a quantidade de horas (e quem arca com o valor, se houver parceria). O custo entra na sobra estimada e no cálculo de preço por objetivo, sem alterar o repasse salvo no financeiro. Para acompanhar o gasto no fechamento do mês, lance também em Despesas.'],
   ['Posso dar desconto sem alterar o preço padrão do procedimento?','Sim. O preço padrão salvo em Configurações preenche automaticamente a Agenda e os Atendimentos. Se fechar por outro valor, informe o desconto apenas naquele atendimento que o preço padrão continua igual.'],
   ['Como registrar pagamento em partes ou parcelado?','No Financeiro você pode lançar recebimentos parciais ou acompanhar parcelas do atendimento. Enquanto houver saldo em aberto, o valor aparece em “Para acompanhar” na Visão geral.'],
   ['O que acontece ao excluir uma paciente ou ocultar um procedimento?','O histórico de agendamentos e financeiro é preservado. Pacientes excluídas podem ser recuperadas marcando “Mostrar pacientes excluídas”, e procedimentos ocultos podem ser reativados em Configurações.'],
   ['O envio de mensagem pelo WhatsApp é automático?','Não. Os botões de WhatsApp apenas abrem a conversa com o texto ou orçamento preenchido para você revisar e enviar manualmente quando quiser.'],
   ['Como rever o guia “Por onde começar?” depois de ocultar da tela inicial?','O bloco “Por onde começar?” aparece na Visão geral somente no primeiro acesso. Sempre que precisar, você pode consultar este guia ou reabrir os primeiros passos por aqui.']
  ];
  $('#app').innerHTML=head('Como usar a Pellum.','Passo a passo da rotina e dúvidas frequentes.')+`<div class="card"><h2>Por onde começar?</h2><p>1. Cadastre a paciente → 2. Agende o horário → 3. Calcule os valores e registre o atendimento. Se trabalha por conta própria, uma profissional é suficiente.</p><div class="toolbar sectiongap"><button type="button" id="reopenStart">Abrir primeiros passos</button><a class="button secondary" href="#pacientes">1 · Pacientes</a><a class="button secondary" href="#agenda">2 · Agenda</a><a class="button secondary" href="#calcular">3 · Calcular valores</a></div></div><div class="grid sectiongap">${[
   ['1. Configure quem atende','Informe seu nome e adicione outras pessoas somente se fizerem parte desta clínica.','config','Abrir configurações'],
   ['2. Personalize os procedimentos e preços','Em Configurações, cadastre seus serviços e defina o valor padrão de cada um. Eles preenchem automaticamente na Agenda e nos Atendimentos.','config','Cadastrar procedimentos'],
   ['3. Cadastre os materiais','Informe preço e quantidade da embalagem. Use pares, unidades, ml ou g conforme a forma de consumo.','estoque','Produtos e insumos'],
   ['4. Cadastre a paciente','Crie o cadastro em Pacientes ou direto dentro da Agenda ao marcar um novo horário.','pacientes','Abrir pacientes'],
   ['5. Organize os horários','Veja o dia ou os próximos 7 dias, acompanhe o valor previsto e conclua atendimentos direto na Agenda.','agenda','Abrir agenda'],
   ['6. Registre ou simule atendimentos','Use o preço padrão, informe se houve desconto (ou por quanto fechou), adicione materiais e, se atender em sala alugada, simule a sublocação por hora. Clique em Registrar atendimento.','calcular','Abrir atendimentos'],
   ['7. Acompanhe os resultados','Registre cada recebimento e consulte custos, saldo e relatórios. Os repasses aparecem quando o atendimento tem parceria.','financeiro','Abrir financeiro']
  ].map(([title,description,hash,label])=>`<div class="card"><h2>${title}</h2><p>${description}</p><a class="button secondary sectiongap" href="#${hash}">${label}</a></div>`).join('')}</div><section class="card sectiongap faq-section" aria-labelledby="faqTitle"><h2 id="faqTitle">Dúvidas frequentes (FAQ)</h2><p>Respostas rápidas sobre agenda, preços, estoque, parcerias e privacidade.</p><div class="faq-list sectiongap">${faqs.map(([q,a])=>`<details class="faq-item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section><div class="hint"><h3>Equipe e acesso são coisas diferentes</h3><p>Adicionar uma pessoa à equipe identifica quem atende. Para ela entrar no sistema, cada conta precisa ser autorizada na plataforma e vinculada à clínica. Remover da equipe não apaga o histórico nem revoga esse acesso.</p></div>`;
  $('#reopenStart').onclick=()=>{progress.step=0;remember();location.hash='comecar'};
 }
 if(!pages.some(p=>p[0]==='ajuda'))pages.push(['ajuda',uiIcon('help'),'Como usar']);
 const dashboardBeforeGuide=dashboard;
 dashboard=function(){dashboardBeforeGuide();renderDashboardGuide()};
 const oldRouteGuide=route;
 window.removeEventListener('hashchange',oldRouteGuide);
 route=function(){const hash=location.hash.slice(1);if(hash==='ajuda'||hash==='comecar'){
  page=hash;$('#nav').innerHTML=pages.map(([id,icon,label])=>`<a href="#${id}" class="${id==='ajuda'?'active':''}"><b>${icon}</b>${label}</a>`).join('');$('#breadcrumb').textContent='Meu espaço / '+(hash==='comecar'?'Primeiros passos':'Como usar');(hash==='comecar'?renderStart:help)();return;
 }oldRouteGuide();renderDashboardGuide()};
 window.addEventListener('hashchange',route);
 if(!progress.seen&&isFresh()&&!['admin','ajuda'].includes(location.hash.slice(1)))location.hash='comecar';
 route();
};
