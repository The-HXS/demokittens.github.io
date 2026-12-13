// Prueba de humo de index.html en Chromium sin cabeza, con three.js SIMULADO y un WebXR FALSO.
// Ejercita el código propio de la página (arranque, revisión, vista previa, sesiones, cierre) y, desde la
// 0.3.0, el tablero: moverse con dos controles, figuras, paneles, cables, teclado y guardado.
// NO prueba el dibujo real, ni three.js de verdad, ni un visor.
// Uso: node pagina.test.cjs /ruta/a/index.html /carpeta/de/salida
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [archivoHtml, salida] = process.argv.slice(2);
const html = fs.readFileSync(archivoHtml, 'utf8');
const threeSim = fs.readFileSync(path.join(__dirname, 'three-simulado.js'), 'utf8');
const rgbeSim = fs.readFileSync(path.join(__dirname, 'rgbe-simulado.js'), 'utf8');
const PAGINA = 'https://gravimind.test/';
const CORS = { 'access-control-allow-origin': '*' };

// WebXR falso: una cabeza en (0.3, 1.62, 0.2) mirando con giro 0.8 rad; puede empezar a girar.
// Sus espacios de referencia se pueden desplazar con las reglas de WebXR: el espacio nuevo pone su
// origen en (posición, orientación) medidas en el espacio del que sale, y la pose de la cabeza se
// entrega en el espacio que se pida. También trae un control con palanca, que la prueba mueve, y dos
// controles completos (F.mandos): palanca, botones, rayo para apuntar y vibración. El visor se puede
// «recentrar» (F.recentrarVisor): el origen del espacio base salta a donde está la cabeza y avisa con «reset».
const XR_FALSO = `(() => {
  const F = (window.__xrFalso = { sesiones: [], sesion: null, girar: false, sinPiso: false, rechazar: null, mensaje: 'rechazada', fallarAlSegundoEspacio: false, ofertas: [],
    fallarGiro: false, desplazamientos: 0, tasa: undefined, transformNativo: typeof XRRigidTransform === 'function',
    pulsos: [], tecladoSistema: false, ultimoEspacio: null, fallarPoses: 0 });
  if (!F.transformNativo) {                                // por si este Chromium no trae la clase: una mínima con las mismas reglas
    window.XRRigidTransform = class {
      constructor(p = {}, o = {}) {
        const pos = { x: p.x ?? 0, y: p.y ?? 0, z: p.z ?? 0, w: p.w ?? 1 }, ori = { x: o.x ?? 0, y: o.y ?? 0, z: o.z ?? 0, w: o.w ?? 1 };
        if (pos.w !== 1 || ![pos.x, pos.y, pos.z, ori.x, ori.y, ori.z, ori.w].every(Number.isFinite)) throw new TypeError('XRRigidTransform: valores inválidos');
        const n = Math.hypot(ori.x, ori.y, ori.z, ori.w);
        if (n === 0) throw new DOMException('orientación nula', 'InvalidStateError');
        this.position = pos; this.orientation = { x: ori.x / n, y: ori.y / n, z: ori.z / n, w: ori.w / n };
      }
    };
  }
  const mult = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
  const conj = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
  const rotar = (q, v) => { const r = mult(mult(q, { x: v.x, y: v.y, z: v.z, w: 0 }), conj(q)); return { x: r.x, y: r.y, z: r.z }; };
  // Un espacio de referencia: su origen está en (t, q), medido en el espacio nativo del visor.
  const crearEspacio = (s, tipo, t, q, oyentes = {}) => ({
    tipo, __sesion: s, __t: t, __q: q, __oyentes: oyentes,
    addEventListener(ev, fn) { (oyentes[ev] ??= []).push(fn); },
    removeEventListener(ev, fn) { oyentes[ev] = (oyentes[ev] ?? []).filter((f) => f !== fn); },
    getOffsetReferenceSpace(tr) {
      if (F.fallarGiro) throw new DOMException('no se pudo desplazar el espacio', 'InvalidStateError');
      if (!(tr instanceof XRRigidTransform)) throw new TypeError('getOffsetReferenceSpace: se esperaba un XRRigidTransform');
      F.desplazamientos++;
      const d = rotar(q, tr.position);                     // origen nuevo = origen actual seguido del desplazamiento
      return crearEspacio(s, tipo, { x: t.x + d.x, y: t.y + d.y, z: t.z + d.z }, mult(q, tr.orientation));
    },
  });
  const crearSesion = (modo, init) => {
    const oyentes = {};
    let giro = 0.8, ultimo = performance.now(), pedidos = 0;
    const s = {
      modo, init, terminada: false, environmentBlendMode: modo === 'immersive-ar' ? 'alpha-blend' : 'opaque', frameRate: F.tasa, inputSources: [],
      isSystemKeyboardSupported: F.tecladoSistema, __bases: [], __giro: () => giro,
      addEventListener(tipo, fn) { (oyentes[tipo] ??= []).push(fn); },
      removeEventListener() {},
      async requestReferenceSpace(tipo) {
        pedidos++;
        if (F.sinPiso && tipo === 'local-floor') throw new DOMException('sin piso', 'NotSupportedError');
        if (F.fallarAlSegundoEspacio && pedidos >= 2) throw new DOMException('espacio caído', 'InvalidStateError');
        const base = crearEspacio(s, tipo, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 });
        s.__bases.push(base);
        return base;
      },
      async end() { if (s.terminada) throw new DOMException('ya terminó', 'InvalidStateError'); s.terminada = true; (oyentes.end ?? []).forEach((fn) => fn({ type: 'end' })); },
      __emitir(tipo, extra = {}) { (oyentes[tipo] ?? []).forEach((fn) => fn({ type: tipo, ...extra })); },
      // La pose del rayo de un control, en el espacio que se pida. El control vive en el espacio nativo, como la cabeza.
      __poseDe(rayo, esp) {
        const m = rayo.__mando;
        if (F.fallarPoses > 0) { F.fallarPoses--; throw new DOMException('pose caída', 'InvalidStateError'); }
        if (m.__perdido) return null;
        const inv = conj(esp.__q), p = rotar(inv, { x: m.__p.x - esp.__t.x, y: m.__p.y - esp.__t.y, z: m.__p.z - esp.__t.z });
        return { transform: { position: { x: p.x, y: p.y, z: p.z, w: 1 }, orientation: mult(inv, m.__q) } };
      },
      __pose(esp) {
        F.ultimoEspacio = esp;
        const ahora = performance.now();
        if (F.girar) giro += ((ahora - ultimo) / 1000) * 1.2;
        ultimo = ahora;
        const inv = conj(esp.__q), p = rotar(inv, { x: 0.3 - esp.__t.x, y: 1.62 - esp.__t.y, z: 0.2 - esp.__t.z });
        return { transform: { position: { x: p.x, y: p.y, z: p.z, w: 1 }, orientation: mult(inv, { x: 0, y: Math.sin(giro / 2), z: 0, w: Math.cos(giro / 2) }) } };
      },
    };
    F.sesiones.push(s); F.sesion = s;
    return s;
  };
  // La palanca del control derecho: x de −1 (izquierda) a +1 (derecha), y de −1 (adelante) a +1 (atrás); null quita el control.
  F.palanca = (x, y = 0) => { F.sesion.inputSources = x === null ? [] : [{ handedness: 'right', gamepad: { axes: [0, 0, x, y], buttons: [] } }]; };
  // Dos controles completos. Cada uno conserva su identidad de un cuadro a otro, como en un visor.
  const haciaQ = (d) => {                                  // el cuaternión que lleva −Z a la dirección d (unitaria)
    const w = 1 - d.z;
    if (w < 1e-9) return { x: 0, y: 1, z: 0, w: 0 };
    const n = Math.hypot(d.y, d.x, w);
    return { x: d.y / n, y: -d.x / n, z: 0, w: w / n };
  };
  const crearMando = (mano) => {
    const m = { handedness: mano, targetRaySpace: { __esRayo: true }, __p: { x: mano === 'left' ? 0.1 : 0.5, y: 1.3, z: 0.2 }, __q: { x: 0, y: 0, z: 0, w: 1 }, __perdido: false,
      gamepad: { axes: [0, 0, 0, 0], buttons: Array.from({ length: 6 }, () => ({ pressed: false, value: 0 })),
        hapticActuators: [{ pulse(fuerza, ms) { F.pulsos.push([mano, fuerza, ms]); return Promise.resolve(true); } }] } };
    m.targetRaySpace.__mando = m;
    return m;
  };
  F.mandos = (cuales = ['left', 'right']) => { F.sesion.inputSources = cuales.map(crearMando); };
  F.mando = (mano) => F.sesion.inputSources.find((m) => m.handedness === mano);
  F.eje = (mano, x, y) => { const a = F.mando(mano).gamepad.axes; a[2] = x; a[3] = y; };
  F.boton = (mano, i, apretado) => { const b = F.mando(mano).gamepad.buttons[i]; b.pressed = apretado; b.value = apretado ? 1 : 0; };
  // Apunta un control. «desde» y «a» son puntos en las coordenadas de la escena, o sea, del espacio de referencia en uso.
  F.apuntar = (mano, desde, a) => {
    const esp = F.ultimoEspacio, m = F.mando(mano);
    const d = { x: a[0] - desde[0], y: a[1] - desde[1], z: a[2] - desde[2] }, n = Math.hypot(d.x, d.y, d.z);
    const p = rotar(esp.__q, { x: desde[0], y: desde[1], z: desde[2] });
    m.__p = { x: esp.__t.x + p.x, y: esp.__t.y + p.y, z: esp.__t.z + p.z };
    m.__q = mult(esp.__q, haciaQ({ x: d.x / n, y: d.y / n, z: d.z / n }));
  };
  F.select = (mano) => F.sesion.__emitir('select', { inputSource: F.mando(mano) });
  // El visor se recentra: el origen del espacio base queda bajo la cabeza, mirando hacia donde mira ella, y avisa.
  F.recentrarVisor = () => {
    const g = F.sesion.__giro();
    for (const base of F.sesion.__bases) {
      Object.assign(base.__t, { x: 0.3, y: 0, z: 0.2 });
      Object.assign(base.__q, { x: 0, y: Math.sin(g / 2), z: 0, w: Math.cos(g / 2) });
      (base.__oyentes.reset ?? []).forEach((fn) => fn({ type: 'reset' }));
    }
  };
  const xr = {
    async isSessionSupported(modo) { return modo === 'immersive-vr' || modo === 'immersive-ar'; },
    async requestSession(modo, init) { if (F.rechazar) throw new DOMException(F.mensaje, F.rechazar); return crearSesion(modo, init); },
    offerSession(modo, init) { return new Promise((resolver) => { F.ofertas.push({ modo, init, resolver }); }); },
    addEventListener() {},
  };
  F.aceptarOferta = () => { const o = F.ofertas[F.ofertas.length - 1]; o.resolver(crearSesion(o.modo, o.init)); };
  Object.defineProperty(navigator, 'xr', { value: xr, configurable: true });
})();`;

let fallas = 0, hechas = 0, evRefConPlano = null;
function comprobar(nombre, condicion, detalle = '') {
  hechas++;
  if (condicion) console.log(`  ok  ${nombre}`);
  else { fallas++; console.log(`FALLA ${nombre}${detalle ? `\n      ${detalle}` : ''}`); }
}
const cerca = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrir(browser, { hdr = 'ok', three = 'ok', xrFalso = true, query = '', viewport = { width: 1280, height: 800 }, antes = '' } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const peticiones = [];
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    peticiones.push(url);
    if (url.split('?')[0] === PAGINA) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    if (url === 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js') {
      return three === 'ok' ? route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: threeSim }) : route.abort();
    }
    if (url === 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/RGBELoader.js') {
      return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: rgbeSim });
    }
    if (url.endsWith('.hdr')) {
      if (hdr === 'ok') return route.fulfill({ status: 200, contentType: 'application/octet-stream', headers: CORS, body: Buffer.from('#?RADIANCE simulado') });
      if (hdr === 'ok1k') return route.fulfill({ status: 200, contentType: 'application/octet-stream', headers: CORS, body: Buffer.from('#?RADIANCE simulado ANCHO=1024') });
      if (hdr === '404') return route.fulfill({ status: 404, headers: CORS, body: 'no está' });
      if (hdr === 'roto') return route.fulfill({ status: 200, contentType: 'text/html', headers: CORS, body: Buffer.from('ROTO! <html>no soy un hdr</html>') });
      return route.abort();
    }
    return route.abort();
  });
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  if (xrFalso) await page.addInitScript(XR_FALSO);
  if (antes) await page.addInitScript(antes);              // algo que deba estar puesto antes de que la página arranque
  await page.goto(PAGINA + query);
  await page.waitForFunction(() => window.gravimind || ['c-three', 'c-webgl'].some((id) => document.getElementById(id).dataset.estado === 'falla'), null, { timeout: 15000 });
  await espera(150);
  return { context, page, errores, peticiones };
}
const lista = (page) => page.$$eval('.lista li', (lis) => Object.fromEntries(lis.map((li) => [li.id, [li.dataset.estado, li.querySelector('.detalle').textContent]])));
const registro = (page) => page.$$eval('#registro li', (lis) => lis.map((li) => `${li.className}| ${li.textContent}`));
const erroresDeRegistro = async (page) => (await registro(page)).filter((l) => l.startsWith('error'));

