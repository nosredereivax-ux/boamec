const STORE_KEY="boamec-production-state-v3";
const SESSION_KEY="oficina-premium-session";
const SESSION_MAX_AGE_MS=30*24*60*60*1000;
const whatsappIconPath="./assets/whatsapp-icon.svg";
const icons={cart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/></svg>',home:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="m3 10 9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',search:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',plus:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',wallet:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M3 7h18v13H3z"/><path d="M16 12h5v4h-5z"/></svg>',menu:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg>',clipboard:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M9 4h6l1 2h3v15H5V6h3z"/></svg>',check:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="m20 6-11 11-5-5"/></svg>',"user-check":'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-5"/></svg>',user:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',car:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 12 7 6h10l2 6"/><path d="M3 12h18v7H3z"/></svg>',wrench:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M14 7a5 5 0 0 0 6 6L11 22l-5-5 9-9Z"/></svg>',box:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="m3 7 9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/></svg>',chart:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-5"/><path d="M12 16V8"/></svg>',"arrow-left":'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>',save:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 3h12l2 2v16H5z"/></svg>',printer:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M6 9V3h12v6"/><path d="M6 17H4v-6h16v6h-2"/></svg>',file:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M6 2h9l5 5v15H6z"/></svg>',calendar:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M7 2v4"/><path d="M17 2v4"/><path d="M4 9h16"/><path d="M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2Z"/></svg>',logout:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M21 3v18h-8"/></svg>',message:`<img src="${whatsappIconPath}" alt="" />`,mail:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',gift:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>',lightbulb:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10c.8.8 1 1.6 1 3h6c0-1.4.2-2.2 1-3a6 6 0 0 0-4-10Z"/></svg>'};
const $=id=>document.getElementById(id);const money=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});const norm=v=>String(v||"").trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();const escAttr=v=>String(v||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");const escHtml=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));function parseValorBR(raw){const t=String(raw??"").trim();if(!t)return 0;const n=t.includes(",")?t.replace(/\./g,"").replace(",","."):t;return Number(n)}
function localDateStr(d){return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}function dateInput(d=0){const x=new Date();x.setDate(x.getDate()+d);return localDateStr(x)}function fmtDate(v){try{return new Date(v).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}catch{return"Agora"}}
const initialState={sequence:0,currentUserId:"",homeOrderFilter:"progress",financeTab:"receivable",financeCommissionFilter:"pending",commissionMechanicFilter:"all",reportArea:"sales",reportId:"orders",security:{trialStartedAt:"",trialDays:7},brand:{name:"BOAMEC",logo:"",primary:"#5368e8"},company:{legalName:"",tradeName:"BOAMEC",personType:"PJ",cnpj:"",cpf:"",stateRegistration:"",phone:"",whatsapp:"",email:"",address:"",street:"",number:"",complement:"",district:"",city:"",state:"",zip:"",logo:"",pixKey:"",pixKeyType:"",paymentMethods:["Pix","Dinheiro","Cartao de credito","Cartao de debito"],footer:"*** AGRADECEMOS A PREFERENCIA ***"},users:[],mechanics:[],clients:[],products:[],stockMovements:[],stockCounts:[],purchaseOrders:[],purchaseOrderSeq:0,appointments:[],orders:[],payables:[],commissions:[]};
// C1: credenciais de teste removidas do codigo. Nunca restaura usuarios de
// teste gravados em localStorage antigo nem inventa senha padrao: usuarios
// sem senha nao conseguem logar no modo local.
const BLOCKED_TEST_LOGINS=["teste1@boamec.com","teste2@boamec.com","admin@oficina.com"];
const BACKUP_KEY=STORE_KEY+"-backup";let stateLoadWarning="";
// M4: saveState com try/catch e backup em chave secundaria; loadState
// nunca restaura o seed em silencio quando os dados estao corrompidos:
// tenta o backup e avisa o usuario (o aviso aparece no init()).
function loadState(){const parseRaw=raw=>{try{const v=JSON.parse(raw||"null");return v&&typeof v==="object"&&!Array.isArray(v)?v:"__corrupt__"}catch{return"__corrupt__"}};const build=raw=>{const st=raw?{...structuredClone(initialState),...raw,security:{...initialState.security,...(raw.security||{})}}:structuredClone(initialState);st.users=(st.users||[]).filter(u=>!BLOCKED_TEST_LOGINS.includes(String(u.email||"").toLowerCase())).map(u=>({...u,email:u.email||"",password:u.password||"",permissions:u.permissions?.length?u.permissions:["inicio"]}));  // B11: migracao status -> statusKey: OS antigas salvas sem statusKey
  // ganham a chave derivada da situacao — antes sumiam das listas, que
  // filtram por statusKey.
  (st.orders||[]).forEach(o=>{if(o&&!o.statusKey&&o.status)o.statusKey=statusKeyFromStatus(o.status)});return st};const raw=parseRaw(localStorage.getItem(STORE_KEY));if(raw!=="__corrupt__")return build(raw);const bak=parseRaw(localStorage.getItem(BACKUP_KEY));if(bak!=="__corrupt__"){stateLoadWarning="Os dados salvos estavam corrompidos; restauramos o backup automatico. Confira se esta tudo certo.";return build(bak)}stateLoadWarning="Os dados salvos estavam corrompidos e nao havia backup valido; comecamos com os dados padrao.";return structuredClone(initialState)}
let _saveStateQueued=false;function flushSaveState(){_saveStateQueued=false;try{const raw=JSON.stringify(state);localStorage.setItem(STORE_KEY,raw);try{localStorage.setItem(BACKUP_KEY,raw)}catch{}}catch(err){console.error("[BOAMEC] Falha ao salvar dados locais:",err);try{toast("Nao foi possivel salvar os dados neste aparelho (armazenamento cheio ou indisponivel).")}catch{}}}function saveState(){if(_saveStateQueued)return;_saveStateQueued=true;queueMicrotask(()=>{if(_saveStateQueued)flushSaveState()})}window.addEventListener("beforeunload",()=>{if(_saveStateQueued)flushSaveState()});document.addEventListener("visibilitychange",()=>{if(document.hidden&&_saveStateQueued)flushSaveState()});let state=loadState(),currentStep=0,selectedClient=null,selectedVehicle=null,selectedMechanic=null,paymentFilter="all",reportPayableRange=null,reportStart="",reportEnd="",convertingAppointmentId=null,wizardItems=[],editingOrderId=null,clientHighlight=0,vehicleHighlight=0,mechanicHighlight=0,clientFormContext="module";
function renderIcons(scope=document){scope.querySelectorAll("[data-icon]:not([data-icon-done])").forEach(el=>{if(icons[el.dataset.icon]){el.innerHTML=icons[el.dataset.icon];el.dataset.iconDone="1"}})}function currentUser(){return state.users.find(u=>u.id===state.currentUserId)||state.users[0]}function applyBrand(){document.documentElement.style.setProperty("--red",state.brand.primary||"#5368e8");document.documentElement.style.setProperty("--red-dark",state.brand.primary||"#5368e8");document.querySelectorAll(".brand strong").forEach(e=>e.textContent=state.brand.name||"BOAMEC");document.querySelectorAll("[data-current-user-name]").forEach(e=>e.textContent=currentUser()?.name||"Usuario");document.querySelectorAll("[data-current-user-email]").forEach(e=>e.textContent=currentUser()?.email||"Encerrar sessão neste aparelho");document.querySelectorAll(".brand-mark").forEach(m=>{m.textContent=state.brand.logo?"":"BM";m.style.backgroundImage=state.brand.logo?`url(${state.brand.logo})`:"";m.style.backgroundSize="cover"});const referralCard=$("referral-menu-card");if(referralCard)referralCard.hidden=!(window.BOAMEC_BACKEND?.enabled&&currentUser()?.role==="Administrador")}
function ensureTrial(){if(!state.security.trialStartedAt){state.security.trialStartedAt=new Date().toISOString();saveState()}}// B4: plano canonico — a assinatura do servidor e a fonte autoritativa
// (window.BOAMEC_BACKEND.subscription.plano: "trial", "mensal", "anual").
// Nao existe plano em state.company nem em state.profile (o perfil do
// backend e a linha de usuarios, sem coluna de plano). Sem assinatura, o
// acesso e o trial gratuito: o limite do plano free e o do trial.
function currentPlan(){const p=window.BOAMEC_BACKEND?.subscription?.plano;return typeof p==="string"&&p?p:"trial"}
function renderTrial(){const subscription=window.BOAMEC_BACKEND?.subscription,banner=$("subscription-banner"),days=currentPlan()==="trial"&&subscription?.data_fim?Math.max(0,Math.ceil((new Date(subscription.data_fim)-Date.now())/86400000)):0;if(banner){banner.hidden=!days;const label=$("subscription-banner-copy");if(label)label.textContent=`Seu teste grátis termina em ${days} ${days===1?"dia":"dias"}.`; }if($("trial-status"))$("trial-status").textContent=days?`Teste grátis: ${days} ${days===1?"dia":"dias"}`:"";if($("login-trial-copy"))$("login-trial-copy").textContent="Acesso total liberado.";const result=new URLSearchParams(location.search).get("pagamento"),messages={sucesso:["success","Pagamento aprovado. Seu acesso será atualizado após a confirmação do Mercado Pago."],pendente:["pending","Pagamento pendente. O acesso será liberado após a confirmação do Mercado Pago."],falha:["failure","O pagamento não foi concluído. Você pode tentar novamente em Planos."]};["payment-feedback","payment-feedback-login"].forEach(id=>{const feedback=$(id);if(!feedback)return;if(messages[result]){feedback.className=`payment-feedback ${messages[result][0]}`;feedback.textContent=messages[result][1];feedback.hidden=false}else feedback.hidden=true})}
// M19: sessao local expira (30 dias) e pode viver no sessionStorage
// (quando "Manter conectado" esta desmarcado); sessoes vencidas sao
// descartadas em vez de manter o usuario logado para sempre.
function readSession(){const raw=localStorage.getItem(SESSION_KEY)||sessionStorage.getItem(SESSION_KEY);try{const s=JSON.parse(raw||"null");if(!s)return null;const at=s.loggedAt?Date.parse(s.loggedAt):NaN;if(!Number.isFinite(at)||Date.now()-at>SESSION_MAX_AGE_MS){try{localStorage.removeItem(SESSION_KEY);sessionStorage.removeItem(SESSION_KEY)}catch{}return null}return s}catch{return null}}function isAuth(){if(window.BOAMEC_BACKEND?.enabled)return!!(window.BOAMEC_BACKEND.profile);const s=readSession();return!!(s?.userId&&state.users.some(u=>u.id===s.userId))}function showLogin(msg=""){document.body.classList.add("login-active");document.body.classList.remove("onboarding-active");const ob=$("onboarding-screen");if(ob)ob.style.display="none";if($("login-error"))$("login-error").textContent=msg;applyBrand();renderTrial();renderIcons($("login-screen")||document)}function showApp(){document.body.classList.remove("login-active");document.body.classList.remove("onboarding-active");applyBrand();renderTrial();if(window.BOAMEC_BACKEND?.pendingPasswordSetup&&window.BOAMEC_BACKEND?.profile)setTimeout(()=>openInvitePasswordForm(),0)}function productionAuthDisabled(){const c=window.BOAMEC_CONFIG||{};return c.env==="production"&&!c.productionAuth}function loginUser(){if(productionAuthDisabled())return showLogin("Login indisponivel: autenticacao nao configurada neste ambiente. Contate o suporte.");if(window.BOAMEC_BACKEND?.enabled&&window.BOAMEC_BACKEND.loginWithEmailPassword){const email=$("login-email")?.value.trim().toLowerCase(),pass=$("login-password")?.value||"";window.BOAMEC_BACKEND.loginWithEmailPassword(email,pass);return}ensureTrial();const email=$("login-email")?.value.trim().toLowerCase(),pass=$("login-password")?.value||"",u=state.users.find(x=>x.email?.toLowerCase()===email&&x.password===pass);if(!u)return showLogin("E-mail ou senha incorretos.");state.currentUserId=u.id;saveState();const remember=$("login-remember")?.checked!==false;const store=remember?localStorage:sessionStorage;try{(remember?sessionStorage:localStorage).removeItem(SESSION_KEY)}catch{}store.setItem(SESSION_KEY,JSON.stringify({userId:u.id,loggedAt:new Date().toISOString()}));showApp();setScreen("home");toast(`Bem-vindo, ${u.name}`)}function loginWithGoogle(){if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.loginWithGoogle==="function")return window.BOAMEC_BACKEND.loginWithGoogle();showLogin("Login com Google não está disponível no momento.")}function logoutUser(){closeModal();if(window.BOAMEC_BACKEND?.enabled&&window.BOAMEC_BACKEND.logoutUser){window.BOAMEC_BACKEND.logoutUser();return}localStorage.removeItem(SESSION_KEY);try{sessionStorage.removeItem(SESSION_KEY)}catch{}try{localStorage.removeItem(STORE_KEY)}catch{}state=structuredClone(initialState);showLogin("Sessao encerrada com seguranca.")}
function permScreen(s){return{home:"inicio",search:"inicio",schedule:"agenda","new-os":"os",finance:"financeiro",reports:"relatorios",menu:["clientes","os","agenda","produtos","mecanicos","relatorios","configuracoes","usuarios"],pdv:"os"}[s]||"inicio"}function permModule(n){n=norm(n);if(n.includes("usu"))return"usuarios";if(n.includes("cliente"))return"clientes";if(n.includes("ord"))return"os";if(n.includes("produto"))return"produtos";if(n.includes("compra"))return"produtos";if(n.includes("mecan"))return"mecanicos";if(n.includes("relat"))return"relatorios";if(n.includes("indique"))return"configuracoes";if(n.includes("empresa")||n.includes("marca"))return"configuracoes";return"inicio"}function hasPermission(p){const u=currentUser();return u?.role==="Administrador"||Boolean(u?.permissions?.includes(p))}function access(p,l="modulo"){if(backendAuthPending()){toast("Carregando sessão, aguarde...");return false}if(!isAuth()){showLogin("Entre para acessar o sistema.");return false}const required=Array.isArray(p)?p:[p];if(!required.some(permission=>hasPermission(permission))){toast(`Sem permissão para ${l}`);return false}return true}
// A2: enquanto o backend Supabase ainda nao resolveu a sessao (loadSession
// assincrono), nao se pode decidir auth — aguardar evita expulsar um
// usuario com sessao valida para o login logo apos o refresh.
function backendAuthPending(){const b=window.BOAMEC_BACKEND;return!!(b?.enabled&&b._ready instanceof Promise&&!b._authReady)}
async function waitBackendAuth(){const b=window.BOAMEC_BACKEND;if(b?.enabled&&b._ready instanceof Promise){try{await b._ready}catch{}}}
function setScreen(screen){return setScreenAsync(screen)}
async function setScreenAsync(screen){
  // M23: tela inexistente aborta com erro em vez de deixar a area
  // principal em branco em silencio.
  if(!document.getElementById(`screen-${screen}`)){console.error("[BOAMEC] Tela inexistente:",screen);toast(`Tela "${screen}" nao encontrada.`);return false}
  if(backendAuthPending())await waitBackendAuth();if(!access(permScreen(screen),screen))return false;
  // A1/A4: o PDV e centralizado aqui. setScreen("pdv") abre o PDV e
  // qualquer outra tela o esconde — antes, hidePdvScreen() so era chamado
  // pelo listener de captura do PDV e pelo botao de sair, e um setScreen()
  // programatico com o PDV ativo recriava a tela em branco.
  if(screen==="pdv"){if(typeof window.showPdvHomeScreen==="function")window.showPdvHomeScreen()}
  else if(typeof window.hidePdvScreen==="function")window.hidePdvScreen();
  document.querySelectorAll(".screen").forEach(e=>{e.classList.remove("active");e.style.display=""});$(`screen-${screen}`)?.classList.add("active");document.querySelectorAll("[data-screen],.nav-item,.bottom-item").forEach(e=>e.classList.toggle("active",e.dataset.screen===screen));if(screen==="home")renderHome();if(screen==="new-os")startWizard();if(screen==="search")renderSearch($("global-search-input")?.value||"");if(screen==="finance")renderFinance();if(screen==="reports")renderReports();if(screen==="schedule")renderSchedule();scrollTo({top:0,behavior:"auto"});return true}
