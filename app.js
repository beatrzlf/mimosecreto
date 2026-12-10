// Amigo Oculto — site estático que conversa com o Supabase por funções (RPC).
// Rotas por hash:  #/  ·  #/novo  ·  #/admin/<token>  ·  #/p/<token>

const { supabaseUrl, supabaseKey } = window.AMIGO_CONFIG;
const app = document.getElementById("app");
const BASE = location.origin + location.pathname;

/* ================= utilidades ================= */

async function rpc(fn, args = {}) {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message || "Algo deu errado. Tente de novo.");
  return data;
}

async function enviarConvite(token, participanteId) {
  const res = await fetch(`${supabaseUrl}/functions/v1/enviar-convite`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
    body: JSON.stringify({ admin_token: token, participante_id: participanteId, site: BASE }),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || "Não foi possível enviar o email agora.");
  return d;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function toast(msg, erro = false) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "mostrar" + (erro ? " erro" : "");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = ""), 3200);
}

function dataBR(d) {
  if (!d) return "a definir";
  const [a, m, dia] = d.split("-");
  return `${dia}/${m}/${a}`;
}
const quandoSorteio = (ev) => !ev.data_sorteio ? "a definir" : dataBR(ev.data_sorteio) + (ev.hora_sorteio ? ` às ${ev.hora_sorteio}` : "");
const dinheiro = (v) => (v == null || v === "" ? "sem teto" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

const CORES = ["#c98a64", "#a8b596", "#e4a24e", "#b98aa0", "#8fa7b3", "#d39b7b", "#9a5a3c", "#7f9a7a"];
function avatar(nome) {
  const n = (nome || "?").trim();
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="avatar" style="background:${CORES[h % CORES.length]}">${esc(n[0]?.toUpperCase() || "?")}</span>`;
}

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); toast("Copiado ✦"); }
  catch { prompt("Copie o link:", texto); }
}

function carregando() { app.innerHTML = `<div class="carregando">carregando…</div>`; }

function erroPagina(msg) {
  app.innerHTML = `<section class="card vazio">${URSO}<h2>Ops!</h2><p>${esc(msg)}</p><a class="btn" href="#/">Voltar ao início</a></section>`;
}

async function acao(botao, fn) {
  const antes = botao?.innerHTML;
  if (botao) { botao.disabled = true; botao.innerHTML = "…"; }
  try { await fn(); }
  catch (e) { toast(e.message, true); }
  finally { if (botao && botao.isConnected) { botao.disabled = false; botao.innerHTML = antes; } }
}

/* ---- eventos guardados neste aparelho ---- */
const CHAVE = "amigo-oculto:eventos";
const guardados = () => JSON.parse(localStorage.getItem(CHAVE) || "[]");
function guardar(item) {
  const lista = guardados().filter((e) => !(e.tipo === item.tipo && e.token === item.token));
  lista.unshift({ ...item, quando: Date.now() });
  localStorage.setItem(CHAVE, JSON.stringify(lista.slice(0, 30)));
}

/* ================= ilustrações (originais) ================= */

const URSO = `
<svg class="mascote" viewBox="0 0 160 150" aria-hidden="true">
  <circle cx="42" cy="38" r="20" fill="#d9a066" stroke="#6b3f22" stroke-width="4"/>
  <circle cx="118" cy="38" r="20" fill="#d9a066" stroke="#6b3f22" stroke-width="4"/>
  <circle cx="42" cy="38" r="9" fill="#f3c9a0"/>
  <circle cx="118" cy="38" r="9" fill="#f3c9a0"/>
  <ellipse cx="80" cy="74" rx="56" ry="50" fill="#e3ae77" stroke="#6b3f22" stroke-width="4"/>
  <ellipse cx="80" cy="90" rx="24" ry="18" fill="#f7dcc0"/>
  <path d="M58 70 q6 6 12 0" stroke="#6b3f22" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M90 70 q6 6 12 0" stroke="#6b3f22" stroke-width="4" fill="none" stroke-linecap="round"/>
  <ellipse cx="80" cy="84" rx="6" ry="4.5" fill="#6b3f22"/>
  <path d="M74 93 q6 5 12 0" stroke="#6b3f22" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="52" cy="86" rx="8" ry="5" fill="#f0a58f" opacity=".7"/>
  <ellipse cx="108" cy="86" rx="8" ry="5" fill="#f0a58f" opacity=".7"/>
  <rect x="50" y="108" width="60" height="38" rx="7" fill="#9a5a3c" stroke="#6b3f22" stroke-width="4"/>
  <rect x="74" y="108" width="12" height="38" fill="#a8b596"/>
  <rect x="46" y="100" width="68" height="14" rx="6" fill="#b06d4c" stroke="#6b3f22" stroke-width="4"/>
  <path d="M80 100 q-16 -16 -22 -4 q4 8 22 4 q16 -16 22 -4 q-4 8 -22 4" fill="#a8b596" stroke="#6b3f22" stroke-width="3"/>
  <ellipse cx="46" cy="118" rx="10" ry="8" fill="#e3ae77" stroke="#6b3f22" stroke-width="4"/>
  <ellipse cx="114" cy="118" rx="10" ry="8" fill="#e3ae77" stroke="#6b3f22" stroke-width="4"/>
  <text x="140" y="22" fill="#e4a24e" font-size="18">✦</text>
  <text x="8" y="100" fill="#a8b596" font-size="14">✦</text>
</svg>`;

const HERO_ARTE = `
<svg viewBox="0 0 300 260" aria-hidden="true">
  <circle cx="150" cy="140" r="110" fill="#f6e3cf"/>
  <g transform="translate(70 40)">${URSO.replace('class="mascote"', 'width="160" height="150"')}</g>
  <g transform="translate(40 170)">
    <rect width="70" height="56" rx="10" fill="#a8b596" stroke="#6b3f22" stroke-width="4"/>
    <rect x="29" width="12" height="56" fill="#fffaf4"/>
    <rect x="-5" y="-12" width="80" height="18" rx="7" fill="#b9c4a8" stroke="#6b3f22" stroke-width="4"/>
  </g>
  <g transform="translate(200 180)">
    <rect width="60" height="46" rx="9" fill="#e4a24e" stroke="#6b3f22" stroke-width="4"/>
    <rect x="24" width="12" height="46" fill="#9a5a3c"/>
    <rect x="-4" y="-11" width="68" height="16" rx="6" fill="#efb86a" stroke="#6b3f22" stroke-width="4"/>
  </g>
  <text x="250" y="60" fill="#e4a24e" font-size="26">✦</text>
  <text x="30" y="70" fill="#c98a64" font-size="20">✦</text>
  <text x="262" y="150" fill="#a8b596" font-size="16">♡</text>
</svg>`;

/* ================= páginas ================= */

function paginaInicio() {
  const lista = guardados();
  app.innerHTML = `
    <section class="card hero">
      <div>
        <span class="etiqueta">amigo oculto</span>
        <h1>Troca de presentes com carinho ♡</h1>
        <p>Crie o evento, convide a turma por email, cada um conta o que quer ganhar — e o sorteio respeita quem não pode tirar quem.</p>
        <div class="acoes"><a class="btn" href="#/novo">✦ Criar amigo oculto</a></div>
      </div>
      <div class="hero-arte">${HERO_ARTE}</div>
    </section>

    <section class="card">
      <span class="etiqueta">seus eventos</span>
      ${lista.length ? lista.map((e) => `
        <a class="evento-item" href="#/${e.tipo === "admin" ? "admin" : "p"}/${e.token}">
          <span><b>${esc(e.nome)}</b><small>${e.tipo === "admin" ? "Você organiza" : "Você participa"}</small></span>
          <span class="pilula ${e.tipo === "admin" ? "host" : "ok"}">${e.tipo === "admin" ? "organizar →" : "abrir →"}</span>
        </a>`).join("") : `
        <div class="vazio">${URSO}<p>Nenhum evento neste aparelho ainda.<br>Crie um ou abra o link do seu convite.</p></div>`}
    </section>

    <section class="card">
      <span class="etiqueta">como funciona</span>
      <div class="passos">
        <div class="passo"><span class="num">1</span><h3>Crie o evento</h3><p>Nome, teto de valor, categoria e as datas do sorteio e da festa.</p></div>
        <div class="passo"><span class="num">2</span><h3>Convide</h3><p>Cada pessoa recebe um link pessoal por email ou WhatsApp.</p></div>
        <div class="passo"><span class="num">3</span><h3>Lista de desejos</h3><p>Todos preenchem nome, endereço e o que gostariam de ganhar.</p></div>
        <div class="passo"><span class="num">4</span><h3>Sorteio</h3><p>No dia marcado o sorteio acontece sozinho, respeitando as exclusões.</p></div>
      </div>
    </section>`;
}

function camposEvento(e = {}) {
  return `
    <div class="campo"><label for="f-nome">Nome do evento</label>
      <input id="f-nome" required maxlength="120" placeholder="Amigo oculto da família 2026" value="${esc(e.nome)}"></div>
    <div class="grade">
      <div class="campo"><label for="f-teto">Teto de valor (R$)</label>
        <input id="f-teto" type="number" min="0" step="0.01" inputmode="decimal" placeholder="100" value="${esc(e.teto)}"></div>
      <div class="campo"><label for="f-categoria">Categoria dos presentes <span class="dica">(opcional)</span></label>
        <input id="f-categoria" maxlength="200" placeholder="Livros, algo feito à mão…" value="${esc(e.categoria)}"></div>
    </div>
    <div class="campo">
      <label class="check"><input type="checkbox" id="f-auto" ${e.sorteio_automatico === false ? "" : "checked"}> Fazer o sorteio automaticamente na data e no horário marcados</label>
      <p class="dica" id="dica-auto" style="margin:.3rem 0 0 1.9rem">${e.sorteio_automatico === false ? DICA_MANUAL : DICA_AUTO}</p>
    </div>
    <div class="grade">
      <div class="campo"><label for="f-sorteio">Data do sorteio <span class="dica" id="dica-data">${e.sorteio_automatico === false ? "(prevista, opcional)" : "(acontece sozinho)"}</span></label>
        <input id="f-sorteio" type="text" inputmode="numeric" data-mascara="data" maxlength="10" placeholder="dd/mm/aaaa" value="${e.data_sorteio ? dataBR(e.data_sorteio) : ""}"></div>
      <div class="campo"><label for="f-hora">Horário do sorteio <span class="dica">(horário de Brasília)</span></label>
        <input id="f-hora" type="text" inputmode="numeric" data-mascara="hora" maxlength="5" placeholder="hh:mm (ex.: 20:00)" value="${esc(e.hora_sorteio)}"></div>
      <div class="campo"><label for="f-evento">Data do evento</label>
        <input id="f-evento" type="text" inputmode="numeric" data-mascara="data" maxlength="10" placeholder="dd/mm/aaaa" value="${e.data_evento ? dataBR(e.data_evento) : ""}"></div>
    </div>`;
}
// Datas no formato dd/mm/aaaa e horário 24h (hh:mm), independente do idioma do navegador.
function lerData(sel, qual) {
  const v = $(sel).value.trim();
  if (!v) return null;
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const d = m && new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (!m || d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) {
    $(sel).focus();
    throw new Error(`Data ${qual} inválida. Use dd/mm/aaaa, por exemplo 20/12/2026.`);
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}
function lerHora(sel) {
  const v = $(sel).value.trim();
  if (!v) return null;
  const m = v.match(/^(\d{1,2}):?(\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) {
    $(sel).focus();
    throw new Error("Horário inválido. Use 24h no formato hh:mm, por exemplo 20:00.");
  }
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (!el.dataset?.mascara || ev.inputType?.startsWith("delete")) return;
  const n = el.value.replace(/\D/g, "");
  el.value = el.dataset.mascara === "data"
    ? [n.slice(0, 2), n.slice(2, 4), n.slice(4, 8)].filter(Boolean).join("/")
    : [n.slice(0, 2), n.slice(2, 4)].filter(Boolean).join(":");
});

const DICA_AUTO = "Na data e horário escolhidos o sorteio acontece sozinho.";
const DICA_MANUAL = "O sorteio só acontece quando você apertar o botão \"Sortear\" no painel do evento.";
document.addEventListener("change", (ev) => {
  if (ev.target.id !== "f-auto") return;
  const auto = ev.target.checked;
  $("#dica-auto").textContent = auto ? DICA_AUTO : DICA_MANUAL;
  $("#dica-data").textContent = auto ? "(acontece sozinho)" : "(prevista, opcional)";
});
function lerEvento() {
  const auto = $("#f-auto").checked;
  if (auto && !$("#f-sorteio").value.trim()) {
    $("#f-sorteio").focus();
    throw new Error("Escolha a data do sorteio, ou desmarque o sorteio automático.");
  }
  return lerCamposEvento(auto);
}
const lerCamposEvento = (auto) => ({
  p_sorteio_automatico: auto,
  p_nome: $("#f-nome").value,
  p_teto: $("#f-teto").value === "" ? null : Number($("#f-teto").value),
  p_categoria: $("#f-categoria").value,
  p_data_sorteio: lerData("#f-sorteio", "do sorteio"),
  p_hora_sorteio: $("#f-sorteio").value.trim() ? lerHora("#f-hora") : null,
  p_data_evento: lerData("#f-evento", "do evento"),
});

function paginaNovo() {
  app.innerHTML = `
    <section class="card">
      <span class="etiqueta">novo evento</span>
      <h1>Vamos organizar ✦</h1>
      <p class="slogan">presentes trocados, corações quentinhos.</p>
      <form id="form-novo">
        ${camposEvento()}
        <div class="divisoria">♡</div>
        <h2>Sobre você</h2>
        <div class="grade">
          <div class="campo"><label for="f-host-nome">Seu apelido <span class="dica">(é o que aparece no sorteio)</span></label><input id="f-host-nome" maxlength="60" required placeholder="Bia"></div>
          <div class="campo"><label for="f-host-email">Seu email</label><input id="f-host-email" type="email" required></div>
        </div>
        <label class="check"><input type="checkbox" id="f-participa" checked> Eu também vou participar do sorteio</label>
        <div class="acoes"><button class="btn" type="submit">Criar evento</button></div>
      </form>
    </section>`;
  $("#form-novo").addEventListener("submit", (ev) => {
    ev.preventDefault();
    acao(ev.submitter, async () => {
      const r = await rpc("amigo_criar_evento", {
        ...lerEvento(),
        p_host_email: $("#f-host-email").value,
        p_host_nome: $("#f-host-nome").value,
        p_host_participa: $("#f-participa").checked,
      });
      guardar({ tipo: "admin", token: r.admin_token, nome: $("#f-nome").value });
      if (r.participante_token) guardar({ tipo: "p", token: r.participante_token, nome: $("#f-nome").value });
      sessionStorage.setItem("amigo-oculto:recem-criado", "1");
      location.hash = `#/admin/${r.admin_token}`;
    });
  });
}