async function escenarioPrincipal(browser) {
  console.log('\nA. Entorno HDR disponible, visor falso');
  const { context, page, errores, peticiones } = await abrir(browser);
  const l = await lista(page);
  comprobar('revisión: todo en Sí', Object.values(l).every(([e]) => e === 'ok'), JSON.stringify(l));
  comprobar('revisión: versión y nombre del entorno', l['c-three'][1] === 'versión r170' && l['c-hdr'][1] === 'venice_sunset_1k · 128 × 64 · de cdn.jsdelivr.net', JSON.stringify([l['c-three'], l['c-hdr']]));
  comprobar('pidió el .hdr solo al primer servidor', peticiones.filter((u) => u.endsWith('.hdr')).length === 1 && peticiones.some((u) => u === 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/equirectangular/venice_sunset_1k.hdr'), peticiones.filter((u) => u.endsWith('.hdr')).join(' '));
  comprobar('botones habilitados y aviso de carga oculto', await page.evaluate(() => !document.getElementById('b-vr').disabled && !document.getElementById('b-ar').disabled && getComputedStyle(document.getElementById('aviso-lienzo')).display === 'none'));
  comprobar('sin errores en el registro ni excepciones', (await erroresDeRegistro(page)).length === 0 && errores.length === 0, JSON.stringify([await registro(page), errores]));
  const ofertas = () => page.evaluate(() => window.__xrFalso.ofertas.map((o) => [o.modo, JSON.stringify(o.init)]));
  const o0 = await ofertas();
  comprobar('al quedar lista, la página ofrece la sesión de VR al navegador (el botón de la barra de direcciones), con las mismas opciones', o0.length === 1 && o0[0][0] === 'immersive-vr' && o0[0][1] === JSON.stringify({ optionalFeatures: ['local-floor', 'layers'] }) && l['c-vr'][1].includes('barra de direcciones'), JSON.stringify([o0, l['c-vr']]));
  comprobar('abierta con su propia dirección, la revisión lo marca en Sí', l['c-propia'][0] === 'ok' && (await page.textContent('#estado-botones')).includes('botón Meta'), JSON.stringify(l['c-propia']));
  comprobar('el registro dice que pintó el plano negro, cuánto cubre y cómo quitarlo', (await registro(page)).some((r) => r.startsWith('info') && r.includes('Plano negro pintado en el entorno: cubre 11 % de todo, centrado a 65° de altura') && r.includes('?plano=0')), (await registro(page)).join(' | '));

  // El plano negro, visto en los datos del entorno: alto, del lado contrario a lo brillante (+X), y nada más.
  const plano = await page.evaluate(() => {
    const t = window.__three.escena.background.image, d = t.data, W = t.width, H = t.height;
    const leer = (az, el) => { const x = Math.floor((az / 360 + 0.5) * W) % W, y = Math.min(H - 1, Math.floor((0.5 - el / 180) * H)); return [0, 1, 2, 3].map((c) => d[(y * W + x) * 4 + c]); };
    let pintados = 0, angulo = 0;
    const negro = leer(180, 65)[0];
    const lineal = (v) => { const e = (v >> 10) & 31, m = v & 1023; return e === 0 ? Math.pow(2, -14) * (m / 1024) : Math.pow(2, e - 15) * (1 + m / 1024); };
    const fondoLimpio = (az, el) => (el < 0 ? 0.05 : 0.4 + 30 * Math.pow(Math.max(0, Math.cos(el) * Math.cos(az)), 8));   // el entorno simulado, antes del plano
    const oscuro = lineal(negro);
    for (let y = 0; y < H; y++) {
      const el = (0.5 - (y + 0.5) / H) * Math.PI, w = Math.cos(el) * (Math.PI / H) * (2 * Math.PI / W);
      for (let x = 0; x < W; x++) {
        const az = ((x + 0.5) / W - 0.5) * 2 * Math.PI, antes = fondoLimpio(az, el), v = lineal(d[(y * W + x) * 4]);
        const tapa = Math.min(1, Math.max(0, (antes - v) / (antes - oscuro)));      // cuánto del píxel tapó el plano
        if (tapa > 0.02) { pintados++; angulo += w * tapa; }
      }
    }
    const s = window.gravimind.estado();
    return { centro: leer(180, 65), abajo: leer(180, 20), contrario: leer(0, 65), sol: leer(0, 5), piso: leer(180, -30), fraccion: angulo / (4 * Math.PI), pintados, evRef: s.evRef, mismo: window.__three.escena.background === window.__three.escena.environment };
  });
  const medio = (v) => { const e = (v >> 10) & 31, m = v & 1023; return e === 0 ? Math.pow(2, -14) * (m / 1024) : Math.pow(2, e - 15) * (1 + m / 1024); };
  const mediaEsperada = 0.18 / Math.pow(2, plano.evRef);
  comprobar('el plano quedó pintado en la imagen del entorno: seis pasos abajo de la media, con su alfa intacto', plano.centro[0] === plano.centro[1] && plano.centro[1] === plano.centro[2] && cerca(medio(plano.centro[0]), mediaEsperada / 64, mediaEsperada / 64 * 0.01) && cerca(medio(plano.centro[3]), 1, 1e-6), JSON.stringify([plano.centro.map(medio), mediaEsperada / 64]));
  comprobar('…cubre cerca de 11 % de todo y deja en paz lo demás (lo brillante, el piso, el lado contrario)', Math.abs(plano.fraccion - 0.11) < 0.012 && cerca(medio(plano.abajo[0]), 0.4, 0.02) && medio(plano.contrario[0]) > 0.39 && medio(plano.sol[0]) > 20 && cerca(medio(plano.piso[0]), 0.05, 0.001), JSON.stringify({ fraccion: plano.fraccion, abajo: medio(plano.abajo[0]), contrario: medio(plano.contrario[0]), sol: medio(plano.sol[0]), piso: medio(plano.piso[0]) }));
  comprobar('…y es la misma imagen para el fondo y para la luz: los reflejos también lo ven', plano.mismo);
  evRefConPlano = plano.evRef;

  const escena = await page.evaluate(() => {
    const T = window.__three, e = T.escena, [ancla, marca] = e.children, [tarjeta, cromo, gris, letrero, cerca, lejos, muyLejos] = ancla.children;
    const camara = e.children[2], vineta = camara.children[0];
    const cara = (m) => {
      const mat = m.material, sh = mat.type === 'ShaderMaterial', tex = sh ? mat.uniforms.map.value : mat.map;
      return { tipo: mat.type, giro: m.rotation.y, tono: mat.toneMapped, lado: mat.side, color: sh ? mat.uniforms.uGanancia.value : mat.color.r, transparente: sh ? mat.transparent : false,
        tam: sh ? [mat.uniforms.uTam.value.x, mat.uniforms.uTam.value.y].join() : '', lienzo: [tex.image.width, tex.image.height], cs: tex.colorSpace, aniso: tex.anisotropy };
    };
    const lado = (g) => ({ mundo: Array.from(g.matrixWorld.elements).slice(12, 15), normal: Array.from(g.matrixWorld.elements).slice(8, 11), caras: g.children.map(cara), misma: g.children[0].material.uniforms.map.value === g.children[1].material.uniforms.map.value, medidas: g.children[0].geometry.args });
    const st = window.gravimind.estado();
    return {
      hijos: [e.children.length, ancla.children.length],
      fondo: { mismo: e.background === e.environment, mapping: e.background.mapping, cs: e.background.colorSpace, flipY: e.background.flipY, min: e.background.minFilter, mag: e.background.magFilter, nu: e.background.needsUpdate },
      r: { tono: T.renderer.toneMapping, xr: T.renderer.xr.enabled, fov: T.renderer.xr.foveation, tam: T.renderer.tamano, renders: T.renders },
      tarjeta: tarjeta.children.map(cara), distintas: tarjeta.children[0].material.uniforms.map.value !== tarjeta.children[1].material.uniforms.map.value,
      lados: [lado(cerca), lado(lejos), lado(muyLejos)], fondosBorrosos: T.fondosBorrosos.slice(), sombreadores: T.sombreadores.length,
      letrero: letrero.children.map(cara), mismaHud: letrero.children[0].material.map === letrero.children[1].material.map, letreroY: letrero.position.y,
      esferas: [cromo.material.metalness, cromo.material.roughness, gris.material.metalness, gris.material.roughness, cromo.position.x, gris.position.x],
      ancla: [ancla.position.x, ancla.position.y, ancla.position.z, ancla.rotation.y],
      marca: { visible: marca.visible, tono: marca.material.toneMapped, pos: [marca.position.x, marca.position.y, marca.position.z] },
      st, exposicion: T.renderer.toneMappingExposure,
      vineta: { esCamara: camara === T.camara, hijos: camara.children.length, tipo: vineta.material.type, visible: vineta.visible, opacidad: vineta.material.opacity, transparente: vineta.material.transparent,
        fondo: [vineta.material.depthTest, vineta.material.depthWrite], tono: vineta.material.toneMapped, color: vineta.material.color.r, orden: vineta.renderOrder, descarte: vineta.frustumCulled,
        z: vineta.position.z, lado: vineta.geometry.args[0], mapa: [vineta.material.alphaMap.image.width, vineta.material.alphaMap.colorSpace] },
    };
  });
  comprobar('escena: ancla, aro, cámara, 2 rayos y la rejilla de piso; ancla: las 7 cosas de siempre, la punta del cable, 2 paneles, 8 figuras y el letrero de controles', escena.hijos[0] === 6 && escena.hijos[1] === 19, JSON.stringify(escena.hijos));
  const vn = escena.vineta;
  comprobar('viñeta: cuelga de la cámara, apagada mientras no se gira, negra, encima de todo y sin tocar la profundidad', vn.esCamara && vn.hijos === 1 && vn.tipo === 'MeshBasicMaterial' && vn.visible === false && vn.opacidad === 0 && vn.transparente && vn.fondo.join() === 'false,false' && vn.tono === false && vn.color === 0 && vn.orden === 999 && vn.descarte === false, JSON.stringify(vn));
  comprobar('viñeta: a 10 m de la cara, cubre 75° hacia cada lado, con un mapa de opacidad sin espacio de color', vn.z === -10 && cerca(vn.lado, 2 * 10 * Math.tan((75 * Math.PI) / 180), 1e-9) && vn.mapa[0] === 512 && vn.mapa[1] === '', JSON.stringify(vn));
  comprobar('fondo y luz salen de la misma textura HDR lineal', escena.fondo.mismo && escena.fondo.mapping === 303 && escena.fondo.cs === 'srgb-linear' && escena.fondo.flipY && escena.fondo.min === 1006 && escena.fondo.mag === 1006 && escena.fondo.nu, JSON.stringify(escena.fondo));
  comprobar('renderer: tono neutral, XR encendido, sin foveación, con tamaño', escena.r.tono === 7 && escena.r.xr && escena.r.fov === 0 && escena.r.tam && escena.r.tam[2] === false && escena.r.renders > 3, JSON.stringify(escena.r));
  const ganancia = 0.75 / Math.pow(2, escena.st.evRef);
  comprobar('tarjeta: dos caras opuestas, con exposición y ganancia calibrada', escena.tarjeta.length === 2 && escena.tarjeta[0].giro === 0 && cerca(escena.tarjeta[1].giro, Math.PI) && escena.tarjeta.every((c) => c.tono && c.lado === 0 && cerca(c.color, ganancia, 1e-6) && c.lienzo[0] === 2048 && c.lienzo[1] === 1280 && c.cs === 'srgb' && c.aniso === 16) && escena.distintas, JSON.stringify([escena.tarjeta, ganancia]));
  comprobar('tarjeta: usa el sombreador de desenfoque, con mezcla y el tamaño de su textura', escena.tarjeta.every((c) => c.tipo === 'ShaderMaterial' && c.transparente && c.tam === '2048,1280') && escena.sombreadores === 8, JSON.stringify([escena.tarjeta.map((c) => [c.tipo, c.tam]), escena.sombreadores]));
  const rad = Math.PI / 180, ojo = [0, 1.5, 0];
  const donde = (d, az, el) => [d * Math.cos(el * rad) * Math.sin(az * rad), 1.5 + d * Math.sin(el * rad), -d * Math.cos(el * rad) * Math.cos(az * rad)];
  const [ladoCerca, ladoLejos, ladoMuyLejos] = escena.lados;
  const viendote = (l) => { const v = ojo.map((c, i) => c - l.mundo[i]), n = Math.hypot(...v); return (v[0] * l.normal[0] + v[2] * l.normal[2]) / Math.hypot(v[0], v[2]); };
  comprobar('tarjeta de CERCA: a 0.9 m, a la izquierda y abajo, viéndote', ladoCerca.mundo.every((v, i) => cerca(v, donde(0.9, -31.5, -6)[i], 1e-9)) && viendote(ladoCerca) > 0.999999 && ladoCerca.medidas.join() === '0.28,0.175', JSON.stringify(ladoCerca.mundo));
  comprobar('tarjeta de LEJOS: a 9 m, a la derecha y arriba, viéndote', ladoLejos.mundo.every((v, i) => cerca(v, donde(9, 31.5, 5)[i], 1e-9)) && viendote(ladoLejos) > 0.999999 && ladoLejos.medidas.join() === '2.8,1.75', JSON.stringify(ladoLejos.mundo));
  comprobar('tarjeta de MUY LEJOS: a 25 m, más a la derecha, viéndote, del mismo tamaño a la vista que las otras', ladoMuyLejos.mundo.every((v, i) => cerca(v, donde(25, 51, 5)[i], 1e-9)) && viendote(ladoMuyLejos) > 0.999999 && ladoMuyLejos.medidas.join() === '7.8,4.875' && cerca(7.8 / 25, 2.8 / 9, 0.002), JSON.stringify(ladoMuyLejos.mundo));
  comprobar('las laterales llevan la misma imagen por los dos lados, de 1024 × 640, con el mismo sombreador', escena.lados.every((l) => l.misma && l.caras.every((c) => c.tipo === 'ShaderMaterial' && c.tam === '1024,640' && cerca(c.color, ganancia, 1e-6))), JSON.stringify(escena.lados.map((l) => l.caras.map((c) => c.tam))));
  comprobar('revisión del enfoque en Sí, y el fondo borroso quedó preparado desde el arranque', l['c-foco'][0] === 'ok' && escena.fondosBorrosos[1] === 0.3, JSON.stringify([l['c-foco'], escena.fondosBorrosos]));
  comprobar('letrero: dos caras con la misma textura, fuera de la exposición y del desenfoque', escena.letrero.length === 2 && escena.letrero.every((c) => c.tipo === 'MeshBasicMaterial' && !c.tono && c.color === 1 && c.lienzo[0] === 1024 && c.lienzo[1] === 192) && escena.mismaHud && cerca(escena.letreroY, -0.66), JSON.stringify(escena.letrero));
  comprobar('esferas: cromada y mate, una a cada lado', escena.esferas.join() === [1, 0, 0, 1, -0.68, 0.68].join(), escena.esferas.join());
  comprobar('vista previa: ancla a 2 m de frente', cerca(escena.ancla[0], 0) && cerca(escena.ancla[1], 1.55) && cerca(escena.ancla[2], -2) && escena.ancla[3] === 0, escena.ancla.join());
  comprobar('aro: visible, fuera de la exposición, hacia +X (lo brillante del entorno simulado)', escena.marca.visible && !escena.marca.tono && escena.marca.pos[0] > 25, JSON.stringify(escena.marca));
  comprobar('exposición inicial = 2^ev, sin transición', cerca(escena.exposicion, Math.pow(2, escena.st.ev), 1e-9) && cerca(escena.st.ev, escena.st.evMeta, 1e-9), JSON.stringify(escena.st));

  // Vista previa: arrastrar para mirar hacia lo brillante (+X) y luego hacia lo oscuro.
  const caja = await page.locator('#lienzo').boundingBox();
  const cx = caja.x + caja.width / 2, cy = caja.y + caja.height / 2;
  const arrastrar = async (dx, dy) => { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 12 }); await page.mouse.up(); };
  const giroTarjeta = () => page.evaluate(() => window.__three.escena.children[0].children[0].rotation.y);
  // Enfoque: a dónde se mira, con qué pupila y qué margen le toca a cada tarjeta.
  const enfoque = () => page.evaluate(() => {
    const s = window.gravimind.estado(), a = window.__three.escena.children[0].children, u = a[0].children[0].material.uniforms;
    const margen = (g) => g.children[0].material.uniforms.uMargen.value.x;
    return { D: s.dioptrias, meta: s.dioptriasMeta, pupila: s.pupilaMm, delta: s.ev - s.evRef, uD: u.uDioptrias.value, uA: u.uApertura.value, margenes: [margen(a[0]), margen(a[4]), margen(a[5])], fondo: window.__three.escena.backgroundBlurriness };
  });
  const f0 = await enfoque();
  const pupilaEsperada = (delta) => 25 * Math.pow(2, Math.min(1, Math.max(-1, delta / 2)));
  comprobar('de entrada el foco está en la tarjeta de en medio (2 m), sin transición', cerca(f0.D, 0.5, 1e-9) && cerca(f0.meta, 0.5, 1e-9) && f0.uD === f0.D, JSON.stringify(f0));
  comprobar('la pupila sale de la exposición (25 mm × raíz de 2 por paso) y llega al sombreador en metros', cerca(f0.pupila, pupilaEsperada(f0.delta), 0.2) && cerca(f0.uA * 1000, f0.pupila, 1e-9), JSON.stringify([f0.pupila, f0.delta, f0.uA]));
  comprobar('margen: mínimo en la enfocada, mayor en las desenfocadas', f0.margenes[0] < 0.006 && f0.margenes[1] > 0.02 && f0.margenes[2] > f0.margenes[0], f0.margenes.join(' '));
  comprobar('con un entorno de tan poca resolución el fondo no se toca', f0.fondo === 0, String(f0.fondo));
  await arrastrar(110, -21);                                // 31.5° a la izquierda y 6° abajo: la tarjeta de cerca
  await espera(150);
  const enCamino = await enfoque();
  await espera(1600);
  const fCerca = await enfoque();
  comprobar('al mirar la tarjeta de cerca el foco viaja hasta 0.9 m, sin brincar', cerca(1 / fCerca.D, 0.9, 0.02) && enCamino.D > 0.52 && enCamino.D < fCerca.D - 0.05 && cerca(enCamino.meta, 1 / 0.9, 0.03), JSON.stringify([enCamino.D, fCerca.D]));
  comprobar('ahora la de cerca tiene el margen mínimo y la de en medio no', fCerca.margenes[1] < 0.006 && fCerca.margenes[0] > 0.01, fCerca.margenes.join(' '));
  await arrastrar(-110, 21);
  await arrastrar(-110, 17.5);                              // 31.5° a la derecha y 5° arriba: la de lejos
  await espera(1700);
  const fLejos = await enfoque();
  comprobar('al mirar la tarjeta de lejos el foco llega a 9 m', cerca(1 / fLejos.D, 9, 0.4), String(1 / fLejos.D));
  await arrastrar(110, -17.5);
  await arrastrar(-178, 17.5);                              // 51° a la derecha y 5° arriba: la de muy lejos
  await espera(2600);
  const fMuyLejos = await enfoque();
  comprobar('al mirar la tarjeta de muy lejos el foco llega a 25 m', cerca(1 / fMuyLejos.D, 25, 1.5), String(1 / fMuyLejos.D));
  await page.mouse.click(cx, cy);                           // y un toque la voltea a ella
  await espera(900);
  const vueltaMuyLejos = await page.evaluate(() => window.gravimind.estado().volteos.map((v) => Math.round(v / Math.PI)).join());
  await page.mouse.click(cx, cy);
  await espera(900);
  comprobar('…y un toque mirándola la voltea a ella y a ninguna otra', vueltaMuyLejos === '0,0,0,1', vueltaMuyLejos);
  await arrastrar(178, -17.5);
  await arrastrar(0, 200);                                  // hacia el cielo
  await espera(2200);
  const fCielo = await enfoque();
  comprobar('al mirar al cielo el foco se va al infinito y las tres tarjetas se desenfocan', fCielo.D < 0.01 && fCielo.meta === 0 && fCielo.margenes.every((m) => m > 0.0045), JSON.stringify(fCielo));
  await arrastrar(0, -200);
  await espera(1500);
  comprobar('de vuelta al frente, el foco regresa a 2 m', cerca((await enfoque()).D, 0.5, 0.01));

  // Voltear la tarjeta que se mira: con la de cerca al centro, un toque la gira a ella y no a la de en medio.
  const giros = () => page.evaluate(() => { const a = window.__three.escena.children[0].children; return { medio: a[0].rotation.y, cerca: a[4].rotation.y, lejos: a[5].rotation.y, volteos: window.gravimind.estado().volteos }; });
  const g0 = await giros();
  await arrastrar(110, -21);
  await espera(200);
  await page.mouse.click(cx, cy);
  await espera(900);
  const g1 = await giros();
  comprobar('un toque con la tarjeta de cerca al centro la voltea a ella, sobre su propio rumbo, y deja quietas las otras', cerca(g1.cerca - g0.cerca, Math.PI, 1e-6) && g1.medio === 0 && g1.lejos === g0.lejos && g0.cerca !== 0, JSON.stringify([g0, g1]));
  await page.mouse.click(cx, cy);                           // otra media vuelta: queda como estaba
  await espera(900);
  await arrastrar(-110, 21);
  await arrastrar(-110, 17.5);
  await espera(200);
  await page.mouse.click(cx, cy);
  await espera(900);
  const g2 = await giros();
  comprobar('lo mismo con la de lejos; cada tarjeta lleva su propia cuenta', cerca(g2.lejos - g0.lejos, Math.PI, 1e-6) && cerca(g2.cerca - g0.cerca, 2 * Math.PI, 1e-6) && g2.medio === 0 && g2.volteos.map((v) => Math.round(v / Math.PI)).join() === '0,2,1,2', JSON.stringify(g2));
  await page.mouse.click(cx, cy);
  await espera(900);
  await arrastrar(110, -17.5);
  await espera(1500);
  comprobar('y al volver al frente todo sigue en su lugar', cerca((await enfoque()).D, 0.5, 0.01) && (await giroTarjeta()) === 0);
  const tele = await page.evaluate(() => window.gravimind.estado().telemetria);
  comprobar('telemetría: cuadros por segundo, el peor cuadro y los perdidos, renovados cada segundo', /^\d+ cuadros\/s · peor \d+ ms · perdidos \d+$/.test(tele.texto) && tele.cps > 5 && tele.tipico > 0, JSON.stringify(tele));

  await arrastrar(-314, 0);                                 // la cámara gira a la derecha: de −Z a +X
  comprobar('arrastrar no gira la tarjeta', (await giroTarjeta()) === 0);
  await espera(2600);
  const haciaBrillo = await page.evaluate(() => { const s = window.gravimind.estado(); return { delta: s.ev - s.evRef, lum: s.lumVista, exp: window.__three.renderer.toneMappingExposure, ev: s.ev }; });
  comprobar('mirar hacia lo brillante cierra la exposición', haciaBrillo.delta < -1 && cerca(haciaBrillo.exp, Math.pow(2, haciaBrillo.ev), 1e-9), JSON.stringify(haciaBrillo));
  await arrastrar(628, 0);                                  // media vuelta: ahora hacia −X
  await espera(300);
  const aMedias = await page.evaluate(() => { const s = window.gravimind.estado(); return s.ev - s.evRef; });
  await espera(8000);                                       // con el plano negro arriba, de ese lado hay más que abrir
  const haciaOscuro = await page.evaluate(() => { const s = window.gravimind.estado(); return { delta: s.ev - s.evRef, meta: s.evMeta - s.evRef }; });
  comprobar('mirar hacia lo oscuro abre, poco a poco', haciaOscuro.delta > haciaBrillo.delta + 1 && aMedias < haciaOscuro.delta - 0.2 && cerca(haciaOscuro.delta, haciaOscuro.meta, 0.05), JSON.stringify({ haciaBrillo: haciaBrillo.delta, aMedias, haciaOscuro }));
  await arrastrar(0, 200);                                  // cabeceo hacia arriba, con tope
  await page.mouse.click(cx, cy);                           // un toque sí gira la tarjeta
  await espera(900);
  comprobar('un toque gira la tarjeta media vuelta', cerca(await giroTarjeta(), Math.PI, 1e-6), String(await giroTarjeta()));

  // Sesión VR.
  await page.click('#b-vr');
  await page.waitForFunction(() => window.__three.renderer.xr.isPresenting && window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  const enVR = await page.evaluate(() => {
    const T = window.__three, a = T.escena.children[0], s = window.__xrFalso.sesion, m = T.escena.children[1];
    return { modo: s.modo, init: s.init, ancla: [a.position.x, a.position.y, a.position.z, a.rotation.y], botones: [document.getElementById('b-vr').disabled, document.getElementById('b-ar').disabled],
      fondo: T.escena.background !== null, st: window.gravimind.estado().sesion, marca: [m.visible, m.position.x, m.position.y, m.position.z], D: window.gravimind.estado().dioptrias };
  });
  comprobar('pidió immersive-vr con local-floor y layers como opcionales', enVR.modo === 'immersive-vr' && JSON.stringify(enVR.init) === JSON.stringify({ optionalFeatures: ['local-floor', 'layers'] }), JSON.stringify(enVR.init));
  const a0 = 0.8, esperado = [0.3 - 2 * Math.sin(a0), 1.67, 0.2 - 2 * Math.cos(a0), a0];
  comprobar('la tarjeta se colocó a 2 m frente a la cabeza y viéndola', enVR.ancla.every((v, i) => cerca(v, esperado[i], 1e-6)), `${enVR.ancla} vs ${esperado}`);
  comprobar('dentro del visor el foco arranca en la tarjeta que tienes enfrente (2 m)', cerca(enVR.D, 0.5, 0.02), String(enVR.D));
  comprobar('botones apagados durante la sesión; fondo HDR puesto; espacio local-floor', enVR.botones.every(Boolean) && enVR.fondo && enVR.st.espacio === 'local-floor' && enVR.st.mezcla === 'opaque', JSON.stringify([enVR.botones, enVR.st]));
  comprobar('el aro sigue a la cabeza (se mide desde donde estás)', enVR.marca[0] && cerca(enVR.marca[1] - escena.marca.pos[0], 0.3, 1e-6) && cerca(enVR.marca[2] - escena.marca.pos[1], 0.12, 1e-6) && cerca(enVR.marca[3] - escena.marca.pos[2], 0.2, 1e-6), JSON.stringify([enVR.marca, escena.marca.pos]));
  const antes = await giroTarjeta();
  await page.evaluate(() => window.__xrFalso.sesion.__emitir('select'));
  await espera(900);
  comprobar('el gatillo gira la tarjeta media vuelta', cerca((await giroTarjeta()) - antes, Math.PI, 1e-6), String((await giroTarjeta()) - antes));

  // Giro de la vista con la palanca: lo que cambia es el espacio de referencia, no la escena.
  const vista = () => page.evaluate(() => {
    const xr = window.__three.renderer.xr, t = window.__xrFalso.sesion.__pose(xr.getReferenceSpace()).transform, g = window.gravimind.estado(), a = window.__three.escena.children[0];
    return { giro: 2 * Math.atan2(t.orientation.y, t.orientation.w), pos: [t.position.x, t.position.y, t.position.z], vueltas: g.sesion.vueltas, saltos: g.sesion.saltos, vineta: g.vineta, palanca: g.sesion.palanca,
      vinetaVisible: window.__three.camara.children[0].visible, ancla: [a.position.x, a.position.y, a.position.z, a.rotation.y], desplazamientos: window.__xrFalso.desplazamientos, nativo: window.__xrFalso.transformNativo };
  });
  const palanca = (x, y = 0) => page.evaluate(([vx, vy]) => window.__xrFalso.palanca(vx, vy), [x, y]);
  const v0 = await vista();
  console.log(`      XRRigidTransform ${v0.nativo ? 'es el de Chromium' : 'es el de la prueba (este Chromium no lo trae)'}`);
  comprobar('antes de tocar la palanca: sin giros, viñeta apagada, sin control a la vista', v0.vueltas === 0 && v0.vineta === 0 && !v0.vinetaVisible && cerca(v0.giro, 0.8, 1e-9) && v0.palanca.vista === false, JSON.stringify(v0));
  await palanca(0.9);
  await espera(110);
  const v1 = await vista();
  const treinta = Math.PI / 6;
  comprobar('palanca a la derecha: la vista gira 30° a la derecha, un solo salto', v1.vueltas === 1 && v1.desplazamientos === 1 && cerca(v1.giro, 0.8 - treinta, 1e-6) && v1.palanca.vista === true, JSON.stringify(v1));
  comprobar('…la cabeza sigue en su sitio y las tarjetas no se movieron', [0.3, 1.62, 0.2].every((c, i) => cerca(v1.pos[i], c, 1e-6)) && v1.ancla.every((c, i) => cerca(c, esperado[i], 1e-6)), JSON.stringify([v1.pos, v1.ancla]));
  comprobar('…y la viñeta aparece con el salto', v1.vineta > 0.2 && v1.vineta <= 1 && v1.vinetaVisible, String(v1.vineta));
  await palanca(0);                                         // un toque corto: sostenida más de 0.45 s repetiría el giro (eso se prueba en el escenario del tablero)
  await espera(500);
  const v2 = await vista();
  comprobar('un toque da un solo giro, y la viñeta ya se abrió', v2.vueltas === 1 && cerca(v2.giro, 0.8 - treinta, 1e-6) && v2.vineta === 0 && !v2.vinetaVisible, JSON.stringify(v2));
  await palanca(0.1);
  await espera(80);
  await palanca(-0.9);
  await espera(110);
  const v3 = await vista();
  comprobar('soltarla y empujar a la izquierda regresa los 30°', v3.vueltas === 2 && cerca(v3.giro, 0.8, 1e-6) && [0.3, 1.62, 0.2].every((c, i) => cerca(v3.pos[i], c, 1e-6)), JSON.stringify(v3));
  await palanca(-0.5);                                      // a medias no cuenta como soltar ni como empujar
  await espera(80);
  await palanca(-0.9);
  await espera(110);
  comprobar('a medio camino no cuenta: ni rearma ni gira', (await vista()).vueltas === 2);

  // Saltos hacia adelante y hacia atrás, hacia donde mira la cabeza (la falsa mira con giro 0.8 rad).
  const aqui = [0.3, 1.62, 0.2], adelante = [-Math.sin(0.8), 0, -Math.cos(0.8)];
  await palanca(0, 0);
  await espera(80);
  await palanca(0, -0.9);
  await espera(110);
  const s1 = await vista();
  comprobar('palanca hacia adelante: avanzas medio metro hacia donde miras, sin girar ni cambiar de altura', s1.saltos === 1 && s1.vueltas === 2 && cerca(s1.giro, 0.8, 1e-6) && aqui.every((c, i) => cerca(s1.pos[i], c + 0.5 * adelante[i], 1e-6)), JSON.stringify(s1));
  comprobar('…con su viñeta, y sin mover las tarjetas', s1.vineta > 0.2 && s1.ancla.every((c, i) => cerca(c, esperado[i], 1e-6)), JSON.stringify([s1.vineta, s1.ancla]));
  await palanca(0, 0.1);                                    // la suelta pronto: sostenida más de 0.35 s avanzaría de corrido
  await espera(80);
  await palanca(0, 0.9);
  await espera(110);
  const s2 = await vista();
  comprobar('hacia atrás regresas al mismo lugar', s2.saltos === 2 && aqui.every((c, i) => cerca(s2.pos[i], c, 1e-6)), JSON.stringify(s2));
  await palanca(0, 0);
  await espera(80);
  await palanca(0.7, -0.9);                                 // en diagonal, más hacia adelante que hacia el lado
  await espera(110);
  const s3 = await vista();
  await palanca(0, 0);
  await espera(80);
  await palanca(0.9, 0.7);                                  // en diagonal, más hacia el lado que hacia atrás
  await espera(110);
  const s4 = await vista();
  comprobar('en diagonal manda el eje más empujado: o avanzas o giras, nunca las dos cosas', s3.saltos === 3 && s3.vueltas === 2 && s4.saltos === 3 && s4.vueltas === 3, JSON.stringify([s3.saltos, s3.vueltas, s4.saltos, s4.vueltas]));
  await palanca(0, 0);
  await espera(80);
  await palanca(-0.9, 0);                                   // deshacer: girar de regreso…
  await espera(110);
  await palanca(0, 0);
  await espera(80);
  await palanca(0, 0.9);                                    // …y retroceder
  await espera(110);
  const s5 = await vista();
  comprobar('y deshaciendo los movimientos se vuelve al punto de partida', s5.vueltas === 4 && s5.saltos === 4 && cerca(s5.giro, 0.8, 1e-6) && aqui.every((c, i) => cerca(s5.pos[i], c, 1e-6)), JSON.stringify(s5));
  await palanca(null);
  await espera(1500);
  const foco3 = await page.evaluate(() => window.gravimind.estado().dioptrias);
  comprobar('tras girar y volver, el foco sigue en la tarjeta de enfrente', cerca(foco3, 0.5, 0.03), String(foco3));
  await page.evaluate(() => { window.__three.renderer.exposiciones.length = 0; window.__xrFalso.girar = true; });
  await espera(6000);                                       // algo más de una vuelta de cabeza
  const barrido = await page.evaluate(() => { const e = window.__three.renderer.exposiciones; let brinco = 0; for (let i = 1; i < e.length; i++) brinco = Math.max(brinco, Math.abs(Math.log2(e[i] / e[i - 1]))); return { n: e.length, min: Math.min(...e), max: Math.max(...e), brinco, ancla: window.__three.escena.children[0].position.x }; });
  comprobar('al girar la cabeza la exposición se mueve más de 2 pasos, sin brincos', barrido.n > 100 && Math.log2(barrido.max / barrido.min) > 2 && barrido.brinco < 0.25, JSON.stringify(barrido));
  comprobar('la tarjeta no se mueve aunque gires la cabeza', cerca(barrido.ancla, esperado[0], 1e-6));
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  await espera(100);
  const trasVR = await page.evaluate(() => {
    const T = window.__three, a = T.escena.children[0];
    return { resumen: document.getElementById('resumen').textContent, botones: [document.getElementById('b-vr').disabled, document.getElementById('b-ar').disabled], ancla: [a.position.x, a.position.y, a.position.z, a.rotation.y], avisos: T.avisos, presentando: T.renderer.xr.isPresenting };
  });
  console.log(`      resumen: ${trasVR.resumen}`);
  comprobar('resumen de la sesión VR completo', ['VR', 'espacio local-floor', 'mezcla opaque', 'cuadros', 'por segundo', 'cuadros perdidos: ', 'tarjeta colocada frente a ti', 'giros de tarjeta: 1', 'giros de vista: 4', 'saltos: 4', 'recorrido: 2.0 m', 'figuras: 8, paneles: 2, cables: 0', 'exposición entre'].every((t) => trasVR.resumen.includes(t)) && !trasVR.resumen.includes('ninguna palanca') && !trasVR.resumen.includes('que da el visor'), trasVR.resumen);
  comprobar('al salir se quita el espacio de referencia girado: no pasa a la sesión siguiente', await page.evaluate(() => window.__three.renderer.xr.getReferenceSpace() === null));
  comprobar('al terminar la sesión, la oferta se renueva', (await ofertas()).length === 2, String((await ofertas()).length));
  comprobar('al salir: botones de vuelta, tarjeta en su lugar, sin setSize a destiempo', !trasVR.botones[0] && !trasVR.botones[1] && cerca(trasVR.ancla[2], -2) && trasVR.ancla[3] === 0 && trasVR.avisos.length === 0 && !trasVR.presentando, JSON.stringify(trasVR));

  // Passthrough.
  await page.click('#b-ar');
  await page.waitForFunction(() => window.__three.renderer.xr.isPresenting && window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  await page.evaluate(() => { window.__three.renderer.exposiciones.length = 0; });
  await espera(1200);
  const enAR = await page.evaluate(() => { const T = window.__three, s = window.gravimind.estado(), e = T.renderer.exposiciones; return { modo: window.__xrFalso.sesion.modo, fondo: T.escena.background, luz: T.escena.environment !== null, marca: T.escena.children[1].visible, min: Math.min(...e), max: Math.max(...e), ref: Math.pow(2, s.evRef) }; });
  comprobar('passthrough: sin fondo, con luz del entorno, sin aro, exposición fija', enAR.modo === 'immersive-ar' && enAR.fondo === null && enAR.luz && !enAR.marca && cerca(enAR.min, enAR.ref, 1e-9) && cerca(enAR.max, enAR.ref, 1e-9), JSON.stringify(enAR));
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  const trasAR = await page.evaluate(() => ({ resumen: document.getElementById('resumen').textContent, fondo: window.__three.escena.background !== null }));
  console.log(`      resumen: ${trasAR.resumen}`);
  comprobar('resumen de passthrough; el fondo vuelve', trasAR.resumen.startsWith('passthrough') && trasAR.resumen.includes('mezcla alpha-blend') && !trasAR.resumen.includes('exposición entre') && trasAR.fondo, trasAR.resumen);
  comprobar('sin control con palanca, el resumen lo dice en vez de callar', trasAR.resumen.includes('giros de vista: 0 (no se vio ninguna palanca)'), trasAR.resumen);

  // Un navegador que no deja desplazar el espacio de referencia: el giro avisa una vez y la sesión sigue.
  // De paso, un visor que sí dice a cuántos cuadros por segundo va.
  await page.evaluate(() => { window.__xrFalso.fallarGiro = true; window.__xrFalso.tasa = 90; });
  await page.click('#b-vr');
  await page.waitForFunction(() => window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  const tasa = await page.evaluate(() => window.gravimind.estado().sesion.tasa);
  for (const x of [0.9, 0, -0.9, 0, 0.9]) { await page.evaluate((v) => window.__xrFalso.palanca(v), x); await espera(90); }
  const rendersAntes = await page.evaluate(() => window.__three.renders);
  await espera(300);
  const sinGiro = await page.evaluate(() => ({ s: window.gravimind.estado().sesion, renders: window.__three.renders, reg: [...document.querySelectorAll('#registro li')].map((li) => `${li.className}| ${li.textContent}`).filter((r) => r.includes('con la palanca no funcionó')) }));
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  const trasFalla = await page.textContent('#resumen');
  comprobar('si el navegador no deja girar, lo dice una sola vez en el registro y no insiste', sinGiro.reg.length === 1 && sinGiro.reg[0].startsWith('error') && sinGiro.reg[0].includes('Moverse con la palanca no funcionó: InvalidStateError') && sinGiro.s.sinGiro === true && sinGiro.s.vueltas === 0, JSON.stringify(sinGiro.reg));
  comprobar('…y la sesión sigue dibujando; el resumen cuenta cero giros con la palanca sí vista', sinGiro.renders > rendersAntes && trasFalla.includes('giros de vista: 0 ·') && errores.length === 0, trasFalla);
  comprobar('cuando el visor dice su ritmo, la página lo toma y lo pone en el resumen', tasa === 90 && trasFalla.includes('de 90 que da el visor'), JSON.stringify([tasa, trasFalla]));
  await page.evaluate(() => { window.__xrFalso.fallarGiro = false; window.__xrFalso.tasa = undefined; });

  // Casos torcidos.
  await page.evaluate(() => { window.__xrFalso.sinPiso = true; });
  await page.click('#b-vr');
  await page.waitForFunction(() => window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  const sinPiso = await page.evaluate(() => window.gravimind.estado().sesion.espacio);
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  comprobar('si el visor no da piso, usa el espacio básico', sinPiso === 'local' && (await page.textContent('#resumen')).includes('espacio local ·'), sinPiso);

  await page.evaluate(() => { window.__xrFalso.sinPiso = false; window.__xrFalso.rechazar = 'NotAllowedError'; });
  await page.click('#b-vr');
  await espera(300);
  const rechazo = await page.evaluate(() => ({ sesion: window.gravimind.estado().sesion, boton: document.getElementById('b-vr').disabled, reg: document.querySelector('#registro li').textContent, clase: document.querySelector('#registro li').className }));
  comprobar('permiso negado: lo dice en el registro y suelta los botones', rechazo.sesion === null && !rechazo.boton && rechazo.clase === 'error' && rechazo.reg.includes('No se pudo entrar (VR): NotAllowedError'), JSON.stringify(rechazo));

  await page.evaluate(() => { window.__xrFalso.rechazar = null; window.__xrFalso.fallarAlSegundoEspacio = true; });
  await page.click('#b-vr');
  await espera(400);
  const tronada = await page.evaluate(() => ({ resumen: document.getElementById('resumen').textContent, sesion: window.gravimind.estado().sesion, boton: document.getElementById('b-vr').disabled, terminada: window.__xrFalso.sesion.terminada, reg: [...document.querySelectorAll('#registro li')].slice(0, 3).map((li) => li.textContent), fondo: window.__three.escena.background !== null }));
  comprobar('sesión que abre pero no arranca: la cierra, avisa y se recupera', tronada.sesion === null && !tronada.boton && tronada.terminada && tronada.fondo && tronada.reg.some((t) => t.includes('La sesión abrió pero no arrancó')) && tronada.resumen === 'VR: la sesión abrió pero no arrancó. El motivo está en el registro.', JSON.stringify(tronada));
  await page.evaluate(() => { window.__xrFalso.fallarAlSegundoEspacio = false; });

  // Entrar por el botón del navegador (la oferta), no por el de la página.
  const antesDeAceptar = (await ofertas()).length;
  await page.evaluate(() => window.__xrFalso.aceptarOferta());
  await page.waitForFunction(() => window.__three.renderer.xr.isPresenting && window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  const porOferta = await page.evaluate(() => ({ modo: window.gravimind.estado().sesion.modo, init: JSON.stringify(window.__xrFalso.sesion.init), botones: document.getElementById('b-vr').disabled, fondo: window.__three.escena.background !== null }));
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  comprobar('aceptar la oferta desde la barra del navegador arranca la misma sesión de VR', porOferta.modo === 'immersive-vr' && porOferta.init === JSON.stringify({ optionalFeatures: ['local-floor', 'layers'] }) && porOferta.botones && porOferta.fondo && (await page.textContent('#resumen')).startsWith('VR ·'), JSON.stringify(porOferta));
  comprobar('…y al salir vuelve a ofrecerla (también tras un intento que no arrancó)', antesDeAceptar === 6 && (await ofertas()).length === 7, JSON.stringify([antesDeAceptar, (await ofertas()).length]));
  comprobar('ninguna excepción suelta en todo el escenario', errores.length === 0, errores.join(' | '));

  // Imágenes para revisar a ojo: las dos caras de la tarjeta, el letrero y la página.
  const lienzos = await page.evaluate(() => window.__three.lienzos.map((c) => c.toDataURL('image/png')));
  ['cara-a', 'cara-b', 'letrero', 'cerca', 'lejos', 'muy-lejos', 'vineta'].forEach((n, i) => fs.writeFileSync(path.join(salida, `${n}.png`), Buffer.from(lienzos[i].split(',')[1], 'base64')));
  await page.screenshot({ path: path.join(salida, 'pagina-1280.png'), fullPage: true });

  // Un equipo donde el sombreador no compila: la página debe avisar y volver a las tarjetas sencillas.
  await page.evaluate(() => window.__three.renderer.debug.onShaderError(
    { getShaderInfoLog: (sh) => (sh === 'fragmento' ? "ERROR: 0:41: 'textureLod' : no matching overloaded function found\nERROR: otra línea" : ''), getProgramInfoLog: () => '' }, 'programa', 'vertice', 'fragmento'));
  await espera(250);
  const caida = await page.evaluate(() => {
    const T = window.__three, a = T.escena.children[0].children;
    const mats = [a[0], a[4], a[5], a[6]].flatMap((g) => g.children.map((m) => [m.material.type, m.material.toneMapped, m.material.color?.r, m.material.map?.image.width]));
    return { mats, foco: window.gravimind.estado().foco, fondo: T.escena.backgroundBlurriness, lista: [document.getElementById('c-foco').dataset.estado, document.querySelector('#c-foco .detalle').textContent],
      reg: [...document.querySelectorAll('#registro li')].slice(0, 3).map((li) => `${li.className}| ${li.textContent}`), renders: T.renders };
  });
  await espera(200);
  const sigue = await page.evaluate(() => window.__three.renders);
  comprobar('sombreador que no compila: las 8 caras vuelven al material sencillo, con la misma ganancia y la misma exposición', caida.mats.length === 8 && caida.mats.every((m) => m[0] === 'MeshBasicMaterial' && m[1] === true && cerca(m[2], ganancia, 1e-6)) && caida.mats.map((m) => m[3]).join() === '2048,2048,1024,1024,1024,1024,1024,1024', JSON.stringify(caida.mats));
  comprobar('…y la página lo dice: revisión en No, error con la primera línea del compilador, aviso de que se apagó', caida.foco === false && caida.fondo === 0 && caida.lista[0] === 'falla' && caida.reg.some((r) => r.startsWith('error') && r.includes("Un sombreador no compiló: ERROR: 0:41: 'textureLod'") && !r.includes('otra línea')) && caida.reg.some((r) => r.startsWith('aviso') && r.includes('Desenfoque apagado')), JSON.stringify([caida.lista, caida.reg]));
  comprobar('…y sigue dibujando sin excepciones', sigue > caida.renders && errores.length === 0, errores.join(' | '));
  await context.close();
}

async function escenarioRespaldo(browser, hdr, texto) {
  console.log(`\nB. El .hdr falla (${hdr}), navegador sin visor`);
  const { context, page, errores, peticiones } = await abrir(browser, { hdr, xrFalso: false });
  const l = await lista(page), reg = await registro(page);
  comprobar('probó los tres servidores, en orden', peticiones.filter((u) => u.endsWith('.hdr')).map((u) => new URL(u).host).join() === 'cdn.jsdelivr.net,raw.githubusercontent.com,threejs.org', peticiones.filter((u) => u.endsWith('.hdr')).join(' '));
  comprobar('avisa de cada intento fallido con su motivo', reg.filter((r) => r.startsWith('aviso') && r.includes('Entorno: no se pudo con') && r.includes(texto)).length === 3, reg.join('\n      '));
  comprobar('marca el entorno como de respaldo, sin llamarlo error', l['c-hdr'][0] === 'duda' && l['c-hdr'][1].includes('entorno de respaldo generado') && (await erroresDeRegistro(page)).length === 0 && errores.length === 0, JSON.stringify([l['c-hdr'], errores]));
  const st = await page.evaluate(() => { const T = window.__three, t = T.escena.background; return { tam: [t.image.width, t.image.height], tipo: t.image.data.constructor.name, nombre: window.gravimind.estado().entorno, renders: T.renders, exp: T.renderer.toneMappingExposure, vr: document.getElementById('b-vr').disabled, ar: document.getElementById('b-ar').disabled, nota: document.getElementById('estado-botones').textContent, xr: [document.getElementById('c-xr').dataset.estado, document.getElementById('c-vr').dataset.estado, document.getElementById('c-ar').dataset.estado] }; });
  comprobar('el respaldo es una textura HDR de 512 × 256 y la escena corre', st.tam.join() === '512,256' && st.tipo === 'Uint16Array' && st.nombre === 'respaldo generado' && st.renders > 3 && st.exp > 0, JSON.stringify(st));
  comprobar('sin visor: botones apagados y explicación a la vista', st.vr && st.ar && st.nota.includes('no puede entrar a modo inmersivo') && st.xr[1] === 'falla' && st.xr[2] === 'falla', JSON.stringify(st));
  await context.close();
}

async function escenarioSinThree(browser) {
  console.log('\nC. three.js no baja del CDN');
  const { context, page, errores } = await abrir(browser, { three: 'abort' });
  const l = await lista(page), reg = await registro(page);
  comprobar('lo dice en la revisión y en el registro, sin excepción suelta', l['c-three'][0] === 'falla' && l['c-webgl'][0] === 'duda' && l['c-hdr'][0] === 'duda' && l['c-foco'][0] === 'duda' && reg.some((r) => r.startsWith('error') && r.includes('three.js no cargó')) && errores.length === 0, JSON.stringify([l, reg, errores]));
  comprobar('botones apagados y aviso sobre la vista previa', await page.evaluate(() => document.getElementById('b-vr').disabled && document.getElementById('b-ar').disabled && getComputedStyle(document.getElementById('aviso-lienzo')).display !== 'none' && document.getElementById('aviso-lienzo').textContent.includes('three.js') && !window.gravimind));
  comprobar('aun así revisó WebXR', l['c-xr'][0] === 'ok' && l['c-vr'][0] === 'ok', JSON.stringify(l));
  await context.close();
}

async function escenarioAjustes(browser) {
  console.log('\nD. Ajustes desde la dirección');
  const q = '?tono=aces&fuerza=0.5&campo=abc&hdr=mis/entornos/sala.hdr&escala=9&auto=0&desconocido=1&comp=-1&giro=0&vineta=9&plano=0.9&planoel=200&paso=9';
  const { context, page, errores, peticiones } = await abrir(browser, { query: q });
  const d = await page.evaluate(() => { const T = window.__three, s = window.gravimind.estado(); return { a: window.gravimind.ajustes, tono: T.renderer.toneMapping, escala: T.renderer.xr.escala, exp: T.renderer.toneMappingExposure, ref: s.evRef, hdr: document.querySelector('#c-hdr .detalle').textContent }; });
  const reg = await registro(page);
  comprobar('toma tono, fuerza, comp y auto; acota la escala; ignora lo desconocido', d.a.tono === 'aces' && d.tono === 4 && d.a.fuerza === 0.5 && d.a.escala === 2 && d.escala === 2 && d.a.auto === 0 && d.a.comp === -1 && !('desconocido' in d.a), JSON.stringify(d.a));
  comprobar('un número inválido se ignora con aviso', d.a.campo === 55 && reg.some((r) => r.startsWith('aviso') && r.includes('«campo» ignorado')), reg.join(' | '));
  comprobar('un .hdr propio se pide tal cual, relativo a la página', peticiones.filter((u) => u.endsWith('.hdr')).join() === 'https://gravimind.test/mis/entornos/sala.hdr' && d.hdr === 'sala · 128 × 64 · de este sitio', peticiones.filter((u) => u.endsWith('.hdr')).join());
  comprobar('auto=0 con comp=−1: exposición fija un paso abajo de la referencia', cerca(d.exp, Math.pow(2, d.ref - 1), 1e-9), JSON.stringify([d.exp, d.ref]));
  comprobar('giro, salto, viñeta y plano también se toman de la dirección, cada uno con su tope', d.a.giro === 0 && d.a.paso === 3 && d.a.vineta === 3 && d.a.plano === 0.4 && d.a.planoel === 90 && reg.some((r) => r.includes('Plano negro pintado en el entorno: cubre 40 % de todo, centrado a 90° de altura')), JSON.stringify([d.a.giro, d.a.vineta, d.a.plano, d.a.planoel]));
  await page.click('#b-vr');
  await page.waitForFunction(() => window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  await page.evaluate(() => window.__xrFalso.palanca(0.9));
  await espera(200);
  const apagado = await page.evaluate(() => ({ vueltas: window.gravimind.estado().sesion.vueltas, desplazamientos: window.__xrFalso.desplazamientos, vineta: window.gravimind.estado().vineta }));
  await page.evaluate(() => window.__xrFalso.palanca(0, 0));
  await espera(80);
  await page.evaluate(() => window.__xrFalso.palanca(0, -0.9));
  await espera(150);
  const largo = await page.evaluate(() => { const t = window.__xrFalso.sesion.__pose(window.__three.renderer.xr.getReferenceSpace()).transform.position; return { saltos: window.gravimind.estado().sesion.saltos, recorrido: Math.hypot(t.x - 0.3, t.z - 0.2), altura: t.y }; });
  comprobar('con el giro apagado los saltos siguen sirviendo, del tamaño pedido (3 m, el tope)', largo.saltos === 1 && cerca(largo.recorrido, 3, 1e-6) && cerca(largo.altura, 1.62, 1e-9), JSON.stringify(largo));
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  comprobar('con ?giro=0 la palanca no gira nada, y el resumen dice que está apagado', apagado.vueltas === 0 && apagado.desplazamientos === 0 && apagado.vineta === 0 && (await page.textContent('#resumen')).includes('giro de vista apagado · saltos: 1'), JSON.stringify([apagado, await page.textContent('#resumen')]));
  comprobar('sin excepciones', errores.length === 0 && (await erroresDeRegistro(page)).length === 0, errores.join(' | '));
  await context.close();

  const sinPlano = await abrir(browser, { query: '?plano=0' });
  const sp = await sinPlano.page.evaluate(() => { const d = window.__three.escena.background.image.data; const valores = new Set(); for (let i = 0; i < d.length; i += 4) valores.add(d[i]); return { evRef: window.gravimind.estado().evRef, distintos: valores.size }; });
  comprobar('con ?plano=0 no se pinta nada ni se anuncia, y la exposición de referencia es la misma que con plano', !(await registro(sinPlano.page)).some((r) => r.includes('Plano negro')) && cerca(sp.evRef, evRefConPlano, 1e-12) && sinPlano.errores.length === 0, JSON.stringify([sp, evRefConPlano]));
  await sinPlano.context.close();

  const otra = await abrir(browser, { query: '?tono=inventado' });
  const t = await otra.page.evaluate(() => [window.gravimind.ajustes.tono, window.__three.renderer.toneMapping]);
  comprobar('una curva de tonos desconocida cae en neutral, con aviso', t[0] === 'neutral' && t[1] === 7 && (await registro(otra.page)).some((r) => r.includes('«inventado» desconocida')), JSON.stringify(t));
  await otra.context.close();
}

async function escenarioSinFoco(browser) {
  console.log('\nF. Con ?foco=0 todo queda como en la versión 0.1');
  const { context, page, errores } = await abrir(browser, { query: '?foco=0' });
  const d = await page.evaluate(() => {
    const T = window.__three, a = T.escena.children[0].children;
    return { tipos: [a[0], a[4], a[5], a[6]].flatMap((g) => g.children.map((m) => m.material.type)), sombreadores: T.sombreadores.length, foco: window.gravimind.estado().foco,
      fondos: T.fondosBorrosos, lista: [document.getElementById('c-foco').dataset.estado, document.querySelector('#c-foco .detalle').textContent], hijos: a.length };
  });
  comprobar('ninguna tarjeta usa el sombreador y el fondo no se toca', d.tipos.length === 8 && d.tipos.every((t) => t === 'MeshBasicMaterial') && d.sombreadores === 0 && d.foco === false && d.fondos.every((f) => f === 0), JSON.stringify(d));
  comprobar('la revisión lo marca como apagado a propósito, no como falla', d.lista[0] === 'duda' && d.lista[1].includes('?foco=0') && errores.length === 0 && (await erroresDeRegistro(page)).length === 0, JSON.stringify(d.lista));
  await context.close();
}

async function escenarioFondo(browser) {
  console.log('\nG. Entorno de 1k: el fondo se desenfoca al enfocar de cerca');
  const { context, page, errores } = await abrir(browser, { hdr: 'ok1k' });
  const caja = await page.locator('#lienzo').boundingBox();
  const cx = caja.x + caja.width / 2, cy = caja.y + caja.height / 2;
  const arrastrar = async (dx, dy) => { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 12 }); await page.mouse.up(); };
  const leer = () => page.evaluate(() => { const s = window.gravimind.estado(); return { fondo: window.__three.escena.backgroundBlurriness, D: s.dioptrias, pupila: s.pupilaMm, hdr: document.querySelector('#c-hdr .detalle').textContent }; });
  const alFrente = await leer();
  comprobar('enfocando a 2 m el fondo queda nítido (el desenfoque sería menor que la resolución del entorno)', alFrente.fondo === 0 && alFrente.hdr.includes('1024 × 512'), JSON.stringify(alFrente));
  await arrastrar(110, -21);
  await espera(1800);
  const deCerca = await leer();
  const sigma = ((deCerca.pupila / 1000) * deCerca.D) / 4;
  comprobar('enfocando a 0.9 m el fondo se desenfoca lo que dicta la óptica', deCerca.fondo > 0 && cerca(deCerca.fondo, Math.sqrt(sigma) / 1.16, 1e-6) && sigma > 1.6 * Math.PI / 1024, JSON.stringify([deCerca, sigma]));
  await arrastrar(-110, 21);
  await espera(1800);
  comprobar('de vuelta a 2 m el fondo recupera su nitidez', (await leer()).fondo === 0 && errores.length === 0);
  await context.close();
}

async function escenarioIncrustada(browser) {
  console.log('\nH. La página dentro de otra, como en la vista previa de un chat, con un navegador que rechaza la sesión');
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url === 'https://anfitrion.test/') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>anfitrión</title><body style="margin:0"><iframe src="https://gravimind.test/" style="width:1200px;height:860px;border:0"></iframe>' });
    if (url === PAGINA) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    if (url.endsWith('three.module.js')) return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: threeSim });
    if (url.endsWith('RGBELoader.js')) return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: rgbeSim });
    if (url.endsWith('.hdr')) return route.fulfill({ status: 200, headers: CORS, body: Buffer.from('#?RADIANCE simulado') });
    return route.abort();
  });
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.addInitScript(XR_FALSO);
  await page.goto('https://anfitrion.test/');
  const marco = page.frames().find((f) => f.url().startsWith(PAGINA));
  await marco.waitForFunction(() => window.gravimind, null, { timeout: 15000 });
  await marco.evaluate(() => { window.__xrFalso.rechazar = 'NotSupportedError'; window.__xrFalso.mensaje = 'The specified session configuration is not supported.'; });
  const antes = await marco.evaluate(() => ({ propia: [document.getElementById('c-propia').dataset.estado, document.querySelector('#c-propia .detalle').textContent], nota: document.getElementById('estado-botones').textContent, vr: document.getElementById('b-vr').disabled, soportaVr: document.getElementById('c-vr').dataset.estado }));
  comprobar('la revisión avisa que la página no tiene dirección propia, y lo repite bajo los botones', antes.propia[0] === 'duda' && antes.propia[1].includes('dentro de otra página') && antes.nota.includes('ábrela con su propia dirección') && antes.soportaVr === 'ok' && !antes.vr, JSON.stringify(antes));
  await marco.click('#b-vr');
  await espera(300);
  const despues = await marco.evaluate(() => ({ reg: [...document.querySelectorAll('#registro li')].slice(0, 2).map((li) => `${li.className}| ${li.textContent}`), vr: document.getElementById('b-vr').disabled, sesion: window.gravimind.estado().sesion }));
  comprobar('al rechazar el navegador, lo de hasta arriba del registro ya dice qué hacer', despues.reg[0].startsWith('aviso') && despues.reg[0].includes('Ábrela con su propia dirección HTTPS en el navegador del visor') && despues.reg[1].startsWith('error') && despues.reg[1].includes('No se pudo entrar (VR): NotSupportedError · The specified session configuration is not supported.'), JSON.stringify(despues.reg));
  comprobar('…y la página sigue viva: botones de vuelta, sin sesión, sin excepciones', !despues.vr && despues.sesion === null && errores.length === 0, JSON.stringify([despues.vr, errores]));
  await context.close();
}

