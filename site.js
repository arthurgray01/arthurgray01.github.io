/* Grays Creative — shared motion: reveals, parallax, header behaviour, scroll progress, shared-image transitions. */
/* Arriving on a page from a link always starts at the top (or exactly at the #section asked for);
   back and forward keep the browser's remembered position. */
(function(){
  var w=window,nav=null;
  try{nav=performance.getEntriesByType('navigation')[0]}catch(e){}
  if(nav&&nav.type!=='navigate')return;
  var moved=false;['wheel','touchstart','keydown','mousedown'].forEach(function(ev){w.addEventListener(ev,function(){moved=true},{passive:true,once:true})});
  function place(){
    if(moved)return;
    var h=location.hash,t=null;
    if(h.length>1){try{t=document.querySelector(h)}catch(e){}}
    var y=t?Math.max(0,t.getBoundingClientRect().top+w.scrollY-10):0;
    if(w.gcLenis)w.gcLenis.scrollTo(y,{immediate:true,force:true});
    w.scrollTo(0,y);
  }
  place();
  document.addEventListener('DOMContentLoaded',place);
  w.addEventListener('load',function(){place();setTimeout(place,300)});
  w.gcPlace=place;
})();
(function(){
  var d=document,w=window,root=d.documentElement;
  var still=w.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* scroll progress line */
  var bar=d.createElement('div');bar.className='progress';bar.setAttribute('aria-hidden','true');d.body.appendChild(bar);

  /* header: tuck on scroll down, return on scroll up; homepage bar turns solid past the hero */
  var head=d.querySelector('.topbar')||d.querySelector('header.bar');
  var hero=d.querySelector('.hx');
  var lastY=w.scrollY,ticking=false;
  function onScroll(){
    var y=w.scrollY,max=root.scrollHeight-w.innerHeight;
    bar.style.transform='scaleX('+(max>0?Math.min(1,y/max):0)+')';
    if(head){
      var menuOpen=!!d.querySelector('.burger[aria-expanded="true"]');
      if(!menuOpen&&y>420&&y>lastY+4)head.classList.add('tuck');
      else if(y<lastY-4||y<120)head.classList.remove('tuck');
      if(hero){var past=y>hero.offsetHeight-80;head.classList.toggle('on-hero',!past);head.classList.toggle('solid',past)}
    }
    lastY=y;ticking=false;
    if(!still)parallax();
  }
  w.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(onScroll)}},{passive:true});

  /* parallax: elements with data-px move against the scroll by a small factor while on screen */
  var px=[].slice.call(d.querySelectorAll('[data-px]'));
  function parallax(){
    var vh=w.innerHeight;
    px.forEach(function(el){
      var host=el.parentElement,r=host.getBoundingClientRect();
      if(r.bottom<-50||r.top>vh+50)return;
      var k=parseFloat(el.getAttribute('data-px'))||.12;
      var p=(r.top+r.height/2-vh/2)/vh;
      el.style.transform='translate3d(0,'+(p*k*-100).toFixed(2)+'px,0)';
    });
  }

  /* reveals: only for elements below the first screen, so the first frame is always complete */
  if(!still&&'IntersectionObserver' in w){
    var sel=['.svc a','.wg-head','.wgroup .proj','.wgroup .film-feature','.wgroup .film-list','.sec-head','.svc-head h2','.svc-head p',
      '.lists > div','.about .bio','.contact .big','.contact-note','.archive-cta a','.band-in',
      '.chapter .ch-text','.part-head','.part-lead','.hub-ix li','.pics .pf','.more-grid .pf','.next','.index .row','.shot','.meta div'];
    var imgSel='.car, .about .portrait, .pics .pf, .more-grid .pf, .part-lead, .film-feature .ph, .shot button';
    var els=[].slice.call(d.querySelectorAll(sel.join(',')));
    var vh=w.innerHeight;
    var pending=els.filter(function(el){return el.getBoundingClientRect().top>vh*0.92});
    if(pending.length){
      root.classList.add('rv-ready');
      var groups=new Map();
      pending.forEach(function(el){
        el.classList.add('rv');
        var im=el.matches(imgSel)?(el.querySelector('img,video')||null):el.querySelector(imgSel.split(', ').join(','));
        /* the clip lives on a child: a clipped element would hide itself from the observer */
        if(im){im.classList.add('rv-img')}
        var p=el.parentElement,n=groups.get(p)||0;groups.set(p,n+1);
        var delay=Math.min(n,5)*90+'ms';el.style.setProperty('--d',delay);if(im)im.style.setProperty('--d',delay);
      });
      var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){
        e.target.classList.add('in');var im=e.target.classList.contains('rv-img')?null:e.target.querySelector('.rv-img');if(im)im.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px',threshold:.08});
      pending.forEach(function(el){io.observe(el)});
      /* rows rendered later (projects list, gallery filters) */
      w.gcReveal=function(nodes){[].forEach.call(nodes,function(el,i){el.classList.add('rv');el.style.setProperty('--d',Math.min(i,8)*45+'ms');io.observe(el)})};
    }
  }

  onScroll();
})();