// B11: migracao status -> statusKey em um so lugar (antes havia dois
// mapeamentos inline divergentes: saveCurrentOrder e o load do Supabase).
// Cobre todo o enum os_status (ampliado em 202612100008 com a lista do
// AutoGest): "Finalizada" e "Cancelada" caiam em "open" no load, e uma OS
// "Finalizada" editada perdia a situacao (sem opcao no select do wizard).
// "Pendente" vira "pending" (statusClass ja o trata). "Em andamento" e
// "Concluído" (lista antiga) continuam mapeados para compatibilidade.
// Situacoes em que a OS ainda nao tem o servico definido (antes do
// diagnostico): pode avancar e salvar sem itens, e os itens entram
// depois, na edicao. Nas demais situacoes o servico ja esta definido, e
// a OS sem item continua bloqueada.
const EARLY_OS_STATUSES=["Rascunho","Aberta","Check-in realizado","Em diagnóstico","Aguardando orçamento","Aguardando aprovação","Agendado para execução"];
function osNeedsItems(sit){return !EARLY_OS_STATUSES.includes(sit)}
function statusKeyFromStatus(status){const s=norm(status);if(s.includes("cancel"))return"cancelled";if(s.includes("pag"))return"paid";if(s.includes("concl")||s.includes("finaliz")||s.includes("pront")||s.includes("entregue"))return"done";if(s.includes("andamento")||s.includes("diagnost")||s.includes("execucao")||s.includes("agendado")||s.includes("check")||s.includes("pausad"))return"progress";if(s.includes("pendente")||s.includes("orcamento"))return"pending";return"open"}
function statusClass(k){return k==="progress"?"progress":k==="paid"||k==="done"?"paid":k==="pending"?"pending":"open"}function veh(o){return`${escHtml(o.plate)||"Sem placa"} · ${escHtml(o.vehicle)||"Veiculo"}${o.color?` · ${escHtml(o.color)}`:""}`}function total(o){return Number(o.value??o.total??0)}
function orderCard(o){return`<article class="order-card"><div class="order-number"><span>OS</span><strong>${o.code||Number(o.id)}</strong></div><div class="order-main"><strong>${escHtml(o.client)}</strong><span>${veh(o)}</span><span>${o.openedAt?fmtDate(o.openedAt):o.date||"Agora"}</span></div><div class="order-meta"><span class="status ${statusClass(o.statusKey)}">${escHtml(o.status)}</span><span>${money(total(o))}</span><div class="action-row"><button data-action="view-order" data-id="${o.id}" type="button">Ver</button><button data-action="edit-order" data-id="${o.id}" type="button">Editar</button><button data-action="receive-order" data-id="${o.id}" type="button">Receber</button><button data-action="print-order" data-id="${o.id}" type="button">Imprimir</button>${o.paid||o.statusKey==="cancelled"?"":`<button data-action="cancel-order" data-id="${o.id}" type="button">Cancelar</button>`}</div></div></article>`}
function renderHome(){renderSchedule(true);const f=state.homeOrderFilter||"progress";document.querySelectorAll("[data-action='home-order-filter']").forEach(b=>b.classList.toggle("active",b.dataset.filter===f));// A18: OS com status "open" ("Aguardando aprovação", situacao padrao do
// wizard) nao aparecia em nenhuma aba da tela inicial.
let list=state.orders.filter(o=>["progress","open"].includes(o.statusKey));if(f==="payment")list=state.orders.filter(o=>o.statusKey==="done"&&!o.paid);if(f==="completed")list=state.orders.filter(o=>["done","paid"].includes(o.statusKey));$("home-orders").innerHTML=list.length?list.slice(0,50).map(orderCard).join("")+(list.length>50?`<div class="empty-state">Mostrando 50 de ${list.length} OS. Use a busca para encontrar as demais.</div>`:""):'<div class="empty-state">Nenhuma OS nesta lista.</div>'}
let selectedScheduleDate=null;
function renderSchedule(homeOnly=false){const today=dateInput(0);if(!selectedScheduleDate)selectedScheduleDate=today;const isToday=selectedScheduleDate===today,dayLabel=d=>d===today?"hoje":new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});const dayItems=state.appointments.filter(a=>a.date===selectedScheduleDate).sort((x,y)=>String(x.time||"").localeCompare(String(y.time||"")));const todayItems=state.appointments.filter(a=>a.date===today).sort((x,y)=>String(x.time||"").localeCompare(String(y.time||"")));const card=a=>`<article class="appointment-card"><div class="appointment-time"><strong>${escHtml(a.time)}</strong><span>${new Date(a.date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</span></div><div class="appointment-main"><strong>${escHtml(a.client)}</strong><span>${escHtml(a.plate)} · ${escHtml(a.vehicle)} · ${escHtml(a.service)}</span><span>${escHtml(a.mechanic)}</span></div><div class="appointment-actions"><button data-action="edit-appointment" data-id="${a.id}" type="button">Editar</button><button class="danger" data-action="convert-appointment" data-id="${a.id}" type="button">Virar OS</button><button class="danger" data-action="cancel-appointment" data-id="${a.id}" type="button">Cancelar</button></div></article>`;const week=[...Array(7)].map((_,i)=>{const d=dateInput(i),dt=new Date(d+"T12:00:00"),l=state.appointments.filter(a=>a.date===d),day=dt.toLocaleDateString("pt-BR",{weekday:"short"}).replace(".",""),date=dt.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"}),tip=l.length?l.map(x=>`${x.time} - ${x.client} - ${x.service||"Servico"}`).join("\n"):"Sem agenda";return`<button class="week-date-card ${l.length?"has-items":""} ${d===selectedScheduleDate?"selected":""}" title="${escHtml(tip)}" aria-pressed="${d===selectedScheduleDate}" data-action="week-day" data-date="${d}" type="button"><strong>${day}</strong><span>${date}</span>${l.length?`<em>${l.length}</em>`:""}</button>`}).join("");const homeEl=$("home-schedule-today-list");if(homeEl)homeEl.innerHTML=todayItems.length?todayItems.map(card).join(""):"";const schedEl=$("schedule-today-list");if(schedEl)schedEl.innerHTML=dayItems.length?dayItems.map(card).join(""):`<div class="empty-state">Nenhum serviço agendado para ${isToday?"hoje":dayLabel(selectedScheduleDate)}.</div>`;const schedTitle=$("schedule-today-title");if(schedTitle)schedTitle.textContent=isToday?"Serviços agendados de hoje":`Serviços agendados em ${dayLabel(selectedScheduleDate)}`;const homePanel=$("home-schedule-today-list")?.closest(".schedule-panel"),homeGrid=document.querySelector(".home-schedule");if(homePanel)homePanel.classList.toggle("is-hidden",todayItems.length===0);if(homeGrid)homeGrid.classList.toggle("single-panel",todayItems.length===0);["home-schedule-week-list","schedule-week-list"].forEach(id=>{if($(id))$(id).innerHTML=week});if(!homeOnly)renderIcons()}
function renderSearch(q=""){q=norm(q);const list=state.orders.filter(o=>!q||[o.id,o.client,o.plate,o.vehicle,o.phone,o.mechanic].some(v=>norm(v).includes(q)));$("result-groups").innerHTML=`<section><h2>OS encontradas${list.length>50?` (50 de ${list.length})`:""}</h2><div class="module-list">${list.length?list.slice(0,50).map(o=>`<div class="module-item"><div><strong>OS #${o.id} · ${escHtml(o.client)}</strong><span>${veh(o)} · Aberta em ${o.openedAt?fmtDate(o.openedAt):"Agora"} · ${escHtml(o.status)} · ${money(total(o))}</span></div><div class="module-actions-inline"><button data-action="view-order" data-id="${o.id}" type="button">Abrir</button><button data-action="edit-order" data-id="${o.id}" type="button">Editar</button><button data-action="print-order" data-id="${o.id}" type="button">Imprimir</button></div></div>`).join(""):'<div class="empty-state">Nenhuma OS encontrada.</div>'}</div></section>`}
// Lancamento de OS em uma tela so, igual ao talao de papel (aprovado por
// Eder em 2026-12-28 depois de dois clientes de terceira idade travarem no
// assistente de 7 passos). Tudo visivel de cima para baixo: cliente,
// veiculo, placa, telefone, data e KM no topo, servicos em linhas, pecas
// em linhas, total automatico, OBS, mecanico e o botao Salvar OS.
// O salvamento reaproveita saveCurrentOrder (sync, baixa de estoque e
// comissao), alimentando o mesmo estado que a ficha de edicao alimenta.
// Os nomes antigos (startWizard, renderWizard e afins) foram mantidos
// porque outras telas ainda os chamam.
function currentCommissionPercent(){const p=Number(selectedMechanic?.commissionPercent);return Number.isFinite(p)?Math.min(100,Math.max(0,p)):20}
function clientByName(n){return state.clients.find(c=>norm(c.name)===norm(n))}function clientById(id){return id?state.clients.find(c=>String(c.id||"")===String(id)):undefined}
function normPlate(p){return String(p||"").trim().toUpperCase()}
function findPlateOwner(plate){const np=normPlate(plate);if(!np||np==="SEM PLACA")return null;for(const c of state.clients)for(const v of c.vehicles||[])if(normPlate(v.plate)===np)return{client:c,vehicle:v};return null}
function clientSearchResults(){const q=norm($("os-form")?.elements.client.value);if(!q)return[];return state.clients.filter(c=>norm(c.name).includes(q)||(c.phones||[]).some(p=>norm(p).includes(q))).slice(0,6)}
function findProductForWizard(name){const q=norm(name);if(!q)return null;return state.products.find(p=>norm(p.name)===q||(p.code&&norm(p.code)===q))||null}
function talaoRowHtml(type,item=null){
  const name=item?escAttr(item.name):"";
  const unit=item?Number(item.unitValue??item.value):0;
  const value=unit?String(unit).replace(".",","):"";
  const list=type==="part"?' list="talao-products"':"";
  const ph=type==="part"?"Nome da peça":"Nome do serviço";
  const qty=type==="part"?`<input class="talao-item-qty" type="text" inputmode="decimal" autocomplete="off" aria-label="Quantidade" placeholder="1" value="${item&&Number(item.quantity)>1?String(Number(item.quantity)).replace(".",","):""}" />`:"";
  const fromPhoto=item?.fromPhoto?' data-from-photo="1"':"";
  return `<div class="talao-row${type==="part"?" talao-row-part":""}${item?.fromPhoto?" talao-row-photo":""}" data-talao-row="${type}"${fromPhoto}><input class="talao-item-name" type="text" autocomplete="off"${list} placeholder="${ph}" value="${name}" />${qty}<input class="talao-item-value" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${value}" /><button class="talao-remove" data-action="talao-remove-row" type="button" aria-label="Remover linha">×</button></div>`;
}
function talaoAddRow(type,item=null,focus=false){
  const box=$(type==="part"?"talao-parts":"talao-services");if(!box)return null;
  box.insertAdjacentHTML("beforeend",talaoRowHtml(type,item));
  const row=box.lastElementChild;
  if(focus)row.querySelector(".talao-item-name")?.focus();
  return row;
}
function talaoRowsData(){
  return [...document.querySelectorAll("[data-talao-row]")].map(row=>({
    type:row.dataset.talaoRow,
    name:row.querySelector(".talao-item-name")?.value.trim()||"",
    rawValue:row.querySelector(".talao-item-value")?.value.trim()||"",
    rawQty:row.querySelector(".talao-item-qty")?.value.trim()||"",
    row
  }));
}
// Funcao pura (testavel sem tela): transforma as linhas escritas em itens
// no esquema canonico. Linha em branco e ignorada, como no talao. Peca com
// nome ou codigo igual ao cadastro ganha o vinculo com o produto e, sem
// valor escrito, usa o preco do cadastro. Valor sem nome e valor invalido
// viram erro com a linha, para a tela apontar onde corrigir.
function talaoItemsFromRows(rows,products){
  const items=[];
  for(const r of rows){
    const name=String(r.name||"").trim();
    const raw=String(r.rawValue??"").trim();
    if(!name&&!raw)continue;
    if(!name)return{error:"Escreva o nome do serviço ou da peça, ou apague o valor da linha.",row:r.row||null};
    let prod=null;
    if(r.type==="part"){
      const q=norm(name);
      prod=(products||[]).find(p=>norm(p.name)===q||(p.code&&norm(p.code)===q))||null;
    }
    let v;
    if(prod&&raw==="")v=Number(prod.price||0);
    else{v=parseValorBR(raw);if(raw!==""&&!Number.isFinite(v))return{error:"Informe um valor válido, por exemplo 10,50",row:r.row||null}}
    if(!Number.isFinite(v)||v<0)return{error:"Informe um valor maior ou igual a zero",row:r.row||null};
    let qty=1;
    if(r.type==="part"&&String(r.rawQty??"").trim()!==""){qty=parseValorBR(r.rawQty);if(!Number.isFinite(qty)||qty<=0)return{error:"Informe uma quantidade válida, por exemplo 2",row:r.row||null}}
    items.push({type:r.type,name,value:Math.round(v*qty*100)/100,quantity:qty,unitValue:v,productId:prod?.id||null,productCode:prod?.code||""});
  }
  return{items};
}
function talaoTotals(items){
  const labor=items.filter(x=>x.type==="service").reduce((s,x)=>s+Number(x.value||0),0);
  const parts=items.filter(x=>x.type==="part").reduce((s,x)=>s+Number(x.value||0),0);
  return{labor,parts,total:labor+parts};
}
function renderTalaoTotals(){
  const {items}=talaoItemsFromRows(talaoRowsData(),state.products);
  const t=talaoTotals(items||[]);
  const disc=parseValorBR($("os-form")?.elements.discount?.value||"");
  const net=Math.max(0,t.total-(Number.isFinite(disc)?disc:0));
  if($("talao-labor-total"))$("talao-labor-total").textContent=money(t.labor);
  if($("talao-parts-total"))$("talao-parts-total").textContent=money(t.parts);
  if($("talao-total"))$("talao-total").textContent=money(net);
}
let _talaoDatalistSig="";
function renderTalaoDatalists(){
  // Cache: abrir a OS nao reconstrói milhares de opcoes se nada mudou.
  const sig=[state.clients.length,state.clients[state.clients.length-1]?.id||"",state.clients[state.clients.length-1]?.name||"",state.products.length,state.products[state.products.length-1]?.id||"",state.products[state.products.length-1]?.name||"",state.products.reduce((a,p)=>a+Number(p.stockQty||0),0)].join("|");
  if(sig===_talaoDatalistSig)return;_talaoDatalistSig=sig;
  const clients=$("talao-clients");if(clients)clients.innerHTML=state.clients.slice(0,500).map(c=>`<option value="${escAttr(c.name)}">${escHtml(c.phones?.[0]||"")}</option>`).join("");
  const vehicles=$("talao-vehicles");
  if(vehicles){
    const names=[...new Set(state.clients.flatMap(c=>(c.vehicles||[]).map(v=>v.name)).filter(Boolean))].slice(0,300);
    vehicles.innerHTML=names.map(n=>`<option value="${escAttr(n)}"></option>`).join("");
  }
  const products=$("talao-products");
  if(products)products.innerHTML=state.products.slice(0,500).map(p=>`<option value="${escAttr(p.name)}">${escHtml(p.code||"")} · ${money(p.price)} · Estoque: ${Number(p.stockQty||0)}</option>`).join("");
}
function renderMechanicCards(){
  const sel=$("talao-mechanic");if(!sel)return;
  const current=selectedMechanic?.name||sel.value||state.mechanics[0]?.name||"";
  sel.innerHTML=state.mechanics.map(m=>`<option ${m.name===current?"selected":""}>${escHtml(m.name)}</option>`).join("")+`<option ${current&&state.mechanics.some(m=>m.name===current)?"":"selected"}>A definir</option>`;
}
function renderClientResults(){
  const box=$("talao-client-suggestions");if(!box)return;
  const typed=$("os-form").elements.client.value.trim();
  const r=clientSearchResults().filter(c=>norm(c.name)!==norm(typed));
  box.innerHTML=r.length?`<span class="talao-suggest-label">Clientes já cadastrados:</span>`+r.map(c=>`<button class="talao-chip" data-action="talao-pick-client" data-id="${escAttr(String(c.id||""))}" data-client="${escAttr(c.name)}" type="button"><strong>${escHtml(c.name)}</strong><span>${escHtml(c.phones?.[0]||"Sem telefone")}</span></button>`).join(""):"";
}
function renderVehiclePick(){
  const box=$("talao-vehicle-suggestions");if(!box)return;
  const vs=selectedClient?.vehicles||[];
  box.innerHTML=vs.length>1?`<span class="talao-suggest-label">Veículos deste cliente:</span>`+vs.map(v=>`<button class="talao-chip" data-action="talao-pick-vehicle" data-plate="${escAttr(v.plate)}" type="button"><strong>${escHtml(v.name)}</strong><span>${escHtml(v.plate)}</span></button>`).join(""):"";
}
function talaoFillVehicle(v){
  if(!v)return;
  const f=$("os-form").elements;
  f.newVehicleName.value=v.name||"";f.newVehiclePlate.value=v.plate==="Sem placa"?"":(v.plate||"");f.newVehicleColor.value=v.color==="Cor nao informada"?"":(v.color||"");
  selectedVehicle=v;
}
function selectClient(c){
  if(!c)return false;
  selectedClient=c;
  const f=$("os-form").elements;
  f.client.value=c.name;
  if(c.phones?.[0])f.phone.value=c.phones[0];
  const vs=c.vehicles||[];
  if(vs.length===1)talaoFillVehicle(vs[0]);
  renderClientResults();renderVehiclePick();
  return true;
}

// Lancamento de pecas pela foto da nota (aprovado por Eder em 2026-12-28):
// fotografa a nota, a IA le os itens no servidor e as linhas de pecas sao
// preenchidas para conferir e corrigir antes de salvar. Nada e salvo sem
// o Salvar OS, e o lancamento da foto pode ser desfeito.
let talaoPhotoReading=false;
function talaoPhotoStatus(msg){const el=$("talao-photo-status");if(el)el.textContent=msg||""}
function talaoPhotoItemsToRows(itens,products){
  return (itens||[]).map(it=>{
    const nome=String(it.nome||"").trim();
    const codigo=String(it.codigo||"").trim();
    const prod=(products||[]).find(p=>(codigo&&norm(p.code)===norm(codigo))||norm(p.name)===norm(nome))||null;
    const qty=Number(it.quantidade)>0?Number(it.quantidade):1;
    const unit=prod&&Number(prod.price)>0?Number(prod.price):Number(it.valorUnitario||0);
    return{name:prod?prod.name:nome,quantity:qty,unitValue:unit,value:Math.round(unit*qty*100)/100,fromPhoto:true,confianca:it.confianca??null,productId:prod?.id||null};
  }).filter(x=>x.name);
}
async function talaoCompressPhoto(file){
  const bmp=await createImageBitmap(file).catch(()=>null);
  const img=bmp||await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
  const w0=img.width,h0=img.height,scale=Math.min(1,1600/Math.max(w0,h0));
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(w0*scale);canvas.height=Math.round(h0*scale);
  const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL("image/jpeg",0.85);
}
async function talaoReadPhotoParts(file){
  if(!file||talaoPhotoReading)return;
  if(!window.BOAMEC_BACKEND?.enabled){toast("A leitura pela foto precisa do login conectado. Lance as peças na mão.");return}
  talaoPhotoReading=true;
  const btn=document.querySelector("[data-action='talao-photo-parts']");
  if(btn){btn.disabled=true;btn.textContent="Lendo a foto da nota..."}
  talaoPhotoStatus("Lendo a foto. Aguarde um pouco.");
  try{
    const imagem=await talaoCompressPhoto(file);
    const {data,error}=await window.BOAMEC_BACKEND.client.auth.getSession();
    if(error||!data.session)throw new Error("Sua sessão expirou. Entre novamente.");
    const resp=await fetch("/api/os/ler-nota-pecas",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${data.session.access_token}`},body:JSON.stringify({imagem})});
    const dados=await resp.json().catch(()=>({}));
    if(!resp.ok)throw new Error(dados.error||"Não foi possível ler a foto. Lance as peças na mão.");
    const rows=talaoPhotoItemsToRows(dados.itens,state.products);
    if(!rows.length)throw new Error("Não consegui ler peças nessa foto. Tente outra foto ou lance na mão.");
    // Remove linhas de peca em branco e acrescenta as lidas, destacadas.
    document.querySelectorAll("#talao-parts [data-talao-row]").forEach(r=>{if(!r.querySelector(".talao-item-name").value.trim()&&!r.querySelector(".talao-item-value").value.trim())r.remove()});
    rows.forEach(item=>talaoAddRow("part",item));
    talaoAddRow("part");
    const undo=$("talao-photo-undo");if(undo)undo.hidden=false;
    renderTalaoTotals();
    const duvidosas=rows.filter(r=>r.confianca!==null&&r.confianca<0.7).length;
    talaoPhotoStatus(`${rows.length} ${rows.length===1?"peça lançada":"peças lançadas"} da foto, destacadas abaixo. Confira nome, quantidade e valor antes de salvar.${duvidosas?" Atenção redobrada: a leitura ficou em dúvida em parte dos itens.":""}`);
    document.querySelector("#talao-parts [data-from-photo] .talao-item-name")?.focus();
  }catch(err){
    talaoPhotoStatus("");
    toast(err.message||"Não foi possível ler a foto. Lance as peças na mão.");
  }finally{
    talaoPhotoReading=false;
    if(btn){btn.disabled=false;btn.textContent="Lançar peças pela foto da nota"}
    const input=$("talao-photo-input");if(input)input.value="";
  }
}
function talaoUndoPhotoParts(){
  document.querySelectorAll("#talao-parts [data-from-photo]").forEach(r=>r.remove());
  if(!document.querySelector("#talao-parts [data-talao-row]"))talaoAddRow("part");
  const undo=$("talao-photo-undo");if(undo)undo.hidden=true;
  talaoPhotoStatus("Lançamento da foto desfeito.");
  renderTalaoTotals();
}
function renderWizard(){renderTalaoDatalists();renderMechanicCards();renderTalaoTotals()}
function renderWizardItems(){renderTalaoTotals()}
function renderWizardSummary(){renderTalaoTotals()}
function renderPartProductOptions(){renderTalaoDatalists()}
function focusStepStart(){$("os-form")?.elements.client.focus()}
function addWizardItem(type){talaoAddRow(type,null,true)}
function nextWizardStep(){return saveTalao(false)}
function startWizard(o=null){
  editingOrderId=o?.id||null;currentStep=0;convertingAppointmentId=null;
  selectedClient=o?clientByName(o.client)||null:null;
  selectedVehicle=o?{name:o.vehicle,plate:o.plate,color:o.color}:null;
  selectedMechanic=o?(state.mechanics.find(m=>m.name===o.mechanic)||null):(state.mechanics[0]||null);
  wizardItems=[];
  $("wizard-kicker").textContent=o?`Editar OS #${o.id}`:"Nova OS";
  $("new-os-title").textContent=o?"Alterar ordem de serviço":"Lançar ordem de serviço";
  const form=$("os-form"),f=form.elements;
  form.reset();
  f.client.value=o?.client||"";
  f.phone.value=o?.phone||"";
  f.newVehicleName.value=o?.vehicle||"";
  f.newVehiclePlate.value=o&&o.plate!=="Sem placa"?o.plate:"";
  f.newVehicleColor.value=o&&o.color!=="Cor nao informada"?o.color:"";
  f.openedDate.value=o?.openedAt?localDateStr(new Date(o.openedAt)):dateInput(0);
  f.km.value=o?.km||"";
  f.situation.value=o?.status||"Aberta";
  if(!f.situation.value&&o?.status){const opt=document.createElement("option");opt.textContent=o.status;f.situation.appendChild(opt);f.situation.value=o.status}
  if(!f.situation.value)f.situation.value="Aberta";
  f.customerComplaint.value=o?.complaint||"";
  if(f.diagnosis)f.diagnosis.value=o?.diagnosis||"";
  if(f.discount)f.discount.value=o?.discount?String(Number(o.discount)).replace(".",","):"";
  $("talao-services").innerHTML="";$("talao-parts").innerHTML="";
  const services=o?.services||[],parts=o?.parts||[];
  services.forEach(x=>talaoAddRow("service",x));
  for(let i=services.length;i<4;i++)talaoAddRow("service");
  parts.forEach(x=>talaoAddRow("part",x));
  for(let i=parts.length;i<3;i++)talaoAddRow("part");
  $("talao-client-suggestions").innerHTML="";$("talao-vehicle-suggestions").innerHTML="";talaoPhotoStatus("");{const u=$("talao-photo-undo");if(u)u.hidden=true}
  renderWizard();
  if(o)renderVehiclePick();
}
let talaoSaving=false;
async function saveTalao(printAfter=false){
  if(talaoSaving)return null;
  const f=$("os-form").elements;
  const clientName=f.client.value.trim();
  if(!clientName){toast("Escreva o nome do cliente.");f.client.focus();return null}
  const vehicleName=f.newVehicleName.value.trim();
  const plate=normPlate(f.newVehiclePlate.value);
  if(!vehicleName&&!plate){toast("Escreva o veículo ou a placa.");f.newVehicleName.focus();return null}
  const collected=talaoItemsFromRows(talaoRowsData(),state.products);
  if(collected.error){toast(collected.error);collected.row?.querySelector(".talao-item-name")?.focus();return null}
  const sit=f.situation.value||"Aberta";
  if(!collected.items.length&&osNeedsItems(sit)){toast("Escreva ao menos um serviço ou peça antes de salvar.");document.querySelector("[data-talao-row='service'] .talao-item-name")?.focus();return null}
  // Peca do estoque: confere a quantidade total por produto antes de
  // salvar, para nao baixar alem do que existe.
  const qtyByProduct=new Map();
  for(const it of collected.items)if(it.productId)qtyByProduct.set(String(it.productId),(qtyByProduct.get(String(it.productId))||0)+Number(it.quantity||1));
  for(const [pid,qty] of qtyByProduct){
    const prod=state.products.find(p=>String(p.id)===pid);
    if(prod&&Number.isFinite(Number(prod.stockQty))&&Number(prod.stockQty)<qty){toast(`Produto ${prod.name} sem estoque suficiente.`);return null}
  }
  const owner=plate?findPlateOwner(plate):null;
  const existing=clientByName(clientName);
  if(owner&&existing&&owner.client!==existing){toast(`Placa ${plate} já cadastrada para ${owner.client.name}. Confira o cliente.`);return null}
  if(owner&&!existing&&norm(owner.client.name)!==norm(clientName)){toast(`Placa ${plate} já cadastrada para ${owner.client.name}. Confira o cliente.`);return null}
  // Cliente novo nasce aqui, ao salvar, sem sair da tela. Cliente que ja
  // existe reaproveita o cadastro e recebe o telefone escrito.
  const phone=f.phone.value.trim();
  if(existing){
    selectedClient=existing;
    if(phone&&!(existing.phones||[]).includes(phone)){
      selectedClient={...existing,phones:[phone,...(existing.phones||[])]};
      await saveClientRecord(selectedClient);
      selectedClient=clientByName(clientName)||selectedClient;
    }
  }else{
    selectedClient={name:clientName,phones:phone?[phone]:[],address:"",vehicles:[]};
    await saveClientRecord(selectedClient);
    selectedClient=clientByName(clientName)||selectedClient;
  }
  selectedVehicle={name:vehicleName||owner?.vehicle.name||"Veiculo",plate:plate||"Sem placa",color:f.newVehicleColor.value.trim()||owner?.vehicle.color||"Cor nao informada"};
  selectedMechanic=state.mechanics.find(m=>m.name===$("talao-mechanic").value)||null;
  wizardItems=collected.items;
  const disc=parseValorBR(f.discount?.value||"");
  sheetDiscountValue=Number.isFinite(disc)?disc:0;
  talaoSaving=true;
  let order=null;
  try{order=await saveCurrentOrder()}finally{talaoSaving=false;sheetDiscountValue=null}
  if(order&&printAfter)printPreview(order.id);
  return order||null;
}
async function saveCurrentOrder(){
  const f=$("os-form").elements;
  // A5: bloqueia OS vazia — exige cliente real e veiculo real; item so
  // e exigido quando a situacao ja pressupoe servico definido (antes do
  // diagnostico salva sem itens). Nome digitado sem selecao cria o
  // cliente (A17).
  if(!selectedClient){
    const typed=f.client.value.trim();
    if(!typed){toast("Selecione ou cadastre o cliente antes de salvar.");return}
    const c={name:typed,phones:[],address:"",vehicles:[]};
    await saveClientRecord(c);selectedClient=c;
  }
  if(!selectedVehicle){
    const nv={name:f.newVehicleName.value.trim(),plate:normPlate(f.newVehiclePlate.value),color:f.newVehicleColor.value.trim()};
    if(nv.name||nv.plate){const owner=nv.plate?findPlateOwner(nv.plate):null;if(owner&&owner.client!==selectedClient){toast(`Placa ${nv.plate} ja cadastrada para ${owner.client.name}.`);return}selectedVehicle={name:nv.name||"Veiculo",plate:nv.plate||"Sem placa",color:nv.color||"Cor nao informada"};}
  }
  if(!selectedVehicle){toast("Selecione ou cadastre o veículo antes de salvar.");return}
  // A5: bloqueia OS vazia quando a situacao ja pressupoe servico
  // definido; antes do diagnostico salva sem itens e eles entram depois.
  if(!wizardItems.length&&osNeedsItems(f.situation.value||"Aguardando aprovação")){toast("Adicione ao menos um serviço ou peça antes de salvar.");return}
  // A17: o veiculo novo passa a ser salvo no cliente.
  if(selectedClient&&selectedVehicle&&!(selectedClient.vehicles||[]).some(v=>v.plate===selectedVehicle.plate)){
    selectedClient.vehicles=[...(selectedClient.vehicles||[]),selectedVehicle];
    await saveClientRecord(selectedClient);
  }
  const t=wizardItems.reduce((s,x)=>s+Number(x.value||0),0);
  const old=state.orders.find(o=>o.id===editingOrderId);
  // B11: na edicao, a situacao pode nao ter opcao no select (ex.:
  // "Finalizada" vinda do banco) — o select fica sem valor e a OS
  // perderia a situacao; preserva a anterior nesse caso. A chave e
  // sempre recalculada, na criacao e na edicao.
  const sit=f.situation.value||old?.status||"Aguardando aprovação";
  const key=statusKeyFromStatus(sit);
  const id=old?.id||String(++state.sequence).padStart(4,"0");
  const laborVal=wizardItems.filter(x=>x.type==="service").reduce((s,x)=>s+Number(x.value||0),0);
  const commPct=currentCommissionPercent();
  // A6: mecanico vem da selecao (antes lia o card fixo "Carlos"); na
  // edicao, preserva o mecanico da OS quando nada foi selecionado.
  const mechanic=selectedMechanic?.name||old?.mechanic||"A definir";
  // B15: itens no esquema canonico (quantity/unitValue com padrao, sem
  // depender dos fallbacks do sync) — o mesmo esquema do load (B7).
  const order={...old,id,client:selectedClient.name,phone:selectedClient?.phones?.[0]||old?.phone||"",plate:selectedVehicle.plate,vehicle:selectedVehicle.name,color:selectedVehicle.color,mechanic,status:sit,statusKey:key,value:t,openedAt:old?.openedAt||(f.openedDate?.value?new Date(f.openedDate.value+"T12:00:00").toISOString():new Date().toISOString()),km:f.km.value,complaint:f.customerComplaint.value,diagnosis:f.diagnosis?.value?.trim()||old?.diagnosis||"",paid:sit==="Paga"?true:(old?.paid||false),commissionPercent:commPct,discount:sheetDiscountValue??old?.discount??0,services:wizardItems.filter(x=>x.type==="service").map(({name,value,quantity,unitValue})=>({name,value,quantity:Number(quantity||1),unitValue:Number(unitValue??value??0)})),parts:wizardItems.filter(x=>x.type==="part").map(({name,value,quantity,unitValue,productId,productCode})=>({name,value,quantity:Number(quantity||1),unitValue:Number(unitValue??value??0),productId,productCode}))};
  state.orders=state.orders.filter(o=>o.id!==id);state.orders.unshift(order);
  // A9: OS vinda de agendamento — remove o agendamento (local e Supabase)
  // agora que a OS existe de fato.
  if(convertingAppointmentId){
    const apptId=convertingAppointmentId;convertingAppointmentId=null;
    state.appointments=state.appointments.filter(x=>x.id!==apptId);
    if(window.BOAMEC_BACKEND?.enabled){try{const ok=await window.BOAMEC_BACKEND.syncDeleteAppointment(apptId);if(ok===false)toast("OS salva, mas o agendamento nao foi removido do servidor.")}catch(err){console.error("[BOAMEC] Erro ao remover agendamento convertido:",err)}}
  }
  saveState();
  // A13: aguarda o sync antes do toast de sucesso; a falha nao apaga a OS
  // local, mas avisa que ela ficou so neste aparelho.
  let synced=true;
  if(window.BOAMEC_BACKEND?.enabled){
    try{const r=await window.BOAMEC_BACKEND.syncSaveOrder(order);if(r===false)synced=false}catch(err){console.error("[BOAMEC] Erro ao sincronizar OS:",err);synced=false}
  }
  // M16: baixa de estoque das pecas que vieram do cadastro de produtos
  // (produto_id gravado no item). Local primeiro; o sync reenvia o
  // cadastro com o estoque atualizado (mesmo padrao do PDV). A falha no
  // sync do estoque nao desfaz a OS, apenas avisa.
  // B7: a baixa e pela diferenca em relacao a versao anterior da OS
  // (old.parts) — antes, cada salvamento descontava a quantidade cheia,
  // entao reeditar uma OS descontava o estoque duas vezes. Com o B7, as
  // pecas recarregadas voltam a ter productId, e sem este guarda a
  // re-edicao apos reload descontaria de novo. So desconta acrescimos;
  // nunca repoe estoque ao reduzir a quantidade.
  const oldQtyByProduct=new Map();
  for(const op of (old?.parts||[])){
    if(!op.productId)continue;
    const k=String(op.productId);
    oldQtyByProduct.set(k,(oldQtyByProduct.get(k)||0)+Math.max(1,Number(op.quantity||1)));
  }
  const productParts=order.parts.filter(p=>p.productId);
  if(productParts.length){
    let stockChanged=false;
    for(const p of productParts){
      const prod=state.products.find(x=>String(x.id)===String(p.productId));
      if(!prod)continue;
      const qty=Math.max(1,Number(p.quantity||1))-(oldQtyByProduct.get(String(p.productId))||0);
      if(qty<=0)continue;
      prod.stockQty=Math.max(0,Number(prod.stockQty||0)-qty);stockChanged=true;
    }
    if(stockChanged){
      saveState();
      if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.syncSaveProducts==="function"){
        try{await window.BOAMEC_BACKEND.syncSaveProducts(state.products)}catch(err){console.error("[BOAMEC] Erro ao sincronizar estoque apos OS:",err);toast("Estoque atualizado apenas neste aparelho: nao foi possivel sincronizar.")}
      }
    }
  }
  // A7: registro local de comissao com o percentual do mecanico (antes so
  // existia no Supabase, apos reload, e sempre com 20% fixo). Criado apos
  // o sync para que o osDbId ja esteja preenchido.
  if(laborVal>0&&mechanic!=="A definir"){
    // B6: comissao local com os campos canonicos minusculos
    // (mechanic, percent, value) — o percentual nao era guardado local.
    const comm={id:`c-${id}`,mechanic,percent:commPct,orderId:id,osDbId:order.dbId||null,value:Math.round(laborVal*commPct/100*100)/100,paid:order.paid};
    // B9: uma so comissao por OS — remove qualquer registro anterior da
    // mesma OS (ex.: o carregado do Supabase, com id remoto) antes de
    // registrar o do mecanico selecionado. Sem isso, editar uma OS cuja
    // comissao ja tinha vindo do servidor duplicava o registro (o local
    // c-<id> somava ao remoto). Nao ha campo de "mecanico principal" no
    // assistente: vale o mecanico selecionado no card.
    state.commissions=state.commissions.filter(c=>c.orderId!==id&&!(order.dbId&&c.osDbId===order.dbId));state.commissions.push(comm);
    saveState();
  } else {
    // B9: sem mao de obra ou sem mecanico nao ha comissao — remove a
    // antiga da OS (o sync apaga a linha remota); sem isso ela ficava
    // listada apos a edicao.
    const _before=state.commissions.length;
    state.commissions=state.commissions.filter(c=>c.orderId!==id&&!(order.dbId&&c.osDbId===order.dbId));
    if(state.commissions.length!==_before)saveState();
  }
  renderAll();setScreen("home");
  toast(synced?(editingOrderId?"OS atualizada":"OS salva"):"OS salva apenas neste aparelho: nao foi possivel sincronizar com o servidor.");
  return order;
}
// Central de suporte: guias passo a passo, canais de contato e envio de
// sugestao por e-mail (sem servidor de chamados).
const SUPPORT_EMAIL="suporte@boasolucoesdigitais.com.br";
const SUPPORT_WHATSAPP="5561983425490";
const SUPPORT_GUIDES=[
 {id:"nova-os",title:"Lançar uma nova OS",steps:["Toque em Nova OS no menu lateral.","Escreva o nome do cliente. Se ele já for cadastrado, toque no nome que aparece para preencher telefone e veículo. Se for novo, escreva normalmente: o cadastro é feito ao salvar.","Escreva veículo, placa, telefone, data e KM no topo da tela.","Em Serviços prestados, escreva o serviço e o valor em cada linha. Aperte Enter no valor para ir para a próxima linha.","Em Peças, escreva a peça e o valor. Se a peça for do estoque, o preço vem do cadastro.","Confira o total, escreva a OBS, escolha o mecânico e toque em Salvar OS."]},
 {id:"editar-os",title:"Editar uma OS e incluir serviços e peças",steps:["Na tela Início ou na Busca, toque em Editar na OS.","Altere cliente, veículo, placa, KM, Situação, mecânico ou diagnóstico.","Em Serviços e Peças, digite o nome e o valor e toque em Inserir. Na peça, busque por código ou nome para puxar o preço do cadastro.","Confira o desconto e o total e toque em Salvar OS."]},
 {id:"agenda",title:"Agendar um serviço e ver o dia",steps:["Toque em Agenda no menu lateral.","Toque numa data da semana para ver os serviços agendados daquele dia.","Para agendar, toque em Agendar serviço, preencha cliente, data, hora e serviço e salve.","Para transformar um agendamento em OS, toque em Virar OS no agendamento."]},
 {id:"pdv",title:"Vender no PDV",steps:["Abra o PDV no menu lateral.","Abra o caixa antes de finalizar a venda.","Busque o produto ou serviço, informe a quantidade e adicione.","Confira o total, escolha a forma de pagamento e finalize a venda."]},
 {id:"produtos",title:"Cadastrar produtos e controlar o estoque",steps:["Abra Produtos no menu lateral.","Toque em Novo produto e preencha nome, código, preço de venda e estoque.","Use Movimentar para registrar entradas, saídas e ajustes de estoque.","Use Nova contagem para conferir o estoque físico com o sistema."]},
 {id:"financeiro",title:"Receber uma OS e acompanhar o financeiro",steps:["Para receber uma OS, toque em Receber na OS, informe o desconto e a forma de pagamento e confirme.","No Financeiro você acompanha os valores a receber, as contas a pagar e as comissões dos mecânicos.","Em Relatórios você vê o total de OS, a receita e as comissões do período."]}
];
function openSupport(){
  showModal("Suporte","Central de suporte",`<div class="support-modal">
    <div class="support-hero"><strong>Suporte BOAMEC</strong><span>Encontre uma resposta agora ou fale diretamente com nossa equipe.</span><span class="support-hero-note"><span data-icon="user-check"></span>Atendimento humano</span></div>
    <h3>Ajuda imediata</h3>
    <p class="support-sub">Consulte os guias antes de abrir um chamado.</p>
    <div class="support-guides">${SUPPORT_GUIDES.map(g=>`<button class="support-guide" data-action="support-guide" data-guide="${g.id}" type="button"><span data-icon="file"></span><span><strong>${escHtml(g.title)}</strong><span>Guia passo a passo</span></span><span class="support-arrow">›</span></button>`).join("")}</div>
    <div id="support-guide-detail"></div>
    <h3>Fale com a equipe</h3>
    <p class="support-sub">Escolha o canal mais adequado para sua necessidade.</p>
    <div class="support-channels">
      <a class="support-channel" href="https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent("Olá! Preciso de ajuda com o BOAMEC.")}" target="_blank" rel="noopener noreferrer"><span class="support-channel-icon whatsapp"><span data-icon="message"></span></span><span><strong>WhatsApp</strong><span>(61) 98342-5490</span></span></a>
      <a class="support-channel" href="mailto:${SUPPORT_EMAIL}"><span class="support-channel-icon mail"><span data-icon="mail"></span></span><span><strong>E-mail</strong><span>${SUPPORT_EMAIL}</span></span></a>
      <button class="support-channel" data-action="support-suggestion" type="button"><span class="support-channel-icon suggestion"><span data-icon="lightbulb"></span></span><span><strong>Enviar sugestão</strong><span>Sugestão, erro ou dúvida sobre o sistema</span></span></button>
    </div>
    <div id="support-suggestion-form"></div>
  </div>`,"","wide-modal");
}
/* PWA: instalacao do BOAMEC como aplicativo no celular e no computador. */
let deferredInstallPrompt = null;
function isIOSDevice(){return /iphone|ipad|ipod/i.test(navigator.userAgent || "") && !window.MSStream;}
function isAppInstalled(){return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;}
function updateInstallButton(){
  const b = $("install-app-button");
  if(!b) return;
  const show = !isAppInstalled() && (deferredInstallPrompt || isIOSDevice());
  b.style.display = show ? "" : "none";
}
function setupPwa(){
  if("serviceWorker" in navigator){
    window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
  }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstallPrompt = e; updateInstallButton(); });
  window.addEventListener("appinstalled", () => { deferredInstallPrompt = null; updateInstallButton(); toast("BOAMEC instalado!"); });
  updateInstallButton();
}
async function handleInstallApp(){
  if(deferredInstallPrompt){
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    updateInstallButton();
    try{ await promptEvent.prompt(); await promptEvent.userChoice; }catch{}
    return;
  }
  if(isIOSDevice()){
    showModal("Instalar aplicativo", "Instalar no iPhone", `<p>Para instalar o BOAMEC no iPhone, toque em <strong>Compartilhar</strong> no navegador e depois em <strong>Adicionar à Tela de Início</strong>.</p>`, `<button class="primary-button" data-action="close-modal" type="button">Entendi</button>`);
    return;
  }
  toast("Para instalar, abra o menu do navegador e toque em Instalar aplicativo.");
}
function showSupportGuide(id){const g=SUPPORT_GUIDES.find(x=>x.id===id);const el=$("support-guide-detail");if(!g||!el)return;el.innerHTML=`<div class="support-guide-detail"><strong>${escHtml(g.title)}</strong><ol>${g.steps.map(s=>`<li>${escHtml(s)}</li>`).join("")}</ol></div>`}
function openSupportSuggestion(){const el=$("support-suggestion-form");if(!el)return;el.innerHTML=`<div class="support-suggestion"><label class="field"><span>Tipo</span><select id="support-suggestion-type"><option>Sugestão</option><option>Erro</option><option>Dúvida</option></select></label><label class="field"><span>Assunto</span><input id="support-suggestion-subject" placeholder="Ex: Campo de desconto na OS" /></label><label class="field"><span>Mensagem</span><textarea id="support-suggestion-message" rows="4" placeholder="Descreva sua sugestão, o erro ou a dúvida..."></textarea></label><button class="danger" data-action="send-support-suggestion" type="button">Enviar sugestão</button></div>`}
function sendSupportSuggestion(){
  const type=$("support-suggestion-type")?.value||"Sugestão";
  const subject=($("support-suggestion-subject")?.value||"").trim();
  const message=($("support-suggestion-message")?.value||"").trim();
  if(!message){toast("Escreva sua mensagem antes de enviar.");return}
  const mailSubject=`[BOAMEC] ${type}${subject?": "+subject:""}`;
  const body=`${message}\n\n---\nEnviado pela Central de suporte do BOAMEC.`;
  location.href=`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(body)}`;
  toast("Abrindo seu e-mail para enviar a sugestão.");
}
function renderFinance(){document.querySelectorAll(".finance-panel").forEach(p=>p.classList.remove("active"));$(`finance-panel-${state.financeTab}`)?.classList.add("active");document.querySelectorAll("[data-action='finance-tab']").forEach(b=>b.classList.toggle("active",b.dataset.tab===state.financeTab));$("finance-receivable").textContent=money(state.orders.filter(o=>!o.paid).reduce((s,o)=>s+total(o),0));$("finance-payables-total").textContent=money(state.payables.filter(p=>!p.paid).reduce((s,p)=>s+p.value,0));$("finance-commissions").textContent=money(state.commissions.filter(c=>!c.paid).reduce((s,c)=>s+c.value,0));$("finance-paid-today").textContent=money(state.orders.filter(o=>o.paid&&localDateStr(new Date(o.paidAt||o.openedAt||Date.now()))===dateInput(0)).reduce((s,o)=>s+total(o),0));$("payments").innerHTML=state.orders.filter(o=>paymentFilter==="all"?true:paymentFilter==="pending"?!o.paid:o.paid).slice(0,100).map(o=>`<div class="payment-card"><div><strong>OS #${o.code||o.id} · ${escHtml(o.client)}</strong><span>${veh(o)} · ${escHtml(o.status)}</span></div><strong>${money(total(o))}</strong><button data-action="receive-order" data-id="${o.id}" type="button">Receber</button></div>`).join("")||'<div class="empty-state">Nada pendente.</div>';
  // A15: o botao "Filtrar" alterna Todos / Pendentes / Pagos e mostra o
  // filtro atual.
  const filterBtn=document.querySelector("[data-action='toggle-payment-filter']");
  if(filterBtn)filterBtn.textContent=paymentFilter==="all"?"Filtrar: Todos":paymentFilter==="pending"?"Filtrar: Pendentes":"Filtrar: Pagos";$("payables").innerHTML=state.payables.slice(0,100).map(p=>`<div class="payment-card"><div><strong>${escHtml(p.description)}</strong><span>${escHtml(p.category)} · ${escHtml(p.dueDate)} · ${p.paid?"Pago":"Pendente"}</span></div><strong>${money(p.value)}</strong>${p.paid?'<span class="status paid">Pago</span>':`<button data-action="pay-payable" data-id="${p.id}" type="button">Pagar</button>`}</div>`).join("");renderCommissions()}
function renderCommissions(){const sel=$("commission-mechanic-filter");if(sel){sel.innerHTML='<option value="all">Todos os mecanicos</option>'+state.mechanics.map(m=>`<option value="${m.name}">${m.name}</option>`).join("");sel.value=state.commissionMechanicFilter||"all"}const list=state.commissions.filter(c=>(!state.commissionMechanicFilter||state.commissionMechanicFilter==="all"||c.mechanic===state.commissionMechanicFilter)&&(state.financeCommissionFilter==="all"||(state.financeCommissionFilter==="paid"?c.paid:!c.paid)));$("commission-summary").innerHTML=state.mechanics.map(m=>{const l=state.commissions.filter(c=>c.mechanic===m.name);return`<article><strong>${escHtml(m.name)}</strong><span>Pendente: ${money(l.filter(c=>!c.paid).reduce((s,c)=>s+c.value,0))} · Pago: ${money(l.filter(c=>c.paid).reduce((s,c)=>s+c.value,0))}</span></article>`}).join("");$("commissions").innerHTML=list.slice(0,100).map(c=>`<div class="payment-card"><label><input type="checkbox" data-commission-check="${c.id}" ${c.paid?"disabled":""}/> <strong>${escHtml(c.mechanic)}</strong><span>OS #${c.orderId} · ${c.paid?"Pago":"Pendente"}</span></label><strong>${money(c.value)}</strong>${c.paid?'<span class="status paid">Pago</span>':`<button data-action="pay-commission" data-id="${c.id}" type="button">Pagar</button>`}</div>`).join("")||'<div class="empty-state">Nenhuma comissao.</div>';updateSelectedCommissionTotal()}
// Central de relatorios (modelo AutoGest, adaptado ao que o BOAMEC tem:
// sem Fiscal e sem Compras, porque o sistema nao emite nota fiscal nem
// faz pedido de compra; a previa com metricas e lista na tela foi mantida,
// o AutoGest so mostra os dados dentro do arquivo baixado).
const REPORT_AREAS=[
 {id:"sales",title:"Vendas e serviços",reports:[
  {id:"orders",title:"Ordens de serviço",desc:"Situação, valores, pagamentos e responsáveis.",os:true},
  {id:"os-items",title:"Peças e serviços por OS",desc:"Todos os itens lançados nas OS, com quantidade, valores e totais separados por tipo.",os:true},
  {id:"os-parts",title:"Peças vendidas nas OS",desc:"Peças por ordem de serviço, com cliente, placa e descontos aplicados.",os:true},
  {id:"os-services",title:"Serviços vendidos nas OS",desc:"Serviços por ordem de serviço, com quantidade, valor unitário e total líquido.",os:true},
  {id:"pdv-sales",title:"Vendas no PDV",desc:"Vendas, formas de pagamento e estornos."},
  {id:"clients",title:"Clientes",desc:"Cadastros e histórico de atendimento."},
  {id:"vehicles",title:"Veículos",desc:"Frota atendida e histórico por placa."}
 ]},
 {id:"finance",title:"Financeiro",reports:[
  {id:"receivable",title:"Contas a receber",desc:"Parcelas em aberto, recebidas e vencidas."},
  {id:"payables",title:"Contas a pagar",desc:"Parcelas em aberto, pagas e vencidas."},
  {id:"cash",title:"Caixa e fechamentos",desc:"Sessões, diferenças, reforços e sangrias."},
  {id:"commissions",title:"Folha e comissões",desc:"Fechamentos e valores por colaborador."}
 ]},
 {id:"inventory",title:"Estoque",reports:[
  {id:"stock-position",title:"Posição de estoque",desc:"Saldo atual, mínimo e valor investido."},
  {id:"stock-movements",title:"Movimentações",desc:"Entradas, saídas, ajustes e origem de cada lançamento."},
  {id:"low-stock",title:"Estoque baixo",desc:"Produtos abaixo do saldo mínimo."},
  {id:"stock-counts",title:"Balanços de estoque",desc:"Contagens abertas, concluídas e divergências."}
 ]}
];
let reportPeriod="month",reportDateBasis="opened",reportOsStatus="all-valid",reportSearch="";
// Periodo padrao: este mes (como no AutoGest).
if(!reportStart&&!reportEnd){const _n=new Date(),_y=_n.getFullYear(),_m=_n.getMonth(),_p=n=>String(n).padStart(2,"0");reportStart=`${_y}-${_p(_m+1)}-01`;reportEnd=`${_y}-${_p(_m+1)}-${new Date(_y,_m+1,0).getDate()}`}
function reportDef(id){for(const a of REPORT_AREAS){const r=a.reports.find(x=>x.id===id);if(r)return r}return REPORT_AREAS[0].reports[0]}
function setReportPeriod(p){reportPeriod=p;const now=new Date(),y=now.getFullYear(),m=now.getMonth(),pad=n=>String(n).padStart(2,"0");if(p==="month"){reportStart=`${y}-${pad(m+1)}-01`;reportEnd=`${y}-${pad(m+1)}-${new Date(y,m+1,0).getDate()}`}else if(p==="prev-month"){const pm=new Date(y,m-1,1);reportStart=`${pm.getFullYear()}-${pad(pm.getMonth()+1)}-01`;reportEnd=`${pm.getFullYear()}-${pad(pm.getMonth()+1)}-${new Date(pm.getFullYear(),pm.getMonth()+1,0).getDate()}`}else if(p==="year"){reportStart=`${y}-01-01`;reportEnd=`${y}-12-31`}else{reportStart="";reportEnd=""}renderReports()}
function reportRangeLabel(){return reportStart||reportEnd?`${reportStart||"..."} a ${reportEnd||"..."}`:"Todo o período"}
function inReportRange(d){if(!d)return false;if(reportStart&&d<reportStart)return false;if(reportEnd&&d>reportEnd)return false;return true}
// Data considerada: abertura (openedAt) ou pagamento (paidAt). O BOAMEC
// nao registra data de conclusao/entrega da OS, por isso essas opcoes
// do AutoGest nao existem aqui.
function orderDate(o){if(reportDateBasis==="paid")return o.paidAt?localDateStr(new Date(o.paidAt)):"";return o.openedAt?localDateStr(new Date(o.openedAt)):o.createdAt?localDateStr(new Date(o.createdAt)):""}
function osStatusOk(o){if(reportOsStatus==="all")return true;if(reportOsStatus==="all-valid")return o.statusKey!=="cancelled"&&o.status!=="Rascunho";if(reportOsStatus==="done")return o.statusKey==="done";if(reportOsStatus==="open")return o.statusKey==="open";if(reportOsStatus==="progress")return o.statusKey==="progress";if(reportOsStatus==="pending")return o.statusKey==="pending";if(reportOsStatus==="paid")return o.statusKey==="paid";return true}
function renderReportList(){const area=REPORT_AREAS.find(a=>a.id===(state.reportArea||"sales"))||REPORT_AREAS[0];const q=norm(reportSearch);const list=area.reports.filter(r=>!q||norm(r.title+" "+r.desc).includes(q));$("report-list").innerHTML=list.map(r=>`<button class="report-list-item ${r.id===(state.reportId||"orders")?"selected":""}" data-action="report-select" data-report="${r.id}" type="button"><strong>${escHtml(r.title)}</strong><small>${escHtml(r.desc)}</small></button>`).join("")||'<div class="empty-state">Nenhum relatório encontrado.</div>'}
function updateReportDownloadButton(){const f=$("report-format")?.value||"csv";const b=$("report-download-btn");if(b)b.textContent=f==="print"?"Imprimir":"Baixar CSV"}
function exportReport(){const def=reportDef(state.reportId||"orders");const format=$("report-format")?.value||"csv";if(format==="print")return window.print();const data=buildReportData(def.id);const esc=v=>`"${String(v??"").replace(/"/g,'""')}"`;const lines=[data.csvHeaders.map(esc).join(";"),...data.csvRows.map(r=>r.map(esc).join(";"))];const blob=new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`boamec-${def.id}-${reportStart||"inicio"}-a-${reportEnd||"fim"}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast("Relatório baixado em CSV.")}
function buildReportData(id){
  const label=reportRangeLabel();
  const osOrders=state.orders.filter(o=>o.origem!=="PDV"&&inReportRange(orderDate(o))&&osStatusOk(o));
  const pdvOrders=state.orders.filter(o=>(o.origem==="PDV"||String(o.code||"").startsWith("PDV-"))&&inReportRange(o.createdAt?localDateStr(new Date(o.createdAt)):""));
  const row=(title,sub)=>({title,sub});
  switch(id){
   case "orders":{
     const gross=osOrders.reduce((s,o)=>s+total(o),0);
     const received=osOrders.filter(o=>o.paid).reduce((s,o)=>s+total(o),0);
     return{metrics:[{label:"Total de OS",value:osOrders.length,small:label},{label:"Valor total",value:money(gross),small:"Emitido"},{label:"Recebido",value:money(received),small:"OS pagas"}],
      rows:osOrders.map(o=>row(`OS #${o.code||o.id} · ${o.client}`,`${veh(o)} · ${o.status} · ${money(total(o))}`)),
      csvHeaders:["OS","Data","Cliente","Veículo","Placa","Situação","Mecânico","Valor","Desconto","Pago"],
      csvRows:osOrders.map(o=>[o.code||o.id,orderDate(o),o.client,o.vehicle||"",o.plate||"",o.status,o.mechanic||"",money(total(o)),money(Number(o.discount||0)),o.paid?"Sim":"Não"])};}
   case "os-items":{
     const items=[];osOrders.forEach(o=>(o.items||[]).forEach(it=>items.push({o,it})));
     const labor=items.filter(x=>x.it.type!=="part").reduce((s,x)=>s+Number(x.it.value||0),0);
     const parts=items.filter(x=>x.it.type==="part").reduce((s,x)=>s+Number(x.it.value||0),0);
     return{metrics:[{label:"Total de itens",value:items.length,small:label},{label:"Mão de obra",value:money(labor),small:"Serviços"},{label:"Peças",value:money(parts),small:"Peças"}],
      rows:items.map(x=>row(`${x.it.name} — OS #${x.o.code||x.o.id}`,`${x.it.type==="part"?"Peça":"Serviço"} · ${Number(x.it.quantity||1)} x ${money(Number((x.it.unitValue??x.it.value)||0))} · ${money(Number(x.it.value||0))}`)),
      csvHeaders:["OS","Data","Cliente","Tipo","Item","Quantidade","Valor unitário","Total"],
      csvRows:items.map(x=>[x.o.code||x.o.id,orderDate(x.o),x.o.client,x.it.type==="part"?"Peça":"Serviço",x.it.name,Number(x.it.quantity||1),money(Number((x.it.unitValue??x.it.value)||0)),money(Number(x.it.value||0))])};}
   case "os-parts":{
     const items=[];osOrders.forEach(o=>(o.items||[]).filter(it=>it.type==="part").forEach(it=>items.push({o,it})));
     const val=items.reduce((s,x)=>s+Number(x.it.value||0),0);
     return{metrics:[{label:"Peças vendidas",value:items.length,small:label},{label:"Valor em peças",value:money(val),small:"Total"}],
      rows:items.map(x=>row(`${x.it.name} — OS #${x.o.code||x.o.id}`,`${x.o.client} · ${x.o.plate||"Sem placa"} · ${money(Number(x.it.value||0))}${Number(x.o.discount||0)>0?` · Desconto OS ${money(Number(x.o.discount))}`:""}`)),
      csvHeaders:["OS","Data","Cliente","Placa","Peça","Quantidade","Valor unitário","Total","Desconto da OS"],
      csvRows:items.map(x=>[x.o.code||x.o.id,orderDate(x.o),x.o.client,x.o.plate||"",x.it.name,Number(x.it.quantity||1),money(Number((x.it.unitValue??x.it.value)||0)),money(Number(x.it.value||0)),money(Number(x.o.discount||0))])};}
   case "os-services":{
     const items=[];osOrders.forEach(o=>(o.items||[]).filter(it=>it.type!=="part").forEach(it=>items.push({o,it})));
     const val=items.reduce((s,x)=>s+Number(x.it.value||0),0);
     return{metrics:[{label:"Serviços vendidos",value:items.length,small:label},{label:"Valor em serviços",value:money(val),small:"Total líquido"}],
      rows:items.map(x=>row(`${x.it.name} — OS #${x.o.code||x.o.id}`,`${x.o.client} · ${Number(x.it.quantity||1)} x ${money(Number((x.it.unitValue??x.it.value)||0))} · ${money(Number(x.it.value||0))}`)),
      csvHeaders:["OS","Data","Cliente","Serviço","Quantidade","Valor unitário","Total"],
      csvRows:items.map(x=>[x.o.code||x.o.id,orderDate(x.o),x.o.client,x.it.name,Number(x.it.quantity||1),money(Number((x.it.unitValue??x.it.value)||0)),money(Number(x.it.value||0))])};}
   case "pdv-sales":{
     const tot=pdvOrders.reduce((s,o)=>s+Number(o.total??o.value??0),0);
     return{metrics:[{label:"Vendas no PDV",value:pdvOrders.length,small:label},{label:"Total vendido",value:money(tot),small:"No período"},{label:"Ticket médio",value:money(pdvOrders.length?tot/pdvOrders.length:0),small:"Por venda"}],
      rows:pdvOrders.map(o=>row(`${o.code||o.id} · ${o.customer||o.clientName||"Consumidor final"}`,`${o.paymentMethod||""} · ${o.createdAt?fmtDate(o.createdAt):""} · ${money(Number(o.total??o.value??0))}`)),
      csvHeaders:["Venda","Data","Cliente","Forma de pagamento","Desconto","Total"],
      csvRows:pdvOrders.map(o=>[o.code||o.id,o.createdAt?fmtDate(o.createdAt):"",o.customer||o.clientName||"",o.paymentMethod||"",money(Number(o.discount||0)),money(Number(o.total??o.value??0))])};}
   case "clients":{
     const withOs=state.clients.map(c=>{const os=osOrders.filter(o=>norm(o.client)===norm(c.name));return{c,os,spent:os.reduce((s,o)=>s+total(o),0)}});
     const active=withOs.filter(x=>x.os.length);
     return{metrics:[{label:"Clientes",value:state.clients.length,small:"Cadastrados"},{label:"Com OS no período",value:active.length,small:label}],
      rows:withOs.map(x=>row(x.c.name,`${x.os.length} OS · ${money(x.spent)}${(x.c.phones||[])[0]?` · ${(x.c.phones||[])[0]}`:""}`)),
      csvHeaders:["Cliente","Telefone","Veículos","OS no período","Total gasto"],
      csvRows:withOs.map(x=>[x.c.name,(x.c.phones||[]).join(" / "),(x.c.vehicles||[]).map(v=>`${v.model||""} ${v.plate||""}`.trim()).join(" | "),x.os.length,money(x.spent)])};}
   case "vehicles":{
     const map={};
     osOrders.forEach(o=>{const k=(o.plate||"Sem placa")+"|"+(o.vehicle||"Veículo");const e=map[k]||(map[k]={plate:o.plate||"Sem placa",vehicle:o.vehicle||"Veículo",client:o.client,count:0,total:0});e.count++;e.total+=total(o)});
     const list=Object.values(map);
     return{metrics:[{label:"Veículos atendidos",value:list.length,small:label},{label:"OS no período",value:osOrders.length,small:"Total"}],
      rows:list.map(v=>row(`${v.plate} · ${v.vehicle}`,`${v.client} · ${v.count} OS · ${money(v.total)}`)),
      csvHeaders:["Placa","Veículo","Cliente","OS no período","Total"],
      csvRows:list.map(v=>[v.plate,v.vehicle,v.client,v.count,money(v.total)])};}
   case "receivable":{
     const open=osOrders.filter(o=>!o.paid&&o.statusKey!=="cancelled");
     const val=open.reduce((s,o)=>s+total(o),0);
     return{metrics:[{label:"A receber",value:money(val),small:label},{label:"OS em aberto",value:open.length,small:"Não pagas"}],
      rows:open.map(o=>row(`OS #${o.code||o.id} · ${o.client}`,`${o.status} · ${orderDate(o)} · ${money(total(o))}`)),
      csvHeaders:["OS","Data","Cliente","Situação","Valor"],
      csvRows:open.map(o=>[o.code||o.id,orderDate(o),o.client,o.status,money(total(o))])};}
   case "payables":{
     const inRange=state.payables.filter(p=>!p.dueDate||inReportRange(p.dueDate));
     const unpaid=inRange.filter(p=>!p.paid);
     const paidSum=inRange.filter(p=>p.paid).reduce((s,p)=>s+Number(p.value||0),0);
     return{metrics:[{label:"A pagar",value:money(unpaid.reduce((s,p)=>s+Number(p.value||0),0)),small:"Pendente"},{label:"Pago no período",value:money(paidSum),small:label}],
      rows:inRange.map(p=>row(p.description,`${p.dueDate||"Sem vencimento"} · ${money(Number(p.value||0))} · ${p.paid?"Pago":"Pendente"}`)),
      csvHeaders:["Descrição","Vencimento","Valor","Situação"],
      csvRows:inRange.map(p=>[p.description,p.dueDate||"",money(Number(p.value||0)),p.paid?"Pago":"Pendente"])};}
   case "cash":{
     const closings=(typeof window.getPdvClosings==="function"?window.getPdvClosings():[]).filter(c=>inReportRange(c.closedAt?localDateStr(new Date(c.closedAt)):""));
     const sales=closings.reduce((s,c)=>s+Number(c.summary?.salesTotal||0),0);
     const diff=closings.reduce((s,c)=>s+Number(c.difference||0),0);
     return{metrics:[{label:"Fechamentos",value:closings.length,small:label},{label:"Total de vendas",value:money(sales),small:"Nos fechamentos"},{label:"Diferenças",value:money(diff),small:"Soma"}],
      rows:closings.map(c=>row(`${c.id||"Caixa"} · ${c.closedAt?fmtDate(c.closedAt):""}`,`Vendas ${money(Number(c.summary?.salesTotal||0))} · Diferença ${money(Number(c.difference||0))} · Contado ${money(Number(c.countedBalance||0))}`)),
      csvHeaders:["Caixa","Fechamento","Vendas","Diferença","Valor contado"],
      csvRows:closings.map(c=>[c.id||"",c.closedAt?fmtDate(c.closedAt):"",money(Number(c.summary?.salesTotal||0)),money(Number(c.difference||0)),money(Number(c.countedBalance||0))])};}
   case "commissions":{
     const list=state.commissions;
     const val=list.reduce((s,c)=>s+Number(c.value||0),0);
     const paidVal=list.filter(c=>c.paid).reduce((s,c)=>s+Number(c.value||0),0);
     return{metrics:[{label:"Comissões",value:money(val),small:"Total gerado"},{label:"Pagas",value:money(paidVal),small:""},{label:"Pendentes",value:money(val-paidVal),small:""}],
      rows:list.map(c=>row(`${c.mechanic}`,`OS #${c.orderId} · ${money(Number(c.value||0))} · ${c.paid?"Pago":"Pendente"}`)),
      csvHeaders:["Mecânico","OS","Valor","Situação"],
      csvRows:list.map(c=>[c.mechanic,c.orderId,money(Number(c.value||0)),c.paid?"Pago":"Pendente"])};}
   case "stock-position":{
     const active=state.products.filter(p=>(p.status||"ativo")==="ativo");
     const invested=active.reduce((s,p)=>s+Number(p.stockQty||0)*Number(p.cost||0),0);
     const low=active.filter(p=>Number(p.stockQty||0)<=Number(p.minQty||0));
     return{metrics:[{label:"Produtos ativos",value:active.length,small:""},{label:"Valor investido",value:money(invested),small:"Estoque x custo"},{label:"Estoque baixo",value:low.length,small:"Abaixo do mínimo"}],
      rows:active.map(p=>row(`${p.name}`,`Estoque ${Number(p.stockQty||0)} · Mín ${Number(p.minQty||0)} · ${money(Number(p.stockQty||0)*Number(p.cost||0))} investido`)),
      csvHeaders:["Código","Produto","Estoque","Mínimo","Custo","Preço de venda","Valor investido"],
      csvRows:active.map(p=>[p.code||"",p.name,Number(p.stockQty||0),Number(p.minQty||0),money(Number(p.cost||0)),money(Number(p.price||0)),money(Number(p.stockQty||0)*Number(p.cost||0))])};}
   case "stock-movements":{
     const list=(state.stockMovements||[]).filter(m=>inReportRange(m.createdAt?localDateStr(new Date(m.createdAt)):""));
     const inn=list.filter(m=>m.type==="entrada").reduce((s,m)=>s+Number(m.quantity||0),0);
     const out=list.filter(m=>m.type==="saida").reduce((s,m)=>s+Number(m.quantity||0),0);
     return{metrics:[{label:"Movimentações",value:list.length,small:label},{label:"Entradas",value:inn,small:"Unidades"},{label:"Saídas",value:out,small:"Unidades"}],
      rows:list.map(m=>row(`${m.type==="entrada"?"Entrada":m.type==="saida"?"Saída":"Ajuste"} · ${m.productName}`,`${Number(m.quantity||0)} un · Estoque após ${Number(m.stockAfter||0)} · ${m.createdAt?fmtDate(m.createdAt):""}${m.reason?` · ${m.reason}`:""}`)),
      csvHeaders:["Data","Produto","Código","Tipo","Quantidade","Estoque após","Motivo"],
      csvRows:list.map(m=>[m.createdAt?fmtDate(m.createdAt):"",m.productName,m.productCode||"",m.type,Number(m.quantity||0),Number(m.stockAfter||0),m.reason||""])};}
   case "low-stock":{
     const low=state.products.filter(p=>(p.status||"ativo")==="ativo"&&Number(p.stockQty||0)<=Number(p.minQty||0));
     return{metrics:[{label:"Produtos em estoque baixo",value:low.length,small:"Abaixo do mínimo"}],
      rows:low.map(p=>row(p.name,`Estoque ${Number(p.stockQty||0)} · Mín ${Number(p.minQty||0)} · ${p.code||""}`)),
      csvHeaders:["Código","Produto","Estoque","Mínimo"],
      csvRows:low.map(p=>[p.code||"",p.name,Number(p.stockQty||0),Number(p.minQty||0)])};}
   case "stock-counts":{
     const list=(state.stockCounts||[]).filter(c=>inReportRange(c.createdAt?localDateStr(new Date(c.createdAt)):""));
     const divs=list.reduce((s,c)=>s+(c.items||[]).filter(i=>Number(i.divergence||0)!==0).length,0);
     return{metrics:[{label:"Contagens",value:list.length,small:label},{label:"Divergências",value:divs,small:"Itens com diferença"}],
      rows:list.map(c=>row(`${c.title} · ${c.status}`,`${c.createdBy||""} · ${c.createdAt?fmtDate(c.createdAt):""} · ${(c.items||[]).filter(i=>Number(i.divergence||0)!==0).length} divergências${c.ajustesAplicados?" · Ajustes aplicados":""}`)),
      csvHeaders:["Contagem","Data","Responsável","Situação","Itens contados","Divergências"],
      csvRows:list.map(c=>[c.title,c.createdAt?fmtDate(c.createdAt):"",c.createdBy||"",c.status,(c.items||[]).filter(i=>i.countedQty!=null).length,(c.items||[]).filter(i=>Number(i.divergence||0)!==0).length])};}
  }
  return{metrics:[],rows:[],csvHeaders:[],csvRows:[]};
}
function renderReports(){
  const area=REPORT_AREAS.find(a=>a.id===(state.reportArea||"sales"))||REPORT_AREAS[0];
  const def=reportDef(state.reportId||"orders");
  $("report-areas").innerHTML=REPORT_AREAS.map(a=>`<button class="${a.id===area.id?"active":""}" data-action="report-area" data-area="${a.id}" type="button">${escHtml(a.title)}</button>`).join("");
  renderReportList();
  $("report-selected-title").textContent=def.title;
  $("report-selected-desc").textContent=def.desc;
  $("report-os-filters").hidden=!def.os;
  const rs=$("report-start"),re=$("report-end");if(rs)rs.value=reportStart||"";if(re)re.value=reportEnd||"";
  $("report-range-label").textContent=reportRangeLabel();
  document.querySelectorAll("[data-action='report-period']").forEach(b=>b.classList.toggle("active",b.dataset.period===reportPeriod));
  const db=$("report-date-basis");if(db)db.value=reportDateBasis;
  const st=$("report-os-status");if(st)st.value=reportOsStatus;
  updateReportDownloadButton();
  const data=buildReportData(def.id);
  $("report-metrics").innerHTML=data.metrics.map(m=>`<article class="report-metric"><span>${escHtml(m.label)}</span><strong>${escHtml(String(m.value))}</strong><small>${escHtml(m.small||"")}</small></article>`).join("");
  $("report-rows").innerHTML=data.rows.slice(0,200).map(r=>`<div class="report-row"><strong>${escHtml(r.title)}</strong><span>${escHtml(r.sub||"")}</span></div>`).join("")||'<div class="empty-state">Nenhum registro no período.</div>';
}
function renderAll(){applyBrand();const active=document.querySelector(".screen.active")?.id||"";if(active==="screen-home")renderHome();else if(active==="screen-schedule")renderSchedule();else if(active==="screen-search")renderSearch($("global-search-input")?.value||"");else if(active==="screen-finance")renderFinance();else if(active==="screen-reports")renderReports();renderIcons();renderTrial()}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}function showModal(k,t,b,a="",cls=""){$("modal-kicker").textContent=k;$("modal-title").textContent=t;$("modal-body").innerHTML=b;$("modal-actions").innerHTML=a;$("modal").querySelector(".modal-card").className=`modal-card ${cls}`.trim();$("modal").classList.add("show");$("modal").setAttribute("aria-hidden","false");renderIcons($("modal"))}function closeModal(){$("modal").classList.remove("show");$("modal").setAttribute("aria-hidden","true")}
function printLayout(o){
  const c=state.company;
  const qty=x=>x.quantity&&x.quantity>1?`${x.quantity}x `:"";
  const rows=(o.services||[]).map(x=>`<tr><td>${qty(x)}${escHtml(x.name)}</td><td>${money(x.value)}</td></tr>`).join("");
  const parts=(o.parts||[]).map(x=>`<tr><td>${qty(x)}${x.productCode?`[${escHtml(x.productCode)}] `:""}${escHtml(x.name)}</td><td>${money(x.value)}</td></tr>`).join("");
  const blank=n=>Array.from({length:n},()=>`<tr><td>&nbsp;</td><td></td></tr>`).join("");
  const labor=(o.services||[]).reduce((s,x)=>s+Number(x.value||0),0);
  const partsVal=(o.parts||[]).reduce((s,x)=>s+Number(x.value||0),0);
  const disc=Number(o.discount||0);
  const net=Math.max(0,labor+partsVal-disc);
  const addr=[c.address,c.city&&c.state?`${c.city}/${c.state}`:"",c.zip?`CEP: ${c.zip}`:""].filter(Boolean).join(" - ");
  return`<div class="print-os"><div class="print-os-header">${c.logo?`<img class="print-company-logo" src="${escAttr(c.logo)}" alt="" />`:""}<h3>${escHtml(c.legalName||c.tradeName)}</h3><strong>${escHtml(c.tradeName)}</strong>${addr?`<span>${escHtml(addr)}</span>`:""}${c.phone?`<span>${escHtml(c.phone)}</span>`:""}</div><div class="print-os-top"><strong>OS ${Number(o.id)}</strong><span>${o.openedAt?fmtDate(o.openedAt):"Agora"}</span><span>Situação: ${escHtml(o.status)}</span></div><div class="print-grid"><span><b>Cliente:</b> ${escHtml(o.client)}</span><span><b>Telefone:</b> ${escHtml(o.phone)||""}</span><span><b>Veículo:</b> ${escHtml(o.vehicle)}</span><span><b>Placa:</b> ${escHtml(o.plate)}</span><span><b>Cor:</b> ${escHtml(o.color)||""}</span><span><b>KM:</b> ${escHtml(o.km)||"Não informado"}</span></div><table class="print-table"><thead><tr><th>Serviços prestados</th><th>Valor R$</th></tr></thead><tbody>${rows||blank(3)}</tbody></table><table class="print-table"><thead><tr><th>Peças</th><th>Valor R$</th></tr></thead><tbody>${parts||blank(3)}</tbody></table><div class="print-total"><span>Mão de obra ${money(labor)}</span><span>Peças ${money(partsVal)}</span>${disc>0?`<span>Desconto ${money(disc)}</span>`:""}<strong>Total R$ ${money(net)}</strong></div><div class="print-notes"><b>OBS:</b><br>${escHtml(o.complaint)||"Não informado"}</div>${o.diagnosis?`<div class="print-notes"><b>Diagnóstico:</b><br>${escHtml(o.diagnosis)}</div>`:""}<div class="print-footer"><span>Mecânico: ${escHtml(o.mechanic)||""}</span><strong>${escHtml(c.footer||"Agradecemos a preferência")}</strong></div></div>`;
}
function openOrderModal(id){const o=state.orders.find(x=>x.id===id);if(o)showModal("Ordem de servico",`OS #${o.id}`,printLayout(o),`<button class="danger" data-action="print-order" data-id="${id}" type="button">Imprimir</button><button data-action="pdf-order" data-id="${id}" type="button">Gerar PDF</button>`,"print-modal")}function printPreview(id){const o=state.orders.find(x=>x.id===id);if(o)showModal("Ordem de servico",`OS #${o.id}`,printLayout(o),'<button class="danger" data-action="confirm-print" type="button">Imprimir</button>',"print-modal")}function editOrder(id){const o=state.orders.find(x=>x.id===id);if(o)openOrderSheet(id)}
// Ficha de OS em uma so tela (modelo da planilha antiga): edita so o
// que precisa, sem passar pelos 7 passos do assistente. O lancamento de
// OS nova continua no assistente; a edicao usa esta ficha.
const OS_SITUATIONS=["Rascunho","Aberta","Check-in realizado","Em diagnóstico","Aguardando orçamento","Aguardando aprovação","Agendado para execução","Em execução","Pausada","Pronta","Finalizada","Entregue","Cancelada","Paga"];
let sheetOrderId=null,sheetItems=[],sheetDiscountValue=null;
function sheetGross(){return sheetItems.reduce((s,x)=>s+Number(x.value||0),0)}
function sheetTotal(){const d=parseValorBR($("os-sheet-discount")?.value||"");return Math.max(0,sheetGross()-(Number.isFinite(d)?d:0))}
let pendingPartProduct=null;
function sheetConfirmedRow(x,i){return`<div class="os-sheet-row os-sheet-done"><span>${escHtml(x.name)}</span><strong>${money(x.value)}</strong><button data-action="sheet-remove-item" data-index="${i}" type="button">Remover</button></div>`}
function renderPartSuggestions(){
  const list=$("os-sheet-part-suggestions");if(!list)return;
  const q=norm($("os-sheet-part-name")?.value||"");
  const matches=state.products.filter(p=>!q||norm(p.name).includes(q)||(p.code&&norm(p.code).includes(q))).slice(0,8);
  list.innerHTML=matches.map(p=>`<button type="button" data-action="sheet-pick-product" data-product="${escAttr(String(p.id))}"><strong>${p.code?escHtml(p.code)+" · ":""}${escHtml(p.name)}</strong><span>${money(p.price)} · Estoque ${Number(p.stockQty||0)}</span></button>`).join("");
  list.classList.toggle("show",matches.length>0);
}
function renderSheetItems(){const svc=sheetItems.map((x,i)=>x.type==="service"?sheetConfirmedRow(x,i):"").join("");const prt=sheetItems.map((x,i)=>x.type==="part"?sheetConfirmedRow(x,i):"").join("");$("os-sheet-services").innerHTML=svc||'<div class="empty-state">Nenhum serviço inserido</div>';$("os-sheet-parts").innerHTML=prt||'<div class="empty-state">Nenhuma peça inserida</div>';const t=$("os-sheet-total");if(t)t.textContent=money(sheetTotal())}
function insertSheetItem(type){
  const nameEl=type==="service"?$("os-sheet-service-name"):$("os-sheet-part-name");
  const valEl=type==="service"?$("os-sheet-service-value"):$("os-sheet-part-value");
  if(!nameEl||!valEl)return;
  const n=nameEl.value.trim();
  if(!n){toast("Informe a descrição");nameEl.focus();return}
  let prod=null;
  if(type==="part"){
    prod=pendingPartProduct||findProductForWizard(n);
    if(prod){const stock=Number(prod.stockQty);if(Number.isFinite(stock)&&stock<1){toast(`Produto ${prod.name} sem estoque.`);return}}
  }
  const raw=valEl.value.trim();
  let v;
  if(prod&&raw==="")v=Number(prod.price||0);
  else{v=parseValorBR(raw);if(raw!==""&&!Number.isFinite(v)){toast("Informe um valor válido, por exemplo 10,50");valEl.focus();return}}
  if(!Number.isFinite(v)||v<0){toast("Informe um valor maior ou igual a zero");valEl.focus();return}
  sheetItems.push({type,name:n,value:v,quantity:1,unitValue:v,productId:prod?.id||null,productCode:prod?.code||""});
  pendingPartProduct=null;
  nameEl.value="";valEl.value="";
  renderSheetItems();
  nameEl.focus();
}
function openOrderSheet(id){
  const o=state.orders.find(x=>x.id===id);if(!o)return;
  sheetOrderId=o.id;sheetDiscountValue=null;pendingPartProduct=null;
  sheetItems=[...(o.services||[]).map(x=>({...x,type:"service"})),...(o.parts||[]).map(x=>({...x,type:"part"}))];
  const sits=[...OS_SITUATIONS];for(const legacy of["Em andamento","Concluído"])if(o.status===legacy&&!sits.includes(legacy))sits.push(legacy);
  const mechKnown=state.mechanics.some(m=>m.name===o.mechanic);
  showModal("Ordem de serviço",`OS #${o.id} · ${o.openedAt?fmtDate(o.openedAt):"Agora"}`,`<div class="os-sheet">
    <div class="os-sheet-top">
      <label class="field"><span>Situação</span><select id="os-sheet-situation">${sits.map(s=>`<option ${s===o.status?"selected":""}>${s}</option>`).join("")}</select></label>
      <label class="field"><span>Data</span><input type="text" value="${escAttr(o.openedAt?fmtDate(o.openedAt):"Agora")}" disabled /></label>
    </div>
    <div class="os-sheet-grid">
      <label class="field"><span>Cliente</span><input id="os-sheet-client" list="os-sheet-clients" value="${escAttr(o.client)}" /></label>
      <datalist id="os-sheet-clients">${state.clients.map(c=>`<option value="${escAttr(c.name)}">`).join("")}</datalist>
      <label class="field"><span>Telefone</span><input id="os-sheet-phone" value="${escAttr(o.phone||"")}" /></label>
      <label class="field"><span>Veículo</span><input id="os-sheet-vehicle" value="${escAttr(o.vehicle)}" /></label>
      <label class="field"><span>Placa</span><input id="os-sheet-plate" value="${escAttr(o.plate)}" /></label>
      <label class="field"><span>Cor</span><input id="os-sheet-color" value="${escAttr(o.color||"")}" /></label>
      <label class="field"><span>KM</span><input id="os-sheet-km" inputmode="numeric" value="${escAttr(o.km||"")}" /></label>
      <label class="field"><span>Mecânico</span><select id="os-sheet-mechanic">${state.mechanics.map(m=>`<option ${m.name===o.mechanic?"selected":""}>${escHtml(m.name)}</option>`).join("")}<option ${mechKnown?"":"selected"}>A definir</option></select></label>
    </div>
    <h3>Serviços prestados</h3>
    <div id="os-sheet-services"></div>
    <div class="os-sheet-entry">
      <input id="os-sheet-service-name" placeholder="Serviço" />
      <input id="os-sheet-service-value" inputmode="decimal" placeholder="0,00" />
      <button class="danger" data-action="sheet-insert-service" type="button">Inserir</button>
    </div>
    <h3>Peças</h3>
    <div id="os-sheet-parts"></div>
    <div class="os-sheet-entry">
      <div class="os-sheet-suggest">
        <input id="os-sheet-part-name" placeholder="Peça (busque por código ou nome)" />
        <div class="os-sheet-suggest-list" id="os-sheet-part-suggestions"></div>
      </div>
      <input id="os-sheet-part-value" inputmode="decimal" placeholder="0,00" />
      <button class="danger" data-action="sheet-insert-part" type="button">Inserir</button>
    </div>
    <div class="os-sheet-totals">
      <label class="field"><span>Desconto R$</span><input id="os-sheet-discount" inputmode="decimal" value="${o.discount?String(Number(o.discount)).replace(".",","):""}" placeholder="0,00" /></label>
      <div class="os-sheet-total"><span>Total</span><strong id="os-sheet-total">${money(total(o))}</strong></div>
    </div>
    <label class="field"><span>OBS / Problema relatado</span><textarea id="os-sheet-complaint" rows="3">${escHtml(o.complaint||"")}</textarea></label>
    <label class="field"><span>Diagnóstico do mecânico</span><textarea id="os-sheet-diagnosis" rows="3">${escHtml(o.diagnosis||"")}</textarea></label>
    <p class="wizard-hints">Digite o serviço ou a peça e o valor e toque em Inserir · na peça, busque por código ou nome para puxar o preço do cadastro</p>
  </div>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="save-order-sheet" type="button">Salvar OS</button>`,"wide-modal");
  renderSheetItems();
}
async function saveOrderSheet(){
  const old=state.orders.find(o=>o.id===sheetOrderId);if(!old)return;
  const client=$("os-sheet-client").value.trim();
  if(!client){toast("Informe o cliente.");return}
  const sit=$("os-sheet-situation").value||old.status;
  if(!sheetItems.length&&osNeedsItems(sit)){toast("Adicione ao menos um serviço ou peça antes de salvar.");return}
  // Reaproveita o salvamento do assistente (validacao, sync, estoque e
  // comissao): alimenta o estado do assistente com os dados da ficha.
  const f=$("os-form").elements;
  f.client.value=client;f.km.value=$("os-sheet-km").value;f.situation.value=sit;f.customerComplaint.value=$("os-sheet-complaint").value;if(f.diagnosis)f.diagnosis.value=$("os-sheet-diagnosis").value;
  const sheetPhone=$("os-sheet-phone").value.trim();
  selectedClient=clientByName(client)||{name:client,phones:[],vehicles:[]};
  if(sheetPhone)selectedClient={...selectedClient,phones:[sheetPhone,...(selectedClient.phones||[]).filter(p=>p!==sheetPhone)]};
  selectedVehicle={name:$("os-sheet-vehicle").value.trim()||"Veiculo",plate:normPlate($("os-sheet-plate").value)||old.plate,color:$("os-sheet-color").value.trim()||"Cor nao informada"};
  selectedMechanic=state.mechanics.find(m=>m.name===$("os-sheet-mechanic").value)||null;
  convertingAppointmentId=null;
  wizardItems=sheetItems.map(x=>{
    const it={...x,name:String(x.name||"").trim(),value:Number(x.value||0),quantity:Number(x.quantity||1),unitValue:Number(x.unitValue??x.value??0)};
    if(x.type==="part"&&!it.productId){const prod=findProductForWizard(it.name);if(prod){it.productId=prod.id;it.productCode=prod.code||""}}
    return it;
  });
  editingOrderId=sheetOrderId;
  const discRaw=parseValorBR($("os-sheet-discount").value||"");
  sheetDiscountValue=Number.isFinite(discRaw)?discRaw:0;
  await saveCurrentOrder();
  sheetDiscountValue=null;
  closeModal();
}
function openPaymentModal(id){const o=state.orders.find(x=>x.id===id);if(!o)return;if(o.paid){toast("OS ja recebida.");return}showModal("Recebimento",`Receber OS #${o.id}`,`<div class="detail-row"><span>Valor da OS</span><strong>${money(total(o))}</strong></div><label class="field"><span>Desconto</span><input id="payment-discount-value" type="number" min="0" step="0.01" value="0" /></label><label class="field"><span>Tipo</span><select id="payment-discount-type"><option value="value">Valor</option><option value="percent">Porcentagem</option></select></label><label class="field"><span>Forma de pagamento</span><select id="payment-method">${acceptedPaymentMethods().map(m=>`<option>${m}</option>`).join("")}</select></label><div class="detail-row"><span>Total a receber</span><strong id="payment-final-total">${money(total(o))}</strong></div>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="confirm-payment" data-id="${id}" type="button">Confirmar</button>`);updatePaymentSummary(id)}function calcPaymentDiscount(o){const d=Math.max(0,Number($("payment-discount-value")?.value||0)),type=$("payment-discount-type")?.value||"value",gross=total(o),amount=type==="percent"?gross*Math.min(100,d)/100:Math.min(gross,d);return{type,input:d,amount,final:Math.max(0,gross-amount)}}function updatePaymentSummary(id){const o=state.orders.find(x=>x.id===id);if(!o||!$("payment-final-total"))return;$("payment-final-total").textContent=money(calcPaymentDiscount(o).final)}async function receiveOrder(id){const o=state.orders.find(x=>x.id===id);if(!o)return;if(o.paid){closeModal();toast("OS ja recebida.");return}const disc=calcPaymentDiscount(o);o.discount=disc.amount;o.discountType=disc.type;o.discountValue=disc.input;o.finalValue=disc.final;o.paid=true;o.paidAt=new Date().toISOString();o.status="Paga";o.statusKey="paid";o.paymentMethod=$("payment-method")?.value||"Pix";state.commissions.forEach(c=>{if(c.orderId===o.id||c.osDbId===o.dbId)c.paid=true});saveState();
  // A13: aguarda o sync antes de confirmar; falha mantem o recebimento
  // local, mas avisa.
  let synced=true;
  if(window.BOAMEC_BACKEND?.enabled){try{const r=await window.BOAMEC_BACKEND.syncReceiveOrder(o);if(r===false)synced=false}catch(err){console.error("[BOAMEC] Erro ao registrar recebimento:",err);synced=false}}
  closeModal();renderAll();toast(synced?"Recebimento registrado":"Recebimento registrado apenas neste aparelho: nao foi possivel sincronizar com o servidor.")}