async function capturaAngosta(browser) {
  const { context, page } = await abrir(browser, { viewport: { width: 390, height: 844 } });
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log('\nE. Pantalla angosta (390 px)');
  comprobar('sin desplazamiento horizontal', desborde <= 0, `desborde ${desborde}px`);
  await page.screenshot({ path: path.join(salida, 'pagina-390.png'), fullPage: true });
  await context.close();
}

// ── Tablero: lo que entró en la 0.3.0 ──
const CLAVE = 'gravimind-tablero-v1';
const suma = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const largoDe = (a) => Math.hypot(...a);
const unidad = (a) => a.map((v) => v / largoDe(a));
const iguales = (a, b, tol = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
// Lugar de un conector en el marco de las tarjetas: la misma cuenta que hace la página (delPanel).
const PUERTOS = [[-0.2, 0.4], [-0.2, -0.4], [-0.6, -0.4 / 3], [0.6, -0.4 / 3], [0.2, 0.4], [0.2, -0.4], [-0.6, 0.4 / 3], [0.6, 0.4 / 3]];
const puertoLocal = (panel, k) => [Math.cos(panel.giro) * PUERTOS[k][0] + panel.p[0], PUERTOS[k][1] + panel.p[1], panel.p[2] - Math.sin(panel.giro) * PUERTOS[k][0]];

function ayudantes(page) {
  const X = (fn, arg) => page.evaluate(fn, arg);
  return {
    estado: () => X(() => window.gravimind.estado()),
    lugares: () => X(() => window.gravimind.lugares()),
    guardado: () => X((k) => JSON.parse(localStorage.getItem(k)), CLAVE),
    titulos: () => page.$$eval('#titulos input', (cs) => cs.map((c) => c.value)),
    eje: (mano, x, y) => X(([m, vx, vy]) => window.__xrFalso.eje(m, vx, vy), [mano, x, y]),
    boton: (mano, i, v) => X(([m, k, a]) => window.__xrFalso.boton(m, k, a), [mano, i, v]),
    apuntar: (mano, desde, a) => X(([m, d, h]) => window.__xrFalso.apuntar(m, d, h), [mano, desde, a]),
    // Un clic de gatillo: se aprieta, y al soltar llega primero el aviso «select» y luego el botón suelto, como en un visor.
    clic: async (mano) => {
      await X((m) => window.__xrFalso.boton(m, 0, true), mano);
      await espera(70);
      await X((m) => { window.__xrFalso.select(m); window.__xrFalso.boton(m, 0, false); }, mano);
      await espera(70);
    },
    vista: () => X(() => {
      const xr = window.__three.renderer.xr, t = window.__xrFalso.sesion.__pose(xr.getReferenceSpace()).transform, g = window.gravimind.estado();
      return { giro: 2 * Math.atan2(t.orientation.y, t.orientation.w), pos: [t.position.x, t.position.y, t.position.z], s: g.sesion, vineta: g.vineta, piso: g.piso, rayos: g.rayos, ancla: g.ancla };
    }),
    // Lo que el three simulado sabe de paneles, cables y teclado.
    armazon: () => X(() => {
      const a = window.__three.escena.children[0].children;
      const paneles = a.filter((c) => c.type === 'Group' && c.children[2]?.geometry?.type === 'CircleGeometry');
      const tubos = a.filter((c) => c.type === 'Mesh' && c.geometry.type === 'TubeGeometry');
      return {
        hijos: a.length,
        paneles: paneles.map((p) => ({ hijos: p.children.length, bocas: p.children.slice(2, 10).map((b) => [b.scale.x, b.geometry.args.length, b.material.opacity]) })),
        tubos: tubos.map((t) => ({ desde: t.geometry.puntos[0], hasta: t.geometry.puntos[3], args: t.geometry.args, desechada: t.geometry.desechada, tono: t.material.toneMapped })),
        cuenta: { ...window.__three.tubos },
      };
    }),
  };
}

async function entrarConMandos(page, cuales) {
  await page.click('#b-vr');
  await page.waitForFunction(() => window.__three.renderer.xr.isPresenting && window.gravimind.estado().sesion?.colocada, null, { timeout: 5000 });
  await page.evaluate((c) => window.__xrFalso.mandos(c), cuales);
  await espera(120);
}
async function salir(page) {
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  await espera(100);
}

async function escenarioTablero(browser) {
  console.log('\nI. Tablero: dos controles, figuras, paneles, cables, teclado y guardado');
  const { page, context, errores } = await abrir(browser);
  const { estado, lugares, guardado, titulos, eje, boton, apuntar, clic, vista, armazon } = ayudantes(page);

  // 1. El tablero de muestra, visto desde la página.
  const e0 = await estado();
  comprobar('tablero de muestra: dos paneles con su título y ocho figuras, una de cada tipo', e0.paneles.map((p) => `${p.letra}:${p.titulo}`).join() === 'A:PROYECTO A,B:PROYECTO B' && e0.figuras.map((f) => f.tipo).join() === 'cubo,esfera,cilindro,cono,tetraedro,octaedro,dodecaedro,icosaedro' && e0.cables === 0 && e0.teclado === null, JSON.stringify([e0.paneles, e0.figuras.map((f) => f.tipo)]));
  comprobar('cada panel trae ocho conectores sueltos, de medio círculo', e0.paneles.every((p) => p.puertos.length === 8 && p.puertos.every((q) => q === 'suelto:medio')), JSON.stringify(e0.paneles.map((p) => p.puertos)));
  const est = await page.evaluate(() => {
    const T = window.__three, a = T.escena.children[0].children, clavija = a[7], panelA = a[8], panelB = a[9], figura = a[10], ayuda = a[18];
    const caras = panelA.children.slice(0, 2), bocas = panelA.children.slice(2), piso = T.escena.children[5];
    return {
      clavija: [clavija.visible, clavija.geometry.type, clavija.material.toneMapped],
      caras: caras.map((c) => [c.geometry.args.join(), c.rotation.y, c.material.type, c.material.transparent, c.material.toneMapped, c.material.side, c.material.map.image.width, c.material.map.image.height, c.material.map.colorSpace]),
      mismoMaterial: caras[0].material === caras[1].material,
      bocas: bocas.map((b) => [b.geometry.type, b.geometry.args.length, b.geometry.args[0], b.position.x, b.position.y, b.position.z, b.renderOrder, b.material.opacity, b.material.polygonOffset, b.material.side, b.material.toneMapped, b.material.transparent]),
      materialesDeBocas: new Set(bocas.map((b) => b.material)).size,
      mundo: [panelA, panelB].map((p) => ({ mundo: Array.from(p.matrixWorld.elements).slice(12, 15), normal: Array.from(p.matrixWorld.elements).slice(8, 11) })),
      figura: [figura.geometry.type, figura.material.type, figura.material.roughness, figura.material.metalness, figura.material.toneMapped],
      ayuda: [ayuda.children.length, ayuda.children[0].material.toneMapped, ayuda.children[0].material.map.image.width, ayuda.children[0].material.map.image.height],
      rayos: T.escena.children.slice(3, 5).map((r) => [r.visible, r.geometry.type, r.material.toneMapped, r.frustumCulled]),
      piso: [piso.type, piso.visible, piso.material.transparent, piso.material.opacity, piso.material.depthWrite],
    };
  });
  comprobar('panel: dos caras de 1.2 × 0.8 m con el mismo material, de vidrio (se mezcla) y fuera de la exposición; su lienzo va a un píxel por milímetro', est.caras.length === 2 && est.caras[0][1] === 0 && cerca(est.caras[1][1], Math.PI) && est.mismoMaterial && est.caras.every((c) => c[0] === '1.2,0.8' && c[2] === 'MeshBasicMaterial' && c[3] === true && c[4] === false && c[5] === 0 && c[6] === 1200 && c[7] === 800 && c[8] === 'srgb'), JSON.stringify(est.caras));
  comprobar('conectores: ocho medios círculos de 5 cm, dos por lado, sobre la orilla del panel, con un solo material gris translúcido', est.bocas.length === 8 && est.materialesDeBocas === 1 && est.bocas.every((b, i) => b[0] === 'CircleGeometry' && b[1] === 4 && b[2] === 0.025 && cerca(b[3], PUERTOS[i][0], 1e-12) && cerca(b[4], PUERTOS[i][1], 1e-12) && b[5] === 0 && b[6] === 2 && b[7] === 0.55 && b[8] === true && b[9] === 2 && b[10] === false && b[11] === true), JSON.stringify(est.bocas));
  const rad = Math.PI / 180, ojo = [0, 1.5, 0];
  const donde = (d, az) => [d * Math.sin(az * rad), 1.5, -d * Math.cos(az * rad)];
  const viendote = (l) => { const v = suma(ojo, l.mundo, -1); return (v[0] * l.normal[0] + v[2] * l.normal[2]) / Math.hypot(v[0], v[2]); };
  comprobar('los dos paneles de muestra quedan a tu izquierda, a 1.8 m, a tu altura y viéndote', iguales(est.mundo[0].mundo, donde(1.8, -75), 1e-9) && iguales(est.mundo[1].mundo, donde(1.8, -118), 1e-9) && est.mundo.every((l) => viendote(l) > 0.999999), JSON.stringify(est.mundo));
  comprobar('figuras: iluminadas por el entorno (pasan por la exposición); letrero de controles, rayos y punta del cable, fuera de ella', est.figura.join() === 'BoxGeometry,MeshStandardMaterial,0.45,0,true' && est.ayuda.join() === '2,false,2048,432' && est.clavija.join() === 'false,SphereGeometry,false' && est.rayos.every((r) => r.join() === 'false,BoxGeometry,false,false'), JSON.stringify([est.figura, est.ayuda, est.clavija, est.rayos]));
  comprobar('rejilla de piso: existe pero no se ve mientras no te muevas', est.piso.join() === 'GridHelper,false,true,0,false', est.piso.join());
  comprobar('la página lista un campo por panel y dice que el tablero se guarda en este navegador', (await titulos()).join() === 'PROYECTO A,PROYECTO B' && (await page.textContent('#estado-tablero')).startsWith('2 paneles, 8 figuras, 0 cables. Se guarda solo en este navegador'), await page.textContent('#estado-tablero'));
  comprobar('mientras no cambies nada, no se guarda nada', (await guardado()) === null);

  // 2. Cambiar un título desde la página.
  const lienzoA = () => page.evaluate(() => { const u = window.__three.lienzos[7].toDataURL(); return `${u.length}:${u.slice(-64)}`; });
  const dibujo0 = await lienzoA();
  await page.fill('#titulos input >> nth=0', '  Un   título\tlarguísimo que no cabe en el panel de ninguna manera  ');
  const largo = (await estado()).paneles[0].titulo;
  // El campo de la página admite 28 caracteres; lo que quepa se limpia: un solo espacio entre palabras y sin orillas.
  comprobar('un título escrito en la página se limpia (un solo espacio, sin orillas) y no pasa de 28 letras', largo === 'Un título larguísimo que' && (await page.getAttribute('#titulos input >> nth=0', 'maxlength')) === '28', JSON.stringify(largo));
  await espera(1200);                                       // que pase el segundo de respiro entre guardados
  await page.fill('#titulos input >> nth=0', 'Casa');
  await espera(150);
  const g0 = await guardado();
  await page.fill('#titulos input >> nth=0', 'Casa Lomas');
  await espera(150);
  const e1 = await estado(), gMedio = await guardado();
  comprobar('…llega al panel, que se vuelve a dibujar', e1.paneles[0].titulo === 'Casa Lomas' && e1.paneles[1].titulo === 'PROYECTO B' && (await lienzoA()) !== dibujo0, JSON.stringify(e1.paneles.map((p) => p.titulo)));
  comprobar('…el primer cambio se guarda enseguida y el que le sigue espera: a lo más un guardado por segundo', g0?.paneles[0].t === 'Casa' && gMedio.paneles[0].t === 'Casa' && e1.pendiente === true, JSON.stringify([g0?.paneles[0].t, gMedio.paneles[0].t, e1.pendiente]));
  await espera(1200);
  const g1 = await guardado();
  comprobar('…y al segundo ya está guardado en el navegador: versión, paneles con título, lugar y giro, figuras y cables', g1?.v === 1 && g1.paneles.length === 2 && g1.paneles[0].t === 'Casa Lomas' && g1.paneles[0].p.length === 3 && Number.isFinite(g1.paneles[0].g) && g1.figuras.length === 8 && g1.figuras[3].k === 3 && g1.cables.length === 0 && (await estado()).pendiente === false, JSON.stringify(g1));

  // 3. Dentro del visor, con los dos controles: moverse como con un dron.
  await entrarConMandos(page);
  const aqui = [0.3, 1.62, 0.2], a0 = 0.8;
  const frenteDe = (g) => [-Math.sin(g), 0, -Math.cos(g)], derechaDe = (g) => [Math.cos(g), 0, -Math.sin(g)];
  const toque = async (mano, x, y) => { await eje(mano, x, y); await espera(110); await eje(mano, 0, 0); await espera(90); };
  const v0 = await vista();
  comprobar('con los controles a la vista, cada uno tiene su rayo', v0.rayos.join() === 'true,true' && v0.s.saltos === 0 && v0.s.vueltas === 0, JSON.stringify(v0.rayos));
  await toque('right', 0, -0.9);
  const v1 = await vista();
  comprobar('palanca derecha hacia adelante, un toque: saltas medio metro hacia donde miras', v1.s.saltos === 1 && iguales(v1.pos, suma(aqui, frenteDe(a0), 0.5)) && cerca(v1.giro, a0, 1e-9), JSON.stringify(v1.pos));
  await toque('right', 0.9, 0);
  const v2 = await vista();
  comprobar('palanca derecha a la derecha: saltas medio metro de lado, sin girar', v2.s.saltos === 2 && v2.s.vueltas === 0 && iguales(v2.pos, suma(suma(aqui, frenteDe(a0), 0.5), derechaDe(a0), 0.5)) && cerca(v2.giro, a0, 1e-9), JSON.stringify(v2.pos));
  await toque('left', 0, -0.9);
  const v3 = await vista();
  comprobar('palanca izquierda hacia arriba: subes medio metro, sin moverte de lugar', v3.s.saltos === 3 && cerca(v3.pos[1], 2.12, 1e-6) && cerca(v3.pos[0], v2.pos[0], 1e-6) && cerca(v3.pos[2], v2.pos[2], 1e-6), JSON.stringify(v3.pos));
  await toque('left', 0, 0.9);
  await toque('right', -0.9, 0);
  await toque('right', 0, 0.9);
  const v4 = await vista();
  comprobar('y hacia abajo, a la izquierda y hacia atrás deshacen los tres saltos', v4.s.saltos === 6 && iguales(v4.pos, aqui), JSON.stringify(v4.pos));
  comprobar('las tarjetas no se movieron: lo que cambia es el espacio de referencia', iguales([v4.ancla.x, v4.ancla.y, v4.ancla.z, v4.ancla.giroY], [0.3 - 2 * Math.sin(a0), 1.67, 0.2 - 2 * Math.cos(a0), a0]), JSON.stringify(v4.ancla));
  await toque('left', 0.9, 0);
  const v5 = await vista();
  comprobar('palanca izquierda a la derecha: giras 30°, sin desplazarte', v5.s.vueltas === 1 && cerca(v5.giro, a0 - Math.PI / 6, 1e-6) && iguales(v5.pos, aqui), JSON.stringify([v5.giro, v5.pos]));
  // Girar y saltar en el mismo cuadro: el salto va hacia donde mirabas antes del giro, y el giro no te desplaza.
  await page.evaluate(() => { window.__xrFalso.eje('left', -0.9, 0); window.__xrFalso.eje('right', 0, -0.9); });
  await espera(110);
  await page.evaluate(() => { window.__xrFalso.eje('left', 0, 0); window.__xrFalso.eje('right', 0, 0); });
  await espera(90);
  const v5b = await vista();
  comprobar('girar con una palanca y saltar con la otra en el mismo cuadro: avanzas hacia donde mirabas y quedas girado, sin correrte de más', v5b.s.vueltas === 2 && v5b.s.saltos === 7 && cerca(v5b.giro, a0, 1e-6) && iguales(v5b.pos, suma(aqui, frenteDe(a0 - Math.PI / 6), 0.5)), JSON.stringify([v5b.giro, v5b.pos, suma(aqui, frenteDe(a0 - Math.PI / 6), 0.5)]));
  await toque('left', 0.9, 0);                              // y de regreso: giro a la derecha…
  await toque('right', 0, 0.9);                             // …y salto hacia atrás
  const v5c = await vista();
  comprobar('…y deshaciéndolo quedas donde estabas', cerca(v5c.giro, a0 - Math.PI / 6, 1e-6) && iguales(v5c.pos, aqui), JSON.stringify([v5c.giro, v5c.pos]));
  await eje('left', 0.9, 0);
  await espera(1080);                                       // sostenida: un giro al empujar y otro cada 0.45 s
  await eje('left', 0, 0);
  await espera(90);
  const v6 = await vista(), repetidos = v6.s.vueltas - v5c.s.vueltas;
  comprobar('sostenida a un lado, sigue girando de 30° en 30°', (repetidos === 3 || repetidos === 4) && cerca(Math.cos(v6.giro), Math.cos(a0 - (1 + repetidos) * Math.PI / 6), 1e-6) && cerca(Math.sin(v6.giro), Math.sin(a0 - (1 + repetidos) * Math.PI / 6), 1e-6) && iguales(v6.pos, aqui), JSON.stringify([repetidos, v6.giro]));

  // De corrido, con las dos palancas a la vez: avanzar y subir.
  const rumbo = frenteDe(v6.giro);
  await page.evaluate(() => { window.__xrFalso.eje('right', 0, -0.9); window.__xrFalso.eje('left', 0, -0.9); });
  await espera(750);
  const enMarcha = await vista();
  await espera(250);
  await page.evaluate(() => { window.__xrFalso.eje('right', 0, 0); window.__xrFalso.eje('left', 0, 0); });
  await espera(120);
  const v7 = await vista();
  await espera(350);
  const v8 = await vista();
  const avance = (v7.pos[0] - aqui[0]) * rumbo[0] + (v7.pos[2] - aqui[2]) * rumbo[2], subida = v7.pos[1] - aqui[1];
  const deLado = Math.abs((v7.pos[0] - aqui[0]) * rumbo[2] - (v7.pos[2] - aqui[2]) * rumbo[0]);
  console.log(`      de corrido, 1 s con las dos palancas: avanzó ${avance.toFixed(2)} m y subió ${subida.toFixed(2)} m`);
  comprobar('las dos palancas sostenidas a la vez: tras el salto avanzas y subes de corrido, derecho hacia donde miras', v7.s.saltos === 10 && avance > 1.2 && avance < 2.7 && subida > 0.85 && subida < 1.9 && deLado < 1e-6, JSON.stringify({ avance, subida, deLado }));
  comprobar('…subir va a 0.6 de la velocidad de avanzar', cerca((subida - 0.5) / (avance - 0.5), 0.6, 0.1), String((subida - 0.5) / (avance - 0.5)));
  comprobar('…mientras corres la viñeta se queda puesta, a medio cerrar, y se ve la rejilla de piso', enMarcha.vineta > 0.7 && enMarcha.vineta < 0.95 && cerca(enMarcha.piso, 0.45, 1e-9), JSON.stringify([enMarcha.vineta, enMarcha.piso]));
  comprobar('…y al soltar te detienes, y la viñeta se abre', iguales(v8.pos, v7.pos) && v8.vineta === 0 && v8.s.metros > 4, JSON.stringify([v7.pos, v8.pos, v8.vineta, v8.s.metros]));

  // A o X: todo otra vez frente a ti, a tu altura.
  await boton('right', 4, true);
  await espera(120);
  await boton('right', 4, false);
  await espera(120);
  const v9 = await vista();
  const frenteATi = (cabeza, g) => [cabeza[0] - 2 * Math.sin(g), cabeza[1] + 0.05, cabeza[2] - 2 * Math.cos(g), g];
  comprobar('A trae todo frente a ti: se deshace lo que te moviste y giraste, y las tarjetas se colocan otra vez desde tu cabeza', v9.s.regresos === 1 && v9.s.movida === false && iguales(v9.pos, aqui) && cerca(v9.giro, a0, 1e-9) && iguales([v9.ancla.x, v9.ancla.y, v9.ancla.z, v9.ancla.giroY], frenteATi(aqui, a0)) && (await page.evaluate(() => window.__xrFalso.sesion.__bases.includes(window.__three.renderer.xr.getReferenceSpace()))), JSON.stringify([v9.pos, v9.ancla, v9.s.regresos]));
  await toque('left', 0, -0.9);                             // sube medio metro…
  await page.evaluate(() => window.__xrFalso.recentrarVisor());   // …y el visor se recentra (botón Meta sostenido)
  await espera(150);
  const v10 = await vista();
  comprobar('si el visor se recentra, la página también: quita lo volado y pone las tarjetas frente a ti, a tu altura', v10.s.recentrados === 1 && iguales(v10.pos, [0, 1.62, 0]) && cerca(v10.giro, 0, 1e-9) && iguales([v10.ancla.x, v10.ancla.y, v10.ancla.z, v10.ancla.giroY], [0, 1.67, -2, 0]) && (await registro(page)).some((r) => r.includes('El visor se recentró')), JSON.stringify([v10.pos, v10.ancla, v10.s.recentrados]));

  // 4. Figuras: señalar, tomar, llevar, soltar, borrar y crear.
  const der = [0.25, 1.3, -0.1], izq = [-0.25, 1.3, -0.1];
  await page.evaluate(() => { window.__xrFalso.pulsos.length = 0; });
  const L0 = await lugares();
  await apuntar('left', izq, [-0.3, 6, 0.5]);               // el control izquierdo, al cielo: que no señale nada por casualidad
  await apuntar('right', der, L0.figuras[0]);
  await espera(90);
  const f1 = await estado();
  comprobar('la figura a la que apuntas crece un poco; las demás no', f1.figuras[0].escala === 1.12 && f1.figuras.slice(1).every((f) => f.escala === 1) && !f1.figuras[0].tomada, JSON.stringify(f1.figuras.map((f) => f.escala)));
  await boton('right', 1, true);
  await espera(90);
  const f2 = await estado();
  comprobar('el agarre la toma, y el control vibra', f2.figuras[0].tomada === true && (await page.evaluate(() => window.__xrFalso.pulsos.some((p) => p.join() === 'right,0.6,40'))), JSON.stringify(f2.figuras[0]));
  const destino = suma(L0.figuras[0], [0.35, 0.45, 0.1]);
  await apuntar('right', der, destino);
  await espera(90);
  const esperada = suma(der, unidad(suma(destino, der, -1)), largoDe(suma(L0.figuras[0], der, -1)));
  const L1 = await lugares();
  comprobar('tomada, va con la punta del rayo, a la misma distancia del control', iguales(L1.figuras[0], esperada, 1e-6), JSON.stringify([L1.figuras[0], esperada]));
  await boton('right', 1, false);
  await espera(90);
  const f3 = await estado();
  await espera(1200);
  const gF = await guardado();
  comprobar('al soltar el agarre se queda donde la dejaste, y así se guarda (al milímetro)', f3.figuras[0].tomada === false && iguales((await lugares()).figuras[0], esperada, 1e-6) && iguales(gF.figuras[0].p, f3.figuras[0].p, 0.00051), JSON.stringify([gF.figuras[0].p, f3.figuras[0].p]));
  const volteos0 = f3.volteos.join();
  await boton('right', 1, true);
  await espera(90);
  await clic('right');
  await boton('right', 1, false);
  await espera(90);
  const f4 = await estado();
  comprobar('con una figura tomada, el gatillo la borra (y no voltea ninguna tarjeta)', f4.figuras.length === 7 && f4.figuras[0].tipo === 'esfera' && f4.sesion.borradas === 1 && f4.volteos.join() === volteos0, JSON.stringify([f4.figuras.map((f) => f.tipo), f4.volteos]));
  const alAire = [0.9, 1.9, -1.2];
  await apuntar('right', der, alAire);
  await boton('right', 5, true);
  await espera(200);                                        // sostenido: no debe crear más de una
  await boton('right', 5, false);
  await espera(90);
  const f5 = await estado(), L2 = await lugares();
  comprobar('B crea una figura a 60 cm del control, sobre el rayo; una por apretón, y sigue el turno de tipos', f5.figuras.length === 8 && f5.figuras[7].tipo === 'cubo' && f5.sesion.creadas === 1 && iguales(L2.figuras[7], suma(der, unidad(suma(alAire, der, -1)), 0.6), 1e-6), JSON.stringify([f5.figuras.map((f) => f.tipo), L2.figuras[7]]));

  // Y crea un panel, de frente a ti.
  const paraPanel = [-0.9, 1.7, -1.4];
  await apuntar('left', izq, paraPanel);
  await boton('left', 5, true);
  await espera(120);
  await boton('left', 5, false);
  await espera(90);
  const p1 = await estado(), L3 = await lugares();
  const lugarC = suma(izq, unidad(suma(paraPanel, izq, -1)), 1.2), cabeza = [0, 1.62, 0];
  const haciaCabeza = (pos, frente) => { const v = [cabeza[0] - pos[0], cabeza[2] - pos[2]]; return (v[0] * frente[0] + v[1] * frente[2]) / Math.hypot(v[0], v[1]); };
  comprobar('Y crea un panel a 1.2 m del control, viéndote, con su título y su campo en la página', p1.paneles.length === 3 && p1.paneles[2].letra === 'C' && p1.paneles[2].titulo === 'PROYECTO C' && iguales(L3.paneles[2].centro, lugarC, 1e-6) && haciaCabeza(L3.paneles[2].centro, L3.paneles[2].frente) > 0.999999 && (await titulos()).join() === 'Casa Lomas,PROYECTO B,PROYECTO C' && p1.sesion.creadas === 2, JSON.stringify([p1.paneles.map((p) => p.titulo), L3.paneles[2], lugarC]));

  // 5. Cables entre conectores.
  const bocasDe = async (i) => (await armazon()).paneles[i].bocas.map((b) => b[0]);
  await apuntar('right', der, L3.paneles[0].puertos[2]);
  await espera(90);
  comprobar('el conector al que apuntas crece', (await bocasDe(0)).join() === '1,1,1.5,1,1,1,1,1', (await bocasDe(0)).join());
  await page.evaluate(() => { window.__xrFalso.pulsos.length = 0; });
  await boton('right', 0, true);
  await espera(90);
  const c1 = await estado(), a1 = await armazon();
  comprobar('el gatillo sobre un conector saca un cable: el conector se vuelve círculo completo y aparece la punta', c1.paneles[0].puertos[2] === 'jalando:completo' && c1.cableSuelto && c1.clavija && c1.cables === 0 && a1.paneles[0].bocas[2][1] === 2 && a1.paneles[0].bocas[2][2] === 1 && (await page.evaluate(() => window.__xrFalso.pulsos.some((p) => p.join() === 'right,0.5,30'))), JSON.stringify([c1.paneles[0].puertos, a1.paneles[0].bocas[2]]));
  await apuntar('right', der, [0.2, 2.4, -1.5]);
  await espera(120);
  const a2 = await armazon();
  comprobar('mientras lo jalas, el cable sigue al rayo y no deja tubos viejos sin desechar', a2.tubos.length === 1 && a2.cuenta.hechos > a1.cuenta.hechos && a2.cuenta.hechos - a2.cuenta.desechados === 1 && a2.tubos[0].args.join() === '28,0.006,6,false' && a2.tubos[0].tono === false, JSON.stringify(a2.cuenta));
  await apuntar('right', der, L3.paneles[1].puertos[3]);
  await espera(90);
  const a3 = await armazon(), e3 = await estado();
  const ancla = e3.ancla, alMarco = (p) => { const x = p[0] - ancla.x, z = p[2] - ancla.z, c = Math.cos(ancla.giroY), s = Math.sin(ancla.giroY); return [c * x - s * z, p[1] - ancla.y, s * x + c * z]; };
  comprobar('al pasar por un conector libre de otro panel, la punta se pega a él', iguales(a3.tubos[0].hasta, alMarco(L3.paneles[1].puertos[3]), 1e-6) && iguales(a3.tubos[0].desde, puertoLocal(e3.paneles[0], 2), 1e-6) && a3.paneles[1].bocas[3][0] === 1.5, JSON.stringify([a3.tubos[0], alMarco(L3.paneles[1].puertos[3])]));
  await page.evaluate(() => { window.__xrFalso.select('right'); window.__xrFalso.boton('right', 0, false); });
  await espera(120);
  const c2 = await estado(), a4 = await armazon();
  comprobar('al soltar ahí queda conectado: un cable, los dos conectores completos y del color del cable, sin punta suelta', c2.cables === 1 && c2.paneles[0].puertos[2] === 'conectado:completo' && c2.paneles[1].puertos[3] === 'conectado:completo' && !c2.cableSuelto && !c2.clavija && c2.sesion.cablesPuestos === 1 && a4.tubos.length === 1 && a4.cuenta.hechos - a4.cuenta.desechados === 1 && (await page.evaluate(() => window.__xrFalso.pulsos.some((p) => p.join() === 'right,0.9,60'))), JSON.stringify([c2.paneles.map((p) => p.puertos), a4.cuenta]));
  comprobar('…y ese gatillo no volteó ninguna tarjeta', c2.volteos.join() === volteos0, c2.volteos.join());
  comprobar('el cable es una curva: sale derecho de cada conector, según el lado del panel por el que asoma', iguales(a4.tubos[0].desde, puertoLocal(c2.paneles[0], 2), 1e-6) && iguales(a4.tubos[0].hasta, puertoLocal(c2.paneles[1], 3), 1e-6), JSON.stringify(a4.tubos[0]));

  // Mover un panel: gira para verte y el cable lo sigue.
  await apuntar('left', izq, L3.paneles[1].centro);
  await espera(90);
  await boton('left', 1, true);
  await espera(90);
  const nuevoB = [-0.6, 2.6, 0.9];                          // arriba y atrás, lejos del panel A
  await apuntar('left', izq, nuevoB);
  await espera(120);
  const L4 = await lugares(), c3 = await estado(), a5 = await armazon();
  const esperadoB = suma(izq, unidad(suma(nuevoB, izq, -1)), largoDe(suma(L3.paneles[1].centro, izq, -1)));
  comprobar('el agarre también toma un panel: va con el rayo y gira para verte', c3.paneles[1].tomada && iguales(L4.paneles[1].centro, esperadoB, 1e-6) && haciaCabeza(L4.paneles[1].centro, L4.paneles[1].frente) > 0.999999, JSON.stringify([L4.paneles[1], esperadoB]));
  comprobar('…y el cable lo sigue: el tubo se rehace con el extremo en el conector, y el anterior se desecha', iguales(a5.tubos[0].hasta, puertoLocal(c3.paneles[1], 3), 1e-6) && a5.cuenta.hechos > a4.cuenta.hechos && a5.cuenta.hechos - a5.cuenta.desechados === 1, JSON.stringify([a5.tubos[0].hasta, puertoLocal(c3.paneles[1], 3), a5.cuenta]));
  await boton('left', 1, false);
  await espera(250);
  const a6 = await armazon();
  comprobar('quieto el panel, el cable ya no se rehace en cada cuadro', (await armazon()).cuenta.hechos === a6.cuenta.hechos && !(await estado()).paneles[1].tomada, JSON.stringify(a6.cuenta));

  // Desconectar y no conectar un panel consigo mismo.
  const L5 = await lugares();
  await apuntar('right', der, L5.paneles[0].puertos[2]);
  await espera(90);
  await boton('right', 0, true);
  await espera(90);
  const c4 = await estado();
  comprobar('jalar un conector que estaba conectado lo desconecta: el otro extremo vuelve a ser medio círculo gris', c4.cables === 0 && c4.paneles[0].puertos[2] === 'jalando:completo' && c4.paneles[1].puertos[3] === 'suelto:medio' && c4.sesion.cablesQuitados === 1, JSON.stringify(c4.paneles.map((p) => p.puertos)));
  await apuntar('right', der, L5.paneles[0].puertos[3]);
  await espera(90);
  await page.evaluate(() => { window.__xrFalso.select('right'); window.__xrFalso.boton('right', 0, false); });
  await espera(120);
  const c5 = await estado(), a7 = await armazon();
  comprobar('soltarlo sobre otro conector del mismo panel no conecta nada: el cable se guarda', c5.cables === 0 && c5.paneles[0].puertos.every((q) => q === 'suelto:medio') && !c5.cableSuelto && !c5.clavija && a7.tubos.length === 0 && a7.cuenta.hechos === a7.cuenta.desechados, JSON.stringify([c5.paneles[0].puertos, a7.cuenta]));
  const conectar = async (pa, qa, pb, qb) => {
    const L = await lugares();
    await apuntar('right', der, L.paneles[pa].puertos[qa]);
    await espera(90);
    await boton('right', 0, true);
    await espera(90);
    await apuntar('right', der, L.paneles[pb].puertos[qb]);
    await espera(90);
    await page.evaluate(() => { window.__xrFalso.select('right'); window.__xrFalso.boton('right', 0, false); });
    await espera(120);
  };
  await conectar(0, 2, 1, 3);
  comprobar('y se puede volver a conectar', (await estado()).cables === 1);

  // 6. Teclado para el título.
  await page.evaluate(() => { window.__xrFalso.pulsos.length = 0; });
  await apuntar('right', der, L5.paneles[0].centro);
  await espera(90);
  await clic('right');
  const t0 = await estado();
  comprobar('el gatillo sobre el cuerpo de un panel no hace nada: ni teclado ni vuelta de tarjeta', t0.teclado === null && t0.volteos.join() === volteos0, JSON.stringify([t0.teclado, t0.volteos]));
  await apuntar('right', der, L5.paneles[0].titulo);
  await espera(90);
  await clic('right');
  const t1 = await estado(), a8 = await armazon();
  comprobar('el gatillo sobre el título abre el teclado, colgado de ese panel y por el lado en que estás', t1.teclado && t1.teclado.panel === 0 && t1.teclado.alReves === false && t1.teclado.conSistema === false && t1.teclado.teclas === 43 && a8.paneles[0].hijos === 11 && t1.volteos.join() === volteos0, JSON.stringify(t1.teclado));
  const teclear = async (...ids) => { for (const id of ids) { await apuntar('right', der, (await lugares()).teclas[id]); await espera(80); await clic('right'); } };
  await apuntar('right', der, (await lugares()).teclas.Q);
  await espera(90);
  const luz = await page.evaluate(() => {
    const a = window.__three.escena.children[0].children, panel = a.find((c) => c.type === 'Group' && c.children[2]?.geometry?.type === 'CircleGeometry');
    const [tabla, resalte] = panel.children[10].children;
    return { visible: resalte.visible, orden: [tabla.renderOrder, resalte.renderOrder], pos: [resalte.position.x, resalte.position.y, resalte.position.z], escala: [resalte.scale.x, resalte.scale.y], fondo: resalte.material.depthWrite, tabla: [tabla.geometry.args[0], tabla.geometry.args[1], tabla.material.transparent, tabla.material.toneMapped, tabla.material.map.image.width] };
  });
  comprobar('la tecla a la que apuntas se resalta: un recuadro de su tamaño, encima de la tabla y dibujado después de ella', (await estado()).teclado.resalte === true && luz.visible && luz.orden[1] > luz.orden[0] && iguales(luz.pos, [-0.405, 0.035, 0.002], 1e-9) && iguales(luz.escala, [0.09, 0.09], 1e-12) && luz.fondo === false && cerca(luz.tabla[0], 0.96, 1e-12) && cerca(luz.tabla[1], 0.62, 1e-12) && luz.tabla.slice(2).join() === 'true,false,1024', JSON.stringify(luz));
  for (let i = 0; i < 10; i++) await teclear('borrar');
  const t2 = await estado();
  comprobar('BORRAR quita letra por letra hasta dejar el título vacío', t2.paneles[0].titulo === '' && (await titulos())[0] === '', JSON.stringify(t2.paneles[0].titulo));
  await teclear('borrar', 'espacio', 'C');
  comprobar('borrar de más o empezar con un espacio no hace nada; cada tecla llega al panel y al campo de la página', (await estado()).paneles[0].titulo === 'C' && (await titulos())[0] === 'C');
  await teclear('A', 'S', 'A', 'espacio', 'espacio', '1', 'Ñ', '.', '-');
  const t3 = await estado();
  comprobar('letras, números, signos y un solo espacio seguido', t3.paneles[0].titulo === 'CASA 1Ñ.-' && t3.teclado.panel === 0, JSON.stringify(t3.paneles[0].titulo));
  const Lk = await lugares();
  await apuntar('right', der, suma(Lk.teclas['1'], suma(Lk.teclas['1'], Lk.teclas.Q, -1)));   // un renglón arriba de los números: la franja donde se lee el título
  await espera(90);
  await clic('right');
  const t4 = await estado();
  comprobar('un gatillo sobre el teclado pero fuera de las teclas no escribe ni voltea nada', t4.paneles[0].titulo === 'CASA 1Ñ.-' && t4.teclado.resalte === false && t4.volteos.join() === volteos0, JSON.stringify([t4.paneles[0].titulo, t4.volteos]));
  await teclear('borrar', 'borrar', 'borrar', 'listo');
  const t5 = await estado(), a9 = await armazon();
  comprobar('LISTO guarda el teclado y deja el título puesto', t5.teclado === null && t5.paneles[0].titulo === 'CASA 1' && (await titulos())[0] === 'CASA 1' && a9.paneles[0].hijos === 10, JSON.stringify([t5.teclado, t5.paneles[0].titulo]));
  comprobar('cada tecla hace vibrar el control', (await page.evaluate(() => window.__xrFalso.pulsos.filter((p) => p.join() === 'right,0.4,20').length)) >= 20);

  // Gatillo sin apuntar a nada del tablero: sigue volteando la tarjeta que miras.
  await apuntar('right', der, [0.4, 4, -1]);
  await espera(90);
  await clic('right');
  await espera(800);
  const t6 = await estado();
  comprobar('apuntando al aire, el gatillo sigue volteando la tarjeta que miras', t6.volteos.join() !== volteos0 && cerca(t6.volteos[0], Number(volteos0.split(',')[0]) + Math.PI, 1e-9), t6.volteos.join());

  // 7. Borrar un panel que tiene un cable: el cable se va con él y los demás paneles suben de letra.
  const L6 = await lugares();
  const lienzoB = () => page.evaluate(() => { const u = window.__three.lienzos[8].toDataURL(); return `${u.length}:${u.slice(-64)}`; });
  const sinAviso = await lienzoB();
  await apuntar('left', izq, L6.paneles[1].centro);
  await espera(90);
  await boton('left', 1, true);
  await espera(90);
  await clic('left');
  const b0 = await estado(), conAviso = await lienzoB();
  comprobar('con un panel tomado, el primer gatillo no lo borra: lo avisa sobre el propio panel y vibra', b0.paneles.length === 3 && b0.paneles[1].aviso === true && b0.paneles[1].tomada && b0.cables === 1 && conAviso !== sinAviso && b0.sesion.borradas === 1, JSON.stringify([b0.paneles.map((p) => p.aviso), b0.cables]));
  await boton('left', 1, false);
  await espera(90);
  const b00 = await estado();
  comprobar('…y si lo sueltas, el aviso se quita y el panel sigue ahí', b00.paneles.length === 3 && b00.paneles[1].aviso === false && (await lienzoB()) === sinAviso, JSON.stringify(b00.paneles.map((p) => p.aviso)));
  await boton('left', 1, true);
  await espera(90);
  await clic('left');
  await espera(3200);                                       // el aviso dura 3 s
  const b01 = await estado();
  comprobar('…y si esperas más de 3 s, también se quita solo', b01.paneles.length === 3 && b01.paneles[1].aviso === false && b01.paneles[1].tomada, JSON.stringify(b01.paneles.map((p) => p.aviso)));
  await clic('left');
  await clic('left');
  await boton('left', 1, false);
  await espera(90);
  const b1 = await estado(), a10 = await armazon();
  comprobar('el gatillo dos veces seguidas sí lo borra, junto con su cable; el conector del otro extremo queda suelto', b1.paneles.length === 2 && b1.cables === 0 && b1.paneles[0].puertos.every((q) => q === 'suelto:medio') && a10.tubos.length === 0 && a10.cuenta.hechos === a10.cuenta.desechados && b1.sesion.borradas === 2, JSON.stringify([b1.paneles.map((p) => p.titulo), b1.cables, a10.cuenta]));
  comprobar('…el que seguía sube de letra, y la página lista los que quedan', b1.paneles.map((p) => `${p.letra}:${p.titulo}`).join() === 'A:CASA 1,B:PROYECTO C' && (await titulos()).join() === 'CASA 1,PROYECTO C', JSON.stringify(b1.paneles.map((p) => `${p.letra}:${p.titulo}`)));
  await conectar(0, 3, 1, 6);
  comprobar('un cable nuevo entre los dos que quedan', (await estado()).cables === 1);

  // 8. Un control que se pierde de vista suelta lo que traía.
  const L7 = await lugares();
  await apuntar('left', izq, L7.figuras[2]);
  await espera(90);
  await boton('left', 1, true);
  await espera(90);
  const tomada = (await estado()).figuras[2].tomada;
  await page.evaluate(() => { window.__xrFalso.mando('left').__perdido = true; });
  await espera(120);
  const perdido = await estado();
  await page.evaluate(() => { window.__xrFalso.mando('left').__perdido = false; });
  await espera(120);
  const devuelta = await estado();
  comprobar('si el visor pierde un control, lo que llevaba se suelta y su rayo se apaga; al volver, con el agarre aún apretado, lo retoma', tomada === true && perdido.figuras[2].tomada === false && perdido.rayos.join() === 'true,false' && devuelta.figuras[2].tomada === true && devuelta.rayos.join() === 'true,true', JSON.stringify([tomada, perdido.figuras[2].tomada, perdido.rayos, devuelta.figuras[2].tomada]));
  await boton('left', 1, false);
  await espera(90);

  // 9. Al salir: resumen, todo suelto y el tablero guardado.
  await salir(page);
  const resumen = await page.textContent('#resumen'), fin = await estado(), g2 = await guardado();
  console.log(`      resumen: ${resumen}`);
  comprobar('el resumen cuenta el recorrido, lo creado y borrado, y los recentrados', ['figuras: 8, paneles: 2, cables: 1 (creadas 2, borradas 2)', 'regresos al inicio: 1, recentrados: 1', 'recorrido: '].every((t) => resumen.includes(t)), resumen);
  comprobar('al salir no queda nada tomado, ni rayos, ni teclado, ni cable a medias', fin.rayos.join() === 'false,false' && fin.figuras.every((f) => !f.tomada && f.escala === 1) && fin.paneles.every((p) => !p.tomada) && fin.teclado === null && !fin.cableSuelto, JSON.stringify([fin.rayos, fin.teclado]));
  comprobar('…y el tablero quedó guardado tal como está: títulos, el cable entre A y B y las ocho figuras', g2.paneles.map((p) => p.t).join() === 'CASA 1,PROYECTO C' && JSON.stringify(g2.cables) === '[[0,3,1,6]]' && g2.figuras.length === 8 && g2.figuras.map((f) => f.k).join() === '1,2,3,4,5,6,7,0' && fin.pendiente === false, JSON.stringify(g2));
  comprobar('sin excepciones ni errores en el registro durante todo el recorrido', errores.length === 0 && (await erroresDeRegistro(page)).length === 0, JSON.stringify([errores, await erroresDeRegistro(page)]));

  // 10. Cerrar y volver a abrir la página: el tablero sigue ahí.
  const antes = { paneles: fin.paneles, figuras: fin.figuras };
  await page.reload();
  await page.waitForFunction(() => window.gravimind, null, { timeout: 15000 });
  await espera(200);
  const r1 = await estado(), a11 = await armazon();
  const mm = (p) => p.map((v) => Math.round(v * 1000) / 1000);
  comprobar('al volver a abrir, el tablero se recupera: mismos títulos, mismo cable, mismas figuras en su lugar', r1.paneles.map((p) => `${p.letra}:${p.titulo}`).join() === 'A:CASA 1,B:PROYECTO C' && r1.cables === 1 && r1.paneles[0].puertos[3] === 'conectado:completo' && r1.paneles[1].puertos[6] === 'conectado:completo' && r1.figuras.length === 8 && r1.figuras.every((f, i) => f.tipo === antes.figuras[i].tipo && iguales(f.p, mm(antes.figuras[i].p), 1e-9)) && r1.paneles.every((p, i) => iguales(p.p, mm(antes.paneles[i].p), 1e-9) && cerca(p.giro, antes.paneles[i].giro, 1e-3)), JSON.stringify([r1.paneles, r1.cables]));
  comprobar('…con su cable dibujado entre los dos conectores, y avisado en el registro y en la página', a11.tubos.length === 1 && iguales(a11.tubos[0].desde, puertoLocal(r1.paneles[0], 3), 1e-6) && iguales(a11.tubos[0].hasta, puertoLocal(r1.paneles[1], 6), 1e-6) && (await registro(page)).some((r) => r.includes('Tablero recuperado de este navegador: 2 paneles, 8 figuras, 1 cables')) && (await titulos()).join() === 'CASA 1,PROYECTO C' && (await page.textContent('#estado-tablero')).startsWith('2 paneles, 8 figuras, 1 cables.'), JSON.stringify(a11.tubos));
  comprobar('recuperar no cuenta como cambio: no vuelve a guardar por su cuenta', r1.pendiente === false && errores.length === 0, errores.join(' | '));

  // 11. El teclado del visor (con dictado), cuando el navegador dice que lo tiene.
  await page.evaluate(() => { window.__xrFalso.tecladoSistema = true; });
  await entrarConMandos(page);
  const manoD = [0.5, 1.3, 0.1];
  await apuntar('right', manoD, (await lugares()).paneles[0].titulo);
  await espera(90);
  await clic('right');
  const s1 = await estado();
  comprobar('si el navegador ofrece el teclado del visor, el teclado trae una tecla más para llamarlo', s1.teclado?.conSistema === true && s1.teclado.teclas === 44 && Boolean((await lugares()).teclas.sistema), JSON.stringify(s1.teclado));
  await apuntar('right', manoD, (await lugares()).teclas.sistema);
  await espera(90);
  await clic('right');
  const enfocado = await page.evaluate(() => { const campos = [...document.querySelectorAll('#titulos input')]; return [campos.indexOf(document.activeElement), document.activeElement.value]; });
  await page.evaluate(() => { const c = document.activeElement; c.value = 'Estudio Polanco'; c.dispatchEvent(new Event('input', { bubbles: true })); });
  await espera(90);
  const s2 = await estado();
  comprobar('esa tecla pone el foco en el campo de ese panel, y lo que ahí se escribe o se dicta llega al título', enfocado[0] === 0 && enfocado[1] === 'CASA 1' && s2.paneles[0].titulo === 'Estudio Polanco' && s2.teclado?.panel === 0, JSON.stringify([enfocado, s2.paneles[0].titulo]));
  await apuntar('right', manoD, (await lugares()).teclas.listo);
  await espera(90);
  await clic('right');
  await salir(page);
  comprobar('y queda guardado', (await guardado()).paneles[0].t === 'Estudio Polanco' && errores.length === 0, JSON.stringify((await guardado()).paneles[0]));

  // 12. Volver al tablero de muestra: pide confirmar y borra lo guardado.
  await page.click('#b-muestra');
  comprobar('«Volver al tablero de muestra» pregunta antes de borrar', (await page.textContent('#b-muestra')).startsWith('¿Seguro?') && (await guardado()) !== null);
  await Promise.all([page.waitForNavigation(), page.click('#b-muestra')]);
  await page.waitForFunction(() => window.gravimind, null, { timeout: 15000 });
  await espera(200);
  const m1 = await estado();
  comprobar('al confirmar, lo guardado se borra y la página abre con el tablero de muestra', (await guardado()) === null && m1.paneles.map((p) => p.titulo).join() === 'PROYECTO A,PROYECTO B' && m1.figuras.length === 8 && m1.cables === 0 && errores.length === 0, JSON.stringify([m1.paneles.map((p) => p.titulo), errores]));
  await context.close();
}

async function escenarioTableroGuardado(browser) {
  console.log('\nJ. Tablero guardado: lo que se recupera, lo que se descarta y un panel visto por detrás');
  // Un tablero guardado a mano: un panel que te da la espalda, y basura que debe descartarse.
  const tablero = { v: 1,
    paneles: [{ t: '  ATRÁS\n', p: [0.9, -0.05, 0.8], g: Math.PI }, { t: 7, p: [-0.9, -0.05, 0.8], g: 0 }],
    cables: [[0, 1, 1, 2], [0, 1, 1, 3], [0, 9, 1, 0], [0, 0, 0, 4], [0, 0, 5, 0], 'x', [1.5, 0, 0, 0]],
    figuras: [{ k: 3, p: [0, -0.5, 1.2] }, { k: 99, p: [0, 0, 0] }, { k: 1, p: [0, 0, 'x'] }, null, { k: 7, p: [0.2, -0.5, 1.2] }] };
  const conGuardado = async (valor, query = '') => {
    const r = await abrir(browser, { query, antes: `localStorage.setItem('${CLAVE}', ${JSON.stringify(valor)});` });
    return r;
  };
  const { page, context, errores } = await conGuardado(JSON.stringify(tablero));
  const { estado, lugares, guardado, apuntar, boton, clic, armazon } = ayudantes(page);
  const e0 = await estado();
  comprobar('de un tablero guardado se toma lo que tiene sentido: títulos limpios (o vacíos), figuras válidas y un solo cable por conector', e0.paneles.map((p) => p.titulo).join('|') === 'ATRÁS|' && e0.figuras.map((f) => f.tipo).join() === 'cono,icosaedro' && e0.cables === 1 && e0.paneles[0].puertos[1] === 'conectado:completo' && e0.paneles[1].puertos[2] === 'conectado:completo' && e0.paneles[1].puertos[3] === 'suelto:medio', JSON.stringify([e0.paneles, e0.figuras, e0.cables]));
  comprobar('…sin errores, y sin reescribir lo guardado mientras no cambies nada', errores.length === 0 && (await erroresDeRegistro(page)).length === 0 && JSON.stringify(await guardado()) === JSON.stringify(tablero), JSON.stringify(errores));

  await entrarConMandos(page);
  const mano = [0.5, 1.3, 0.1], cabeza = [0.3, 1.62, 0.2];
  const L0 = await lugares();
  const detras = (l) => (cabeza[0] - l.centro[0]) * l.frente[0] + (cabeza[2] - l.centro[2]) * l.frente[2] < 0;
  comprobar('el primer panel te da la espalda', detras(L0.paneles[0]) && !detras(L0.paneles[1]), JSON.stringify(L0.paneles.map((l) => l.frente)));
  await apuntar('right', mano, L0.paneles[0].titulo);
  await espera(90);
  await clic('right');
  const t1 = await estado(), Lk = await lugares();
  const enMedio = [(Lk.teclas.T[0] + Lk.teclas.Y[0]) / 2, 0, (Lk.teclas.T[2] + Lk.teclas.Y[2]) / 2];   // el centro del teclado, visto desde arriba
  const haciaTi = (enMedio[0] - L0.paneles[0].centro[0]) * (cabeza[0] - L0.paneles[0].centro[0]) + (enMedio[2] - L0.paneles[0].centro[2]) * (cabeza[2] - L0.paneles[0].centro[2]);
  comprobar('visto por detrás, el título también se edita: el teclado sale del lado en que estás', t1.teclado?.panel === 0 && t1.teclado.alReves === true && haciaTi > 0, JSON.stringify([t1.teclado, haciaTi]));
  for (const id of ['espacio', '2']) { await apuntar('right', mano, (await lugares()).teclas[id]); await espera(80); await clic('right'); }
  comprobar('…y sus teclas responden donde se ven', (await estado()).paneles[0].titulo === 'ATRÁS 2', (await estado()).paneles[0].titulo);
  await apuntar('right', mano, (await lugares()).teclas.listo);
  await espera(80);
  await clic('right');

  // Tomar por detrás un panel: sigue dándote la misma cara.
  await apuntar('right', mano, L0.paneles[0].centro);
  await espera(90);
  await boton('right', 1, true);
  await espera(90);
  await apuntar('right', mano, [L0.paneles[0].centro[0] + 0.5, L0.paneles[0].centro[1] + 0.2, L0.paneles[0].centro[2] - 0.4]);
  await espera(120);
  const L1 = await lugares();
  const alineado = (l) => { const v = [cabeza[0] - l.centro[0], cabeza[2] - l.centro[2]]; return (v[0] * l.frente[0] + v[1] * l.frente[2]) / Math.hypot(v[0], v[1]); };
  comprobar('un panel tomado por detrás gira para verte, pero te sigue mostrando la espalda', alineado(L1.paneles[0]) < -0.999999 && (await estado()).paneles[0].tomada, String(alineado(L1.paneles[0])));
  await boton('right', 1, false);
  await espera(90);
  const a1 = await armazon();
  comprobar('…y su cable sigue pegado a los dos conectores', a1.tubos.length === 1 && iguales(a1.tubos[0].desde, puertoLocal((await estado()).paneles[0], 1), 1e-6) && iguales(a1.tubos[0].hasta, puertoLocal((await estado()).paneles[1], 2), 1e-6), JSON.stringify(a1.tubos));
  await salir(page);
  comprobar('sin excepciones', errores.length === 0 && (await erroresDeRegistro(page)).length === 0, JSON.stringify([errores, await erroresDeRegistro(page)]));
  await context.close();

  // Lo guardado no se entiende: aviso y tablero de muestra.
  for (const [nombre, valor] of [['no es JSON', '{{no'], ['otra versión', JSON.stringify({ v: 2, paneles: [], cables: [], figuras: [] })], ['un panel roto', JSON.stringify({ v: 1, paneles: [{ t: 'A', p: [0, 0], g: 0 }], cables: [], figuras: [] })]]) {
    const r = await conGuardado(valor);
    const e = await r.page.evaluate(() => window.gravimind.estado());
    comprobar(`guardado ilegible (${nombre}): avisa y abre el tablero de muestra, sin tronar`, e.paneles.length === 2 && e.figuras.length === 8 && (await registro(r.page)).some((x) => x.startsWith('aviso') && x.includes('no se pudo leer')) && r.errores.length === 0 && (await erroresDeRegistro(r.page)).length === 0, JSON.stringify([e.paneles.length, await registro(r.page)]));
    await r.context.close();
  }
  const vacio = await conGuardado(JSON.stringify({ v: 1, paneles: [], cables: [], figuras: [] }));
  const ev = await vacio.page.evaluate(() => window.gravimind.estado());
  comprobar('un tablero guardado vacío se respeta: si lo borraste todo, abre vacío', ev.paneles.length === 0 && ev.figuras.length === 0 && vacio.errores.length === 0 && (await vacio.page.textContent('#estado-tablero')).startsWith('0 paneles, 0 figuras, 0 cables.'), JSON.stringify(ev.paneles));
  await vacio.context.close();
}

async function escenarioInterruptores(browser) {
  console.log('\nK. Interruptores: apagar por separado lo nuevo');
  // Modo seguro.
  const seguro = await abrir(browser, { query: '?seguro=1' });
  let h = ayudantes(seguro.page);
  const s0 = await seguro.page.evaluate(() => ({ a: window.gravimind.ajustes, e: window.gravimind.estado(), hijos: [window.__three.escena.children.length, window.__three.escena.children[0].children.length], nota: document.getElementById('estado-tablero').textContent }));
  comprobar('?seguro=1 apaga acciones, guardado, figuras, paneles, letrero, corrido y rejilla, y lo avisa', [s0.a.acciones, s0.a.guardar, s0.a.figuras, s0.a.paneles, s0.a.ayuda, s0.a.vel, s0.a.piso].every((v) => v === 0) && s0.e.figuras.length === 0 && s0.e.paneles.length === 0 && s0.hijos[1] === 8 && (await registro(seguro.page)).some((r) => r.startsWith('aviso') && r.includes('Modo seguro')) && s0.nota.includes('No se guarda'), JSON.stringify([s0.a, s0.hijos]));
  await entrarConMandos(seguro.page);
  await h.eje('right', 0, -0.9);
  await espera(900);
  await h.eje('right', 0, 0);
  await espera(100);
  const s1 = await h.vista();
  comprobar('…dentro del visor quedan el giro y los saltos: sostener la palanca da un solo salto, sin corrido, sin rayos y sin rejilla', s1.s.saltos === 1 && cerca(Math.hypot(s1.pos[0] - 0.3, s1.pos[2] - 0.2), 0.5, 1e-6) && s1.rayos.join() === 'false,false' && s1.piso === 0, JSON.stringify([s1.pos, s1.rayos, s1.piso]));
  const volteos = (await h.estado()).volteos.join();
  await h.boton('right', 1, true);
  await h.boton('right', 5, true);
  await espera(120);
  await h.clic('right');
  await espera(100);
  const s2 = await h.estado();
  comprobar('…los botones no crean ni toman nada, y el gatillo sigue volteando la tarjeta', s2.figuras.length === 0 && s2.paneles.length === 0 && s2.volteos.join() !== volteos && seguro.errores.length === 0, JSON.stringify([s2.figuras.length, s2.volteos]));
  await salir(seguro.page);
  comprobar('…y no guarda nada', (await h.guardado()) === null && (await erroresDeRegistro(seguro.page)).length === 0);
  await seguro.context.close();

  // Solo las acciones apagadas.
  const sinManos = await abrir(browser, { query: '?acciones=0' });
  h = ayudantes(sinManos.page);
  await entrarConMandos(sinManos.page);
  const L = await h.lugares();
  await h.apuntar('right', [0.5, 1.3, 0.1], L.figuras[0]);
  await h.boton('right', 1, true);
  await espera(150);
  const n0 = await h.estado();
  await h.boton('right', 1, false);
  await h.eje('left', 0, -0.9);
  await espera(110);
  await h.eje('left', 0, 0);
  await espera(100);
  const n1 = await h.vista();
  comprobar('?acciones=0: las figuras y los paneles están, pero los controles no señalan ni toman; moverse sigue igual', n0.figuras.length === 8 && n0.paneles.length === 2 && !n0.figuras[0].tomada && n0.figuras[0].escala === 1 && n0.rayos.join() === 'false,false' && n1.s.saltos === 1 && cerca(n1.pos[1], 2.12, 1e-6) && sinManos.errores.length === 0, JSON.stringify([n0.rayos, n1.pos]));
  await salir(sinManos.page);
  await sinManos.context.close();

  // Los controles fallan: un cuadro malo se perdona; cinco seguidos apagan sus acciones, y lo demás sigue.
  const falla = await abrir(browser);
  h = ayudantes(falla.page);
  await entrarConMandos(falla.page);
  await falla.page.evaluate(() => { window.__xrFalso.fallarPoses = 2; });
  await espera(250);
  const k1 = await h.estado(), reg1 = await registro(falla.page);
  comprobar('si los controles fallan un par de cuadros, la página lo avisa una sola vez y sigue con ellos', k1.sesion.sinManos === false && k1.sesion.fallasDeManos === 0 && k1.rayos.join() === 'true,true' && reg1.filter((r) => r.startsWith('aviso') && r.includes('Los controles fallaron en un cuadro: InvalidStateError')).length === 1 && reg1.every((r) => !r.startsWith('error')), JSON.stringify([k1.sesion.sinManos, k1.rayos, reg1.slice(0, 3)]));
  await falla.page.evaluate(() => { window.__xrFalso.fallarPoses = 9; });
  await espera(350);
  const rendersAntes = await falla.page.evaluate(() => window.__three.renders);
  await h.eje('right', 0, -0.9);
  await espera(110);
  await h.eje('right', 0, 0);
  await espera(150);
  const k2 = await h.vista(), reg2 = await registro(falla.page);
  comprobar('si fallan cinco cuadros seguidos, sus acciones se apagan en esa sesión, con aviso; moverse y dibujar siguen', k2.s.sinManos === true && k2.rayos.join() === 'false,false' && reg2.filter((r) => r.startsWith('error') && r.includes('Las acciones de los controles se apagan en esta sesión')).length === 1 && reg2.filter((r) => r.includes('fallaron en un cuadro')).length === 1 && k2.s.saltos === 1 && (await falla.page.evaluate(() => window.__three.renders)) > rendersAntes && falla.errores.length === 0, JSON.stringify([k2.s.sinManos, k2.rayos, k2.s.saltos, reg2.slice(0, 3)]));
  await salir(falla.page);
  await falla.context.close();

  // Sin guardar.
  const sinGuardar = await abrir(browser, { query: '?guardar=0', antes: `localStorage.setItem('${CLAVE}', ${JSON.stringify(JSON.stringify({ v: 1, paneles: [], cables: [], figuras: [] }))});` });
  h = ayudantes(sinGuardar.page);
  const g0 = await h.estado();
  await sinGuardar.page.fill('#titulos input >> nth=0', 'No se guarda');
  await espera(1300);
  comprobar('?guardar=0: no lee lo guardado (abre el tablero de muestra) ni lo toca al cambiar algo, y la página lo dice', g0.paneles.length === 2 && (await h.estado()).paneles[0].titulo === 'No se guarda' && JSON.stringify(await h.guardado()) === JSON.stringify({ v: 1, paneles: [], cables: [], figuras: [] }) && (await sinGuardar.page.textContent('#estado-tablero')).includes('No se guarda') && sinGuardar.errores.length === 0, await sinGuardar.page.textContent('#estado-tablero'));
  await sinGuardar.context.close();

  // Sin figuras ni paneles de muestra.
  const pelon = await abrir(browser, { query: '?figuras=0&paneles=0&ayuda=0' });
  const p0 = await pelon.page.evaluate(() => ({ e: window.gravimind.estado(), hijos: window.__three.escena.children[0].children.length, campos: document.querySelectorAll('#titulos input').length }));
  comprobar('?figuras=0&paneles=0&ayuda=0: la escena queda como en la 0.2.4, más la punta del cable escondida', p0.e.figuras.length === 0 && p0.e.paneles.length === 0 && p0.hijos === 8 && p0.campos === 0 && pelon.errores.length === 0, JSON.stringify(p0.hijos));
  await pelon.context.close();
}

(async () => {
  fs.mkdirSync(salida, { recursive: true });
  const browser = await chromium.launch();
  try {
    await escenarioPrincipal(browser);
    await escenarioRespaldo(browser, 'abort', 'Failed to fetch');
    await escenarioRespaldo(browser, '404', 'HTTP 404');
    await escenarioRespaldo(browser, 'roto', 'Bad File Format');
    await escenarioSinThree(browser);
    await escenarioAjustes(browser);
    await escenarioSinFoco(browser);
    await escenarioFondo(browser);
    await escenarioIncrustada(browser);
    await capturaAngosta(browser);
    await escenarioTablero(browser);
    await escenarioTableroGuardado(browser);
    await escenarioInterruptores(browser);
  } catch (e) {
    fallas++;
    console.log(`\nLA PRUEBA SE CAYÓ: ${e.stack}`);
  } finally {
    await browser.close();
  }
  console.log(`\n${hechas - fallas} de ${hechas} comprobaciones pasaron${fallas ? ' — HUBO FALLAS' : ''}`);
  process.exitCode = fallas ? 1 : 0;
})();