/* =====================================================================
   Motion layer: ridges, curtain, cursor, drag, smooth scroll.
   ===================================================================== */
(function(){
  var d=document,w=window,root=d.documentElement;
  var still=w.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=w.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches;
  var NS='http://www.w3.org/2000/svg';

  /* ---- ridgeline generator: midpoint displacement, seeded so every visit draws the same range ---- */
  function rng(seed){return function(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}}
  function ridgePts(seed,W,H,base,amp,rough,n){
    var r=rng(seed),p=new Array(n+1);p[0]=base+(r()-.5)*amp;p[n]=base+(r()-.5)*amp;
    (function sub(a,b,dd){if(b-a<2)return;var m=(a+b)>>1;p[m]=(p[a]+p[b])/2+(r()-.5)*dd;sub(a,m,dd*rough);sub(m,b,dd*rough)})(0,n,amp*1.6);
    return p.map(function(y,i){return [i*W/n,Math.max(1,Math.min(H-1,y))]});
  }
  function line(pts){return pts.map(function(q,i){return (i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)}).join('')}
  function svg(W,H,par){var s=d.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 '+W+' '+H);s.setAttribute('preserveAspectRatio',par||'none');s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');return s}
  function path(s,dd,cls){var p=d.createElementNS(NS,'path');p.setAttribute('d',dd);if(cls)p.setAttribute('class',cls);s.appendChild(p);return p}
  function fillBelow(pts,W,H){return line(pts)+'L'+W+' '+H+'L0 '+H+'Z'}
  function fillAbove(pts,W){return line(pts)+'L'+W+' 0L0 0Z'}
  w.gcRidge={pts:ridgePts,line:line};

  /* ---- smooth scroll (fine pointers only; touch keeps native momentum) ---- */
  var lenis=null;
  if(!still&&fine){
    var sc=d.createElement('script');sc.src='lenis.min.js';sc.async=true;
    sc.onload=function(){try{
      lenis=new w.Lenis({lerp:.09,wheelMultiplier:.95,virtualScroll:function(v){var e=v.event,t=e&&e.target;if(Math.abs(v.deltaX)>Math.abs(v.deltaY)&&t&&t.closest&&t.closest('.car-track,.strip,.rail,.soc-row,.tl,.iph-car,.bg-track'))return false;return true},prevent:function(n){return !!(n.closest&&n.closest('.lb,.menu,[data-lenis-prevent]'))}});
      (function raf(t){lenis.raf(t);requestAnimationFrame(raf)})(0);
      w.gcLenis=lenis;
      if(w.gcPlace)w.gcPlace();
    }catch(e){}};
    d.head.appendChild(sc);
    d.addEventListener('click',function(e){
      var a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a||!lenis)return;
      var id=a.getAttribute('href');if(id.length<2)return;var t=d.querySelector(id);if(!t)return;
      e.preventDefault();lenis.scrollTo(t,{offset:-10,duration:1.4});history.replaceState(null,'',id);
    });
  }

  /* ---- curtain: a mountain range that rises between pages ---- */
  var cur=null;
  function buildCurtain(){
    var c=d.createElement('div');c.className='curtain';c.setAttribute('aria-hidden','true');
    var W=1440,H=200;
    var top=svg(W,H,'none');
    var b1=ridgePts(41,W,H,90,70,.56,64),b2=ridgePts(7,W,H,120,60,.54,64),b3=ridgePts(23,W,H,150,46,.52,64);
    path(top,fillBelow(b1,W,H)).setAttribute('fill','#4D6F82');
    path(top,fillBelow(b2,W,H)).setAttribute('fill','#2A3842');
    path(top,fillBelow(b3,W,H)).setAttribute('fill','#15191C');
    var mid=d.createElement('div');mid.className='c-body';
    var mk=d.createElement('div');mk.className='c-mark';
    var gc=d.createElement('i');gc.className='gc';mk.appendChild(gc);
    var ln=svg(180,26,'none');ln.setAttribute('class','c-line');var lp=path(ln,line(ridgePts(5,180,26,16,14,.6,16)));lp.setAttribute('pathLength','1');mk.appendChild(ln);
    var lb=d.createElement('span');lb.className='c-label';lb.textContent='Grays Creative';mk.appendChild(lb);
    mid.appendChild(mk);
    var bot=svg(W,H,'none');path(bot,fillAbove(ridgePts(77,W,H,70,60,.55,64),W)).setAttribute('fill','#15191C');
    c.appendChild(top);c.appendChild(mid);c.appendChild(bot);d.body.appendChild(c);return c;
  }
  function reflow(el){void el.offsetWidth}
  if(!still){
    cur=buildCurtain();
    var covered=root.classList.contains('gc-cover');
    if(covered){
      var intro=false;try{intro=!sessionStorage.getItem('gc-intro');sessionStorage.setItem('gc-intro','1');sessionStorage.removeItem('gc-nav')}catch(e){}
      cur.classList.add('cover');if(intro)cur.classList.add('intro');
      root.classList.add('gc-entering');root.classList.remove('gc-cover');
      var lift=function(){cur.classList.add('anim');cur.classList.remove('cover');cur.classList.add('gone');
        setTimeout(function(){root.classList.remove('gc-entering')},260);
        setTimeout(function(){cur.classList.remove('anim','gone','intro')},1100)};
      var go=function(){setTimeout(lift,intro?1250:180)};
      if(d.readyState==='complete')go();else w.addEventListener('load',go,{once:true});
      setTimeout(function(){if(cur.classList.contains('cover'))lift()},intro?3200:2200);
    }
    d.addEventListener('click',function(e){
      if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
      var href=a.getAttribute('href');if(!href||href.charAt(0)==='#'||/^(mailto|tel|javascript):/i.test(href))return;
      var u;try{u=new URL(a.href,location.href)}catch(x){return}
      if(u.origin!==location.origin)return;
      if(u.pathname===location.pathname&&u.search===location.search)return;
      e.preventDefault();
      cur.classList.remove('anim','gone');reflow(cur);cur.classList.add('anim','cover');
      try{sessionStorage.setItem('gc-nav','1')}catch(x){}
      setTimeout(function(){location.href=u.href},820);
    });
    w.addEventListener('pageshow',function(e){if(e.persisted&&cur){cur.classList.remove('anim','cover','gone','intro');root.classList.remove('gc-entering','gc-cover')}});
  }

  /* ---- hero: layered ridges that rise with the scroll and lean with the cursor ---- */
  var hx=d.querySelector('.hx'),layers=[];
  if(hx){
    var wrap=d.createElement('div');wrap.className='hx-ridges';wrap.setAttribute('aria-hidden','true');
    var W=1440,H=300;
    [[101,150,120,.55,'r1'],[202,200,90,.53,'r2'],[303,250,52,.5,'r3']].forEach(function(c,i){
      var l=d.createElement('div');l.className='hx-ridge '+c[4];
      var s=svg(W,H*4,'none'),pts=ridgePts(c[0],W,H,c[1],c[2],c[3],96);
      path(s,fillBelow(pts,W,H*4),'fill');
      if(i===0){var st=path(s,line(pts),'stroke');st.setAttribute('pathLength','1')}
      l.appendChild(s);wrap.appendChild(l);layers.push(l);
    });
    hx.appendChild(wrap);
  }

  /* ---- band: the range cuts into the top of the photograph ---- */
  var band=d.querySelector('.band'),bandRidge=null;
  if(band){bandRidge=d.createElement('div');bandRidge.className='band-ridge';var bs=svg(1600,120,'none');
    path(bs,fillAbove(ridgePts(88,1600,120,60,70,.55,96),1600));bandRidge.appendChild(bs);band.appendChild(bandRidge)}

  /* ---- dividers: each work group opens with a drawn ridgeline ---- */
  var groups=[].slice.call(d.querySelectorAll('.wgroup'));
  groups.forEach(function(g,i){
    if(i===0)return;
    var s=svg(1440,36,'none');s.setAttribute('class','wg-ridge');
    var p=path(s,line(ridgePts(500+i*13,1440,36,26,26,.55,48)));p.setAttribute('pathLength','1');
    g.insertBefore(s,g.firstChild);g.classList.add('has-ridge');
  });
  if('IntersectionObserver' in w){
    var gio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('ridge-in');gio.unobserve(e.target)}})},{rootMargin:'0px 0px -12% 0px'});
    groups.forEach(function(g){gio.observe(g)});
  } else groups.forEach(function(g){g.classList.add('ridge-in')});

  /* ---- footer range with the mark on the summit ---- */
  var foot=d.querySelector('footer#contact'),range=null,rLayers=[];
  if(foot){
    range=d.createElement('div');range.className='range';range.setAttribute('aria-hidden','true');
    var RW=1440,RH=250,summit=null;
    [[611,120,140,.55,'l1'],[612,160,110,.53,'l2'],[613,195,80,.5,'l3']].forEach(function(c){
      var l=d.createElement('div');l.className='lay '+c[4];var s=svg(RW,RH,'none'),pts=ridgePts(c[0],RW,RH,c[1],c[2],c[3],96);
      path(s,fillBelow(pts,RW,RH));
      if(c[4]==='l3'){var st=path(s,line(pts),'stroke');summit=pts.reduce(function(m,q){return q[1]<m[1]?q:m},pts[0])}
      l.appendChild(s);range.appendChild(l);rLayers.push(l);
    });
    var flag=d.createElement('i');flag.className='gc flag';flag.style.left=(summit[0]/RW*100)+'%';flag.style.top=(summit[1]/RH*100)+'%';
    rLayers[2].appendChild(flag);
    foot.insertBefore(range,foot.firstChild);
  }

  /* ---- one frame loop for scroll- and cursor-linked movement ---- */
  var mx=0,my=0,tx=0,ty=0;
  if(fine&&!still)w.addEventListener('mousemove',function(e){mx=e.clientX/w.innerWidth*2-1;my=e.clientY/w.innerHeight*2-1},{passive:true});
  var topos=[].slice.call(d.querySelectorAll('.topo'));
  function frame(){
    tx+=(mx-tx)*.06;ty+=(my-ty)*.06;
    var y=w.scrollY,vh=w.innerHeight;
    if(layers.length){
      var hh=hx.offsetHeight;if(y<hh+50){
        var k=Math.min(1,y/hh);
        layers[0].style.transform='translate3d('+(tx*-10).toFixed(2)+'px,'+(k*-30).toFixed(1)+'px,0)';
        layers[1].style.transform='translate3d('+(tx*-20).toFixed(2)+'px,'+(k*-70).toFixed(1)+'px,0)';
        layers[2].style.transform='translate3d('+(tx*-32).toFixed(2)+'px,'+(k*-140).toFixed(1)+'px,0)';
      }
    }
    if(bandRidge){var br=band.getBoundingClientRect();if(br.bottom>0&&br.top<vh){var bp=(br.top/vh);bandRidge.style.transform='translate3d('+(bp*-40).toFixed(1)+'px,0,0) scaleX(1.06)'}}
    if(range){var rr=range.getBoundingClientRect();if(rr.top<vh+40&&rr.bottom>-40){var p=Math.max(0,Math.min(1,(vh-rr.top)/(vh*.55)));
      rLayers[0].style.transform='translate3d('+(tx*-8).toFixed(1)+'px,'+((1-p)*40).toFixed(1)+'px,0)';
      rLayers[1].style.transform='translate3d('+(tx*-14).toFixed(1)+'px,'+((1-p)*75).toFixed(1)+'px,0)';
      rLayers[2].style.transform='translate3d('+(tx*-22).toFixed(1)+'px,'+((1-p)*110).toFixed(1)+'px,0)';
      range.classList.toggle('up',p>.85)}}
    if(fine)topos.forEach(function(t){var r=t.getBoundingClientRect();if(r.bottom>0&&r.top<vh){t.style.setProperty('--tx',(tx*-14).toFixed(1));t.style.setProperty('--ty',(ty*-10).toFixed(1))}});
    requestAnimationFrame(frame);
  }
  if(!still)requestAnimationFrame(frame);

  /* ---- rolling nav labels ---- */
  [].forEach.call(d.querySelectorAll('nav:not(.hub-nav):not(.hub-ix) a, .m-small a, a.m-top, header.bar .back'),function(a){
    if(a.querySelector('.roll'))return;
    var kids=[].slice.call(a.childNodes),txt=kids.filter(function(n){return n.nodeType===3&&n.textContent.trim()});
    if(txt.length!==1)return;var t=txt[0],label=t.textContent.trim();
    var r=d.createElement('span');r.className='roll';r.innerHTML='<span></span><span aria-hidden="true"></span>';r.children[0].textContent=label;r.children[1].textContent=label;
    var lead=t.textContent.match(/^\s*/)[0],trail=t.textContent.match(/\s*$/)[0];
    a.insertBefore(d.createTextNode(lead),t);a.insertBefore(r,t);a.insertBefore(d.createTextNode(trail),t);a.removeChild(t);
  });

  /* ---- carousels: drag with the mouse, snap on release ---- */
  if(fine)[].forEach.call(d.querySelectorAll('.car-track'),function(t){
    var st=null;
    t.addEventListener('pointerdown',function(e){
      if(e.pointerType!=='mouse'||e.button!==0||t.children.length<2)return;
      if(e.target.closest('button,a,video[controls]'))return;
      st={x:e.clientX,s:t.scrollLeft,id:e.pointerId,moved:false};
    });
    t.addEventListener('pointermove',function(e){
      if(!st)return;var dx=e.clientX-st.x;
      if(!st.moved&&Math.abs(dx)>5){st.moved=true;t.classList.add('drag');try{t.setPointerCapture(st.id)}catch(x){}}
      if(st.moved)t.scrollLeft=st.s-dx;
    });
    function end(e){
      if(!st)return;var s=st;st=null;if(!s.moved)return;
      var dx=e.clientX-s.x,cw=t.clientWidth,i=Math.round(s.s/cw);
      if(dx<-50)i++;else if(dx>50)i--;i=Math.max(0,Math.min(t.children.length-1,i));
      t.scrollTo({left:i*cw,behavior:'smooth'});setTimeout(function(){t.classList.remove('drag')},450);
      var stop=function(ev){ev.stopPropagation();ev.preventDefault();t.removeEventListener('click',stop,true)};t.addEventListener('click',stop,true);setTimeout(function(){t.removeEventListener('click',stop,true)},50);
    }
    t.addEventListener('pointerup',end);t.addEventListener('pointercancel',end);
  });

  /* ---- cursor label: only over work, never over text ---- */
  if(fine&&!still){
    var c=d.createElement('div');c.className='cur';c.setAttribute('aria-hidden','true');d.body.appendChild(c);
    var cx=-200,cy=-200,px2=-200,py2=-200;
    w.addEventListener('mousemove',function(e){px2=e.clientX;py2=e.clientY;
      var t=e.target,label='';
      if(t.closest){
        if(t.closest('.ads video,.play-s,.film-feature'))label='Play';
        else if(t.closest('.car-track')&&t.closest('.car-track').children.length>1&&!t.closest('button'))label='Drag';
        else if(t.closest('.row a,.shot button,.pics .pf img,.more-grid .pf img,.next img,.archive-cta a,.bro'))label='View';
      }
      if(label){if(c.textContent!==label)c.textContent=label;c.classList.add('on')}else c.classList.remove('on');
    },{passive:true});
    d.addEventListener('mouseleave',function(){c.classList.remove('on')});
    d.addEventListener('click',function(){c.classList.remove('on')},true);
    (function loop(){cx+=(px2-cx)*.2;cy+=(py2-cy)*.2;c.style.transform='translate3d('+cx.toFixed(1)+'px,'+cy.toFixed(1)+'px,0)';requestAnimationFrame(loop)})();
  }
})();
