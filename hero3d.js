(function(){
  try {
  if(!window.THREE || !document.getElementById('stage')){ document.documentElement.classList.remove('try3d'); return; }

  const canvas = document.getElementById('c3d');
  const stageEl = document.getElementById('stage');
  const storyEl = document.getElementById('story');
  const MOB = window.matchMedia('(max-width: 820px)').matches || window.matchMedia('(pointer: coarse)').matches;
  let dprCap = MOB ? 1.25 : 2;
  const renderer = new THREE.WebGLRenderer({canvas, antialias:!MOB, alpha:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = !MOB;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b1224, 0.021);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 400);

  const rnd = (a,b)=>a+Math.random()*(b-a);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0x35507f, 0x060a12, 0.55));
  const moon = new THREE.DirectionalLight(0xa8bcff, 0.45);
  moon.position.set(-18, 26, 12);
  moon.castShadow = !MOB;
  moon.shadow.mapSize.set(1024,1024);
  moon.shadow.camera.left=-26; moon.shadow.camera.right=26;
  moon.shadow.camera.top=26; moon.shadow.camera.bottom=-26;
  scene.add(moon);

  // ---------- textures ----------
  function facadeTexture(){
    const c = document.createElement('canvas'); c.width=128; c.height=256;
    const g = c.getContext('2d');
    g.fillStyle='#0c1324'; g.fillRect(0,0,128,256);
    for(let y=10;y<248;y+=20){
      for(let x=8;x<120;x+=18){
        const r = Math.random();
        g.fillStyle = r<0.22 ? (r<0.10?'#ffd9a3':'#f0b069') : (r<0.34 ? '#1c2745' : '#080e1c');
        g.fillRect(x,y,10,12);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function radialTexture(inner, outer){
    const c = document.createElement('canvas'); c.width=c.height=128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64,64,0,64,64,64);
    grd.addColorStop(0, inner); grd.addColorStop(1, outer);
    g.fillStyle = grd; g.fillRect(0,0,128,128);
    const t = new THREE.CanvasTexture(c); return t;
  }
  const glowTex = radialTexture('rgba(255,205,140,1)','rgba(255,180,90,0)');
  const poolTex = radialTexture('rgba(255,196,120,0.55)','rgba(255,180,90,0)');

  // ---------- road ----------
  const asphalt = new THREE.MeshStandardMaterial({color:0x1c2438, roughness:0.94, metalness:0.04});
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 170), asphalt);
  road.rotation.x = -Math.PI/2; road.position.z = -45; road.receiveShadow = true;
  scene.add(road);

  const walkMat = new THREE.MeshStandardMaterial({color:0x2a3450, roughness:0.95});
  const curbMat = new THREE.MeshStandardMaterial({color:0x3b4767, roughness:0.9});
  [-1,1].forEach(s=>{
    const w = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 170), walkMat);
    w.position.set(s*7.3, 0.15, -45); w.receiveShadow = true; w.castShadow = true; scene.add(w);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 170), curbMat);
    curb.position.set(s*5.05, 0.18, -45); scene.add(curb);
  });

  const dashMat = new THREE.MeshStandardMaterial({color:0xe8c46f, emissive:0x4a3608, roughness:0.75});
  for(let z=6; z>-140; z-=4.2){
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 1.6), dashMat);
    d.position.set(0, 0.02, z); scene.add(d);
  }
  // crosswalk
  const zebraMat = new THREE.MeshStandardMaterial({color:0xd8dee9, roughness:0.85, transparent:true, opacity:0.75});
  for(let i=-3;i<=3;i++){
    const z0 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 3.2), zebraMat);
    z0.position.set(i*1.35, 0.02, -7); scene.add(z0);
  }

  // ---------- buildings ----------
  const texA = facadeTexture();
  const bGroup = new THREE.Group(); scene.add(bGroup);
  for(let side of [-1,1]){
    for(let z=22; z>(MOB?-100:-150); z-=rnd(7,10)*(MOB?1.4:1)){
      const w = rnd(5,8), h = rnd(3.2,7), d = rnd(6,9);
      const tex = texA.clone(); tex.needsUpdate = true;
      tex.repeat.set(Math.max(1,Math.round(w/4)), Math.max(1,Math.round(h/4)));
      const mat = new THREE.MeshStandardMaterial({
        map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.34,
        color: 0x1b2440, roughness: 0.9
      });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
      b.position.set(side*(12.8 + w/2 + rnd(0,1.6)), h/2, z);
      b.castShadow = true; b.receiveShadow = true;
      bGroup.add(b);
    }
  }

  // ---------- lamps ----------
  const lampMat = new THREE.MeshStandardMaterial({color:0x2b3550, roughness:0.65, metalness:0.45});
  const lamps = [];
  function lampPost(x, z, on){
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,4.8,10), lampMat);
    pole.position.y = 2.4; pole.castShadow = true; g.add(pole);
    const dir = -Math.sign(x);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3,0.07,0.07), lampMat);
    arm.position.set(dir*0.65, 4.72, 0); g.add(arm);
    const headMat = new THREE.MeshStandardMaterial({color:0x2a3348, emissive: on?0xffc98a:0x000000, emissiveIntensity: on?1.8:0, roughness:0.6});
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18,16,12), headMat);
    head.position.set(dir*1.25, 4.66, 0); g.add(head);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:0xffc98a, transparent:true, opacity:on?0.85:0, blending:THREE.AdditiveBlending, depthWrite:false}));
    glow.scale.set(2.6,2.6,1); glow.position.copy(head.position); g.add(glow);

    const light = new THREE.PointLight(0xffc07a, on?2.4:0, 15, 2);
    light.position.copy(head.position); light.position.y -= 0.15; g.add(light);

    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9,9),
      new THREE.MeshBasicMaterial({map:poolTex, transparent:true, opacity:on?0.5:0, blending:THREE.AdditiveBlending, depthWrite:false}));
    pool.rotation.x = -Math.PI/2;
    pool.position.set(dir*1.25, 0.03, 0);
    g.add(pool);

    g.position.set(x, 0, z); scene.add(g);
    lamps.push({head, light, glow, pool, on:!!on});
  }
  lampPost(-5.6, -2, false);
  lampPost(5.6, -2, true);
  lampPost(-5.6, -14, true);
  lampPost(5.6, -14, true);
  lampPost(-5.6, -26, true);
  lampPost(5.6, -26, true);
  lampPost(-5.6, -38, true);
  lampPost(5.6, -38, true);

  // ---------- parked cars ----------
  function car(x, z, color){
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75,0.75,3.9), new THREE.MeshStandardMaterial({color, roughness:0.45, metalness:0.55}));
    body.position.y = 0.72; body.castShadow = true; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55,0.6,2.0), new THREE.MeshStandardMaterial({color:0x0e1526, roughness:0.25, metalness:0.6}));
    cabin.position.set(0,1.35,-0.15); g.add(cabin);
    const wheelMat = new THREE.MeshStandardMaterial({color:0x080c14, roughness:0.9});
    [[-0.85,1.25],[0.85,1.25],[-0.85,-1.25],[0.85,-1.25]].forEach(([wx,wz])=>{
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.22,14), wheelMat);
      wh.rotation.z = Math.PI/2; wh.position.set(wx,0.34,wz); g.add(wh);
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35,0.14,0.05), new THREE.MeshStandardMaterial({color:0x661111, emissive:0xff2d2d, emissiveIntensity:0.8}));
    tail.position.set(0.5,0.85,1.96); g.add(tail);
    const tail2 = tail.clone(); tail2.position.x = -0.5; g.add(tail2);
    g.position.set(x,0,z);
    scene.add(g);
  }
  car(4.1, -24.0, 0x4a3b3b);
  car(-4.1, -34.0, 0x2f3f4f);

  // ---------- pothole + patch ----------
  const holeMat = new THREE.MeshStandardMaterial({color:0x04060b, roughness:1, transparent:true, opacity:1});
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), holeMat);
  hole.rotation.x = -Math.PI/2; hole.position.set(-2.1, 0.012, -14);
  scene.add(hole);
  const holeRim = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.6, 32), new THREE.MeshStandardMaterial({color:0x0b111e, roughness:1}));
  holeRim.rotation.x = -Math.PI/2; holeRim.position.set(-2.1, 0.011, -14);
  scene.add(holeRim);

  const patchMat = new THREE.MeshStandardMaterial({color:0x5b6a8c, roughness:0.9, transparent:true, opacity:1});
  const patch = new THREE.Mesh(new THREE.CircleGeometry(1.45, 32), patchMat);
  patch.rotation.x = -Math.PI/2; patch.position.set(-2.1, 0.015, -14);
  patch.scale.setScalar(0.001);
  scene.add(patch);

  // ---------- trash ----------
  const trash = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({color:0x2f3a52, roughness:0.95});
  for(let i=0;i<6;i++){
    const s = rnd(0.32,0.55);
    const bag = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 10), bagMat);
    bag.position.set(-3.6 + rnd(-0.7,0.5), s*0.8 + 0.3, -18 + rnd(-1.6,1.6));
    bag.scale.y = 0.85; bag.castShadow = true;
    trash.add(bag);
  }
  scene.add(trash);

  // ---------- report pin ----------
  const pin = new THREE.Group();
  const pinBody = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.95, 18),
    new THREE.MeshStandardMaterial({color:0xEE6210, emissive:0xEE6210, emissiveIntensity:0.6, roughness:0.45}));
  pinBody.rotation.x = Math.PI; pinBody.position.y = 0.48;
  const pinBall = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16),
    new THREE.MeshStandardMaterial({color:0xF57A2E, emissive:0xF57A2E, emissiveIntensity:0.75, roughness:0.4}));
  pinBall.position.y = 1.22;
  pin.add(pinBody); pin.add(pinBall);
  const pinGlow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:0xEE6210, transparent:true, opacity:0.55, blending:THREE.AdditiveBlending, depthWrite:false}));
  pinGlow.scale.set(1.3,1.3,1); pinGlow.position.y = 1.22; pin.add(pinGlow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.72, 40),
    new THREE.MeshBasicMaterial({color:0xEE6210, transparent:true, opacity:0.5, side:THREE.DoubleSide}));
  ring.rotation.x = -Math.PI/2; ring.position.y = 0.02; pin.add(ring);
  pin.position.set(-2.1, 0, -14);
  pin.visible = false;
  scene.add(pin);

  // ---------- stars ----------
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for(let i=0;i<(MOB?140:380);i++){ starPos.push(rnd(-100,100), rnd(20,80), rnd(-160,20)); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos,3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color:0xc2d3ff, size:0.3, transparent:true, opacity:0.7}));
  scene.add(stars);

  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 18), new THREE.MeshBasicMaterial({color:0xfff4dd}));
  moonMesh.position.set(-34, 38, -80); scene.add(moonMesh);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:0xdfe9ff, transparent:true, opacity:0.5, blending:THREE.AdditiveBlending, depthWrite:false}));
  moonGlow.scale.set(16,16,1); moonGlow.position.copy(moonMesh.position); scene.add(moonGlow);

  // ---------- scroll ----------
  const bar = document.getElementById('sBar');
  const panels = Array.from(stageEl.querySelectorAll('.s-panel'));
  const N = panels.length;
  const mirrors = Array.from(stageEl.querySelectorAll('[data-mirror]'));
  let targetP = 0, p = 0, visible = true, running = false, lastW = 0, lastH = 0;

  const clamp01 = v=>Math.min(1,Math.max(0,v));
  const smooth = (a,b,x)=>{ const t = clamp01((x-a)/(b-a)); return t*t*(3-2*t); };

  function setPFromScroll(){
    const r = storyEl.getBoundingClientRect();
    const range = Math.max(1, r.height - stageEl.clientHeight);
    targetP = clamp01(-r.top / range);
  }

  function updateOverlay(pp){
    const seg = 1/N;
    panels.forEach((el,i)=>{
      const c = (i+0.5)*seg;
      const start = i*seg, end = (i+1)*seg;
      const fin = (i===0) ? 1 : smooth(start+seg*0.06, start+seg*0.20, pp);
      const fout = (i===N-1) ? 1 : 1-smooth(end-seg*0.20, end-seg*0.06, pp);
      const o = Math.min(fin, fout);
      el.style.opacity = o.toFixed(3);
      el.style.transform = 'translateY(' + ((c-pp)*70).toFixed(1) + 'px)';
      el.style.pointerEvents = o > 0.55 ? 'auto' : 'none';
    });
    bar.style.width = (pp*100).toFixed(2) + '%';
  }

  function applyBeats(pp, t){
    const drop = smooth(0.20, 0.32, pp);
    pin.visible = drop > 0.001;
    if(pin.visible){
      const bounce = Math.sin(drop*Math.PI)*0.3;
      pin.position.y = (1-drop)*8 + bounce;
      pin.rotation.y = pp*2.0;
      ring.scale.setScalar(1 + Math.sin(t/600)*0.08);
      ring.material.opacity = 0.28 + 0.22*Math.sin(t/600);
      pinGlow.material.opacity = 0.35 + 0.2*Math.sin(t/600);
    }
    const on = smooth(0.40, 0.55, pp);
    lamps.forEach(l=>{
      if(l.on){ l.light.intensity = 2.4; l.head.material.emissiveIntensity = 1.8; l.glow.material.opacity = 0.85; l.pool.material.opacity = 0.5; return; }
      l.light.intensity = 2.6*on;
      l.head.material.emissiveIntensity = 2.0*on;
      l.head.material.emissive.setHex(on > 0.02 ? 0xffc98a : 0x000000);
      l.glow.material.opacity = 0.9*on;
      l.pool.material.opacity = 0.55*on;
    });
    const fix = smooth(0.62, 0.74, pp);
    patch.scale.setScalar(0.001 + fix);
    holeMat.opacity = 1 - fix*0.92;
    holeRim.material.color.setHex(fix > 0.5 ? 0x4b587a : 0x0b111e);
    const clean = smooth(0.76, 0.88, pp);
    trash.children.forEach(b=>{
      if(b.userData.y0 === undefined) b.userData.y0 = b.position.y;
      b.position.y = b.userData.y0 - clean*1.5;
      b.scale.setScalar(Math.max(0.001, 1-clean));
    });
  }

  function camAt(pp){
    const z = 9 - pp*13;
    const lift = smooth(0.80, 1.0, pp);
    const portrait = camera.aspect < 0.8;
    const y = 4.2 + Math.sin(pp*Math.PI)*0.5 + lift*6.2 + (portrait ? 0.6 : 0);
    camera.position.set(Math.sin(pp*2.4)*0.5, y, z);
    camera.lookAt(Math.sin(pp*1.6)*0.3, 1.2 + lift*0.6, z - 17);
  }

  function resize(){
    const w = stageEl.clientWidth || innerWidth, h = stageEl.clientHeight || innerHeight;
    if(w === lastW && h === lastH) return;
    lastW = w; lastH = h;
    camera.aspect = w/h;
    camera.fov = camera.aspect < 0.8 ? 62 : 48;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);

  function mirror(){
    mirrors.forEach(el=>{ const s = document.getElementById(el.getAttribute('data-mirror')); if(s) el.textContent = s.textContent; });
  }
  ['stTotal','stOpen','stDone'].forEach(id=>{
    const s = document.getElementById(id);
    if(s && window.MutationObserver) new MutationObserver(mirror).observe(s, {childList:true, characterData:true, subtree:true});
  });
  mirror();

  // open-form buttons inside the story
  Array.from(stageEl.querySelectorAll('[data-open-form]')).forEach(b=>{
    b.addEventListener('click', ()=>{ const d = document.getElementById('form'); if(d && d.showModal) d.showModal(); });
  });

  function giveUp(){
    running = false;
    document.documentElement.classList.remove('try3d');
  }
  canvas.addEventListener('webglcontextlost', e=>{ e.preventDefault(); giveUp(); });

  // frame-time guard: lower resolution once, then fall back to the static hero
  let frames = 0, acc = 0, lastT = 0, lowered = false;
  const FORCE = /[?&]force3d/.test(location.search);
  function guard(t){
    if(FORCE) return;
    if(document.hidden){ lastT = 0; return; }
    if(lastT){
      const dt = t - lastT;
      if(dt < 250){ acc += dt; frames++; }
      if(frames >= 45){
        const avg = acc/frames; frames = 0; acc = 0;
        if(avg > 48){
          if(!lowered){ lowered = true; dprCap = 1; renderer.setPixelRatio(1); lastW = 0; resize(); }
          else if(avg > 80 && MOB){ giveUp(); }
        }
      }
    }
    lastT = t;
  }

  function loop(t){
    if(!running) return;
    p += (targetP - p) * 0.12;
    if(Math.abs(targetP-p) < 0.0002) p = targetP;
    camAt(p); applyBeats(p, t||0); updateOverlay(p);
    stars.rotation.y = p*0.12;
    renderer.render(scene, camera);
    guard(t||0);
    requestAnimationFrame(loop);
  }
  function start(){ if(!running && visible){ running = true; lastT = 0; requestAnimationFrame(loop); } }

  window.addEventListener('scroll', ()=>{ setPFromScroll(); start(); }, {passive:true});
  if('IntersectionObserver' in window){
    new IntersectionObserver(es=>{
      visible = es[0].isIntersecting;
      if(visible) start(); else running = false;
    }, {threshold:0}).observe(storyEl);
  }
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) start(); });

  const qp = new URLSearchParams(location.search);
  resize(); setPFromScroll(); p = targetP; camAt(p); applyBeats(p, 0); updateOverlay(p);
  if(qp.has('p')){
    const pv = clamp01(parseFloat(qp.get('p'))||0);
    const range = storyEl.offsetHeight - stageEl.clientHeight;
    window.scrollTo(0, storyEl.offsetTop + pv*range);
    setPFromScroll(); p = targetP;
  }
  start();
  window.__heroOK = true;
  } catch(err){ document.documentElement.classList.remove('try3d'); if(window.console) console.warn('3D hero off', err); }
})();
