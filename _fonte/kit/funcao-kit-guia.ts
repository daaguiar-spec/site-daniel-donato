// Entrega o Guia de Bolso em PDF só para quem tem o produto principal.
// PUT com o login do painel troca o arquivo; GET sem parâmetro diz se já existe.
// POST { token } confere o acesso e devolve um endereço que vale 2 minutos; GET ?t= entrega o arquivo.
import postgres from "npm:postgres@3.4.5";
const env = (k: string) => Deno.env.get(k) || "";
const sql = postgres(env("SUPABASE_DB_URL"), { max: 2, prepare: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
const ORIGENS = ["https://www.danieldonato.com.br", "https://danieldonato.com.br"];
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async (t: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
const assinatura = crypto.subtle.importKey("raw", enc.encode("kit-guia|" + env("SUPABASE_DB_URL")), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

async function ehAdmin(req: Request) {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer .+/.test(auth)) return false;
  const r = await fetch(env("SUPABASE_URL") + "/auth/v1/user", { headers: { Authorization: auth, apikey: env("SUPABASE_ANON_KEY") } });
  if (!r.ok) return false;
  const u = await r.json();
  if (!u.email || !u.email_confirmed_at) return false;
  return (await sql`select 1 from proposta_admins where lower(email) = lower(${u.email})`).length > 0;
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url), origem = req.headers.get("origin") || "";
  const h: Record<string, string> = { "Cache-Control": "no-store", Vary: "Origin", "X-Robots-Tag": "noindex" };
  if (ORIGENS.includes(origem)) { h["Access-Control-Allow-Origin"] = origem; h["Access-Control-Allow-Headers"] = "content-type, authorization"; h["Access-Control-Allow-Methods"] = "POST, PUT"; h["Access-Control-Max-Age"] = "86400"; }
  const json = (s: number, d: unknown) => new Response(JSON.stringify(d), { status: s, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method === "GET" && !url.searchParams.has("t")) {
      const [a] = await sql`select length(dados) as bytes, atualizado_em from kit_arquivos where id = 'guia'`;
      return json(200, a ? { existe: true, bytes: a.bytes, em: a.atualizado_em } : { existe: false });
    }
    if (req.method === "PUT") {
      if (!await ehAdmin(req)) return json(401, { erro: "login" });
      if (Number(req.headers.get("content-length") || 0) > 8e6) return json(400, { erro: "O arquivo passa de 8 MB." });
      const d = new Uint8Array(await req.arrayBuffer());
      if (d.length > 8e6) return json(400, { erro: "O arquivo passa de 8 MB." });
      if (d.length < 1000 || new TextDecoder().decode(d.slice(0, 5)) !== "%PDF-") return json(400, { erro: "Este arquivo não é um PDF." });
      await sql`insert into kit_arquivos (id, dados) values ('guia', ${d}) on conflict (id) do update set dados = excluded.dados, atualizado_em = now()`;
      return json(200, { ok: true, bytes: d.length });
    }
    if (req.method === "GET") {
      const [, ate, sig] = (url.searchParams.get("t") || "").match(/^(\d{13})\.([0-9a-f]{64})$/) || [];
      const ok = sig && await crypto.subtle.verify("HMAC", await assinatura, Uint8Array.from(sig.match(/../g)!, x => parseInt(x, 16)), enc.encode(ate)) && Number(ate) > Date.now();
      if (!ok) return new Response("Este endereço venceu. Volte ao Atendimento que Fecha e toque em Abrir PDF de novo.", { status: 403, headers: { ...h, "Content-Type": "text/plain; charset=utf-8" } });
      const [a] = await sql`select dados from kit_arquivos where id = 'guia'`;
      if (!a) return json(404, { erro: "arquivo" });
      return new Response(new Uint8Array(a.dados), { headers: { ...h, "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="Guia de Bolso - Atendimento que Fecha.pdf"' } });
    }
    if (req.method !== "POST") return json(405, { erro: "metodo" });
    const b = await req.json().catch(() => ({})) || {}, token = String(b.token || "");
    if (!/^[0-9a-f]{64}$/.test(token)) return json(401, { erro: "inativo" });
    const [c] = await sql`
      select c.bloqueado, (c.manual_kit or exists (select 1 from kit_pedidos p where p.comprador_id = c.id and p.item = 'kit' and p.status = 'pago')) as kit
      from kit_sessoes s join kit_compradores c on c.id = s.comprador_id where s.token_hash = ${await sha(token)}`;
    if (!c || c.bloqueado || !c.kit) return json(401, { erro: "inativo" });
    const ate = String(Date.now() + 120000);
    return json(200, { ok: true, t: ate + "." + hex(await crypto.subtle.sign("HMAC", await assinatura, enc.encode(ate))) });
  } catch (e) { console.error(e); return json(500, { erro: "interno" }); }
});