// M3: "Pagar" abre o modal com a forma de pagamento (antes pagava direto
// sem registrar como foi pago); conta ja paga nem abre o modal.
function payPayable(id){const p=state.payables.find(x=>x.id===id);if(!p)return;if(p.paid){toast("Conta ja paga.");return}showModal("Financeiro","Pagar conta",`<div class="detail-row"><span>Conta</span><strong>${escHtml(p.description)}</strong></div><div class="detail-row"><span>Valor</span><strong>${money(p.value)}</strong></div><label class="field"><span>Forma de pagamento</span><select id="payable-payment-method"><option>Pix</option><option>Dinheiro</option><option>Cartao de debito</option><option>Cartao de credito</option><option>Transferencia</option></select></label>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="confirm-pay-payable" data-id="${id}" type="button">Confirmar pagamento</button>`)}
async function confirmPayPayable(id){const p=state.payables.find(x=>x.id===id);if(!p)return;if(p.paid){closeModal();toast("Conta ja paga.");return}const method=$("payable-payment-method")?.value||"Pix";p.paid=true;p.paymentMethod=method;p.paidAt=new Date().toISOString();saveState();
  // A13: aguarda o sync antes de confirmar.
  let synced=true;
  if(window.BOAMEC_BACKEND?.enabled){try{const r=await window.BOAMEC_BACKEND.syncPayPayable(id,method);if(r===false)synced=false}catch(err){console.error("[BOAMEC] Erro ao pagar conta:",err);synced=false}}
  closeModal();renderFinance();toast(synced?"Conta paga":"Conta marcada como paga apenas neste aparelho: nao foi possivel sincronizar com o servidor.")}function openPayableForm(){showModal("Financeiro","Nova conta a pagar",`<label class="field"><span>Descrição</span><input data-payable-field="description" placeholder="Ex: Aluguel, fornecedor, energia" /></label><div class="form-grid"><label class="field"><span>Categoria</span><input data-payable-field="category" value="Geral" /></label><label class="field"><span>Valor (R$)</span><input data-payable-field="value" type="number" min="0" step="0.01" placeholder="0,00" /></label></div><label class="field"><span>Vencimento</span><input data-payable-field="dueDate" type="date" /></label>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="save-payable" type="button">Salvar</button>`)}async function savePayable(){const g=n=>document.querySelector(`[data-payable-field='${n}']`)?.value||"",description=g("description").trim(),value=Number(g("value")||0);if(!description)return toast("Informe a descrição da conta");if(!Number.isFinite(value)||value<=0)return toast("Informe um valor maior que zero");const p={id:`p${Date.now()}`,description,category:g("category").trim()||"Geral",dueDate:g("dueDate"),value,paid:false};state.payables.unshift(p);saveState();if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.syncSavePayable==="function"){try{const saved=await window.BOAMEC_BACKEND.syncSavePayable(p);if(saved?.id){p.id=saved.id;saveState()}}catch(err){console.error("[BOAMEC] Erro ao criar conta a pagar no Supabase:",err);toast("Conta salva apenas neste aparelho: nao foi possivel sincronizar.");closeModal();renderFinance();return}}closeModal();renderFinance();toast("Conta a pagar criada")}function updateSelectedCommissionTotal(){const s=[...document.querySelectorAll("[data-commission-check]:checked")].reduce((a,e)=>a+(state.commissions.find(c=>c.id===e.dataset.commissionCheck)?.value||0),0);if($("selected-commission-total"))$("selected-commission-total").textContent=money(s)}function selectVisibleCommissions(){document.querySelectorAll("[data-commission-check]:not(:disabled)").forEach(e=>e.checked=true);updateSelectedCommissionTotal()}function openCommissionPaymentModal(ids){const v=state.commissions.filter(c=>ids.includes(c.id)).reduce((s,c)=>s+c.value,0);showModal("Comissao","Pagar comissao",`<div class="detail-row"><span>Total</span><strong>${money(v)}</strong></div><label class="field"><span>Forma de pagamento</span><select id="commission-payment-method"><option>Pix</option><option>Dinheiro</option><option>Transferencia</option></select></label>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="confirm-commission-payment" data-ids="${ids.join(",")}" type="button">Confirmar</button>`)}async function confirmCommissionPayment(ids){const method=$("commission-payment-method")?.value||"Pix";const unpaid=ids.filter(cid=>{const c=state.commissions.find(x=>x.id===cid);return c&&!c.paid});if(!unpaid.length){closeModal();toast("Comissoes ja pagas.");return}state.commissions.forEach(c=>{if(unpaid.includes(c.id)){c.paid=true;c.paymentMethod=method;c.paidAt=new Date().toISOString()}});saveState();
  // A13: aguarda o sync antes de confirmar.
  let synced=true;
  if(window.BOAMEC_BACKEND?.enabled){try{const r=await window.BOAMEC_BACKEND.syncPayCommissions(unpaid,method);if(r===false)synced=false}catch(err){console.error("[BOAMEC] Erro ao pagar comissao:",err);synced=false}}
  closeModal();renderFinance();toast(synced?"Comissao paga":"Comissao marcada como paga apenas neste aparelho: nao foi possivel sincronizar com o servidor.")}function paySelectedCommissions(){const ids=[...document.querySelectorAll("[data-commission-check]:checked")].map(e=>e.dataset.commissionCheck);if(ids.length)openCommissionPaymentModal(ids);else toast("Selecione as comissoes")}
