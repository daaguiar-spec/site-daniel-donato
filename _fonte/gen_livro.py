# Gera livro.html (página do livro Checklist Cliente Feliz) no visual do site.
# Usa o cabeçalho, rodapé e estilos de api/_layout.js. Rodar na raiz do repositório: python3 _fonte/gen_livro.py
import json, re
L = json.loads(re.sub(r'^.*?module\.exports = ', '', open('api/_layout.js', encoding='utf-8').read(), flags=re.S).rstrip().rstrip(';'))
BASE = 'https://www.danieldonato.com.br'
APP = 'https://checklist-cliente-feliz.vercel.app/'
URL = BASE + '/livro.html'
WA = L['wa'] + '&text=' + 'Ol%C3%A1!%20Quero%20saber%20mais%20sobre%20o%20livro%20Checklist%20Cliente%20Feliz.'
title = 'Checklist Cliente Feliz: Atendimento de Alto Impacto | Livro de Daniel Donato'
desc = 'Livro de Daniel Donato com edição digital interativa: responda ao checklist de 31 perguntas, receba a nota do atendimento da sua empresa de 0 a 100 e monte seu plano de ação.'
passos = [
 ('Faça o checklist', 'Responda a <strong>31 perguntas</strong> sobre o atendimento da sua empresa.'),
 ('Veja sua nota', 'Receba uma <strong>nota de 0 a 100</strong> e veja seus pontos fortes e fracos em <strong>4 pilares</strong>.'),
 ('Leia o que importa', 'Comece pelos capítulos que mais importam para o seu negócio.'),
 ('Coloque em prática', 'Monte seu <strong>plano de ação</strong> e marque cada melhoria concluída.'),
]
ld = {"@context": "https://schema.org", "@graph": [
  {"@type": "Book", "name": "Checklist Cliente Feliz: Atendimento de Alto Impacto", "url": URL, "image": BASE + "/img/livro-checklist-cliente-feliz.webp",
   "author": {"@type": "Person", "@id": BASE + "/#daniel", "name": "Daniel Donato", "url": BASE + "/"}, "inLanguage": "pt-BR",
   "description": desc, "about": ["Atendimento ao cliente", "Experiência do cliente", "Encantamento de clientes"]},
  {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Início", "item": BASE + "/"}, {"@type": "ListItem", "position": 2, "name": "Livro", "item": URL}]}]}
CSS = '''
.lv .w{display:grid;grid-template-columns:1.1fr .9fr;gap:56px;align-items:center;min-height:560px;padding-top:40px;padding-bottom:64px}
.lv h1{font-size:64px;text-transform:uppercase;line-height:.95}.lv h1 em{font-size:.5em;text-transform:none;margin-top:14px;font-style:italic}
.capa-l{display:flex;justify-content:center}.capa-l img{width:min(340px,80%);height:auto;border-radius:4px 10px 10px 4px;box-shadow:-6px 0 0 rgba(0,0,0,.35) inset,0 30px 70px rgba(0,0,0,.65),0 0 60px rgba(201,164,92,.2)}
.ferr{font-size:15px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#8A6A2E;margin:0 0 10px}
.passos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin-top:34px;list-style:none;padding:0}
.passos li{background:#fff;border:1px solid #E5DCC9;border-radius:16px;padding:26px 22px}
.passos i{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:1px solid #C9A45C;color:#8A6A2E;font-style:normal;font-weight:800;font-size:15px;margin-bottom:16px}
.passos h3{font-family:Cormorant,Georgia,serif;font-size:25px;font-weight:600;margin:0 0 8px;line-height:1.1}.passos p{margin:0;font-size:15.5px;line-height:1.6;color:#4A443A}.passos strong{color:#1A1712}
.autor{display:grid;grid-template-columns:auto 1fr;gap:36px;align-items:center}.autor img{width:180px;height:180px;object-fit:cover;object-position:50% 15%;border-radius:50%;border:1px solid #5A4B2E}
.autor p{color:#B5AA95;font-size:17px;line-height:1.75;margin:0 0 18px}.autor p strong{color:#EDE6D8}
@media (max-width:900px){.lv .w{grid-template-columns:1fr;gap:28px;min-height:0;padding-top:24px;padding-bottom:48px}.lv h1{font-size:44px}.capa-l{order:-1}.capa-l img{width:min(240px,70%)}
.passos{grid-template-columns:1fr 1fr;gap:12px}.passos li{padding:20px 16px}.passos h3{font-size:21px}.autor{grid-template-columns:1fr;justify-items:center;text-align:center}.autor img{width:140px;height:140px}}
@media (max-width:460px){.passos{grid-template-columns:1fr}}
'''
nav = L['nav'].replace(' aria-current="page"', '').replace('<a href="/#livro">Livro</a>', '<a href="/livro.html" aria-current="page">Livro</a>', 1)
lis = ''.join(f'<li><i aria-hidden="true">{n+1}</i><h3>{t}</h3><p>{p}</p></li>' for n, (t, p) in enumerate(passos))
html = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{URL}">
<meta property="og:type" content="book">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{BASE}/img/livro-checklist-cliente-feliz.webp">
<meta property="og:url" content="{URL}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Daniel Donato">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B0A08">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
{L['head'].replace('</style>', CSS + '</style>', 1)}
</head>
<body>
{nav}
<main>
<section class="hero lv"><div class="w">
<div>
<nav class="crumb" aria-label="Você está em"><a href="/">Início</a> › <span>Livro</span></nav>
<span class="kick">Livro · Edição digital</span>
<h1>Checklist Cliente Feliz <em>Atendimento de Alto Impacto</em></h1>
<p class="sub">Um guia prático, com ensinamentos e cases inspirados em gigantes como Disney, Starbucks e Amazon, para revisar o atendimento da sua empresa e transformar cada contato em uma experiência memorável.</p>
<div class="btns"><a class="g" href="{APP}" target="_blank" rel="noopener">Acessar a edição digital</a><a class="o" href="{WA}" target="_blank" rel="noopener">Falar com Daniel</a></div>
</div>
<div class="capa-l"><img src="/img/livro-checklist-cliente-feliz.webp" alt="Capa do livro Checklist Cliente Feliz: Atendimento de Alto Impacto, de Daniel Donato"></div>
</div></section>
<section class="lt sec"><div class="w">
<p class="ferr">Não é só um livro. É uma ferramenta.</p>
<h2>Veja como funciona <em>a edição digital</em></h2>
<ol class="passos">{lis}</ol>
<p style="margin-top:34px"><a class="g" href="{APP}" target="_blank" rel="noopener">Começar o checklist</a></p>
</div></section>
<section class="dk sec"><div class="w autor">
<img src="/img/daniel-palco-2.webp" alt="Daniel Donato, autor do livro" loading="lazy" style="background:#15130F">
<div><p class="eb">O autor</p><h2>Daniel <em>Donato</em></h2>
<p><strong>Palestrante e consultor em Experiência do Cliente</strong>, com mais de 20 visitas técnicas aos parques e lojas da Disney. Traduz os princípios das empresas que são referência em atendimento para a realidade de empresas brasileiras.</p>
<div class="btns"><a class="o" href="/palestras.html">Conhecer as palestras</a><a class="o" href="/blog">Ler o blog</a></div></div>
</div></section>
<section class="cta"><div class="w"><h2>Descubra a nota do<br>atendimento da sua empresa</h2><p class="sub" style="margin:0 auto 28px">31 perguntas, uma nota de 0 a 100 e um plano de ação para começar a melhorar.</p><a class="g" href="{APP}" target="_blank" rel="noopener">Acessar a edição digital</a></div></section>
</main>
{L['foot']}
</body>
</html>
'''
open('livro.html', 'w', encoding='utf-8').write(html)
print('livro.html ok', len(html))