/* ---------------- painel do organizador ---------------- */

let abaAdmin = "convidados";

function mensagemConvite(ev, p) {
  const link = `${BASE}#/p/${p.token}`;
  const linhas = [
    `Oi${p.nome ? " " + p.nome : ""}! 🎁`,
    ``,
    `Você foi convidado(a) para o amigo oculto "${ev.nome}".`,
    ev.teto != null ? `Teto de valor: ${dinheiro(ev.teto)}` : null,
    ev.categoria ? `Categoria: ${ev.categoria}` : null,
    ev.data_sorteio ? `Sorteio: ${quandoSorteio(ev)}` : null,
    ev.data_evento ? `Evento: ${dataBR(ev.data_evento)}` : null,
    ``,
    `Entre no seu link pessoal para preencher seu nome, endereço e o que você gostaria de ganhar:`,
    link,
    ``,
    `(Esse link é só seu, não compartilhe 😉)`,
  ].filter((l) => l !== null);
  return { link, assunto: `Convite: amigo oculto "${ev.nome}" 🎁`, corpo: linhas.join("\n") };
}

async function paginaAdmin(token) {
  carregando();
  let d;
  try { d = await rpc("amigo_painel", { p_admin_token: token }); }
  catch (e) { return erroPagina(e.message.includes("não encontrado") ? "Não achamos esse evento. Confira o link do organizador." : e.message); }
  const ev = d.evento;
  guardar({ tipo: "admin", token, nome: ev.nome });
  const ps = d.participantes;
  const nomeDe = (id) => { const p = ps.find((x) => x.id === id); return p ? (p.nome || p.email) : "?"; };
  const host = ps.find((p) => p.e_host);
  const preenchidos = ps.filter((p) => p.preenchido).length;
  const recem = sessionStorage.getItem("amigo-oculto:recem-criado");
  sessionStorage.removeItem("amigo-oculto:recem-criado");
  const linkAdmin = `${BASE}#/admin/${token}`;
  const novo = ps.find((p) => p.id === sessionStorage.getItem("amigo-oculto:enviar"));
  const pendentes = ps.filter((p) => !p.e_host && !p.convite_enviado_em && !p.preenchido);
  sessionStorage.removeItem("amigo-oculto:enviar");

  app.innerHTML = `
    <section class="card">
      <span class="etiqueta">painel do organizador</span>
      <h1>${esc(ev.nome)}</h1>
      <div class="infos">
        <div class="info"><span class="emoji">💰</span><span><small>Teto</small><b>${dinheiro(ev.teto)}</b></span></div>
        <div class="info"><span class="emoji">🎀</span><span><small>Categoria</small><b>${esc(ev.categoria || "livre")}</b></span></div>
        <div class="info"><span class="emoji">🎲</span><span><small>Sorteio</small><b>${ev.sorteado_em ? "feito ✓" : quandoSorteio(ev)}</b></span></div>
        <div class="info"><span class="emoji">🎄</span><span><small>Evento</small><b>${dataBR(ev.data_evento)}</b></span></div>
        <div class="info"><span class="emoji">👥</span><span><small>Prontos</small><b>${preenchidos}/${ps.length}</b></span></div>
      </div>
      ${!ev.sorteado_em && !ev.sorteio_automatico ? `
      <div class="sortear-grande">
        <button class="btn btn-gigante" data-sortear ${ps.length < 2 ? "disabled" : ""}>🎲 Sortear agora</button>
        <p class="dica">${ps.length < 2 ? "Convide pelo menos 2 pessoas para poder sortear." : `${preenchidos} de ${ps.length} pessoas já preencheram os dados.`}</p>
      </div>` : ""}
    </section>

    ${recem ? `<div class="aviso quente">✦ Evento criado! Guarde o link deste painel: é ele que dá acesso à organização.
      <div class="link-caixa"><code>${esc(linkAdmin)}</code><button class="btn btn-pequeno" data-copiar="${esc(linkAdmin)}">Copiar</button></div></div>` : ""}

    ${host ? `<div class="aviso">Você também participa! <a href="#/p/${host.token}">Abrir minha página de participante →</a></div>` : ""}

    <div class="abas" role="tablist">
      ${[["convidados", "👥 Convidados"], ["exclusoes", "🚫 Exclusões"], ["sorteio", "🎲 Sorteio"], ["detalhes", "✏️ Detalhes"]]
        .map(([k, t]) => `<button class="aba ${abaAdmin === k ? "ativa" : ""}" data-aba="${k}" role="tab">${t}</button>`).join("")}
    </div>

    <section class="card ${abaAdmin === "convidados" ? "" : "oculto"}" data-painel="convidados">
      <h2>Convidados</h2>
      ${ev.sorteado_em ? `<p class="dica">O sorteio já aconteceu, então a lista está fechada.</p>` : `
      <form id="form-convidar" class="grade" style="align-items:end">
        <div class="campo"><label for="c-email">Email</label><input id="c-email" type="email" required placeholder="ana@email.com"></div>
        <div class="campo"><label for="c-nome">Apelido <span class="dica">(opcional, a pessoa pode mudar)</span></label><input id="c-nome" maxlength="60" placeholder="Aninha"></div>
        <div class="campo"><button class="btn" type="submit" style="width:100%">+ Adicionar</button></div>
      </form>
      <p class="dica" style="margin:0">Depois de adicionar, clique em <b>✉️ Enviar convite</b> e o email sai na hora, do seu Gmail.</p>`}
      ${novo ? `
      <div class="enviar-convite">
        <h3>✉️ ${esc(novo.nome || novo.email)} entrou na lista! Enviar o convite agora?</h3>
        <p class="dica">O email sai na hora, do seu Gmail, com o link pessoal dessa pessoa.</p>
        <div class="acoes" style="margin-top:.6rem">
          <button class="btn" data-enviar="${novo.id}">✉️ Enviar convite por email</button>
          <button class="btn btn-salvia" data-whats="${novo.id}">WhatsApp</button>
          <button class="btn btn-claro" data-convite="${novo.id}">Copiar mensagem</button>
        </div>
      </div>` : ""}
      <div class="divisoria">✦</div>
      ${ps.length ? `<ul class="lista">${ps.map((p) => `
        <li class="pessoa">
          ${avatar(p.nome || p.email)}
          <div class="pessoa-dados" data-dados="${p.id}">
            <b>${esc(p.nome || "Convidado(a)")} <button class="btn-texto lapis" data-apelido="${p.id}" title="Alterar apelido" aria-label="Alterar apelido">✏️</button> ${p.e_host ? `<span class="pilula host">organizador(a)</span>` : ""}</b>
            <small>${p.nome_completo && p.nome_completo !== p.nome ? `${esc(p.nome_completo)} · ` : ""}${esc(p.email)}</small>
          </div>
          <span class="pilula ${p.preenchido ? "ok" : p.convite_enviado_em ? "enviado" : "pendente"}">${p.preenchido ? "✓ preencheu" : p.convite_enviado_em ? "✉️ convite enviado" : "sem convite"}</span>
          <div class="pessoa-acoes">
            ${p.e_host ? "" : `<button class="btn-texto" data-enviar="${p.id}" title="Enviar o convite por email agora">✉️ ${p.convite_enviado_em ? "Reenviar" : "Enviar convite"}</button>`}
            <button class="btn-texto" data-whats="${p.id}" title="Enviar pelo WhatsApp">💬 WhatsApp</button>
            <button class="btn-texto" data-link="${p.id}" title="Copiar link pessoal">🔗 Link</button>
            ${ev.sorteado_em || p.e_host ? "" : `<button class="btn-texto" data-remover="${p.id}" title="Remover">✕</button>`}
          </div>
        </li>`).join("")}</ul>` : `<div class="vazio">${URSO}<p>Ninguém convidado ainda.</p></div>`}
      ${pendentes.length > 1 && !ev.sorteado_em ? `<div class="acoes"><button class="btn btn-salvia" id="btn-enviar-todos">✉️ Enviar convite para todos que ainda não receberam (${pendentes.length})</button></div>` : ""}
    </section>

    <section class="card ${abaAdmin === "exclusoes" ? "" : "oculto"}" data-painel="exclusoes">
      <h2>Quem não pode tirar quem</h2>
      <p class="dica">Vale nos dois sentidos: se Ana não pode tirar Marcos, Marcos também não tira Ana.</p>
      ${ev.sorteado_em ? "" : ps.length < 2 ? `<p>Adicione pelo menos duas pessoas primeiro.</p>` : `
      <form id="form-exclusao" class="grade" style="align-items:end">
        <div class="campo"><label for="x-a">Pessoa</label><select id="x-a">${ps.map((p) => `<option value="${p.id}">${esc(p.nome || p.email)}</option>`).join("")}</select></div>
        <div class="campo"><label for="x-b">não pode tirar</label><select id="x-b">${ps.map((p, i) => `<option value="${p.id}" ${i === 1 ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}</select></div>
        <div class="campo"><button class="btn" type="submit" style="width:100%">+ Adicionar</button></div>
      </form>`}
      <div class="divisoria">✦</div>
      ${d.exclusoes.length ? d.exclusoes.map((x) => `
        <div class="exclusao"><div><span>${esc(nomeDe(x.a))}</span><span class="seta">⇄</span><span>${esc(nomeDe(x.b))}</span></div>
        ${ev.sorteado_em ? "" : `<button class="btn-texto" data-tirar-exc="${x.a}|${x.b}">remover</button>`}</div>`).join("")
        : `<p class="dica">Nenhuma exclusão. Todo mundo pode tirar todo mundo.</p>`}
    </section>

    <section class="card ${abaAdmin === "sorteio" ? "" : "oculto"}" data-painel="sorteio">
      <h2>Sorteio</h2>
      ${ev.sorteado_em ? `
        <div class="aviso">✓ Sorteio feito em ${new Date(ev.sorteado_em).toLocaleString("pt-BR")}. Cada pessoa recebeu um email com quem tirou e também vê tudo na própria página. Nem o organizador sabe!</div>
        <details><summary class="dica" style="cursor:pointer">Precisa refazer? (por exemplo, alguém entrou depois)</summary>
          <p class="dica" style="margin-top:.6rem">Desfazer apaga o resultado e libera a lista de novo. Avise todo mundo, porque os amigos vão mudar.</p>
          <button class="btn btn-claro" id="btn-desfazer">Desfazer sorteio</button></details>`
      : `
        <p>${!ev.sorteio_automatico
          ? `O sorteio é manual: ele só acontece quando você apertar o botão.${ev.data_sorteio ? ` Data prevista: <b>${quandoSorteio(ev)}</b>.` : ""}`
          : ev.data_sorteio ? `O sorteio acontece sozinho em <b>${quandoSorteio(ev)}</b> (horário de Brasília), quando alguém abrir o site a partir desse momento. Você também pode sortear antes.` : "Nenhuma data de sorteio definida."}</p>
        ${preenchidos < ps.length ? `<div class="aviso quente">${ps.length - preenchidos} pessoa(s) ainda não preencheram os dados. Dá para sortear mesmo assim — elas podem preencher depois.</div>` : ""}
        <button class="btn btn-salvia" data-sortear ${ps.length < 2 ? "disabled" : ""}>🎲 Sortear agora</button>`}
    </section>

    <section class="card ${abaAdmin === "detalhes" ? "" : "oculto"}" data-painel="detalhes">
      <h2>Detalhes do evento</h2>
      <form id="form-detalhes">${camposEvento(ev)}<div class="acoes"><button class="btn" type="submit">Salvar</button></div></form>
      <div class="divisoria">♡</div>
      <h3>Link do organizador</h3>
      <p class="dica">Quem tiver este link pode organizar o evento. Guarde com carinho.</p>
      <div class="link-caixa"><code>${esc(linkAdmin)}</code><button class="btn btn-pequeno" data-copiar="${esc(linkAdmin)}">Copiar</button></div>
    </section>`;

  const recarregar = () => paginaAdmin(token);
  const pessoa = (id) => ps.find((p) => p.id === id);

  $$("[data-aba]").forEach((b) => b.addEventListener("click", () => {
    abaAdmin = b.dataset.aba;
    $$("[data-aba]").forEach((x) => x.classList.toggle("ativa", x === b));
    $$("[data-painel]").forEach((s) => s.classList.toggle("oculto", s.dataset.painel !== abaAdmin));
  }));
  $$("[data-copiar]").forEach((b) => b.addEventListener("click", () => copiar(b.dataset.copiar)));

  $("#form-convidar")?.addEventListener("submit", (e) => {
    e.preventDefault();
    acao(e.submitter, async () => {
      const r = await rpc("amigo_adicionar_participante", { p_admin_token: token, p_email: $("#c-email").value, p_nome: $("#c-nome").value });
      sessionStorage.setItem("amigo-oculto:enviar", r.id);
      toast("Adicionado ✦ agora envie o convite");
      recarregar();
    });
  });
  $$("[data-enviar]").forEach((b) => b.addEventListener("click", () => {
    const p = pessoa(b.dataset.enviar);
    acao(b, async () => {
      await enviarConvite(token, p.id);
      toast(`Convite enviado para ${p.nome || p.email} ✦`);
      recarregar();
    });
  }));
  $("#btn-enviar-todos")?.addEventListener("click", (e) => {
    if (!confirm(`Enviar o convite por email para ${pendentes.length} pessoas?`)) return;
    acao(e.currentTarget, async () => {
      let ok = 0; const falhas = [];
      for (const p of pendentes) {
        try { await enviarConvite(token, p.id); ok++; } catch (err) { falhas.push(`${p.nome || p.email}: ${err.message}`); }
      }
      if (falhas.length) toast(`${ok} enviados. Não deu para: ${falhas.join("; ")}`, true);
      else toast(`${ok} convites enviados ✦`);
      recarregar();
    });
  });
  $$("[data-convite]").forEach((b) => b.addEventListener("click", () => copiar(mensagemConvite(ev, pessoa(b.dataset.convite)).corpo)));
  $$("[data-whats]").forEach((b) => b.addEventListener("click", () => {
    const m = mensagemConvite(ev, pessoa(b.dataset.whats));
    window.open(`https://wa.me/?text=${encodeURIComponent(m.corpo)}`, "_blank", "noopener");
  }));
  $$("[data-link]").forEach((b) => b.addEventListener("click", () => copiar(mensagemConvite(ev, pessoa(b.dataset.link)).link)));
  $$("[data-apelido]").forEach((b) => b.addEventListener("click", () => {
    const p = pessoa(b.dataset.apelido);
    const caixa = $(`[data-dados="${p.id}"]`);
    caixa.innerHTML = `
      <form class="editar-apelido">
        <input maxlength="60" required value="${esc(p.apelido || p.nome || "")}" placeholder="Apelido" aria-label="Novo apelido">
        <button class="btn btn-pequeno" type="submit">Salvar</button>
        <button class="btn-texto" type="button" data-cancelar>cancelar</button>
      </form>
      <small>${esc(p.email)}</small>`;
    const campo = caixa.querySelector("input");
    campo.focus(); campo.select();
    caixa.querySelector("[data-cancelar]").addEventListener("click", recarregar);
    caixa.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      acao(e.submitter, async () => {
        await rpc("amigo_alterar_apelido", { p_admin_token: token, p_participante: p.id, p_apelido: campo.value });
        toast("Apelido alterado ✦");
        recarregar();
      });
    });
  }));
  $$("[data-remover]").forEach((b) => b.addEventListener("click", () => {
    const p = pessoa(b.dataset.remover);
    if (!confirm(`Remover ${p.nome || p.email} do evento?`)) return;
    acao(b, async () => { await rpc("amigo_remover_participante", { p_admin_token: token, p_participante: p.id }); recarregar(); });
  }));

  $("#form-exclusao")?.addEventListener("submit", (e) => {
    e.preventDefault();
    acao(e.submitter, async () => {
      await rpc("amigo_definir_exclusao", { p_admin_token: token, p_a: $("#x-a").value, p_b: $("#x-b").value, p_ativa: true });
      toast("Exclusão adicionada ✦");
      recarregar();
    });
  });
  $$("[data-tirar-exc]").forEach((b) => b.addEventListener("click", () => {
    const [a, bb] = b.dataset.tirarExc.split("|");
    acao(b, async () => { await rpc("amigo_definir_exclusao", { p_admin_token: token, p_a: a, p_b: bb, p_ativa: false }); recarregar(); });
  }));

  $$("[data-sortear]").forEach((b) => b.addEventListener("click", (e) => {
    if (!confirm("Fazer o sorteio agora? Cada pessoa vai receber um email com quem tirou, e a lista de convidados fecha.")) return;
    acao(e.currentTarget, async () => { await rpc("amigo_sortear", { p_admin_token: token }); toast("Sorteio feito! 🎉"); recarregar(); });
  }));
  $("#btn-desfazer")?.addEventListener("click", (e) => {
    if (!confirm("Tem certeza? O resultado atual será apagado.")) return;
    acao(e.currentTarget, async () => { await rpc("amigo_desfazer_sorteio", { p_admin_token: token }); toast("Sorteio desfeito"); recarregar(); });
  });

  $("#form-detalhes").addEventListener("submit", (e) => {
    e.preventDefault();
    acao(e.submitter, async () => { await rpc("amigo_atualizar_evento", { p_admin_token: token, ...lerEvento() }); toast("Salvo ✦"); recarregar(); });
  });
}