function openAppointmentForm(id="",defaultDate=""){const a=state.appointments.find(x=>x.id===id)||{};const mechanicOptions=state.mechanics.map(m=>`<option ${a.mechanic===m.name?"selected":""}>${escHtml(m.name)}</option>`).join("");const mechanicSelect=a.mechanic&&!state.mechanics.some(m=>m.name===a.mechanic)?`<option selected>${escHtml(a.mechanic)}</option>`+mechanicOptions:mechanicOptions;showModal("Agenda",id?"Editar agendamento":"Novo agendamento",`<div class="form-grid"><label class="field"><span>Cliente</span><input data-appt="client" value="${escAttr(a.client||"")}" /></label><label class="field"><span>Telefone</span><input data-appt="phone" value="${escAttr(a.phone||"")}" /></label><label class="field"><span>Veiculo</span><input data-appt="vehicle" value="${escAttr(a.vehicle||"")}" /></label><label class="field"><span>Placa</span><input data-appt="plate" value="${escAttr(a.plate||"")}" /></label><label class="field"><span>Cor</span><input data-appt="color" value="${escAttr(a.color||"")}" /></label><label class="field"><span>Data</span><input data-appt="date" type="date" value="${a.date||defaultDate||dateInput(0)}" /></label><label class="field"><span>Hora</span><input data-appt="time" type="time" value="${a.time||"08:00"}" /></label><label class="field"><span>Mecanico</span><select data-appt="mechanic">${mechanicSelect}</select></label></div><label class="field"><span>Servico previsto</span><textarea data-appt="service" rows="3">${escHtml(a.service||"")}</textarea></label>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="save-appointment" data-id="${id}" type="button">Salvar</button>`)}async function saveAppointment(id=""){const g=n=>document.querySelector(`[data-appt='${n}']`)?.value||"",client=g("client").trim(),date=g("date"),time=g("time");if(!client)return toast("Informe o cliente do agendamento.");if(!date||Number.isNaN(Date.parse(date)))return toast("Informe uma data valida para o agendamento.");if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||""))return toast("Informe uma hora valida para o agendamento.");const plate=normPlate(g("plate"));const owner=plate?findPlateOwner(plate):null;if(owner&&norm(owner.client.name)!==norm(client)){toast(`Placa ${plate} ja cadastrada para ${owner.client.name}.`);return}const a={id:id||`a${Date.now()}`,client,phone:g("phone").trim(),vehicle:g("vehicle").trim(),plate,color:g("color").trim(),date,time:time||"08:00",mechanic:g("mechanic"),service:g("service").trim()};state.appointments=state.appointments.filter(x=>x.id!==id);state.appointments.push(a);saveState();
  // A13: aguarda o sync antes de confirmar; atualiza o id local se o
  // servidor devolver um novo.
  let synced=true;
  if(window.BOAMEC_BACKEND?.enabled){try{const saved=await window.BOAMEC_BACKEND.syncSaveAppointment(a);if(saved===false)synced=false;else if(saved?.id&&saved.id!==a.id){a.id=saved.id;saveState()}}catch(err){console.error("[BOAMEC] Erro ao sincronizar agendamento:",err);synced=false}}
  closeModal();renderAll();toast(synced?"Agendamento salvo":"Agendamento salvo apenas neste aparelho: nao foi possivel sincronizar com o servidor.")}
