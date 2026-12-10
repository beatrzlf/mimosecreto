// @ts-nocheck
// Template do email de convite, na identidade visual do Mimo Secreto.
// Escrito sem tipos para poder gerar a prévia também no Node.

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dataBR = (d) => (d ? d.split("-").reverse().join("/") : null);
const dinheiro = (v) => (v == null ? null : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

const COR = {
  creme: "#fbf4ec", papel: "#fffaf4", borda: "#eedfd0", tinta: "#4a3426", suave: "#8a6f5e",
  chocolate: "#6b3f22", caramelo: "#e4a24e", carameloClaro: "#f8dfb6", terracota: "#9a5a3c",
  terracotaEscuro: "#7c4429", salviaClara: "#e4e9da",
};
const FONTE_TITULO = "'Fredoka','Baloo 2','Trebuchet MS',Arial,sans-serif";
const FONTE = "'Nunito','Segoe UI',Arial,Helvetica,sans-serif";

export function montarEmail({ ev, nome, organizador, link, base }) {
  const sorteio = ev.data_sorteio
    ? `${dataBR(ev.data_sorteio)}${ev.hora_sorteio ? ` às ${ev.hora_sorteio}` : ""}${ev.sorteio_automatico === false ? " (previsto)" : ""}`
    : null;
  const infos = [
    ["💰", "Teto", dinheiro(ev.teto)],
    ["🎀", "Categoria", ev.categoria],
    ["🎲", "Sorteio", sorteio],
    ["🎄", "Evento", dataBR(ev.data_evento)],
  ].filter(([, , v]) => v);
  const quem = organizador ? `${organizador} te convidou para o amigo oculto` : "Você foi convidado(a) para o amigo oculto";
  const assunto = `🎁 Convite: amigo oculto "${ev.nome}"`;

  const texto = [
    `Oi${nome ? " " + nome : ""}!`,
    ``,
    `${quem} "${ev.nome}".`,
    ...infos.map(([, k, v]) => `${k}: ${v}`),
    ``,
    `Entre no seu link pessoal para preencher seu nome, endereço e o que você gostaria de ganhar:`,
    link,
    ``,
    `Esse link é só seu, não compartilhe. Volte nele depois do sorteio para ver quem você tirou.`,
    ``,
    `Mimo Secreto · feito com carinho`,
  ].join("\n");

  // Pares de "cartõezinhos" de informação (2 por linha)
  const tile = ([emoji, k, v]) => `
    <td width="50%" valign="top" style="padding:5px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid ${COR.borda};border-radius:16px">
        <tr>
          <td width="46" style="padding:12px 0 12px 12px">
            <div style="width:38px;height:38px;line-height:38px;text-align:center;background:${COR.carameloClaro};border-radius:12px;font-size:19px">${emoji}</div>
          </td>
          <td style="padding:12px 12px 12px 10px;font-family:${FONTE}">
            <div style="font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:${COR.suave}">${k}</div>
            <div style="font-size:15px;font-weight:800;color:${COR.tinta}">${esc(v)}</div>
          </td>
        </tr>
      </table>
    </td>`;
  let grade = "";
  for (let i = 0; i < infos.length; i += 2) {
    grade += `<tr>${tile(infos[i])}${infos[i + 1] ? tile(infos[i + 1]) : `<td width="50%"></td>`}</tr>`;
  }

  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(assunto)}</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${COR.creme}">
<div style="display:none;max-height:0;overflow:hidden">${esc(quem)} "${esc(ev.nome)}". Preencha sua lista de desejos ♡</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COR.creme}">
<tr><td align="center" style="padding:28px 12px 36px">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px">
    <tr><td align="center" style="padding-bottom:16px;font-family:${FONTE_TITULO};font-size:26px;font-weight:700;color:${COR.chocolate}">
      🎁 Mimo<span style="color:${COR.caramelo}">Secreto</span>
    </td></tr>

    <tr><td style="background:${COR.papel};border:1px solid ${COR.borda};border-radius:26px;padding:30px 26px 26px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td align="center">
          <img src="${esc(base)}assets/urso.png" width="130" alt="Ursinho segurando um presente" style="display:block;width:130px;height:auto;border:0">
        </td></tr>
        <tr><td align="center" style="padding-top:14px">
          <span style="display:inline-block;background:${COR.caramelo};color:#fff8ee;font-family:${FONTE_TITULO};font-weight:700;font-size:13px;padding:6px 16px;border-radius:10px;border-bottom:3px solid #c9853a">você foi convidado(a)</span>
        </td></tr>
        <tr><td align="center" style="padding:14px 4px 6px;font-family:${FONTE_TITULO};font-size:28px;line-height:1.2;font-weight:700;color:${COR.chocolate}">${esc(ev.nome)}</td></tr>
        <tr><td align="center" style="padding:0 6px 20px;font-family:${FONTE};font-size:16px;line-height:1.5;color:${COR.suave}">
          Oi${nome ? " <b style=\"color:" + COR.tinta + "\">" + esc(nome) + "</b>" : ""}! ${esc(quem)} ♡
        </td></tr>

        ${grade ? `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${grade}</table></td></tr>` : ""}

        <tr><td style="padding:22px 0 6px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="border-top:3px dotted ${COR.carameloClaro};font-size:0">&nbsp;</td>
            <td width="34" align="center" style="font-size:16px;color:${COR.caramelo};font-family:${FONTE}">♡</td>
            <td style="border-top:3px dotted ${COR.carameloClaro};font-size:0">&nbsp;</td>
          </tr></table>
        </td></tr>

        <tr><td align="center" style="padding:10px 10px 6px;font-family:${FONTE};font-size:16px;line-height:1.5;color:${COR.tinta}">
          Conta pra gente o que você gostaria de ganhar e onde entregar o presente:
        </td></tr>
        <tr><td align="center" style="padding:14px 0 20px">
          <a href="${esc(link)}" style="display:inline-block;background:${COR.terracota};color:#ffffff;text-decoration:none;font-family:${FONTE};font-weight:800;font-size:17px;padding:15px 34px;border-radius:999px;border-bottom:4px solid ${COR.terracotaEscuro}">✦ Abrir meu convite</a>
        </td></tr>

        <tr><td style="background:${COR.salviaClara};border-radius:16px;padding:13px 16px;font-family:${FONTE};font-size:13px;line-height:1.5;color:#4f5c41" align="center">
          🤫 Esse link é só seu, não compartilhe.<br>Volte nele depois do sorteio para descobrir quem você tirou.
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
