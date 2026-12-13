// Prueba de humo de index.html en Chromium sin cabeza, con three.js SIMULADO y un WebXR FALSO.
// Ejercita el código propio de la página (arranque, revisión, vista previa, sesiones, cierre).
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
// entrega en el espacio que se pida. También trae un control con palanca, que la prueba mueve.
const XR_FALSO = `(() => {
  const F = (window.__xrFalso = { sesiones: [], sesion: null, girar: false, sinPiso: false, rechazar: null, mensaje: 'rechazada', fallarAlSegundoEspacio: false, ofertas: [],
    fallarGiro: false, desplazamientos: 0, tasa: undefined, transformNativo: typeof XRRigidTransform === 'function' });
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
  const crearEspacio = (s, tipo, t, q) => ({
    tipo, __sesion: s, __t: t, __q: q,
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
      addEventListener(tipo, fn) { (oyentes[tipo] ??= []).push(fn); },
      removeEventListener() {},
      async requestReferenceSpace(tipo) {
        pedidos++;
        if (F.sinPiso && tipo === 'local-floor') throw new DOMException('sin piso', 'NotSupportedError');
        if (F.fallarAlSegundoEspacio && pedidos >= 2) throw new DOMException('espacio caído', 'InvalidStateError');
        return crearEspacio(s, tipo, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 });
      },
      async end() { if (s.terminada) throw new DOMException('ya terminó', 'InvalidStateError'); s.terminada = true; (oyentes.end ?? []).forEach((fn) => fn({ type: 'end' })); },
      __emitir(tipo) { (oyentes[tipo] ?? []).forEach((fn) => fn({ type: tipo })); },
      __pose(esp) {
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

async function abrir(browser, { hdr = 'ok', three = 'ok', xrFalso = true, query = '', viewport = { width: 1280, height: 800 } } = {}) {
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
  comprobar('escena: ancla + aro + cámara; ancla: tarjeta, 2 esferas, letrero y las tarjetas de cerca, de lejos y de muy lejos', escena.hijos[0] === 3 && escena.hijos[1] === 7, JSON.stringify(escena.hijos));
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
  await espera(500);
  const v2 = await vista();
  comprobar('con la palanca sostenida no sigue girando, y la viñeta ya se abrió', v2.vueltas === 1 && cerca(v2.giro, 0.8 - treinta, 1e-6) && v2.vineta === 0 && !v2.vinetaVisible, JSON.stringify(v2));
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
  await espera(350);
  comprobar('sostenida no sigue avanzando', (await vista()).saltos === 1);
  await palanca(0, 0.1);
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
  comprobar('resumen de la sesión VR completo', ['VR', 'espacio local-floor', 'mezcla opaque', 'cuadros', 'por segundo', 'cuadros perdidos: ', 'tarjeta colocada frente a ti', 'giros de tarjeta: 1', 'giros de vista: 4', 'saltos: 4', 'exposición entre'].every((t) => trasVR.resumen.includes(t)) && !trasVR.resumen.includes('ninguna palanca') && !trasVR.resumen.includes('que da el visor'), trasVR.resumen);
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
  const sinGiro = await page.evaluate(() => ({ s: window.gravimind.estado().sesion, renders: window.__three.renders, reg: [...document.querySelectorAll('#registro li')].map((li) => `${li.className}| ${li.textContent}`).filter((r) => r.includes('giro con la palanca')) }));
  await page.evaluate(() => window.__xrFalso.sesion.end());
  await page.waitForFunction(() => !window.gravimind.estado().sesion, null, { timeout: 3000 });
  const trasFalla = await page.textContent('#resumen');
  comprobar('si el navegador no deja girar, lo dice una sola vez en el registro y no insiste', sinGiro.reg.length === 1 && sinGiro.reg[0].startsWith('error') && sinGiro.reg[0].includes('El giro con la palanca no funcionó: InvalidStateError') && sinGiro.s.sinGiro === true && sinGiro.s.vueltas === 0, JSON.stringify(sinGiro.reg));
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
  } catch (e) {
    fallas++;
    console.log(`\nLA PRUEBA SE CAYÓ: ${e.stack}`);
  } finally {
    await browser.close();
  }
  console.log(`\n${hechas - fallas} de ${hechas} comprobaciones pasaron${fallas ? ' — HUBO FALLAS' : ''}`);
  process.exitCode = fallas ? 1 : 0;
})();