/* ---------------- página do participante ---------------- */

async function paginaParticipante(token) {
  carregando();
  let d;
  try { d = await rpc("amigo_minha_pagina", { p_token: token }); }
  catch (e) { return erroPagina(e.message.includes("não encontrado") ? "Não achamos esse convite. Confira o link que você recebeu." : e.message); }
  const { evento: ev, eu, participantes: ps, amigo } = d;
  guardar({ tipo: "p", token, nome: ev.nome });
  const salvou = sessionStorage.getItem("amigo-oculto:salvou");
  sessionStorage.removeItem("amigo-oculto:salvou");
  const confirmados = ps.filter((p) => p.preenchido).length;
  const proximoPasso = ev.sorteado
    ? "O sorteio já foi feito! Abra o presente aqui embaixo para ver quem você tirou."
    : ev.sorteio_automatico === false
      ? `Quem organiza vai fazer o sorteio${ev.data_sorteio ? `, previsto para <b>${quandoSorteio(ev)}</b>` : " em breve"}.`
      : ev.data_sorteio ? `O sorteio acontece em <b>${quandoSorteio(ev)}</b>.` : "Quem organiza vai avisar a data do sorteio.";

  app.innerHTML = `
    <section class="card hero">
      <div>
        ${eu.preenchido
          ? `<span class="etiqueta etiqueta-ok">✓ presença confirmada</span>`
          : `<span class="etiqueta">você foi convidado(a)</span>`}
        <h1>${esc(ev.nome)}</h1>
        ${eu.preenchido ? `<p class="slogan">Oi, ${esc(eu.nome)}! Que bom ter você aqui ♡</p>` : `<p class="slogan">Falta só você preencher seus dados aqui embaixo ♡</p>`}
        <div class="infos">
          <div class="info"><span class="emoji">💰</span><span><small>Teto</small><b>${dinheiro(ev.teto)}</b></span></div>
          <div class="info"><span class="emoji">🎀</span><span><small>Categoria</small><b>${esc(ev.categoria || "livre")}</b></span></div>
          <div class="info"><span class="emoji">🎲</span><span><small>Sorteio</small><b>${ev.sorteado ? "feito ✓" : quandoSorteio(ev)}</b></span></div>
          <div class="info"><span class="emoji">🎄</span><span><small>Evento</small><b>${dataBR(ev.data_evento)}</b></span></div>
        </div>
      </div>
      <div class="hero-arte">${URSO}</div>
    </section>

    ${salvou === "primeira" ? `
    <section class="card comemoracao" id="comemoracao">
      ${URSO}
      <span class="etiqueta etiqueta-ok">tudo certo!</span>
      <h2>Prontinho, ${esc(eu.nome)}! 🎉</h2>
      <p>Sua presença em <b>${esc(ev.nome)}</b> está confirmada.</p>
      <ul class="checklist">
        <li class="feito">Apelido: <b>${esc(eu.apelido)}</b></li>
        <li class="feito">Nome completo: <b>${esc(eu.nome_completo)}</b></li>
        <li class="${eu.endereco ? "feito" : "falta"}">${eu.endereco ? "Endereço preenchido" : "Endereço ainda vazio (dá para completar depois)"}</li>
        <li class="${eu.desejos ? "feito" : "falta"}">${eu.desejos ? "Lista de desejos escrita" : "Lista de desejos vazia (dá para completar depois)"}</li>
      </ul>
      <div class="proximo">
        <h3>E agora?</h3>
        <p>🎲 ${proximoPasso}</p>
        <p>✉️ Você vai receber um email com quem você tirou, e também vai ver tudo neste mesmo link.</p>
        <p>✏️ Pode voltar aqui e mudar sua lista quando quiser.</p>
      </div>
      <p class="dica">${confirmados} de ${ps.length} pessoas já confirmaram.</p>
    </section>` : ""}

    ${salvou === "editou" ? `<div class="aviso aviso-ok revelado">✓ Alterações salvas! Quem te tirar vai ver a versão nova.</div>` : ""}

    ${ev.sorteado ? `
    <section class="card presente">
      <span class="etiqueta">seu amigo oculto</span>
      ${amigo ? `
        <div id="caixa-fechada">
          <button class="caixa" id="abrir" aria-label="Abrir presente">🎁</button>
          <p class="slogan">toque no presente para descobrir quem você tirou</p>
        </div>
        <div id="caixa-aberta" class="oculto revelado">
          <p>Você tirou…</p>
          <div class="nome-amigo">${esc(amigo.nome)}</div>
          ${amigo.nome_completo ? `<div class="bloco-texto"><small>Nome completo</small>${esc(amigo.nome_completo)}</div>` : ""}
          <div class="bloco-texto"><small>O que gostaria de ganhar</small>${esc(amigo.desejos || "Ainda não escreveu. Volte aqui mais tarde ♡")}</div>
          <div class="bloco-texto"><small>Endereço</small>${esc(amigo.endereco || "Ainda não preencheu.")}</div>
          <p class="dica">Lembre: teto de ${dinheiro(ev.teto)}${ev.categoria ? ` · categoria ${esc(ev.categoria)}` : ""}. Shhh, é segredo! 🤫</p>
        </div>` : `<p>Você entrou depois do sorteio. Fale com quem organizou.</p>`}
    </section>` : `
    <div class="aviso">✦ O sorteio ainda não aconteceu${ev.sorteio_automatico === false
      ? ` — quem organiza vai sortear${ev.data_sorteio ? `, previsto para <b>${quandoSorteio(ev)}</b>` : " em breve"}`
      : ev.data_sorteio ? ` — será em <b>${quandoSorteio(ev)}</b>` : ""}. Volte neste mesmo link para ver quem você tirou.</div>`}

    <section class="card ${eu.preenchido ? "card-ok" : ""}" id="meus-dados">
      <span class="etiqueta ${eu.preenchido ? "etiqueta-ok" : ""}">${eu.preenchido ? "✓ seus dados" : "complete seu cadastro"}</span>
      ${eu.preenchido ? `<p class="dica" style="margin-top:-.3rem">Você já confirmou. Se quiser, mude algo e clique em salvar.</p>` : ""}
      <form id="form-perfil">
        <div class="grade">
          <div class="campo"><label for="p-apelido">Apelido <span class="dica">(é o que aparece no sorteio)</span></label><input id="p-apelido" required maxlength="60" placeholder="Como te chamam" value="${esc(eu.apelido)}"></div>
          <div class="campo"><label for="p-nome">Nome completo <span class="dica">(para a entrega do presente)</span></label><input id="p-nome" required maxlength="120" autocomplete="name" value="${esc(eu.nome_completo)}"></div>
        </div>
        <div class="campo"><label>Email</label><input value="${esc(eu.email)}" disabled></div>
        <div class="campo"><label for="p-endereco">Endereço <span class="dica">(só quem te tirar vai ver)</span></label>
          <textarea id="p-endereco" maxlength="500" style="min-height:80px" placeholder="Rua, número, complemento, bairro, cidade, CEP">${esc(eu.endereco)}</textarea></div>
        <div class="campo"><label for="p-desejos">O que você gostaria de ganhar? ♡ <span class="dica">(até ${dinheiro(ev.teto)}${ev.categoria ? `, categoria: ${esc(ev.categoria)}` : ""})</span></label>
          <textarea id="p-desejos" maxlength="2000" placeholder="Ideias, tamanhos, cores favoritas, links…">${esc(eu.desejos)}</textarea></div>
        <div class="acoes"><button class="btn" type="submit">${eu.preenchido ? "Salvar alterações" : "Confirmar presença ✦"}</button></div>
      </form>
    </section>

    <section class="card">
      <span class="etiqueta">quem vai participar</span>
      <p class="dica">${confirmados} de ${ps.length} já confirmaram</p>
      <ul class="lista">${ps.map((p) => `
        <li class="pessoa">${avatar(p.nome)}<div class="pessoa-dados"><b>${esc(p.nome)} ${p.voce ? `<span class="pilula host">você</span>` : ""}</b></div>
          <span class="pilula ${p.preenchido ? "ok" : "pendente"}">${p.preenchido ? "✓ confirmou" : "aguardando"}</span></li>`).join("")}</ul>
    </section>`;

  if (salvou === "primeira") { window.scrollTo(0, 0); confete(); }
  $("#abrir")?.addEventListener("click", () => {
    $("#caixa-fechada").classList.add("oculto");
    $("#caixa-aberta").classList.remove("oculto");
  });
  $("#form-perfil").addEventListener("submit", (e) => {
    e.preventDefault();
    acao(e.submitter, async () => {
      await rpc("amigo_salvar_perfil", { p_token: token, p_apelido: $("#p-apelido").value, p_nome: $("#p-nome").value, p_endereco: $("#p-endereco").value, p_desejos: $("#p-desejos").value });
      sessionStorage.setItem("amigo-oculto:salvou", eu.preenchido ? "editou" : "primeira");
      toast(eu.preenchido ? "Alterações salvas ✦" : "Presença confirmada! 🎉");
      paginaParticipante(token);
    });
  });
}

