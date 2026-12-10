// @ts-nocheck
// Email "Você tirou…", enviado a cada participante quando o sorteio acontece.
// Escrito sem tipos para poder gerar a prévia também no Node.

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const comQuebras = (s) => esc(s).replace(/\r?\n/g, "<br>");
const dataBR = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : null);
const dinheiro = (v) => (v == null ? null : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

const COR = {
  creme: "#fbf4ec", papel: "#fffaf4", borda: "#eedfd0", tinta: "#4a3426", suave: "#8a6f5e",
  chocolate: "#6b3f22", caramelo: "#e4a24e", carameloClaro: "#f8dfb6", terracota: "#9a5a3c",
  terracotaEscuro: "#7c4429", salviaClara: "#e4e9da", pessego: "#f3dcc8",
};
const FONTE_TITULO = "'Fredoka','Baloo 2','Trebuchet MS',Arial,sans-serif";
const FONTE = "'Nunito','Segoe UI',Arial,Helvetica,sans-serif";

export function montarEmailResultado({ evento, nome, amigo, link, base }) {
  const assunto = `🎁 Sorteio feito! Veja quem você tirou em "${evento.nome}"`;
  const infos = [
    ["💰", "Teto", dinheiro(evento.teto)],
    ["🎀", "Categoria", evento.categoria],
    ["🎄", "Evento", dataBR(evento.data_evento)],
  ].filter(([, , v]) => v);

  const texto = [
    `Oi${nome ? " " + nome : ""}!`,
    ``,
    `O sorteio do amigo oculto "${evento.nome}" foi feito.`,
    `Você tirou: ${amigo.nome}`,
    ``,
    `O que gostaria de ganhar: ${amigo.desejos || "ainda não escreveu (veja no site mais tarde)"}`,
    `Nome completo: ${amigo.nome_completo || "ainda não preencheu"}`,
    `Endereço: ${amigo.endereco || "ainda não preencheu"}`,
    ...infos.map(([, k, v]) => `${k}: ${v}`),
    ``,
    `Veja tudo atualizado no seu link pessoal:`,
    link,
    ``,
    `Shhh, é segredo!`,
    `Mimo Secreto · feito com carinho`,
  ].join("\n");

  const bloco = (titulo, conteudo, vazio) => `
    <tr><td style="padding:6px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid ${COR.borda};border-radius:16px">
        <tr><td style="padding:14px 16px;font-family:${FONTE}">
          <div style="font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:${COR.suave};padding-bottom:6px">${titulo}</div>
          <div style="font-size:15px;line-height:1.55;color:${conteudo ? COR.tinta : COR.suave}">${conteudo ? comQuebras(conteudo) : vazio}</div>
        </td></tr>
      </table>
    </td></tr>`;

  const pilulas = infos.map(([emoji, k, v]) =>
    `<span style="display:inline-block;margin:4px;background:#ffffff;border:1px solid ${COR.borda};border-radius:999px;padding:7px 14px;font-family:${FONTE};font-size:13px;color:${COR.tinta}">${emoji} <b>${k}:</b> ${esc(v)}</span>`
  ).join("");

  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(assunto)}</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${COR.creme}">
<div style="display:none;max-height:0;overflow:hidden">O sorteio de "${esc(evento.nome)}" foi feito! Abra para ver quem você tirou 🤫</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COR.creme}">
<tr><td align="center" style="padding:28px 12px 36px">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px">
    <tr><td align="center" style="padding-bottom:16px;font-family:${FONTE_TITULO};font-size:26px;font-weight:700;color:${COR.chocolate}">
      🎁 Mimo<span style="color:${COR.caramelo}">Secreto</span>
    </td></tr>

    <tr><td style="background:${COR.papel};border:1px solid ${COR.borda};border-radius:26px;padding:30px 26px 26px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td align="center">
          <img src="${esc(base)}assets/urso.png" width="120" alt="Ursinho segurando um presente" style="display:block;width:120px;height:auto;border:0">
        </td></tr>
        <tr><td align="center" style="padding-top:14px">
          <span style="display:inline-block;background:${COR.caramelo};color:#fff8ee;font-family:${FONTE_TITULO};font-weight:700;font-size:13px;padding:6px 16px;border-radius:10px;border-bottom:3px solid #c9853a">o sorteio foi feito!</span>
        </td></tr>
        <tr><td align="center" style="padding:12px 4px 2px;font-family:${FONTE_TITULO};font-size:18px;font-weight:600;color:${COR.suave}">${esc(evento.nome)}</td></tr>
        <tr><td align="center" style="padding:14px 6px 0;font-family:${FONTE};font-size:16px;color:${COR.suave}">
          Oi${nome ? " <b style=\"color:" + COR.tinta + "\">" + esc(nome) + "</b>" : ""}! Você tirou…
        </td></tr>

        <tr><td align="center" style="padding:14px 0 18px">
          <table role="presentation" cellpadding="0" cellspacing="0" style="background:${COR.pessego};border-radius:22px;border:2px dashed ${COR.caramelo}">
            <tr><td align="center" style="padding:18px 34px;font-family:${FONTE_TITULO};font-size:34px;line-height:1.15;font-weight:700;color:${COR.terracota}">✦ ${esc(amigo.nome)} ✦</td></tr>
          </table>
        </td></tr>

        ${bloco("💝 O que gostaria de ganhar", amigo.desejos, "Ainda não escreveu. Dá uma olhadinha no site mais perto do evento ♡")}
        ${bloco("🪪 Nome completo", amigo.nome_completo, "Ainda não preencheu.")}
        ${bloco("📦 Endereço", amigo.endereco, "Ainda não preencheu.")}

        ${pilulas ? `<tr><td align="center" style="padding:12px 0 4px">${pilulas}</td></tr>` : ""}

        <tr><td style="padding:18px 0 6px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="border-top:3px dotted ${COR.carameloClaro};font-size:0">&nbsp;</td>
            <td width="34" align="center" style="font-size:16px;color:${COR.caramelo};font-family:${FONTE}">♡</td>
            <td style="border-top:3px dotted ${COR.carameloClaro};font-size:0">&nbsp;</td>
          </tr></table>
        </td></tr>

        <tr><td align="center" style="padding:8px 10px 4px;font-family:${FONTE};font-size:15px;line-height:1.5;color:${COR.tinta}">
          A lista de desejos pode mudar até o dia. Veja sempre a versão mais recente no site:
        </td></tr>
        <tr><td align="center" style="padding:14px 0 20px">
          <a href="${esc(link)}" style="display:inline-block;background:${COR.terracota};color:#ffffff;text-decoration:none;font-family:${FONTE};font-weight:800;font-size:17px;padding:15px 34px;border-radius:999px;border-bottom:4px solid ${COR.terracotaEscuro}">✦ Ver no Mimo Secreto</a>
        </td></tr>

        <tr><td style="background:${COR.salviaClara};border-radius:16px;padding:13px 16px;font-family:${FONTE};font-size:13px;line-height:1.5;color:#4f5c41" align="center">
          🤫 Shhh, é segredo! Não conte para ninguém quem você tirou.
        </td></tr>
      </table>
    </td></tr>

    <tr><td align="center" style="padding:18px 10px 0;font-family:${FONTE};font-size:12px;line-height:1.6;color:${COR.suave}">
      feito com carinho ♡ · sorteio justo, segredo guardado<br>
      Se o botão não funcionar, copie este link: <a href="${esc(link)}" style="color:${COR.terracota};word-break:break-all">${esc(link)}</a>
    </td></tr>
  </table>

</td></tr>
</table>
</body></html>`;

  return { assunto, texto, html };
}
