// La página con three.js r170 DE VERDAD y el venice_sunset_1k.hdr de verdad, en Chromium sin cabeza
// (WebGL2 por software). Sirve para ver lo que el three.js simulado no puede: el dibujo real.
// No hay visor: solo la vista previa en 2D.
// Uso: node real.cjs /ruta/a/index.html /carpeta/de/three.js /carpeta/de/salida [consulta]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [archivoHtml, carpetaThree, salida, consulta = ''] = process.argv.slice(2);
const PAGINA = 'https://gravimind.test/';
const CORS = { 'access-control-allow-origin': '*' };
const leer = (rel) => fs.readFileSync(path.join(carpetaThree, rel));
// Solo en la copia que se sirve aquí: una puerta para mover la cámara desde la prueba.
const html = fs.readFileSync(archivoHtml, 'utf8').replace('  window.gravimind = {',
  '  window.gravimind = {\n    __dev: { get escena() { return escena; }, get camara() { return camara; }, get renderer() { return renderer; }, get THREE() { return THREE; }, get ancla() { return ancla; }, get rejilla() { return rejilla; } },');
if (!html.includes('__dev')) throw new Error('no pude poner la puerta de pruebas');

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(salida, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.split('?')[0] === PAGINA) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    if (url === 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js') return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: leer('build/three.module.js') });
    if (url === 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/RGBELoader.js') return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: leer('examples/jsm/loaders/RGBELoader.js') });
    if (url === 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/equirectangular/venice_sunset_1k.hdr') return route.fulfill({ status: 200, contentType: 'application/octet-stream', headers: CORS, body: leer('examples/textures/equirectangular/venice_sunset_1k.hdr') });
    console.log(`   (petición sin atender: ${url})`);
    return route.abort();
  });
  const page = await context.newPage();
  const consola = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consola.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => consola.push(`excepción: ${e.message}`));
  await page.goto(PAGINA + consulta);
  await page.waitForFunction(() => window.gravimind || ['c-three', 'c-webgl'].some((id) => document.getElementById(id).dataset.estado === 'falla'), null, { timeout: 120000 });
  await espera(1500);

  const lista = await page.$$eval('.lista li', (lis) => lis.map((li) => `${li.dataset.estado}\t${li.children[1].textContent}\t${li.querySelector('.detalle').textContent}`));
  console.log('Revisión automática:\n  ' + lista.join('\n  '));
  const registro = await page.$$eval('#registro li', (lis) => lis.map((li) => `${li.className}| ${li.textContent}`));
  console.log('Registro:\n  ' + registro.join('\n  '));

  const lienzo = page.locator('#lienzo');
  const foto = async (nombre) => { await espera(700); await lienzo.screenshot({ path: path.join(salida, `${nombre}.png`) }); };
  const ver = (pos, cabeceo, giro, fov) => page.evaluate(([p, c, g, f]) => {
    const d = window.gravimind.__dev;
    d.camara.position.set(p[0], p[1], p[2]);
    d.camara.rotation.set(c, g, 0);
    d.camara.fov = f; d.camara.updateProjectionMatrix();
  }, [pos, cabeceo, giro, fov]);

  const datos = await page.evaluate(() => {
    const d = window.gravimind.__dev, r = d.rejilla, k = r.brillante, s = window.gravimind.estado();
    const info = d.renderer.info;
    return { brillante: [r.dx[k], r.dy[k], r.dz[k]], lumBrillante: r.lum[k], media: r.media, evRef: s.evRef, foco: s.foco,
      azBrillante: Math.atan2(r.dz[k], r.dx[k]) * 180 / Math.PI, elBrillante: Math.asin(r.dy[k]) * 180 / Math.PI,
      programas: info.programs.length, texturas: info.memory.textures, entorno: s.entorno,
      fondoEsEntorno: d.escena.background === d.escena.environment };
  });
  console.log('Datos:', JSON.stringify(datos, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));

  // 1. Tal como abre.
  await foto('real-1-como-abre');
  // 2. Una vuelta completa desde el centro, con campo ancho, para ver todo el entorno.
  const ojo = [0, 1.5, 0];
  for (const grados of [0, 60, 120, 180, 240, 300]) {
    await ver(ojo, 0.15, (-grados * Math.PI) / 180, 75);          // giro negativo = hacia la derecha
    await foto(`real-2-vuelta-${String(grados).padStart(3, '0')}`);
  }
  await ver(ojo, 1.2, 0, 75); await foto('real-2-arriba-frente');
  await ver(ojo, 1.2, Math.PI, 75); await foto('real-2-arriba-atras');
  // 3. La esfera cromada de cerca (está en −0.68, 0.89, −1.95), vista desde 40 cm, mirando hacia −Z.
  await ver([-0.68, 0.89, -1.55], 0, 0, 34); await foto('real-3-esfera-cromada');
  // 4. Lo que esa esfera debería reflejar en su centro: lo que queda detrás de la cámara (+Z).
  await ver([-0.68, 0.89, -1.55], 0, Math.PI, 100); await foto('real-4-detras-de-la-camara');
  // 5. La esfera gris, igual de cerca.
  await ver([0.68, 0.89, -1.55], 0, 0, 34); await foto('real-5-esfera-gris');

  if (consulta === '') {
    // 6. Con todo por defecto (enfoque y exposición automáticos): la vista de entrada y el estado.
    const estado = () => page.evaluate(() => { const s = window.gravimind.estado(); return { pasos: +(s.ev - s.evRef).toFixed(2), meta: +(s.evMeta - s.evRef).toFixed(2), foco: s.foco, dioptrias: +s.dioptrias.toFixed(3), pupilaMm: +s.pupilaMm.toFixed(1), fondoBorroso: +s.fondoBorroso.toFixed(3), tele: s.telemetria.texto }; });
    await ver(ojo, 0, 0, 50); await espera(2500); await foto('real-6-por-defecto');
    console.log('Por defecto:', JSON.stringify(await estado()));
    // Un toque al centro: debe voltearse la tarjeta de en medio.
    const caja = await lienzo.boundingBox();
    await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await espera(1000); await foto('real-6-volteada');
    // 7. Mirando de lleno el plano negro: la exposición debe abrirse hasta su tope.
    await ver(ojo, 1.134, 0.932, 75);
    for (const t of [1, 2, 4, 8]) { await espera(t === 1 ? 1000 : (t - t / 2) * 1000); console.log(`  mirando el plano, a los ${t} s:`, JSON.stringify(await estado())); }
    await foto('real-7-mirando-el-plano');
    // 8. Mirando el sol: debe cerrarse.
    await ver(ojo, 0.05, -2.21, 75); await espera(3000);
    console.log('  mirando el sol, a los 3 s:', JSON.stringify(await estado()));
    await foto('real-8-mirando-el-sol');
    // 9. La viñeta, forzada a tope con el bucle detenido, para ver cómo dibuja ese material three.js de verdad.
    await ver(ojo, 0, 0, 100); await espera(3000);
    await page.evaluate(() => { const d = window.gravimind.__dev; d.renderer.setAnimationLoop(null); const v = d.camara.children[0]; v.visible = true; v.material.opacity = 1; d.renderer.render(d.escena, d.camara); });
    await foto('real-9-vineta');
  }
  console.log('Consola:\n  ' + (consola.length ? consola.join('\n  ') : '(sin errores ni avisos)'));
  await browser.close();
})().catch((e) => { console.error('LA PRUEBA SE CAYÓ:', e); process.exit(1); });
