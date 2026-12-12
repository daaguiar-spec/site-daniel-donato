import json,sys
fotos=[('04','Expoprag Norte e Nordeste 2025','Fortaleza (CE)'),('05','Homenagem na Expoprag 2025','Fortaleza (CE)'),('03','Palestra na Expoprag 2025','Fortaleza (CE)'),
('06','Palestra em evento corporativo',''),('11','O que as grandes marcas ensinam sobre experiência',''),('15','Treinamento Praiano Hotel',''),
('14','Interação com a plateia',''),('12','Masterclass Atendimento Mágico',''),('17','Palestra Atendimento Mágico',''),('10','Entrevista sobre experiência do cliente',''),
('13','Treinamento JAP Roteiros Exclusivos','Ribeirão Preto (SP)'),('18','Plateia em palestra','')]
def sec(pid,mob):
    figs=''.join(f'<button type="button" class="gl-item" data-i="{k}" aria-label="Ampliar foto: {t}"><img src="img/galeria/daniel-donato-evento-{n}.webp" alt="Daniel Donato – {t}{", "+c if c else ""}" loading="lazy" decoding="async" height="560"><span class="gl-cap"><b>{t}</b>{f"<small>{c}</small>" if c else ""}</span></button>' for k,(n,t,c) in enumerate(fotos))
    return f'''<section id="{pid}" class="gl{' gl-m' if mob else ''}" aria-label="Galeria de eventos">
<div class="gl-head"><span class="gl-kick">Galeria</span><h2>Experiências <em>que encantam</em></h2><p>Palestras, treinamentos e imersões em empresas e eventos por todo o Brasil.</p></div>
<div class="gl-reel" tabindex="0" aria-label="Fotos de eventos: arraste para o lado ou clique para ampliar"><div class="gl-track">{figs}</div></div>
</section>'''
CSS='''<style id="gl-css">
.gl{background:#0B0A08;color:#EDE6D8;padding:96px 0 104px;overflow:hidden;position:relative}
.gl::before{content:"";position:absolute;left:50%;top:0;width:900px;height:420px;transform:translateX(-50%);background:radial-gradient(closest-side,rgba(201,164,92,.12),transparent);pointer-events:none}
.gl-head{position:relative;max-width:1240px;margin:0 auto 44px;padding:0 48px;display:grid;grid-template-columns:1fr auto;gap:12px 48px;align-items:end}
.gl-kick{grid-column:1/-1;display:flex;align-items:center;gap:14px;font-size:14px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:#C9A45C}.gl-kick::before{content:"";width:40px;height:1px;background:#C9A45C}
.gl h2{margin:0;font-family:'Cormorant',Georgia,serif;font-weight:500;font-size:60px;line-height:1;text-transform:uppercase;letter-spacing:.01em}.gl h2 em{color:#E2C58C;font-style:italic}
.gl-head p{margin:0;max-width:360px;font-size:16px;line-height:1.65;color:#B5AA95}
.gl-reel{overflow-x:auto;overflow-y:hidden;scrollbar-width:none;cursor:grab;-webkit-overflow-scrolling:touch;outline:none}.gl-reel::-webkit-scrollbar{display:none}.gl-reel.drag{cursor:grabbing}
.gl-track{display:flex;gap:18px;padding:6px 48px 10px;width:max-content}
.gl-item{position:relative;flex:none;height:380px;padding:0;border:1px solid #2A251C;border-radius:18px;overflow:hidden;background:#15130F;cursor:zoom-in;transition:transform .45s cubic-bezier(.2,.7,.2,1),box-shadow .45s,border-color .45s}
.gl-item img{display:block;height:100%;width:auto;transition:transform 1.2s cubic-bezier(.2,.7,.2,1),filter .6s;filter:saturate(.92)}
.gl-item:hover,.gl-item:focus-visible{transform:translateY(-6px);border-color:rgba(201,164,92,.7);box-shadow:0 24px 50px rgba(0,0,0,.5),0 0 40px rgba(201,164,92,.18);outline:none}
.gl-item:hover img{transform:scale(1.05);filter:none}
.gl-cap{position:absolute;left:0;right:0;bottom:0;padding:44px 18px 16px;text-align:left;background:linear-gradient(transparent,rgba(11,10,8,.88));opacity:0;transform:translateY(8px);transition:.4s}
.gl-item:hover .gl-cap,.gl-item:focus-visible .gl-cap{opacity:1;transform:none}
.gl-cap b{display:block;font-family:'Cormorant',Georgia,serif;font-size:21px;font-weight:600;color:#EDE6D8;line-height:1.15}.gl-cap small{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#C9A45C}
.gl-m{padding:64px 0 72px}.gl-m .gl-head{display:block;padding:0 20px;margin-bottom:28px}.gl-m .gl-kick{font-size:12px;margin-bottom:14px}.gl-m h2{font-size:40px;margin-bottom:12px}.gl-m .gl-head p{font-size:15px}
.gl-m .gl-track{gap:12px;padding:4px 20px 8px}.gl-m .gl-item{height:260px;border-radius:14px}.gl-m .gl-cap{opacity:1;transform:none;padding:30px 14px 12px}.gl-m .gl-cap b{font-size:17px}
.gl-box{position:fixed;inset:0;z-index:60;background:rgba(5,4,3,.94);display:none;align-items:center;justify-content:center;flex-direction:column;padding:24px}
.gl-box.on{display:flex}.gl-box img{max-width:min(1100px,92vw);max-height:76vh;border-radius:12px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.gl-box p{margin:18px 0 0;text-align:center;color:#EDE6D8;font-family:'Cormorant',Georgia,serif;font-size:24px}.gl-box p small{display:block;font-family:'Manrope',sans-serif;font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#C9A45C;margin-top:4px}
.gl-box button{position:absolute;background:rgba(21,19,15,.8);border:1px solid #5A4B2E;color:#E8CF95;width:52px;height:52px;border-radius:50%;font-size:22px;cursor:pointer}.gl-box button:hover{border-color:#E8CF95}
.gl-x{top:20px;right:20px}.gl-p{left:20px;top:50%}.gl-n{right:20px;top:50%}
@media (max-width:767px){.gl-box .gl-p,.gl-box .gl-n{top:auto;bottom:20px}.gl-box .gl-p{left:calc(50% - 64px)}.gl-box .gl-n{right:calc(50% - 64px)}}
</style>'''
JS='''<div class="gl-box" role="dialog" aria-modal="true" aria-label="Foto ampliada"><button class="gl-x" aria-label="Fechar">✕</button><button class="gl-p" aria-label="Foto anterior">‹</button><img alt=""><p></p><button class="gl-n" aria-label="Próxima foto">›</button></div>
<script id="gl-js">(function(){
var reduz=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
[].forEach.call(document.querySelectorAll('.gl-reel'),function(r){
 var t=r.querySelector('.gl-track'),orig=[].slice.call(t.children);orig.forEach(function(e){var c=e.cloneNode(true);c.setAttribute('aria-hidden','true');c.tabIndex=-1;t.appendChild(c)});
 var px=0,pausa=false,vis=false,arr=false,sx=0,sl=0,mov=0;
 function meio(){return t.scrollWidth/2}
 function passo(){if(!pausa&&vis&&!reduz&&!arr){px+=0.45;if(px>=meio())px-=meio();r.scrollLeft=px}else px=r.scrollLeft;requestAnimationFrame(passo)}
 r.addEventListener('scroll',function(){if(r.scrollLeft>=meio()){r.scrollLeft-=meio()}px=r.scrollLeft});
 r.addEventListener('mouseenter',function(){pausa=true});r.addEventListener('mouseleave',function(){pausa=false});
 r.addEventListener('focusin',function(){pausa=true});r.addEventListener('focusout',function(){pausa=false});
 r.addEventListener('touchstart',function(){pausa=true},{passive:true});r.addEventListener('touchend',function(){setTimeout(function(){pausa=false},2500)});
 r.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse')return;arr=true;mov=0;sx=e.clientX;sl=r.scrollLeft;r.classList.add('drag')});
 window.addEventListener('pointermove',function(e){if(!arr)return;mov=Math.abs(e.clientX-sx);r.scrollLeft=sl-(e.clientX-sx)});
 window.addEventListener('pointerup',function(){if(!arr)return;arr=false;r.classList.remove('drag')});
 r.addEventListener('click',function(e){if(mov>6){e.preventDefault();e.stopPropagation();mov=0}},true);
 if('IntersectionObserver' in window)new IntersectionObserver(function(es){vis=es[0].isIntersecting}).observe(r);else vis=true;
 requestAnimationFrame(passo)});
var box=document.querySelector('.gl-box'),bi=box.querySelector('img'),bp=box.querySelector('p'),lista=[],at=0,volta=null;
function abre(sec,i){lista=[].slice.call(sec.querySelectorAll('.gl-item:not([aria-hidden])'));mostra(i);box.classList.add('on');volta=document.activeElement;box.querySelector('.gl-x').focus();document.body.style.overflow='hidden'}
function mostra(i){at=(i+lista.length)%lista.length;var b=lista[at],im=b.querySelector('img');bi.src=im.src;bi.alt=im.alt;var c=b.querySelector('.gl-cap');bp.innerHTML=c?c.innerHTML.replace('<b>','').replace('</b>',''):''}
function fecha(){box.classList.remove('on');document.body.style.overflow='';if(volta)volta.focus()}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.gl-item');if(b){var sec=b.closest('.gl');abre(sec,+b.dataset.i)}});
box.querySelector('.gl-x').onclick=fecha;box.querySelector('.gl-p').onclick=function(){mostra(at-1)};box.querySelector('.gl-n').onclick=function(){mostra(at+1)};
box.addEventListener('click',function(e){if(e.target===box)fecha()});
document.addEventListener('keydown',function(e){if(!box.classList.contains('on'))return;if(e.key==='Escape')fecha();if(e.key==='ArrowLeft')mostra(at-1);if(e.key==='ArrowRight')mostra(at+1)});
})();</script>'''
s=open(sys.argv[1],encoding='utf-8').read()
assert 'id="galeria"' not in s
d='<section id="blog" style="background: #0B0A08">'; m='<section id="m-blog" class="m-sec m-dark">'
assert s.count(d)==1 and s.count(m)==1
s=s.replace(d,sec('galeria',False)+'\n'+d,1).replace(m,sec('m-galeria',True)+'\n'+m,1)
s=s.replace('</head>',CSS+'\n</head>',1)
i=s.rindex('</body>'); s=s[:i]+JS+'\n'+s[i:]
open(sys.argv[2],'w',encoding='utf-8').write(s); print('ok')
