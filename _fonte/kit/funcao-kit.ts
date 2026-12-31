// Atendimento que Fecha: recebe as vendas da Kiwify, confere o acesso e entrega os textos.
// Rotas: /kiwify (webhook) · /entrar · /conteudo · /sair · /reenviar · /painel (só administrador)
import postgres from "npm:postgres@3.4.5";
import semente from "./conteudo.ts";

const env = (k: string) => Deno.env.get(k) || "";
const sql = postgres(env("SUPABASE_DB_URL"), { max: 2, prepare: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
const PAGINA = "https://www.danieldonato.com.br/kit-atendimento-520fac9e/";
const ORIGENS = ["https://www.danieldonato.com.br", "https://danieldonato.com.br"];
const RESEND = env("KIT_RESEND_URL") || "https://api.resend.com/emails";
type R = Record<string, any>;

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async (t: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
const normEmail = (v: unknown) => String(v ?? "").trim().toLowerCase().slice(0, 200);
const emailOk = (e: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
const normCod = (v: unknown) => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 40);
const txt = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function novoCodigo() {
  const L = "ABCDEFGHJKMNPQRTUVWXYZ2346789", lim = 256 - 256 % L.length; let c = "";
  while (c.length < 8) { const n = crypto.getRandomValues(new Uint8Array(1))[0]; if (n < lim) c += L[n % L.length]; }
  return `KIT-${c.slice(0, 4)}-${c.slice(4)}`;
}
const config = async (): Promise<R> => Object.fromEntries((await sql`select chave, valor from kit_config`).map(r => [r.chave, r.valor]));
const COMPRADOR = sql`
  select c.*, (c.manual_kit or exists (select 1 from kit_pedidos p where p.comprador_id = c.id and p.item = 'kit' and p.status = 'pago')) as kit,
         (c.manual_google or exists (select 1 from kit_pedidos p where p.comprador_id = c.id and p.item = 'google' and p.status = 'pago')) as google
  from kit_compradores c`;
const ativo = (c: R | undefined) => !!c && !c.bloqueado && (c.kit || c.google);

/* ---------- limite de tentativas ---------- */
async function passou(chave: string, max: number, minutos: number) {
  const [r] = await sql`select count(*)::int n from kit_tentativas where chave = ${chave} and em > now() - make_interval(mins => ${minutos})`;
  return r.n >= max;
}
async function marcar(...chaves: string[]) {
  for (const c of chaves) await sql`insert into kit_tentativas (chave) values (${c})`;
  await sql`delete from kit_tentativas where em < now() - interval '1 day'`;
}

/* ---------- e-mail (Resend) ---------- */
async function mandar(cfg: R, para: string, assunto: string, texto: string, html: string) {
  if (!cfg.resend_chave || !cfg.email_remetente) return { ok: false, semConfig: true, erro: "Envio de e-mail ainda não configurado" };
  try {
    const r = await fetch(RESEND, { method: "POST", headers: { Authorization: "Bearer " + cfg.resend_chave, "Content-Type": "application/json" },
      body: JSON.stringify({ from: cfg.email_remetente, to: [para], subject: assunto, text: texto, html }), signal: AbortSignal.timeout(15000) });
    if (r.ok) return { ok: true };
    const d = await r.json().catch(() => ({}));
    return { ok: false, repetir: r.status === 429 || r.status >= 500, erro: `Resend ${r.status}: ${txt(d.message, 200)}` };
  } catch (e) { return { ok: false, repetir: true, erro: "Resend não respondeu: " + txt(e, 120) }; }
}
async function mandarAcesso(cfg: R, c: R) {
  const nome = txt(c.nome, 60).split(" ")[0], ola = nome ? `Olá, ${nome}!` : "Olá!";
  const oque = c.kit && c.google ? "ao Atendimento que Fecha, com o Google 5 Estrelas + Reclamação sem Crise," : c.kit ? "ao Atendimento que Fecha" : "ao Google 5 Estrelas + Reclamação sem Crise";
  const texto = `${ola}\n\nSeu acesso ${oque} está liberado.\n\nLink: ${PAGINA}\nE-mail: ${c.email}\nCódigo: ${c.codigo}\n\nVocê digita uma vez e o aparelho guarda o acesso. Guarde este e-mail para entrar em outros aparelhos.\n\nDaniel Donato`;
  const html = `<div style="font:17px/1.5 Arial,sans-serif;color:#1C1E22;max-width:520px;margin:0 auto;padding:20px"><p>${esc(ola)}</p><p>Seu acesso ${esc(oque)} está liberado.</p><p style="background:#FFF0B8;border-radius:10px;padding:16px">E-mail: <b>${esc(c.email)}</b><br>Código: <b style="font-size:21px">${esc(c.codigo)}</b></p><p><a href="${PAGINA}" style="display:inline-block;background:#FFC917;color:#1C1E22;font-weight:bold;text-decoration:none;padding:15px 26px;border-radius:10px">Abrir o kit</a></p><p>Você digita uma vez e o aparelho guarda o acesso. Guarde este e-mail para entrar em outros aparelhos.</p><p>Daniel Donato</p></div>`;
  const r = await mandar(cfg, c.email, "Seu acesso ao Atendimento que Fecha", texto, html);
  if (r.ok) await sql`update kit_compradores set email_enviado_em = now(), email_erro = null where id = ${c.id}`;
  else await sql`update kit_compradores set email_erro = ${r.erro!} where id = ${c.id}`;
  return r;
}

/* ---------- venda da Kiwify ---------- */
async function kiwify(req: Request, url: URL): Promise<[number, R]> {
  const cfg = await config(), corpo = new Uint8Array(await req.arrayBuffer());
  if (!cfg.kiwify_token) return [503, { erro: "token da Kiwify não configurado" }];
  const ass = url.searchParams.get("signature") || "";
  if (!/^[0-9a-f]{40}$/.test(ass)) return [401, { erro: "assinatura" }];
  const chave = await crypto.subtle.importKey("raw", enc.encode(cfg.kiwify_token), { name: "HMAC", hash: "SHA-1" }, false, ["verify"]);
  if (!await crypto.subtle.verify("HMAC", chave, Uint8Array.from(ass.match(/../g)!.map(x => parseInt(x, 16))), corpo)) return [401, { erro: "assinatura" }];
  let b: R; try { b = JSON.parse(new TextDecoder().decode(corpo)); } catch { return [400, { erro: "json" }]; }

  const tipo = txt(b.webhook_event_type, 60), pedido = txt(b.order_id, 100), prod = txt(b.Product?.product_id, 100), nomeProd = txt(b.Product?.product_name, 150);
  const fim = async (resultado: string, status = 200): Promise<[number, R]> => {
    await sql`insert into kit_eventos (tipo, order_id, produto_id, produto_nome, resultado) values (${tipo}, ${pedido}, ${prod}, ${nomeProd}, ${resultado})`;
    await sql`delete from kit_eventos where em < now() - interval '180 days'`;
    return [status, { ok: status === 200, resultado }];
  };
  const pago = tipo === "order_approved" && b.order_status === "paid";
  const estorno = tipo === "order_refunded" ? "reembolsado" : tipo === "chargeback" ? "chargeback" : "";
  if (!pedido || (!pago && !estorno)) return fim("ignorado");
  const item = prod && prod === cfg.produto_kit ? "kit" : prod && prod === cfg.produto_google ? "google" : "";

  if (estorno) {
    const u = await sql`update kit_pedidos set status = ${estorno}, atualizado_em = now() where order_id = ${pedido} returning order_id`;
    if (u.length) return fim("acesso cancelado");
    if (!item) return fim("produto não reconhecido");
    /* o estorno chegou antes da compra: fica anotado para a compra atrasada não liberar acesso */
    await sql`insert into kit_pedidos (order_id, item, status) values (${pedido}, ${item}, ${estorno}) on conflict (order_id) do update set status = excluded.status, atualizado_em = now()`;
    return fim("acesso cancelado");
  }
  if (!item) return fim("produto não reconhecido");
  const email = normEmail(b.Customer?.email);
  if (!emailOk(email)) return fim("compra sem e-mail válido");
  const nome = txt(b.Customer?.full_name || b.Customer?.first_name, 120), fone = txt(b.Customer?.mobile, 30);
  await sql.begin(async (t: any) => {
    const [c] = await t`insert into kit_compradores (email, nome, telefone, codigo) values (${email}, ${nome || null}, ${fone || null}, ${novoCodigo()})
      on conflict (email) do update set nome = coalesce(kit_compradores.nome, excluded.nome), telefone = coalesce(excluded.telefone, kit_compradores.telefone) returning id`;
    await t`insert into kit_pedidos (order_id, comprador_id, item, status) values (${pedido}, ${c.id}, ${item}, 'pago') on conflict (order_id) do nothing`;
  });
  /* reserva o aviso antes de enviar: reenvio da Kiwify não gera e-mail repetido */
  const [vez] = await sql`update kit_pedidos set aviso_em = now() where order_id = ${pedido} and status = 'pago' and aviso_em is null returning comprador_id`;
  if (!vez?.comprador_id) return fim("já processado");
  const [c] = await sql`${COMPRADOR} where c.id = ${vez.comprador_id}`;
  const r = await mandarAcesso(cfg, c);
  if (r.ok) return fim("acesso liberado e e-mail enviado");
  if (r.repetir) { await sql`update kit_pedidos set aviso_em = null where order_id = ${pedido}`; return fim("acesso liberado, e-mail será tentado de novo", 503); }
  return fim("acesso liberado, sem e-mail");
}

/* ---------- comprador ---------- */
async function conteudo() {
  const ler = () => sql`select dados, atualizado_em from kit_conteudo where id = 'kit'`;
  let [r] = await ler();
  if (!r) { await sql`insert into kit_conteudo (id, dados) values ('kit', ${sql.json(semente as any)}) on conflict do nothing`; [r] = await ler(); }
  return r;
}
async function pacote(c: R, versao?: string) {
  const [cfg, r] = await Promise.all([config(), conteudo()]);
  const links = { kit: cfg.link_kit || "", google: cfg.link_google || "" };
  const v = [r.atualizado_em.toISOString(), c.kit, c.google, links.kit, links.google].join("|");
  if (versao === v) return { ok: true, igual: true, email: c.email };
  const kit = r.dados.kit.map((k: R) => (k.aba === "google" ? c.google : c.kit) ? { ...k, liberado: true }
    : { aba: k.aba, nome: k.nome, curto: k.curto, selo: k.selo, intro: k.intro, liberado: false,
        itens: k.itens.filter((i: R) => i.textos).map((i: R) => ({ id: i.id, titulo: i.titulo, busca: i.busca, textos: [] })) });
  return { ok: true, email: c.email, versao: v, links, kit, exemplos: r.dados.exemplos };
}
async function daSessao(token: unknown) {
  if (!/^[0-9a-f]{64}$/.test(String(token))) return undefined;
  const [s] = await sql`update kit_sessoes set visto_em = now() where token_hash = ${await sha(String(token))} returning comprador_id`;
  if (!s) return undefined;
  const [c] = await sql`${COMPRADOR} where c.id = ${s.comprador_id}`;
  return c;
}
async function entrar(b: R, ip: string): Promise<[number, R]> {
  const email = normEmail(b.email), kE = "e:" + email, kI = "i:" + ip;
  if (await passou(kE, 10, 15) || await passou(kI, 30, 15)) return [429, { erro: "muitas" }];
  const [c] = await sql`${COMPRADOR} where c.email = ${email}`;
  if (!c || !normCod(b.codigo) || normCod(c.codigo) !== normCod(b.codigo)) { await marcar(kE, kI); return [401, { erro: "nao_confere" }]; }
  if (!ativo(c)) return [403, { erro: "inativo" }];
  const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer as ArrayBuffer);
  await sql`insert into kit_sessoes (token_hash, comprador_id) values (${await sha(token)}, ${c.id})`;
  await sql`update kit_compradores set ultimo_acesso = now() where id = ${c.id}`;
  return [200, { ...await pacote(c), token }];
}
async function reenviar(b: R, ip: string): Promise<[number, R]> {
  const email = normEmail(b.email), kE = "r:" + email, kI = "ri:" + ip;
  if (!emailOk(email)) return [400, { erro: "email" }];
  const cfg = await config();
  if (!cfg.resend_chave || !cfg.email_remetente) return [503, { erro: "sem_envio" }];
  if (await passou(kE, 3, 60) || await passou(kI, 10, 60)) return [429, { erro: "muitas" }];
  await marcar(kE, kI);
  const [c] = await sql`${COMPRADOR} where c.email = ${email}`;
  if (ativo(c)) await mandarAcesso(cfg, c);
  return [200, { ok: true }];
}

/* ---------- painel do Daniel ---------- */
async function ehAdmin(req: Request) {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer .+/.test(auth)) return false;
  const r = await fetch(env("SUPABASE_URL") + "/auth/v1/user", { headers: { Authorization: auth, apikey: env("SUPABASE_ANON_KEY") } });
  if (!r.ok) return false;
  const u = await r.json();
  if (!u.email || !u.email_confirmed_at) return false;
  return (await sql`select 1 from proposta_admins where lower(email) = lower(${u.email})`).length > 0;
}
const CAMPOS = ["kiwify_token", "produto_kit", "produto_google", "resend_chave", "email_remetente", "link_kit", "link_google"];
const SEGREDOS = ["kiwify_token", "resend_chave"];
const nao = (m: string): [number, R] => [400, { erro: m }];

async function painel(req: Request, b: R): Promise<[number, R]> {
  if (!await ehAdmin(req)) return [401, { erro: "login" }];
  const id = /^[0-9a-f-]{36}$/.test(String(b.id)) ? String(b.id) : null;
  const um = async () => id ? (await sql`${COMPRADOR} where c.id = ${id}`)[0] : undefined;
  switch (b.acao) {
    case "resumo": {
      const cfg = await config();
      return [200, { config: Object.fromEntries(CAMPOS.map(k => [k, SEGREDOS.includes(k) ? !!cfg[k] : cfg[k] || ""])),
        compradores: await sql`select x.id, x.email, x.nome, x.telefone, x.codigo, x.manual_kit, x.manual_google, x.kit, x.google, x.bloqueado, x.email_enviado_em, x.email_erro, x.ultimo_acesso, x.criado_em,
          (select count(*)::int from kit_sessoes s where s.comprador_id = x.id) aparelhos,
          (select string_agg(p.item || ':' || p.status, ',') from kit_pedidos p where p.comprador_id = x.id) pedidos
          from (${COMPRADOR}) x order by x.criado_em desc limit 3000`,
        eventos: await sql`select em, tipo, produto_id, produto_nome, resultado from kit_eventos order by id desc limit 15` }];
    }
    case "config": {
      for (const k of CAMPOS) if (typeof b.valores?.[k] === "string") {
        const v = txt(b.valores[k], 500);
        if (!v && SEGREDOS.includes(k)) continue;
        if (v && k.startsWith("link_") && !/^https:\/\/[^\s"<>]+$/.test(v)) return nao("O link de compra precisa começar com https://");
        if (v) await sql`insert into kit_config (chave, valor) values (${k}, ${v}) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`;
        else await sql`delete from kit_config where chave = ${k}`;
      }
      return [200, { ok: true }];
    }
    case "teste_email": {
      const para = normEmail(b.email); if (!emailOk(para)) return nao("Escreva um e-mail válido.");
      const r = await mandar(await config(), para, "Teste do Atendimento que Fecha", "O envio de e-mails do kit está funcionando.", "<p>O envio de e-mails do kit está funcionando.</p>");
      return r.ok ? [200, { ok: true }] : nao(r.erro!);
    }
    case "salvar": {
      const email = normEmail(b.email); if (!emailOk(email)) return nao("Escreva um e-mail válido.");
      const nome = txt(b.nome, 120) || null, fone = txt(b.telefone, 30) || null;
      const [dup] = await sql`select id from kit_compradores where email = ${email}`;
      if (dup && dup.id !== id) return nao("Já existe um comprador com este e-mail.");
      if (id) {
        const u = await sql`update kit_compradores set email = ${email}, nome = ${nome}, telefone = ${fone}, manual_kit = ${!!b.manual_kit}, manual_google = ${!!b.manual_google}, bloqueado = ${!!b.bloqueado} where id = ${id} returning id`;
        return u.length ? [200, { ok: true, id }] : nao("Comprador não encontrado.");
      }
      if (!b.manual_kit && !b.manual_google) return nao("Marque o que liberar.");
      const [c] = await sql`insert into kit_compradores (email, nome, telefone, codigo, manual_kit, manual_google) values (${email}, ${nome}, ${fone}, ${novoCodigo()}, ${!!b.manual_kit}, ${!!b.manual_google}) returning id`;
      return [200, { ok: true, id: c.id }];
    }
    case "enviar": {
      const c = await um(); if (!c) return nao("Comprador não encontrado.");
      if (!ativo(c)) return nao("Este comprador está sem acesso ativo.");
      const r = await mandarAcesso(await config(), c);
      return r.ok ? [200, { ok: true }] : nao(r.erro!);
    }
    case "novo_codigo": {
      if (!await um()) return nao("Comprador não encontrado.");
      await sql`update kit_compradores set codigo = ${novoCodigo()} where id = ${id}`;
      await sql`delete from kit_sessoes where comprador_id = ${id}`;
      return [200, { ok: true }];
    }
    case "apagar": {
      if (!id) return nao("Comprador não encontrado.");
      await sql`delete from kit_compradores where id = ${id}`;
      return [200, { ok: true }];
    }
    case "textos": return [200, { kit: (await conteudo()).dados.kit.map((k: R) => ({ nome: k.nome, itens: k.itens.filter((i: R) => i.textos).map((i: R) => ({ id: i.id, titulo: i.titulo, quando: i.quando, textos: i.textos })) })) }];
    case "texto_salvar": {
      await conteudo();
      const titulo = txt(b.titulo, 150), quando = txt(b.quando, 400);
      const textos = Array.isArray(b.textos) ? b.textos.map((t: any) => [txt(t?.[0], 40), String(t?.[1] ?? "").replace(/\r/g, "").trim().slice(0, 4000)]) : [];
      if (!titulo || !textos.length || textos.some((t: string[]) => !t[0] || !t[1])) return nao("Título e textos não podem ficar vazios.");
      const ok = await sql.begin(async (t: any) => {
        const [r] = await t`select dados from kit_conteudo where id = 'kit' for update`;
        const antes = structuredClone(r.dados), i = r.dados.kit.flatMap((k: R) => k.itens).find((x: R) => x.textos && x.id === b.texto);
        if (!i || i.textos.length !== textos.length) return false;
        Object.assign(i, { titulo, quando, textos });
        await t`update kit_conteudo set dados = ${t.json(r.dados)}, anterior = ${t.json(antes)}, atualizado_em = now() where id = 'kit'`;
        return true;
      });
      return ok ? [200, { ok: true }] : nao("Script não encontrado. Atualize a página.");
    }
  }
  return nao("ação");
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url), rota = url.pathname.replace(/\/+$/, "").split("/").pop(), origem = req.headers.get("origin") || "";
  const h: Record<string, string> = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
  if (ORIGENS.includes(origem)) { h["Access-Control-Allow-Origin"] = origem; h["Access-Control-Allow-Headers"] = "content-type, authorization"; h["Access-Control-Allow-Methods"] = "POST"; h["Access-Control-Max-Age"] = "86400"; }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  const resp = (s: number, d: R) => new Response(JSON.stringify(d), { status: s, headers: h });
  if (req.method !== "POST") return resp(405, { erro: "metodo" });
  try {
    if (rota === "kiwify") return resp(...await kiwify(req, url));
    const b: R = await req.json().catch(() => ({})) || {}, ip = (req.headers.get("x-forwarded-for") || "?").split(",")[0].trim().slice(0, 60);
    if (rota === "entrar") return resp(...await entrar(b, ip));
    if (rota === "reenviar") return resp(...await reenviar(b, ip));
    if (rota === "painel") return resp(...await painel(req, b));
    if (rota === "sair") { if (b.token) await sql`delete from kit_sessoes where token_hash = ${await sha(String(b.token))}`; return resp(200, { ok: true }); }
    if (rota === "conteudo") { const c = await daSessao(b.token); return ativo(c) ? resp(200, await pacote(c!, String(b.versao || ""))) : resp(401, { erro: "inativo" }); }
    return resp(404, { erro: "rota" });
  } catch (e) { console.error(rota, e); return resp(500, { erro: "interno" }); }
});