// A9: converter nao cria mais uma OS de R$0 direto. Abre a tela da OS
// pre-preenchida para revisar e salvar. O agendamento so e removido
// (local e Supabase) quando a OS for salva de fato (ver saveCurrentOrder).
async function convertAppointmentToOrder(id){const a=state.appointments.find(x=>x.id===id);if(!a)return;closeModal();const ok=await setScreen("new-os");if(!ok)return;convertingAppointmentId=id;selectedClient=clientByName(a.client)||null;selectedMechanic=state.mechanics.find(m=>m.name===a.mechanic)||selectedMechanic;const f=$("os-form").elements;f.client.value=a.client||"";f.phone.value=a.phone||selectedClient?.phones?.[0]||"";f.newVehicleName.value=a.vehicle||"";f.newVehiclePlate.value=a.plate||"";f.newVehicleColor.value=a.color||"";f.customerComplaint.value=a.service||"";if(f.situation)f.situation.value="Agendado para execução";renderWizard();renderVehiclePick();toast("Agendamento carregado na tela da OS. Confira e toque em Salvar OS.")}
// M12: exclusao/cancelamento com confirmacao (antes nao existia
// exclusao de nada, mas o menu prometia OS "canceladas"). OS paga nao
// pode ser cancelada; agendamento cancelado usa o syncDeleteAppointment
// ja existente (A9).
function confirmDelete(kind,label,id,plate=""){showModal("Confirmar",`${kind==="order"||kind==="appointment"?"Cancelar":"Excluir"} ${label}?`,"<p>Esta ação não pode ser desfeita.</p>",`<button data-action="close-modal" type="button">Voltar</button><button class="danger" data-action="confirm-delete" data-kind="${kind}" data-id="${id}" data-plate="${plate}" type="button">Confirmar</button>`)}
async function doDelete(kind,id,plate=""){
  const backend=window.BOAMEC_BACKEND?.enabled?window.BOAMEC_BACKEND:null;
  const syncWarn=what=>toast(`${what} removido apenas neste aparelho: nao foi possivel sincronizar com o servidor.`);
  closeModal();
  if(kind==="client"){const c=clientById(id)||clientByName(id);if(!c)return;state.clients=state.clients.filter(x=>x!==c);saveState();if(backend){try{const ok=await backend.syncDeleteClient(c.id||c.name);if(ok===false)syncWarn("Cliente")}catch(err){console.error("[BOAMEC] Erro ao excluir cliente:",err);syncWarn("Cliente")}}renderAll();toast("Cliente excluido");return}
  if(kind==="vehicle"){const c=clientById(id)||clientByName(id);if(!c)return;const v=(c.vehicles||[]).find(x=>normPlate(x.plate)===normPlate(plate));c.vehicles=(c.vehicles||[]).filter(x=>normPlate(x.plate)!==normPlate(plate));saveState();if(backend){try{const ok=await backend.syncDeleteVehicle({id:v?.id,plate});if(ok===false)syncWarn("Veiculo")}catch(err){console.error("[BOAMEC] Erro ao excluir veiculo:",err);syncWarn("Veiculo")}}renderAll();toast("Veiculo excluido");return}
  if(kind==="mechanic"){const m=state.mechanics.find(x=>String(x.id)===String(id));if(!m)return;state.mechanics=state.mechanics.filter(x=>x!==m);saveState();if(backend){try{const ok=await backend.syncDeleteMechanic(m.id||m.name);if(ok===false)syncWarn("Mecanico")}catch(err){console.error("[BOAMEC] Erro ao excluir mecanico:",err);syncWarn("Mecanico")}}openMechanicsModule();toast("Mecanico excluido");return}
  if(kind==="product"){const pr=state.products.find(x=>String(x.id)===String(id)||String(x.code)===String(id));if(!pr)return;state.products=state.products.filter(x=>x!==pr);saveState();if(backend){try{const ok=await backend.syncDeleteProduct({id:pr.id,code:pr.code});if(ok===false)syncWarn("Produto")}catch(err){console.error("[BOAMEC] Erro ao excluir produto:",err);syncWarn("Produto")}}if(typeof openProductsModule==="function")openProductsModule();toast("Produto excluido");return}
  if(kind==="order"){const o=state.orders.find(x=>x.id===id);if(!o)return;if(o.paid){toast("OS paga nao pode ser cancelada.");return}o.status="Cancelada";o.statusKey="cancelled";saveState();if(backend){try{const ok=await backend.syncCancelOrder(o);if(ok===false)syncWarn("OS")}catch(err){console.error("[BOAMEC] Erro ao cancelar OS:",err);syncWarn("OS")}}renderAll();toast("OS cancelada");return}
  if(kind==="appointment"){state.appointments=state.appointments.filter(x=>x.id!==id);saveState();if(backend){try{const ok=await backend.syncDeleteAppointment(id);if(ok===false)syncWarn("Agendamento")}catch(err){console.error("[BOAMEC] Erro ao cancelar agendamento:",err);syncWarn("Agendamento")}}renderAll();toast("Agendamento cancelado");return}
}

