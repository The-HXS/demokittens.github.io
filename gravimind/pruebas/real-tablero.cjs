// El tablero de la 0.3.0 con three.js r170 DE VERDAD, en Chromium sin cabeza (WebGL2 por software).
// Sirve para ver lo que el three.js simulado no puede: que figuras, paneles, conectores, cables,
// teclado, rayos y rejilla de verdad se dibujan, y sin errores de WebGL.
// No hay visor: las cosas que solo salen dentro de una sesión (rayos, rejilla, teclado, cable a
// medio jalar) se ponen a mano por una puerta que solo existe en la copia que se sirve aquí.
// Uso: node real-tablero.cjs /ruta/a/index.html /carpeta/de/three.js /carpeta/de/salida
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [archivoHtml, carpetaThree, salida] = process.argv.slice(2);
const PAGINA = 'https://gravimind.test/';
const CORS = { 'access-control-allow-origin': '*' };
const leer = (rel) => fs.readFileSync(path.join(carpetaThree, rel));
const html = fs.readFileSync(archivoHtml, 'utf8').replace('  window.gravimind = {',
  `  window.gravimind = {
    __dev: { get escena() { return escena; }, get camara() { return camara; }, get renderer() { return renderer; }, get ancla() { return ancla; },
      get paneles() { return panelesProyecto; }, get figuras() { return figuras; }, get rayos() { return rayos; }, get piso() { return piso; }, get teclado() { return teclado; },
      abrirTeclado, cerrarTeclado, teclear, crearEnlace, quitarEnlace, lugarDePuerto, ponerCableSuelto, quitarCableSuelto, pintarPuerto, crearFigura, crearPanelProyecto, borrarPanelProyecto, ponerTitulo, actualizarEnlaces },`);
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
  const abrir = async () => {
    await page.goto(PAGINA);
    await page.waitForFunction(() => window.gravimind || ['c-three', 'c-webgl'].some((id) => document.getElementById(id).dataset.estado === 'falla'), null, { timeout: 120000 });
    await espera(1500);
  };
  await abrir();
  const registro = async () => (await page.$$eval('#registro li', (lis) => lis.map((li) => `${li.className}| ${li.textContent}`)));
  console.log('Registro:\n  ' + (await registro()).join('\n  '));

  const lienzo = page.locator('#lienzo');
  const foto = async (nombre) => { await espera(900); await lienzo.screenshot({ path: path.join(salida, `${nombre}.png`) }); };
  const ver = (pos, cabeceo, giro, fov) => page.evaluate(([p, c, g, f]) => {
    const d = window.gravimind.__dev;
    d.camara.position.set(p[0], p[1], p[2]);
    d.camara.rotation.set(c, g, 0);
    d.camara.fov = f; d.camara.updateProjectionMatrix();
  }, [pos, cabeceo, giro, fov]);
  const cuenta = () => page.evaluate(() => { const i = window.gravimind.__dev.renderer.info; return { llamadas: i.render.calls, triangulos: i.render.triangles, geometrias: i.memory.geometries, texturas: i.memory.textures, programas: i.programs.length }; });
  const ojo = [0, 1.5, 0], rad = Math.PI / 180;

  // 1. Tal como abre, con campo ancho: tarjetas, letrero de controles arriba y la repisa de figuras abajo.
  await ver(ojo, -0.12, 0, 80); await foto('tablero-1-frente');
  console.log('Al frente:', JSON.stringify(await cuenta()));
  await ver(ojo, -0.55, 0, 60); await foto('tablero-2-figuras');
  // 2. Los dos paneles de proyecto, a la izquierda.
  await ver(ojo, 0, 96 * rad, 75); await foto('tablero-3-paneles');
  console.log('Hacia los paneles:', JSON.stringify(await cuenta()));
  await ver(ojo, 0, 75 * rad, 42); await foto('tablero-4-panel-a');

  // 3. Un cable entre los dos, y otro a medio jalar desde un conector.
  await page.evaluate(() => {
    const d = window.gravimind.__dev, [a, b] = d.paneles;
    d.crearEnlace(a.puertos[2], b.puertos[3]);
    a.puertos[4].jalando = true; d.pintarPuerto(a.puertos[4]);
    const desde = d.lugarDePuerto(a.puertos[4]);
    d.ponerCableSuelto(desde, { c: [desde.c[0] + 0.5, desde.c[1] + 0.35, desde.c[2] - 0.2], n: [0, -1, 0] });
  });
  await ver(ojo, 0.05, 96 * rad, 75); await foto('tablero-5-cables');
  await ver(ojo, -0.06, 93 * rad, 26); await foto('tablero-6-cable-de-cerca');
  console.log('Con cables:', JSON.stringify(await cuenta()));

  // 4. El teclado, colgado del panel A, con una tecla resaltada y un título largo.
  await page.evaluate(() => {
    const d = window.gravimind.__dev, a = d.paneles[0];
    d.quitarCableSuelto(); a.puertos[4].jalando = false; d.pintarPuerto(a.puertos[4]);
    d.ponerTitulo(a, 'CASA LOMAS · ETAPA 2 · OBRA');
    d.abrirTeclado(a, false);
    const t = d.teclado.teclas.find((k) => k.id === 'G');
    d.teclado.resalte.position.set(t.x, t.y, 0.002); d.teclado.resalte.scale.set(t.w, t.h, 1); d.teclado.resalte.visible = true;
  });
  await ver(ojo, -0.2, 75 * rad, 62); await foto('tablero-7-teclado');
  await ver(ojo, -0.42, 75 * rad, 30); await foto('tablero-8-teclado-de-cerca');
  console.log('Con teclado:', JSON.stringify(await cuenta()));

  // 5. Por detrás del panel A: debe leerse al derecho, con sus conectores y el cable.
  const atras = await page.evaluate(() => {
    const d = window.gravimind.__dev, a = d.paneles[0], g = a.grupo;
    d.cerrarTeclado();
    const m = g.matrixWorld.elements;                    // centro y normal del panel, en el mundo
    return { c: [m[12], m[13], m[14]], n: [m[8], m[9], m[10]] };
  });
  const detras = [atras.c[0] - atras.n[0] * 1.6, atras.c[1], atras.c[2] - atras.n[2] * 1.6];
  await ver(detras, 0, Math.atan2(-atras.n[0], -atras.n[2]), 62); await foto('tablero-9-panel-por-detras');

  // 6. Rayos y rejilla de piso, puestos a mano (solo salen dentro del visor).
  await page.evaluate(() => {
    const d = window.gravimind.__dev;
    d.rayos.forEach((r, i) => { r.visible = true; r.position.set(i ? 0.25 : -0.25, 1.25, -1.2); r.rotation.set(0.12, i ? -0.1 : 0.1, 0); r.scale.set(1, 1, 2); });
    d.piso.visible = true; d.piso.material.opacity = 0.45; d.piso.position.set(0, 0, 0);
    d.renderer.setAnimationLoop(null);                   // que el bucle no los vuelva a esconder
    d.camara.position.set(0, 1.5, 0); d.camara.rotation.set(-0.35, 0, 0); d.camara.fov = 80; d.camara.updateProjectionMatrix();
    d.renderer.render(d.escena, d.camara);
  });
  await foto('tablero-10-rayos-y-piso');

  // 7. Guardar, recargar y recuperar, con three.js de verdad.
  await page.evaluate(() => {
    const d = window.gravimind.__dev;
    localStorage.setItem('gravimind-tablero-v1', JSON.stringify(window.gravimind.tablero()));
  });
  const guardado = await page.evaluate(() => localStorage.getItem('gravimind-tablero-v1'));
  console.log(`Guardado (${guardado.length} caracteres): ${guardado.slice(0, 260)}…`);
  await abrir();
  console.log('Tras recargar:\n  ' + (await registro()).filter((r) => r.includes('Tablero') || r.startsWith('error') || r.startsWith('aviso')).join('\n  '));
  const tras = await page.evaluate(() => { const s = window.gravimind.estado(); return { titulos: s.paneles.map((p) => p.titulo), cables: s.cables, figuras: s.figuras.length, puertos: s.paneles.map((p) => p.puertos.filter((q) => q.startsWith('conectado')).length) }; });
  console.log('Recuperado:', JSON.stringify(tras));
  await ver(ojo, 0.05, 96 * rad, 75); await foto('tablero-11-recuperado');

  console.log('Consola:\n  ' + (consola.length ? consola.join('\n  ') : '(sin errores ni avisos)'));
  await browser.close();
})().catch((e) => { console.error('LA PRUEBA SE CAYÓ:', e); process.exit(1); });