function confete() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cores = ["#e4a24e", "#9a5a3c", "#a8b596", "#f3dcc8", "#c98a64", "#f8dfb6"];
  const formas = ["✦", "♡", "●", "■", "★"];
  const caixa = document.createElement("div");
  caixa.className = "confete";
  for (let i = 0; i < 70; i++) {
    const c = document.createElement("span");
    c.textContent = formas[i % formas.length];
    c.style.left = Math.random() * 100 + "vw";
    c.style.color = cores[i % cores.length];
    c.style.fontSize = 10 + Math.random() * 16 + "px";
    c.style.animationDelay = Math.random() * 0.8 + "s";
    c.style.animationDuration = 2.4 + Math.random() * 1.8 + "s";
    c.style.setProperty("--giro", (Math.random() * 720 - 360) + "deg");
    c.style.setProperty("--desvio", (Math.random() * 120 - 60) + "px");
    caixa.appendChild(c);
  }
  document.body.appendChild(caixa);
  setTimeout(() => caixa.remove(), 5000);
}

/* ================= roteador ================= */

function rotear() {
  const [, rota, token] = (location.hash || "#/").split("/");
  window.scrollTo(0, 0);
  if (rota === "novo") return paginaNovo();
  if (rota === "admin" && token) return paginaAdmin(token);
  if (rota === "p" && token) return paginaParticipante(token);
  paginaInicio();
}
window.addEventListener("hashchange", rotear);
rotear();