let referralDashboardCache=null;
function referralStatusLabel(status){return{cadastrada:"Cadastrou",paga:"Pagou o anual, crédito em liberação",credito_liberado:"Crédito liberado",recusada:"Não contou",cancelada:"Cancelado"}[status]||status||"Aguardando"}
function referralCreditStatusLabel(status){return{pendente:"Aguardando liberação",disponivel:"Disponível",reservado:"Reservado em um checkout",usado:"Usado",cancelado:"Cancelado",expirado:"Expirado"}[status]||status||""}
async function openReferralModule(){
  if(currentUser()?.role!=="Administrador"){toast("O Indique e Ganhe é só para o administrador da empresa.");return}
  showModal("Indique e Ganhe","5 amigos no anual, 50% no seu anual",'<div class="empty-state">Carregando seu link e seus créditos...</div>',"","wide-modal");
  try{
    if(!window.BOAMEC_BACKEND?.enabled||typeof window.BOAMEC_BACKEND.getReferralDashboard!=="function")throw new Error("indisponivel");
    const data=await window.BOAMEC_BACKEND.getReferralDashboard();
    referralDashboardCache=data;
    renderReferralDashboard(data);
  }catch(error){
    console.warn("[BOAMEC] Indique e Ganhe indisponivel:",error);
    showModal("Indique e Ganhe","Recurso ainda não liberado",'<div class="empty-state">O Indique e Ganhe ainda não foi liberado neste banco de dados. Assim que a atualização for aplicada, seu link e seus créditos aparecem aqui.</div>',"","wide-modal");
  }
}
function renderReferralDashboard(data){
  const code=String(data?.codigo||"");
  const link=`${location.origin}/?ref=${encodeURIComponent(code)}`;
  const paid=Math.min(5,Number(data?.amigos_pagos||0));
  const missing=Math.max(0,5-paid);
  const available=Number(data?.credito_disponivel||0);
  const pending=Number(data?.credito_pendente||0);
  const reserved=Number(data?.credito_reservado||0);
  const used=Number(data?.credito_usado||0);
  const precos=window.BOAMEC_PRECOS||{anual:478.8,amigoAnual:430.92,creditoPorAmigo:47.88,tetoCreditoAnual:239.4};
  const availablePercent=Math.min(50,Math.round((available/precos.anual)*100));
  const progress=Math.min(100,(paid/5)*100);
  const steps=[1,2,3,4,5].map(step=>`<div class="referral-step ${paid>=step?"done":""}"><strong>${step} ${step===1?"amigo":"amigos"}</strong><span>${step*10}%</span><small>${money(step*precos.creditoPorAmigo)}</small></div>`).join("");
  const indicated=Array.isArray(data?.indicados)?data.indicados:[];
  const credits=Array.isArray(data?.creditos)?data.creditos:[];
  const indicatedHtml=indicated.length?indicated.map(item=>`<div class="module-item"><div><strong>${escHtml(item.empresa||"Oficina indicada")}</strong><span>${escHtml(referralStatusLabel(item.status))}${item.libera_em&&item.status==="paga"?` · libera em ${escHtml(fmtDate(item.libera_em))}`:""}</span></div></div>`).join(""):'<div class="empty-state">Nenhum amigo cadastrado pelo seu link ainda.</div>';
  const creditsHtml=credits.length?credits.map(credit=>`<div class="module-item"><div><strong>${money(credit.valor_restante)} de ${money(credit.valor_original)}</strong><span>${escHtml(referralCreditStatusLabel(credit.status))} · válido até ${escHtml(fmtDate(credit.expira_em))}</span></div></div>`).join(""):'<div class="empty-state">Nenhum crédito gerado ainda.</div>';
  showModal("Indique e Ganhe","5 amigos no anual, 50% no seu anual",`
    <div class="referral-panel">
      <p class="referral-intro">Cada amigo que assinar o plano anual pelo seu link vale 10% para você. Com 5 amigos, seu desconto chega a 50% no plano anual. Seu amigo também ganha 10% e paga ${money(precos.amigoAnual)} no anual.</p>
      <div class="referral-summary">
        <article><span>Crédito disponível</span><strong>${money(available)}</strong><small>${availablePercent}% do plano anual</small></article>
        <article><span>Aguardando liberação</span><strong>${money(pending)}</strong><small>Libera 7 dias após o pagamento do amigo</small></article>
        <article><span>Amigos no anual</span><strong>${paid} de 5</strong><small>${missing?`Faltam ${missing} para chegar a 50%`:"Você chegou ao teto de 50% por anual"}</small></article>
        <article><span>Cliques no link</span><strong>${Number(data?.cliques||0)}</strong><small>${Number(data?.amigos_cadastrados||0)} cadastro(s) pelo link</small></article>
      </div>
      <div class="referral-progress" aria-label="Progresso de amigos no plano anual"><span style="width:${progress}%"></span></div>
      <div class="referral-steps">${steps}</div>
      <label class="field referral-link-field"><span>Seu link de indicação</span><input id="referral-link" readonly value="${escAttr(link)}" /></label>
      <div class="referral-actions">
        <button class="primary-button" data-action="copy-referral-link" type="button">Copiar link</button>
        <button class="soft-button green" data-action="share-referral-whatsapp" type="button">Enviar no WhatsApp</button>
      </div>
      <p class="referral-rules">O crédito vale por 12 meses a partir da liberação e entra automaticamente na sua próxima compra ou renovação do plano anual, com teto de ${money(precos.tetoCreditoAnual)} por anual. Não conta indicação da própria oficina, mesmo CNPJ ou CPF, mesmo e-mail ou empresa que já era cliente. Crédito acima do teto fica para o próximo anual.</p>
      ${reserved?`<p class="referral-note">${money(reserved)} está reservado em um checkout iniciado. Se o pagamento não for concluído em 24 horas, o crédito volta automaticamente.</p>`:""}
      ${used?`<p class="referral-note">Você já usou ${money(used)} em créditos de indicação.</p>`:""}
      <h3 class="modal-subtitle">Amigos indicados</h3>
      <div class="module-list">${indicatedHtml}</div>
      <h3 class="modal-subtitle">Seus créditos</h3>
      <div class="module-list">${creditsHtml}</div>
    </div>`, "", "wide-modal");
}
async function copyReferralLink(){
  const link=$("referral-link")?.value||"";
  if(!link)return;
  try{
    await navigator.clipboard.writeText(link);
    toast("Link de indicação copiado.");
  }catch{
    const input=$("referral-link");
    input?.focus();
    input?.select();
    document.execCommand?.("copy");
    toast("Link de indicação copiado.");
  }
}
function shareReferralWhatsapp(){
  const link=$("referral-link")?.value||"";
  if(!link)return;
  const text=`Uso o BOAMEC na minha oficina para organizar ordens de serviço, clientes e financeiro. Por este link você ganha 10% no plano anual: ${link}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,"_blank","noopener,noreferrer");
}
function openModule(name){if(!access(permModule(name),name))return;const n=norm(name);if(n.includes("cliente"))return openClientsModule();if(n.includes("mecan"))return openMechanicsModule();if(n.includes("produto"))return openProductsModule();if(n.includes("compra"))return openPurchaseOrdersModule();if(n.includes("empresa"))return openCompanyModule();if(n.includes("marca"))return openBrandModule();if(n.includes("indique"))return openReferralModule();if(n.includes("usu"))return openUsersModule();if(n.includes("ord"))return openOrdersModule("open");showModal("Modulo",name,'<div class="empty-state">Modulo disponivel para teste.</div>')}
function openOrdersModule(filter="open"){const list=state.orders.filter(o=>filter==="completed"?["done","paid"].includes(o.statusKey):!["done","paid","cancelled"].includes(o.statusKey));showModal("Indicador",filter==="completed"?"OS concluidas":"OS abertas",`<label class="modal-search"><span data-icon="search"></span><input data-modal-search="orders" placeholder="Buscar OS, cliente ou placa" /></label><div class="module-list">${list.slice(0,100).map(o=>`<div class="module-item" data-search="${escAttr(norm(`${o.id} ${o.client} ${o.plate} ${o.vehicle} ${o.phone||""}`))}"><div><strong>OS #${o.id} · ${escHtml(o.client)}</strong><span>${veh(o)} · ${escHtml(o.status)} · ${money(total(o))}</span></div><div class="module-actions-inline"><button data-action="view-order" data-id="${o.id}" type="button">Abrir</button><button data-action="edit-order" data-id="${o.id}" type="button">Editar</button>${filter==="completed"&&!o.paid?`<button data-action="receive-order" data-id="${o.id}" type="button">Receber</button>`:""}${filter!=="completed"&&!o.paid?`<button data-action="cancel-order" data-id="${o.id}" type="button">Cancelar</button>`:""}</div></div>`).join("")}</div>`)}
function openClientsModule(){showModal("Modulo","Clientes",`<label class="modal-search"><span data-icon="search"></span><input data-modal-search="clients" placeholder="Buscar cliente, telefone ou placa" /></label><div class="module-list">${state.clients.slice(0,100).map(c=>`<div class="module-item" data-search="${escAttr(norm([c.name,...(c.phones||[]),...(c.vehicles||[]).map(v=>`${v.name} ${v.plate}`)].join(" ")))}"><div><strong>${escHtml(c.name)}</strong><span>${c.vehicles?.map(v=>`${escHtml(v.name)} · ${escHtml(v.plate)}`).join(" / ")||"Sem veiculo"}</span></div><button data-action="open-client-detail" data-client="${escAttr(c.name)}" type="button">Abrir</button></div>`).join("")}</div>`,`<button class="danger" data-action="open-client-form" data-context="module" type="button">Novo</button>`)}function openClientForm(context="module",name=""){clientFormContext=context;const c=clientByName(name)||{name:name||""};showModal("Cliente",name&&clientByName(name)?"Editar cliente":"Cadastrar cliente",`<label class="field"><span>Nome</span><input data-client-field="name" value="${escAttr(c.name||"")}" /></label><label class="field"><span>Telefone 1</span><input data-client-field="phone1" value="${escAttr(c.phones?.[0]||"")}" /></label><label class="field"><span>Telefone 2</span><input data-client-field="phone2" value="${escAttr(c.phones?.[1]||"")}" /></label><label class="field"><span>Endereco</span><input data-client-field="address" value="${escAttr(c.address||"")}" /></label>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="confirm-new-client" data-original-client="${escAttr(name)}" type="button">Salvar</button>`)}function readClientFromModal(){return{name:document.querySelector("[data-client-field='name']")?.value.trim()||"Cliente",phones:[document.querySelector("[data-client-field='phone1']")?.value.trim(),document.querySelector("[data-client-field='phone2']")?.value.trim()].filter(Boolean),address:document.querySelector("[data-client-field='address']")?.value.trim()||"",vehicles:[]}}// A13/A17: salva local, aguarda o sync e devolve se sincronizou.
// M10: trim em todos os campos; avisa sobre homonimo (o segundo cliente
// nao some mais: a edicao remove so o registro editado e a busca por id
// prevalece onde existe). M11: placa normalizada (maiuscula).
async function saveClientRecord(c,old=""){c.name=String(c.name||"").trim()||"Cliente";c.phones=(c.phones||[]).map(p=>String(p||"").trim()).filter(Boolean);c.address=String(c.address||"").trim();const dup=state.clients.find(x=>norm(x.name)===norm(c.name)&&norm(x.name)!==norm(old||""));if(dup)toast(`Ja existe um cliente chamado ${c.name}. Confira se nao e o mesmo cadastro.`);const ex=old?clientByName(old):clientByName(c.name);if(ex&&ex!==c){c.id=ex.id||c.id;c.phones=c.phones?.length?c.phones:ex.phones||[];c.address=c.address||ex.address||""}c.vehicles=((ex?.vehicles?.length?ex.vehicles:c.vehicles)||[]).map(v=>({...v,name:String(v.name||"").trim()||"Veiculo",plate:normPlate(v.plate),color:String(v.color||"").trim()}));if(ex)state.clients=state.clients.filter(x=>x!==ex);state.clients.push(c);saveState();if(window.BOAMEC_BACKEND?.enabled){try{const r=await window.BOAMEC_BACKEND.syncSaveClient(c);if(r===false){toast("Cliente salvo apenas neste aparelho: nao foi possivel sincronizar.");return false}}catch(err){console.error("[BOAMEC] Erro ao sincronizar cliente:",err);toast("Cliente salvo apenas neste aparelho: nao foi possivel sincronizar.");return false}}return true}function openClientDetail(name){const c=clientByName(name);if(!c)return;showModal("Cliente",c.name,`<div class="detail-row"><span>Telefones</span><strong>${escHtml(c.phones?.join(" / ")||"Nao informado")}</strong></div><div class="detail-row"><span>Endereco</span><strong>${escHtml(c.address||"Nao informado")}</strong></div><h3 class="modal-subtitle">Veiculos</h3><div class="module-list">${(c.vehicles||[]).map(v=>`<div class="module-item"><div><strong>${escHtml(v.name)}</strong><span>${escHtml(v.plate)} · ${escHtml(v.color)||"Cor nao informada"}</span></div><button class="danger" data-action="delete-vehicle" data-id="${escAttr(c.id||c.name)}" data-plate="${escAttr(v.plate)}" type="button">Excluir</button></div>`).join("")}</div>`,`<button data-action="edit-client" data-client="${escAttr(c.name)}" type="button">Alterar cliente</button><button class="danger" data-action="delete-client" data-id="${escAttr(c.id||c.name)}" type="button">Excluir cliente</button>`)}
function openMechanicsModule(){showModal("Modulo","Mecanicos",`<div class="module-list">${state.mechanics.map(m=>`<div class="module-item"><div><strong>${escHtml(m.name)}</strong><span>${escHtml(m.phone)} · ${m.commissionPercent}% comissao</span></div><div class="module-actions-inline"><button data-action="edit-mechanic" data-id="${m.id}" type="button">Editar</button><button class="danger" data-action="delete-mechanic" data-id="${m.id}" type="button">Excluir</button></div></div>`).join("")}</div>`,`<button class="danger" data-action="new-mechanic" type="button">Novo mecanico</button>`)}function openMechanicForm(id=""){const m=state.mechanics.find(x=>x.id===id)||{};showModal("Mecanico",id?"Editar mecanico":"Novo mecanico",`<label class="field"><span>Nome</span><input data-mechanic-field="name" value="${escAttr(m.name||"")}" /></label><label class="field"><span>Telefone</span><input data-mechanic-field="phone" value="${escAttr(m.phone||"")}" /></label><label class="field"><span>Comissao (%)</span><input data-mechanic-field="commissionPercent" type="number" value="${m.commissionPercent||20}" /></label>`,`<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="save-mechanic" data-id="${id}" type="button">Salvar</button>`)}async function saveMechanic(id=""){const localId=id||`m${Date.now()}`;const i={id:localId,name:document.querySelector("[data-mechanic-field='name']").value||"Mecanico",phone:document.querySelector("[data-mechanic-field='phone']").value||"",commissionPercent:Number(document.querySelector("[data-mechanic-field='commissionPercent']").value||20)};state.mechanics=state.mechanics.filter(m=>m.id!==localId);state.mechanics.push(i);saveState();
  // A13: aguarda o sync antes de confirmar. O id do servidor passa a
  // ser o id local, para a edicao/renomeacao atualizar a mesma linha; e
  // a falha do sync nao e mais mascarada pelo toast de sucesso.
  let synced=true;
  if(window.BOAMEC_BACKEND?.enabled){try{const r=await window.BOAMEC_BACKEND.syncSaveMechanic(i);if(r===false)synced=false;else if(typeof r==="string"&&r!==localId){i.id=r;state.mechanics=state.mechanics.map(m=>m.id===localId?i:m);saveState()}}catch(err){console.error("[BOAMEC] Erro ao sincronizar mecanico:",err);synced=false}}
  openMechanicsModule();toast(synced?"Mecanico salvo":"Mecanico salvo apenas neste aparelho: nao foi possivel sincronizar.")}

function acceptedPaymentMethods(){const m=state.company.paymentMethods;return Array.isArray(m)&&m.length?m:["Pix","Dinheiro","Cartao de debito","Cartao de credito"]}
function companyDocDigits(v){return String(v||"").replace(/\D/g,"")}
function setCompanyPersonType(t){const hid=$("company-person-type");if(hid)hid.value=t;document.querySelectorAll("[data-action='company-person-type']").forEach(b=>b.classList.toggle("active",b.dataset.type===t));const cnpjRow=$("company-cnpj-row"),cpfRow=$("company-cpf-row");if(cnpjRow)cnpjRow.style.display=t==="PJ"?"":"none";if(cpfRow)cpfRow.style.display=t==="PF"?"":"none"}
function openCompanyModule(){const c=state.company;const street=c.street||c.address||"";const methods=acceptedPaymentMethods();const pm=m=>methods.includes(m)?"checked":"";showModal("Configuracao","Configurações da empresa",`<div class="company-tabs"><button data-action="company-tab" data-tab="empresa" type="button" class="active">Empresa</button><button data-action="company-tab" data-tab="endereco" type="button">Endereço</button><button data-action="company-tab" data-tab="contato" type="button">Contato</button><button data-action="company-tab" data-tab="logo" type="button">Logomarca</button><button data-action="company-tab" data-tab="pagamentos" type="button">Pagamentos / PIX</button></div><div class="company-panel active" id="company-panel-empresa"><div class="company-person-toggle"><button data-action="company-person-type" data-type="PJ" type="button" class="${c.personType!=="PF"?"active":""}">Pessoa Jurídica</button><button data-action="company-person-type" data-type="PF" type="button" class="${c.personType==="PF"?"active":""}">Pessoa Física</button></div><input type="hidden" id="company-person-type" data-company-field="personType" value="${escAttr(c.personType||"PJ")}" /><label class="field"><span>Razao social</span><input data-company-field="legalName" value="${escAttr(c.legalName)}" /></label><label class="field"><span>Nome fantasia</span><input data-company-field="tradeName" value="${escAttr(c.tradeName)}" /></label><label class="field" id="company-cnpj-row" style="${c.personType==="PF"?"display:none":""}"><span>CNPJ</span><input data-company-field="cnpj" inputmode="numeric" placeholder="00.000.000/0000-00" value="${escAttr(c.cnpj||"")}" /></label><label class="field" id="company-cpf-row" style="${c.personType==="PF"?"":"display:none"}"><span>CPF</span><input data-company-field="cpf" inputmode="numeric" placeholder="000.000.000-00" value="${escAttr(c.cpf||"")}" /></label><label class="field"><span>Inscrição estadual</span><input data-company-field="stateRegistration" value="${escAttr(c.stateRegistration||"")}" /></label><small class="field-hint">Deixe a inscrição estadual em branco se não for contribuinte do ICMS.</small></div><div class="company-panel" id="company-panel-endereco"><label class="field"><span>CEP</span><input data-company-field="zip" inputmode="numeric" value="${escAttr(c.zip)}" /></label><label class="field"><span>Logradouro</span><input data-company-field="street" value="${escAttr(street)}" /></label><div class="company-row"><label class="field"><span>Número</span><input data-company-field="number" value="${escAttr(c.number||"")}" /></label><label class="field"><span>Complemento</span><input data-company-field="complement" value="${escAttr(c.complement||"")}" /></label></div><label class="field"><span>Bairro</span><input data-company-field="district" value="${escAttr(c.district||"")}" /></label><div class="company-row"><label class="field"><span>Cidade</span><input data-company-field="city" value="${escAttr(c.city)}" /></label><label class="field"><span>Estado</span><input data-company-field="state" value="${escAttr(c.state)}" /></label></div></div><div class="company-panel" id="company-panel-contato"><label class="field"><span>Telefone</span><input data-company-field="phone" value="${escAttr(c.phone)}" /></label><label class="field"><span>WhatsApp</span><input data-company-field="whatsapp" value="${escAttr(c.whatsapp||"")}" /></label><label class="field"><span>E-mail</span><input data-company-field="email" type="email" value="${escAttr(c.email||"")}" /></label></div><div class="company-panel" id="company-panel-logo"><div class="company-logo-preview">${c.logo?`<img src="${escAttr(c.logo)}" alt="Logomarca da empresa" />`:`<span>${escHtml((c.tradeName||"BOAMEC").slice(0,2).toUpperCase())}</span>`}</div><label class="field"><span>Alterar logomarca</span><input id="company-logo-input" type="file" accept="image/*" /></label><small class="field-hint">Imagem PNG, JPG ou GIF de até 2 MB. A logo aparece no cabeçalho da OS.</small><button data-action="remove-company-logo" type="button">Remover logo</button></div><div class="company-panel" id="company-panel-pagamentos"><label class="field"><span>Tipo da chave PIX</span><select data-company-field="pixKeyType"><option value="">Selecione</option>${["CPF","CNPJ","E-mail","Telefone","Aleatória"].map(t=>`<option ${c.pixKeyType===t?"selected":""}>${t}</option>`).join("")}</select></label><label class="field"><span>Chave PIX</span><input data-company-field="pixKey" value="${escAttr(c.pixKey||"")}" /></label><div class="field"><span>Formas de pagamento aceitas</span></div><div class="company-methods">${["Pix","Dinheiro","Cartao de credito","Cartao de debito"].map(m=>`<label class="permission-item"><input type="checkbox" data-company-payment="${m}" ${pm(m)} /><span>${m}</span></label>`).join("")}</div><small class="field-hint">As formas marcadas aparecem no PDV e no recebimento da OS.</small></div>`,`<button class="danger" data-action="save-company" type="button">Salvar empresa</button>`,"wide-modal")}
async function saveCompany(){document.querySelectorAll("[data-company-field]").forEach(e=>{state.company[e.dataset.companyField]=e.value.trim()});state.company.paymentMethods=[...document.querySelectorAll("[data-company-payment]:checked")].map(e=>e.dataset.companyPayment);const cnpjDigits=companyDocDigits(state.company.cnpj),cpfDigits=companyDocDigits(state.company.cpf);if(state.company.personType==="PJ"&&state.company.cnpj&&cnpjDigits.length!==14){toast("CNPJ inválido: deve ter 14 dígitos.");return}if(state.company.personType==="PF"&&state.company.cpf&&cpfDigits.length!==11){toast("CPF inválido: deve ter 11 dígitos.");return}const parts=[state.company.street,state.company.number?`nº ${state.company.number}`:"",state.company.complement,state.company.district,state.company.city&&state.company.state?`${state.company.city} - ${state.company.state}`:state.company.city||state.company.state,state.company.zip?`CEP ${state.company.zip}`:""].filter(Boolean);state.company.address=parts.join(", ");state.brand.logo=state.company.logo||"";applyBrand();saveState();let synced=true;if(window.BOAMEC_BACKEND?.enabled){try{const r=await window.BOAMEC_BACKEND.syncSaveCompany(state.company);if(r===false)synced=false}catch(err){console.error("[BOAMEC] Erro ao salvar empresa:",err);synced=false}}closeModal();toast(synced?"Empresa salva":"Empresa salva apenas neste aparelho: nao foi possivel sincronizar com o servidor.")}
function openBrandModule(){showModal("Configuracao","Marca do sistema",`<label class="field"><span>Nome da oficina</span><input data-brand-field="name" value="${escAttr(state.brand.name)}" /></label><label class="field"><span>Cor principal</span><input data-brand-field="primary" type="color" value="${escAttr(state.brand.primary)}" /></label>`,`<button class="danger" data-action="save-brand" type="button">Aplicar marca</button>`)}function saveBrand(){state.brand.name=document.querySelector("[data-brand-field='name']").value.trim()||state.brand.name;state.brand.primary=document.querySelector("[data-brand-field='primary']").value||state.brand.primary;saveState();applyBrand();if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.syncSaveBrand==="function"){window.BOAMEC_BACKEND.syncSaveBrand(state.brand).then(ok=>{if(ok===false)toast("Marca aplicada apenas neste aparelho: nao foi possivel sincronizar.")}).catch(err=>{console.error("[BOAMEC] Erro ao sincronizar marca:",err);toast("Marca aplicada apenas neste aparelho: nao foi possivel sincronizar.")})}closeModal();toast("Marca aplicada")}
const permissionOptions=[["inicio","Início"],["agenda","Agenda"],["os","Ordens de serviço"],["clientes","Clientes"],["financeiro","Financeiro"],["mecanicos","Mecânicos"],["produtos","Produtos e estoque"],["relatorios","Relatórios"],["configuracoes","Configurações da empresa"],["usuarios","Usuários"]];
const userRoleOptions=["Administrador","Gerente","Mecanico","Financeiro","Atendente"];
const userRoleLabels={Administrador:"Administrador",Gerente:"Gerente",Mecanico:"Mecânico",Financeiro:"Financeiro",Atendente:"Atendente"};
const userRolePresets={Administrador:permissionOptions.map(([key])=>key),Gerente:["inicio","agenda","os","clientes","financeiro","mecanicos","produtos","relatorios"],Mecanico:["inicio","agenda","os","clientes"],Financeiro:["inicio","financeiro","relatorios"],Atendente:["inicio","agenda","os","clientes"]};
function userStatusLabel(u){if(u.invitePending&&u.status==="ativo")return"Convite pendente";return{ativo:"Ativo",inativo:"Inativo",bloqueado:"Bloqueado"}[u.status]||"Ativo"}
function userStatusClass(u){if(u.invitePending&&u.status==="ativo")return"pending";return u.status==="ativo"?"active":"inactive"}
async function openUsersModule(){
  if(!access("usuarios","Usuários"))return;
  if(!window.BOAMEC_BACKEND?.enabled||typeof window.BOAMEC_BACKEND.listUsers!=="function"){
    showModal("Configuração","Usuários",`<div class="empty-state">O convite de usuários ainda não foi ativado neste ambiente. Nenhum acesso local foi criado.</div>`,`<button data-action="close-modal" type="button">Fechar</button>`);
    return;
  }
  showModal("Configuração","Usuários",`<div class="empty-state">Carregando usuários da empresa...</div>`,`<button data-action="close-modal" type="button">Fechar</button>`,"wide-modal");
  try{
    const users=await window.BOAMEC_BACKEND.listUsers();
    state.users=users;
    saveState();
    renderUsersModule();
  }catch(err){
    showModal("Configuração","Usuários",`<div class="empty-state">${escHtml(err.message||"Não foi possível carregar os usuários da empresa.")}</div>`,`<button data-action="close-modal" type="button">Fechar</button>`,"wide-modal");
  }
}
function renderUsersModule(){
  const currentId=state.currentUserId;
  const list=state.users.length?state.users.map(u=>{
    const actions=[`<button data-action="edit-user" data-id="${escAttr(u.id)}" type="button">Editar</button>`];
    if(u.invitePending&&u.status==="ativo")actions.push(`<button data-action="resend-user-invite" data-id="${escAttr(u.id)}" type="button">Reenviar convite</button>`);
    if(u.id!==currentId&&u.status==="ativo")actions.push(`<button data-action="deactivate-user" data-id="${escAttr(u.id)}" type="button">Desativar</button>`);
    if(u.id!==currentId&&u.status!=="ativo")actions.push(`<button data-action="reactivate-user" data-id="${escAttr(u.id)}" type="button">Reativar</button>`);
    return `<div class="module-item user-item"><div class="user-item-main"><strong>${escHtml(u.name)}${u.id===currentId?" (você)":""}</strong><span>${escHtml(userRoleLabels[u.role]||u.role)} · ${escHtml(u.email)}</span><span class="user-status ${userStatusClass(u)}">${escHtml(userStatusLabel(u))}</span></div><div class="module-actions-inline">${actions.join("")}</div></div>`;
  }).join(""):`<div class="empty-state">Nenhum usuário encontrado nesta empresa.</div>`;
  showModal("Configuração","Usuários",`<p class="modal-subtitle">Convide pessoas para a mesma empresa e defina exatamente quais módulos cada uma pode acessar.</p><div class="module-list">${list}</div>`,`<button data-action="close-modal" type="button">Fechar</button><button class="danger" data-action="new-user" type="button">Convidar usuário</button>`,"wide-modal");
}
function applyUserRolePreset(role){
  const preset=userRolePresets[role]||userRolePresets.Atendente;
  document.querySelectorAll("[data-permission]").forEach(input=>{
    input.checked=preset.includes(input.dataset.permission);
    input.disabled=role==="Administrador";
  });
  const hint=document.querySelector("[data-user-permission-hint]");
  if(hint)hint.textContent=role==="Administrador"?"O administrador tem acesso a todos os módulos.":"Marque somente os módulos que esta pessoa pode acessar.";
}
function openUserForm(id=""){
  if(!access("usuarios","Usuários"))return;
  const existing=state.users.find(x=>x.id===id);
  const u=existing||{name:"",role:"Atendente",email:"",status:"ativo",permissions:[...userRolePresets.Atendente]};
  const permissions=u.role==="Administrador"?permissionOptions.map(([key])=>key):(u.permissions||[]);
  showModal("Usuário",id?"Editar usuário":"Convidar usuário",`
    <p class="modal-subtitle">${id?"Altere o cargo, o status e as permissões deste acesso.":"A pessoa receberá um convite por e-mail e definirá a própria senha."}</p>
    <label class="field"><span>Nome</span><input data-user-field="name" value="${escAttr(u.name||"")}" autocomplete="name" /></label>
    <label class="field"><span>E-mail</span><input data-user-field="email" type="email" value="${escAttr(u.email||"")}" autocomplete="email" ${id?"disabled":""} /></label>
    ${id?`<small class="field-hint">O e-mail do acesso não pode ser trocado. Para usar outro e-mail, desative este usuário e convide o novo endereço.</small>`:""}
    <div class="company-row">
      <label class="field"><span>Cargo</span><select data-user-field="role">${userRoleOptions.map(role=>`<option value="${role}" ${u.role===role?"selected":""}>${userRoleLabels[role]}</option>`).join("")}</select></label>
      <label class="field"><span>Status</span><select data-user-field="status" ${id?"":"disabled"}>${[["ativo","Ativo"],["inativo","Inativo"],["bloqueado","Bloqueado"]].map(([value,label])=>`<option value="${value}" ${(u.status||"ativo")===value?"selected":""}>${label}</option>`).join("")}</select></label>
    </div>
    <div class="field"><span>Permissões de acesso</span><small class="field-hint" data-user-permission-hint></small></div>
    <div class="permission-grid">${permissionOptions.map(([key,label])=>`<label class="permission-item"><input type="checkbox" data-permission="${key}" ${permissions.includes(key)?"checked":""} ${u.role==="Administrador"?"disabled":""} /><span>${label}</span></label>`).join("")}</div>
    <p class="user-form-error" data-user-form-error role="alert"></p>`,
    `<button data-action="back-to-users" type="button">Voltar</button><button class="danger" data-action="save-user" data-id="${escAttr(id)}" type="button">${id?"Salvar alterações":"Enviar convite"}</button>`,"wide-modal");
  applyUserRolePreset(u.role);
  if(existing)document.querySelectorAll("[data-permission]").forEach(input=>{input.checked=permissions.includes(input.dataset.permission);input.disabled=u.role==="Administrador"});
}
async function saveUser(id="",button=null){
  if(!access("usuarios","Usuários"))return;
  const field=name=>document.querySelector(`[data-user-field='${name}']`)?.value||"";
  const errorEl=document.querySelector("[data-user-form-error]");
  const payload={nome:field("name").trim(),email:field("email").trim().toLowerCase(),cargo:field("role"),status:field("status")||"ativo",permissoes:[...document.querySelectorAll("[data-permission]:checked")].map(input=>input.dataset.permission)};
  if(payload.nome.length<2){if(errorEl)errorEl.textContent="Informe o nome do usuário.";return}
  if(!id&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)){if(errorEl)errorEl.textContent="Informe um e-mail válido para o convite.";return}
  if(!window.BOAMEC_BACKEND?.enabled||typeof window.BOAMEC_BACKEND.manageUser!=="function"){
    if(errorEl)errorEl.textContent="O convite de usuários ainda não foi ativado neste ambiente. Nenhum acesso local foi criado.";
    return;
  }
  const originalText=button?.textContent||"";
  if(button){button.disabled=true;button.textContent=id?"Salvando...":"Enviando convite..."}
  if(errorEl)errorEl.textContent="";
  try{
    const result=await window.BOAMEC_BACKEND.manageUser(id?"atualizar":"convidar",id?{id,...payload}:payload);
    toast(result.message||(id?"Usuário atualizado.":"Convite enviado."));
    renderUsersModule();
  }catch(err){
    if(errorEl)errorEl.textContent=err.message||"Não foi possível concluir a operação.";
    if(button){button.disabled=false;button.textContent=originalText}
  }
}
let pendingUserAction=null;
function confirmUserAction(action,id){
  const u=state.users.find(x=>x.id===id);
  if(!u)return;
  pendingUserAction={action,id};
  const copy={desativar:["Desativar acesso",`${u.name} não conseguirá mais entrar no sistema até o acesso ser reativado.`,"Desativar"],reativar:["Reativar acesso",`${u.name} voltará a acessar os módulos liberados para este usuário.`,"Reativar"],reenviar:["Reenviar convite",`Um novo convite será enviado para ${u.email}.`,"Reenviar convite"]}[action];
  if(!copy)return;
  showModal("Usuário",copy[0],`<p class="modal-subtitle">${escHtml(copy[1])}</p><p class="user-form-error" data-user-form-error role="alert"></p>`,`<button data-action="back-to-users" type="button">Cancelar</button><button class="danger" data-action="confirm-user-action" type="button">${copy[2]}</button>`);
}
async function runPendingUserAction(button=null){
  if(!pendingUserAction)return;
  const {action,id}=pendingUserAction;
  const errorEl=document.querySelector("[data-user-form-error]");
  const originalText=button?.textContent||"";
  if(button){button.disabled=true;button.textContent="Aguarde..."}
  try{
    const result=await window.BOAMEC_BACKEND.manageUser(action,{id});
    pendingUserAction=null;
    toast(result.message||"Usuário atualizado.");
    renderUsersModule();
  }catch(err){
    if(errorEl)errorEl.textContent=err.message||"Não foi possível concluir a operação.";
    if(button){button.disabled=false;button.textContent=originalText}
  }
}
function openInvitePasswordForm(){
  showModal("Primeiro acesso","Defina sua senha",`
    <p class="modal-subtitle">Crie uma senha para entrar no BOAMEC nas próximas vezes. Ela é pessoal e não deve ser compartilhada.</p>
    <label class="field"><span>Nova senha</span><input id="invite-password" type="password" autocomplete="new-password" minlength="6" /></label>
    <label class="field"><span>Confirmar senha</span><input id="invite-password-confirm" type="password" autocomplete="new-password" minlength="6" /></label>
    <p class="user-form-error" data-invite-password-error role="alert"></p>`,
    `<button class="danger" data-action="save-invite-password" type="button">Salvar senha e entrar</button>`);
}
async function saveInvitePassword(button=null){
  const password=document.querySelector("#invite-password")?.value||"";
  const confirmation=document.querySelector("#invite-password-confirm")?.value||"";
  const errorEl=document.querySelector("[data-invite-password-error]");
  if(password.length<6){if(errorEl)errorEl.textContent="A senha precisa ter pelo menos 6 caracteres.";return}
  if(password!==confirmation){if(errorEl)errorEl.textContent="As senhas não conferem.";return}
  const originalText=button?.textContent||"";
  if(button){button.disabled=true;button.textContent="Salvando..."}
  try{
    await window.BOAMEC_BACKEND.completeInvite(password);
    closeModal();
    toast("Senha definida. Bem-vindo ao BOAMEC.");
  }catch(err){
    if(errorEl)errorEl.textContent=err.message||"Não foi possível definir sua senha agora.";
    if(button){button.disabled=false;button.textContent=originalText}
  }
}
// A15: "Receber" do Financeiro abre a lista de OS pendentes para receber
// sem sair da tela (antes era um botao morto).
function openQuickPaymentModal(){
  const pend=state.orders.filter(o=>!o.paid);
  if(!pend.length){toast("Nada pendente para receber.");return}
  showModal("Financeiro","Recebimento rapido",`<div class="module-list">${pend.map(o=>`<div class="module-item"><div><strong>OS #${o.code||o.id} · ${escHtml(o.client)}</strong><span>${veh(o)} · ${money(total(o))}</span></div><button data-action="receive-order" data-id="${o.id}" type="button">Receber</button></div>`).join("")}</div>`,`<button data-action="close-modal" type="button">Fechar</button>`);
}
// A15: "Hoje"/"Semana" do relatorio de contas filtra as contas por
// vencimento. O filtro vale ate trocar de aba de relatorio.
function openPayablesRangeModal(range){
  const today=new Date(),start=new Date(today),end=new Date(today);
  if(range==="week")start.setDate(today.getDate()-6);
  const iso=d=>localDateStr(d);
  reportPayableRange={start:iso(start),end:iso(end),label:range==="week"?"ultimos 7 dias":"hoje"};
  renderReports();
  toast(`Relatorio de contas filtrado: ${reportPayableRange.label}`);
}
function bindEvents(){document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  // A16: cliques dentro do PDV e do modulo de produtos tem seus proprios
  // handlers — o handler global nao deve intercepta-los (antes caia no
  // toast "Funcao disponivel para teste").
  if(b.closest("#screen-pdv")||[...b.attributes].some(at=>at.name.startsWith("data-produto")))return;
  if(b.matches("[data-screen]")){setScreen(b.dataset.screen);return}const a=b.dataset.action,id=b.dataset.id;if(a==="login")return;if(a==="google-login"){e.preventDefault();return loginWithGoogle()}if(a==="logout")return logoutUser();if(a==="close-modal")return closeModal();if(a==="new-os"){closeModal();return setScreen("new-os")}if(a==="open-support")return openSupport();if(a==="install-app")return handleInstallApp();if(a==="support-guide")return showSupportGuide(b.dataset.guide);if(a==="support-suggestion")return openSupportSuggestion();if(a==="send-support-suggestion")return sendSupportSuggestion();if(a==="home-order-filter"){state.homeOrderFilter=b.dataset.filter;saveState();return renderHome()}if(a==="view-order")return openOrderModal(id);if(a==="edit-order")return editOrder(id);if(a==="receive-order")return openPaymentModal(id);if(a==="confirm-payment")return receiveOrder(id);if(a==="print-order")return printPreview(id);if(a==="pdf-order")return toast("Use Salvar como PDF na impressao");if(a==="confirm-print")return window.print();if(a==="new-appointment")return openAppointmentForm();if(a==="week-day"){selectedScheduleDate=b.dataset.date;if(document.querySelector("#screen-schedule")?.classList.contains("active"))renderSchedule();else setScreen("schedule");return}if(a==="edit-appointment")return openAppointmentForm(id);if(a==="save-appointment")return saveAppointment(id);if(a==="convert-appointment")return convertAppointmentToOrder(id);if(a==="open-module")return openModule(b.dataset.module);if(a==="copy-referral-link")return copyReferralLink();if(a==="share-referral-whatsapp")return shareReferralWhatsapp();if(a==="select-client"){selectClient(clientById(b.dataset.id)||clientByName(b.dataset.client));return}if(a==="select-vehicle"){const v=selectedClient?.vehicles?.find(x=>x.plate===b.dataset.plate);if(v)talaoFillVehicle(v);return}if(a==="select-mechanic"){selectedMechanic=state.mechanics.find(m=>String(m.id)===String(b.dataset.id))||null;return renderMechanicCards()}if(a==="save-os")return saveTalao(false);if(a==="talao-add-service"){talaoAddRow("service",null,true);return}if(a==="talao-add-part"){talaoAddRow("part",null,true);return}if(a==="talao-photo-parts"){$("talao-photo-input")?.click();return}if(a==="talao-photo-undo"){talaoUndoPhotoParts();return}if(a==="talao-remove-row"){b.closest("[data-talao-row]")?.remove();renderTalaoTotals();return}if(a==="talao-save")return saveTalao(false);if(a==="talao-save-print")return saveTalao(true);if(a==="talao-pick-client"){if(selectClient(clientById(b.dataset.id)||clientByName(b.dataset.client)))$("os-form").elements.newVehicleName.focus();return}if(a==="talao-pick-vehicle"){const v=selectedClient?.vehicles?.find(x=>x.plate===b.dataset.plate);if(v)talaoFillVehicle(v);return}if(a==="sheet-insert-service")return insertSheetItem("service");if(a==="sheet-insert-part")return insertSheetItem("part");if(a==="sheet-remove-item"){sheetItems.splice(Number(b.dataset.index),1);renderSheetItems();return}if(a==="sheet-pick-product"){const p=state.products.find(x=>String(x.id)===String(b.dataset.product));if(p){pendingPartProduct=p;const n=$("os-sheet-part-name"),v=$("os-sheet-part-value");if(n)n.value=p.name;if(v){v.value=String(Number(p.price||0)).replace(".",",");v.focus()}}return}if(a==="save-order-sheet")return saveOrderSheet();if(a==="print-current-os")return saveTalao(true);if(a==="finance-tab"){state.financeTab=b.dataset.tab;saveState();return renderFinance()}if(a==="filter-commissions"){state.financeCommissionFilter=b.dataset.filter;saveState();return renderFinance()}if(a==="select-visible-commissions")return selectVisibleCommissions();if(a==="pay-selected-commissions")return paySelectedCommissions();if(a==="pay-commission")return openCommissionPaymentModal([id]);if(a==="confirm-commission-payment")return confirmCommissionPayment((b.dataset.ids||"").split(",").filter(Boolean));if(a==="pay-payable")return payPayable(id);if(a==="confirm-pay-payable")return confirmPayPayable(id);if(a==="quick-payment")return openQuickPaymentModal();if(a==="toggle-payment-filter"){paymentFilter=paymentFilter==="all"?"pending":paymentFilter==="pending"?"paid":"all";return renderFinance()}if(a==="report-payable-range")return openPayablesRangeModal(b.dataset.range);if(a==="new-payable")return openPayableForm();if(a==="save-payable")return savePayable();if(a==="report-area"){state.reportArea=b.dataset.area;const ar=REPORT_AREAS.find(x=>x.id===b.dataset.area);if(ar)state.reportId=ar.reports[0].id;saveState();return renderReports()}if(a==="report-select"){state.reportId=b.dataset.report;saveState();return renderReports()}if(a==="report-period")return setReportPeriod(b.dataset.period);if(a==="export-report")return exportReport();if(a==="print-report")return window.print();if(a==="open-client-form")return openClientForm(b.dataset.context||"module",b.dataset.client||"");if(a==="confirm-new-client"){const c=readClientFromModal();saveClientRecord(c,b.dataset.originalClient||"");closeModal();renderAll();if($("screen-new-os")?.classList.contains("active")){selectClient(clientByName(c.name)||c);renderWizard()}return toast("Cliente salvo")}if(a==="open-client-detail")return openClientDetail(b.dataset.client);if(a==="delete-client")return confirmDelete("client","cliente",b.dataset.id);if(a==="delete-vehicle")return confirmDelete("vehicle","veiculo",b.dataset.id,b.dataset.plate);if(a==="delete-mechanic")return confirmDelete("mechanic","mecanico",id);if(a==="delete-product")return confirmDelete("product","produto",id);if(a==="cancel-order")return confirmDelete("order",`OS #${id}`,id);if(a==="cancel-appointment")return confirmDelete("appointment","agendamento",id);if(a==="confirm-delete")return doDelete(b.dataset.kind,b.dataset.id,b.dataset.plate||"");if(a==="edit-client")return openClientForm("module",b.dataset.client);if(a==="new-mechanic")return openMechanicForm();if(a==="edit-mechanic")return openMechanicForm(id);if(a==="save-mechanic")return saveMechanic(id);if(a==="new-product")return openProductForm();if(a==="edit-product"||a==="view-product")return openProductForm(id);if(a==="new-stock-movement")return openStockMovementForm();if(a==="open-stock-movement")return openStockMovementForm(b.dataset.product||"");if(a==="save-stock-movement")return saveStockMovement();if(a==="new-stock-count")return createStockCount();if(a==="open-stock-count")return openStockCountDetail(id);if(a==="save-stock-count")return saveStockCountDetail(id);if(a==="finalize-stock-count")return finalizeStockCount(id);if(a==="apply-stock-count")return applyStockCountAdjustments(id);if(a==="back-to-products")return openProductsModule();if(a==="new-purchase-order")return openPurchaseOrderForm();if(a==="generate-low-stock-order")return generateLowStockPurchaseOrder();if(a==="save-purchase-order")return savePurchaseOrder();if(a==="open-purchase-order")return openPurchaseOrderDetail(id);if(a==="receive-purchase-order")return receivePurchaseOrder(id);if(a==="cancel-purchase-order")return cancelPurchaseOrder(id);if(a==="po-insert-item")return insertPoItem();if(a==="po-remove-item"){poDraftItems.splice(Number(b.dataset.index),1);renderPoItems();return}if(a==="po-pick-product"){const p=state.products.find(x=>String(x.id)===String(b.dataset.product));if(p){poPendingProduct=p;const n=$("po-item-name"),c=$("po-item-cost");if(n)n.value=p.name;if(c&&!c.value)c.value=String(Number(p.cost||0));if(c)c.focus()}return}if(a==="company-tab"){document.querySelectorAll(".company-panel").forEach(p=>p.classList.remove("active"));$(`company-panel-${b.dataset.tab}`)?.classList.add("active");document.querySelectorAll("[data-action='company-tab']").forEach(x=>x.classList.toggle("active",x===b));return}if(a==="company-person-type"){setCompanyPersonType(b.dataset.type);return}if(a==="remove-company-logo"){state.company.logo="";const prev=document.querySelector(".company-logo-preview");if(prev)prev.innerHTML=`<span>${escHtml((state.company.tradeName||"BOAMEC").slice(0,2).toUpperCase())}</span>`;return}if(a==="save-company")return saveCompany();if(a==="save-brand")return saveBrand();if(a==="new-user")return openUserForm();if(a==="edit-user")return openUserForm(id);if(a==="save-user")return saveUser(id,b);if(a==="back-to-users")return renderUsersModule();if(a==="resend-user-invite")return confirmUserAction("reenviar",id);if(a==="deactivate-user")return confirmUserAction("desativar",id);if(a==="reactivate-user")return confirmUserAction("reativar",id);if(a==="confirm-user-action")return runPendingUserAction(b);if(a==="save-invite-password")return saveInvitePassword(b);
  // A16: sem fallback generico — botao sem acao mapeada e ignorado em
  // silencio (antes todo clique caia no toast "Funcao disponivel para
  // teste", inclusive cliques no PDV e no modulo de produtos).
});$("login-form")?.addEventListener("submit",e=>{e.preventDefault();const form=e.currentTarget;if(form?.dataset.mode==="signup"){if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.registerAccount==="function")window.BOAMEC_BACKEND.registerAccount();else showLogin("O cadastro não está disponível no momento. Tente novamente mais tarde.");return}loginUser()});let _searchTimer; $("global-search-input")?.addEventListener("input",e=>{clearTimeout(_searchTimer);const v=e.target.value;_searchTimer=setTimeout(()=>renderSearch(v),120)});$("next-step")?.addEventListener("click",nextWizardStep);$("prev-step")?.addEventListener("click",()=>{if(currentStep>0){currentStep--;renderWizard();focusStepStart()}});$("os-form")?.addEventListener("input",e=>{const f=$("os-form").elements;if(e.target?.name==="client"){clientHighlight=0;const exact=clientByName(e.target.value.trim());if(exact&&selectedClient!==exact)selectClient(exact);else renderClientResults()}if(e.target?.name==="newVehiclePlate"){const owner=findPlateOwner(e.target.value);if(owner&&norm(f.client.value)!==norm(owner.client.name)){selectClient(owner.client);talaoFillVehicle(owner.vehicle);toast(`Placa de ${owner.client.name}. Cliente e veículo preenchidos.`)}}if(e.target?.classList?.contains("talao-item-name")&&e.target.closest("[data-talao-row]")?.dataset.talaoRow==="part"){const prod=findProductForWizard(e.target.value);const valEl=e.target.closest("[data-talao-row]").querySelector(".talao-item-value");if(prod&&valEl&&!valEl.value.trim())valEl.value=String(Number(prod.price||0)).replace(".",",")}renderTalaoTotals()});$("os-form")?.addEventListener("submit",e=>{e.preventDefault();saveTalao(false)});$("talao-photo-input")?.addEventListener("change",e=>talaoReadPhotoParts(e.target.files&&e.target.files[0]));$("modal")?.addEventListener("input",e=>{if(e.target.id==="os-sheet-part-name"){pendingPartProduct=null;renderPartSuggestions();return}if(e.target.id==="po-item-name"){poPendingProduct=null;renderPoProductSuggestions();return}if(e.target.id==="os-sheet-discount"){const t=$("os-sheet-total");if(t)t.textContent=money(sheetTotal());return}if(e.target.id==="payment-discount-value")updatePaymentSummary(document.querySelector("[data-action='confirm-payment']")?.dataset.id);if(e.target.matches("[data-commission-check]"))updateSelectedCommissionTotal();if(e.target.matches("[data-modal-search]")){const q=norm(e.target.value);document.querySelectorAll("#modal-body .module-list .module-item").forEach(el=>{el.style.display=!q||norm(el.dataset.search||el.textContent).includes(q)?"":"none"})}});$("modal")?.addEventListener("focusin",e=>{if(e.target.id==="os-sheet-part-name")renderPartSuggestions();if(e.target.id==="po-item-name")renderPoProductSuggestions()});
$("modal")?.addEventListener("focusout",e=>{if(e.target.id==="os-sheet-part-name"){const list=$("os-sheet-part-suggestions");if(list)setTimeout(()=>list.classList.remove("show"),150)}if(e.target.id==="po-item-name"){const list=$("po-item-suggestions");if(list)setTimeout(()=>list.classList.remove("show"),150)}});
$("modal")?.addEventListener("change",e=>{if(e.target.matches("[data-user-field='role']"))applyUserRolePreset(e.target.value);if(e.target.id==="payment-discount-type")updatePaymentSummary(document.querySelector("[data-action='confirm-payment']")?.dataset.id);if(e.target.id==="company-logo-input"){const f=e.target.files&&e.target.files[0];if(!f)return;if(!f.type.startsWith("image/")){toast("Escolha um arquivo de imagem.");e.target.value="";return}if(f.size>2*1024*1024){toast("A logomarca deve ter no máximo 2 MB.");e.target.value="";return}const r=new FileReader();r.onload=()=>{state.company.logo=String(r.result||"");const prev=document.querySelector(".company-logo-preview");if(prev)prev.innerHTML=`<img src="${escAttr(state.company.logo)}" alt="Logomarca da empresa" />`};r.readAsDataURL(f)}});$("commission-mechanic-filter")?.addEventListener("change",e=>{state.commissionMechanicFilter=e.target.value;saveState();renderFinance()});$("report-start")?.addEventListener("change",e=>{reportPeriod="custom";reportStart=e.target.value;renderReports()});$("report-end")?.addEventListener("change",e=>{reportPeriod="custom";reportEnd=e.target.value;renderReports()});$("report-search")?.addEventListener("input",e=>{reportSearch=e.target.value;renderReportList()});$("report-date-basis")?.addEventListener("change",e=>{reportDateBasis=e.target.value;renderReports()});$("report-os-status")?.addEventListener("change",e=>{reportOsStatus=e.target.value;renderReports()});$("report-format")?.addEventListener("change",()=>updateReportDownloadButton());document.addEventListener("keydown",e=>{
  // Modal aberto: Enter percorre os campos do cadastro de cliente
  // (nome, telefone 1, telefone 2, endereco) e confirma no ultimo.
  if($("modal")?.classList.contains("show")){
    if(e.key==="Enter"&&document.activeElement?.matches("[data-client-field]")){
      e.preventDefault();
      const fields=[...document.querySelectorAll("[data-client-field]")];
      const i=fields.indexOf(document.activeElement);
      if(i>=0&&i<fields.length-1)fields[i+1].focus();
      else document.querySelector('[data-action="confirm-new-client"]')?.click();
    }
    // Ficha da OS: Enter no nome vai para o valor; Enter no valor
    // insere o item na lista.
    if(e.key==="Enter"&&document.activeElement?.id==="os-sheet-service-name"){e.preventDefault();$("os-sheet-service-value")?.focus();return}
    if(e.key==="Enter"&&document.activeElement?.id==="os-sheet-service-value"){e.preventDefault();insertSheetItem("service");return}
    if(e.key==="Enter"&&document.activeElement?.id==="os-sheet-part-name"){e.preventDefault();$("os-sheet-part-value")?.focus();return}
    if(e.key==="Enter"&&document.activeElement?.id==="os-sheet-part-value"){e.preventDefault();insertSheetItem("part");return}
    return;
  }
  if(!$("screen-new-os")?.classList.contains("active"))return;
  if(e.key!=="Enter")return;
  const ae=document.activeElement;
  if(ae?.tagName==="BUTTON"||ae?.tagName==="TEXTAREA"||ae?.tagName==="SELECT")return;
  e.preventDefault();
  const row=ae?.closest?.("[data-talao-row]");
  if(row){
    if(ae.classList.contains("talao-item-name")){(row.querySelector(".talao-item-qty")||row.querySelector(".talao-item-value"))?.focus();return}if(ae.classList.contains("talao-item-qty")){row.querySelector(".talao-item-value")?.focus();return}
    const type=row.dataset.talaoRow;
    const rows=[...document.querySelectorAll(`[data-talao-row="${type}"]`)];
    const next=rows[rows.indexOf(row)+1];
    if(next)next.querySelector(".talao-item-name")?.focus();
    else talaoAddRow(type,null,true);
    return;
  }
  const f=$("os-form").elements;
  if(ae===f.client){
    const pick=clientByName(ae.value.trim())||clientSearchResults()[0];
    if(pick&&norm(pick.name)!==norm(ae.value.trim())){selectClient(pick);f.newVehicleName.focus();return}
    if(pick)selectClient(pick);
    f.phone.focus();return;
  }
  const fields=[f.phone,f.newVehicleName,f.newVehiclePlate,f.openedDate,f.km,f.situation,f.newVehicleColor];
  const i=fields.indexOf(ae);
  if(i>=0&&i<fields.length-1){fields[i+1].focus();return}
  document.querySelector("[data-talao-row='service'] .talao-item-name")?.focus();
})}
function init(){ensureTrial();renderAll();if(stateLoadWarning)toast(stateLoadWarning);bindEvents();setupPwa();const isOAuthCallback=window.location.hash.includes("access_token=")||window.location.search.includes("code=");const isPasswordRecovery=window.location.hash.includes("type=recovery");if(isOAuthCallback){showLogin(isPasswordRecovery?"Abrindo a tela para criar sua nova senha...":"Verificando acesso com Google...");
  // M22: se o backend nao concluir o callback (desabilitado ou com
  // erro), nao deixa a tela travada em "Verificando...": apos o tempo
  // limite, limpa os tokens da URL e volta ao login com mensagem.
  setTimeout(()=>{const b=window.BOAMEC_BACKEND;if(b?.passwordRecoveryPending||document.getElementById("login-form")?.dataset.mode==="reset")return;if(!b?.enabled||!b._authReady){try{history.replaceState({},document.title,location.pathname)}catch{}showLogin(isPasswordRecovery?"Este link de recuperação venceu ou já foi usado. Toque em Esqueceu a senha para pedir um novo.":"Nao foi possivel concluir o login com o Google. Tente entrar novamente.")}},12000);return}if(productionAuthDisabled()){showLogin("Login indisponivel: autenticacao nao configurada neste ambiente. Contate o suporte.");return}const s=readSession();if(s?.userId&&state.users.some(u=>u.id===s.userId)){state.currentUserId=s.userId;saveState();showApp()}else showLogin()}
init();
