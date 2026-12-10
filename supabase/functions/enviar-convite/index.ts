// Envia o convite do Mimo Secreto pelo Gmail da organizadora (SMTP com senha de app).
// Segredos no Supabase: GMAIL_USER e GMAIL_APP_PASSWORD.
import nodemailer from "npm:nodemailer@6.9.16";
import { montarEmail } from "./email.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const GMAIL_USER = Deno.env.get("GMAIL_USER");
const GMAIL_APP_PASSWORD = Deno.env.get("GMAIL_APP_PASSWORD");

// Os links dos emails só podem apontar para o próprio site (GitHub Pages da Beatriz).
const SITE_PADRAO = "https://beatrzlf.github.io/mimosecreto/";
const SITE_VALIDO = /^https:\/\/beatrzlf\.github\.io\/[a-z0-9._-]+\/$/i;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const resposta = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const t = await r.text();
  const d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error(d?.message ?? "Erro no banco de dados");
  return d;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resposta(405, { error: "Use POST" });
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    return resposta(503, { error: "O envio automático de emails ainda não foi configurado." });
  }

  try {
    const { admin_token, participante_id, site } = await req.json();
    if (!admin_token || !participante_id) return resposta(400, { error: "Faltam dados" });
    const base = typeof site === "string" && SITE_VALIDO.test(site) ? site : SITE_PADRAO;

    const d = await rpc("amigo_dados_convite", { p_admin_token: admin_token, p_participante: participante_id });
    const { assunto, texto, html } = montarEmail({
      ev: d.evento, nome: d.nome, organizador: d.organizador, link: `${base}#/p/${d.token}`, base,
    });

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s/g, "") },
    });
    await transporter.sendMail({
      from: { name: d.organizador ? `${d.organizador} · Mimo Secreto` : "Mimo Secreto", address: GMAIL_USER },
      to: d.email,
      subject: assunto,
      text: texto,
      html,
    });

    await rpc("amigo_marcar_convite_enviado", { p_admin_token: admin_token, p_participante: participante_id });
    return resposta(200, { ok: true, email: d.email });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("enviar-convite:", msg);
    if (/Invalid login|Username and Password not accepted|EAUTH|535/i.test(msg)) {
      return resposta(502, { error: "O Gmail recusou a senha de app. Confira a configuração do envio." });
    }
    return resposta(400, { error: msg });
  }
});
