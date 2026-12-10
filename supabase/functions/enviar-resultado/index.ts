// Envia a cada participante o email "Você tirou…" depois do sorteio.
// É chamada pelo próprio banco (pg_net) logo depois que o sorteio acontece.
// Só envia resultados que ainda não foram enviados, então chamar duas vezes não duplica nada.
import nodemailer from "npm:nodemailer@6.9.16";
import postgres from "https://deno.land/x/postgresjs@v3.4.5/mod.js";
import { montarEmailResultado } from "./email.ts";

const DB_URL = Deno.env.get("SUPABASE_DB_URL")!;
const GMAIL_USER = Deno.env.get("GMAIL_USER");
const GMAIL_APP_PASSWORD = Deno.env.get("GMAIL_APP_PASSWORD");
const SITE = Deno.env.get("SITE_URL") ?? "https://beatrzlf.github.io/mimosecreto/";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST" });
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return json(503, { error: "Envio de email não configurado" });

  const { evento_id } = await req.json().catch(() => ({}));
  if (!evento_id || !/^[0-9a-f-]{36}$/i.test(evento_id)) return json(400, { error: "evento_id inválido" });

  const sql = postgres(DB_URL, { max: 1, prepare: false });
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s/g, "") },
  });

  let enviados = 0;
  const falhas: string[] = [];
  try {
    const [evento] = await sql`
      select e.nome, e.teto, e.categoria, e.data_evento::text as data_evento,
             (select coalesce(h.apelido, h.nome, h.email) from amigo_oculto.participantes h
               where h.evento_id = e.id and h.e_host limit 1) as organizador
        from amigo_oculto.eventos e
       where e.id = ${evento_id} and e.sorteado_em is not null`;
    if (!evento) return json(200, { ok: true, enviados: 0, motivo: "sorteio não feito" });

    // "Reserva" cada pessoa antes de enviar, para nunca mandar o mesmo resultado duas vezes.
    const pendentes = await sql`
      update amigo_oculto.participantes p
         set resultado_enviado_em = now()
        from amigo_oculto.sorteio s
       where s.quem_da = p.id and s.evento_id = ${evento_id} and p.resultado_enviado_em is null
      returning p.id, p.email, coalesce(p.apelido, p.nome) as nome, p.token, s.quem_recebe`;

    for (const p of pendentes) {
      try {
        const [r] = await sql`
          select coalesce(apelido, nome, email) as nome, nome as nome_completo, endereco, desejos
            from amigo_oculto.participantes where id = ${p.quem_recebe}`;
        const { assunto, texto, html } = montarEmailResultado({
          evento, nome: p.nome, amigo: r, link: `${SITE}#/p/${p.token}`, base: SITE,
        });
        await transporter.sendMail({
          from: { name: evento.organizador ? `${evento.organizador} · Mimo Secreto` : "Mimo Secreto", address: GMAIL_USER },
          to: p.email, subject: assunto, text: texto, html,
        });
        enviados++;
      } catch (e) {
        // Libera de novo para uma próxima tentativa
        await sql`update amigo_oculto.participantes set resultado_enviado_em = null where id = ${p.id}`;
        falhas.push(`${p.email}: ${e instanceof Error ? e.message : e}`);
      }
    }
  } finally {
    await sql.end();
  }

  if (falhas.length) console.error("enviar-resultado falhas:", falhas);
  return json(200, { ok: falhas.length === 0, enviados, falhas: falhas.length });
});
