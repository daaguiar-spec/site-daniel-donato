// Entrega os PDFs só para quem comprou: o Guia de Bolso (produto principal) e os produtos da loja.
// POST { token, produto? } confere a compra e devolve um endereço que vale 2 minutos; GET ?t= entrega o arquivo.
// GET ?capa= mostra a capa; GET sem parâmetro diz se o guia existe; PUT, com o login do painel, troca arquivo ou capa.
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

const PRODUTO = /^[a-z0-9-]{2,40}$/;
const IMAGEM = (d: Uint8Array) => d[0] === 0xff && d[1] === 0xd8 ? "image/jpeg" : d[0] === 0x89 && d[1] === 0x50 ? "image/png" : new TextDecoder().decode(d.slice(8, 12)) === "WEBP" ? "image/webp" : "";

Deno.serve(async (req: Request) => {
  const url = new URL(req.url), origem = req.headers.get("origin") || "";
  const h: Record<string, string> = { "Cache-Control": "no-store", Vary: "Origin", "X-Robots-Tag": "noindex" };
  if (ORIGENS.includes(origem)) { h["Access-Control-Allow-Origin"] = origem; h["Access-Control-Allow-Headers"] = "content-type, authorization"; h["Access-Control-Allow-Methods"] = "POST, PUT"; h["Access-Control-Max-Age"] = "86400"; }
  const json = (s: number, d: unknown) => new Response(JSON.stringify(d), { status: s, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method === "GET" && url.searchParams.has("capa")) {
      const [a] = await sql`select dados from kit_arquivos where id = ${"c:" + url.searchParams.get("capa")}`;
      if (!a) return json(404, { erro: "capa" });
      const d = new Uint8Array(a.dados);
      return new Response(d, { headers: { "Content-Type": IMAGEM(d)!, "Cache-Control": "public, max-age=31536000", "Cross-Origin-Resource-Policy": "cross-origin", "X-Content-Type-Options": "nosniff" } });
    }
    if (req.method === "GET" && !url.searchParams.has("t")) {
      const [a] = await sql`select length(dados) as bytes, atualizado_em from kit_arquivos where id = 'guia'`;
      return json(200, a ? { existe: true, bytes: a.bytes, em: a.atualizado_em } : { existe: false });
    }
    if (req.method === "PUT") {
      if (!await ehAdmin(req)) return json(401, { erro: "login" });
      if (Number(req.headers.get("content-length") || 0) > 8e6) return json(400, { erro: "O arquivo passa de 8 MB." });
      const d = new Uint8Array(await req.arrayBuffer());
      if (d.length > 8e6) return json(400, { erro: "O arquivo passa de 8 MB." });
      const capa = url.searchParams.get("enviar_capa"), prod = url.searchParams.get("produto");
      if ((capa && !PRODUTO.test(capa)) || (prod && !PRODUTO.test(prod))) return json(400, { erro: "Produto inválido." });
      if ((capa || prod) && !(await sql`select 1 from kit_produtos where id = ${capa || prod}`).length) return json(400, { erro: "Salve o produto antes de enviar o arquivo." });
      if (capa ? !IMAGEM(d) || d.length > 2e6 : false) return json(400, { erro: "A capa precisa ser uma imagem JPG, PNG ou WEBP de até 2 MB." });
      if (!capa && (d.length < 1000 || new TextDecoder().decode(d.slice(0, 5)) !== "%PDF-")) return json(400, { erro: "Este arquivo não é um PDF." });
      await sql`insert into kit_arquivos (id, dados) values (${capa ? "c:" + capa : prod ? "p:" + prod : "guia"}, ${d}) on conflict (id) do update set dados = excluded.dados, atualizado_em = now()`;
      return json(200, { ok: true, bytes: d.length });
    }
    if (req.method === "GET") {
      const [, ate, item, sig] = (url.searchParams.get("t") || "").match(/^(\d{13})\.([a-z0-9-]{2,40})\.([0-9a-f]{64})$/) || [];
      const ok = sig && await crypto.subtle.verify("HMAC", await assinatura, Uint8Array.from(sig.match(/../g)!, x => parseInt(x, 16)), enc.encode(ate + "." + item)) && Number(ate) > Date.now();
      if (!ok) return new Response("Este endereço venceu. Volte ao Atendimento que Fecha e toque em Abrir de novo.", { status: 403, headers: { ...h, "Content-Type": "text/plain; charset=utf-8" } });
      const [a] = await sql`select dados from kit_arquivos where id = ${item === "guia" ? "guia" : "p:" + item}`, [p] = item === "guia" ? [] : await sql`select nome from kit_produtos where id = ${item}`;
      const nome = (p?.nome || "Guia de Bolso - Atendimento que Fecha").replace(/["\\/:*?<>|\r\n]/g, ""), ascii = nome.normalize("NFD").replace(/[^\x20-\x7e]/g, "");
      if (!a) return json(404, { erro: "arquivo" });
      return new Response(new Uint8Array(a.dados), { headers: { ...h, "Content-Type": "application/pdf", "Content-Disposition": `${url.searchParams.has("baixar") ? "attachment" : "inline"}; filename="${ascii}.pdf"; filename*=UTF-8''${encodeURIComponent(nome + ".pdf")}` } });
    }
    if (req.method !== "POST") return json(405, { erro: "metodo" });
    const b = await req.json().catch(() => ({})) || {}, token = String(b.token || "");
    if (!/^[0-9a-f]{64}$/.test(token)) return json(401, { erro: "inativo" });
    const item = b.produto ? String(b.produto) : "guia";
    if (!PRODUTO.test(item)) return json(400, { erro: "produto" });
    const precisa = item === "guia" ? "kit" : item;
    const [c] = await sql`
      select c.bloqueado, ((${precisa} = 'kit' and c.manual_kit) or (${precisa} = 'google' and c.manual_google)
        or exists (select 1 from kit_pedidos p where p.comprador_id = c.id and p.item = ${precisa} and p.status = 'pago')) as tem
      from kit_sessoes s join kit_compradores c on c.id = s.comprador_id where s.token_hash = ${await sha(token)}`;
    if (!c || c.bloqueado || !c.tem) return json(401, { erro: "inativo" });
    if (!(await sql`select 1 from kit_arquivos where id = ${item === "guia" ? "guia" : "p:" + item}`).length) return json(404, { erro: "arquivo" });
    const ate = String(Date.now() + 120000);
    return json(200, { ok: true, t: `${ate}.${item}.` + hex(await crypto.subtle.sign("HMAC", await assinatura, enc.encode(ate + "." + item))) });
  } catch (e) { console.error(e); return json(500, { erro: "interno" }); }
});
