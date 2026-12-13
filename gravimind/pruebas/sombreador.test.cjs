// Prueba del sombreador de desenfoque en WebGL2 de verdad (Chromium), FUERA de three.js.
// Se le pone delante lo mismo que three.js le antepone a un ShaderMaterial y se sustituyen
// sus dos "#include" por código equivalente. Comprueba que compila, lo mide y guarda imágenes.
// Además dibuja las tarjetas de la página con sus matrices y uniformes reales (los que calcula
// el código de la página sobre el three.js simulado), para ver el enfoque completo.
// NO prueba la integración con three.js de verdad.
// Uso: node sombreador.test.cjs /ruta/a/index.html /carpeta/de/salida
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [archivoHtml, salida] = process.argv.slice(2);
const html = fs.readFileSync(archivoHtml, 'utf8');
const threeSim = fs.readFileSync(path.join(__dirname, 'three-simulado.js'), 'utf8');
const rgbeSim = fs.readFileSync(path.join(__dirname, 'rgbe-simulado.js'), 'utf8');
const CORS = { 'access-control-allow-origin': '*' };

let fallas = 0, hechas = 0;
function comprobar(nombre, condicion, detalle = '') {
  hechas++;
  if (condicion) console.log(`  ok  ${nombre}`);
  else { fallas++; console.log(`FALLA ${nombre}${detalle ? `\n      ${detalle}` : ''}`); }
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const guardar = (nombre, dataUrl) => fs.writeFileSync(path.join(salida, nombre), Buffer.from(dataUrl.split(',')[1], 'base64'));

// Todo esto corre dentro de la página.
const BANCO = `(() => {
  const { vertice, fragmento } = window.gravimind.sombreadores;
  const PRE_V = \`#version 300 es
#define attribute in
#define varying out
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
attribute vec3 position;
attribute vec2 uv;
\`;
  const PRE_F = \`#version 300 es
#define varying in
layout(location = 0) out highp vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
#define texture2D texture
precision highp float;
precision highp int;
uniform float toneMappingExposure;
uniform int uSalida;
vec3 toneMapping(vec3 color) { return color * toneMappingExposure; }
vec4 linearToOutputTexel(vec4 v) {
  if (uSalida == 0) return v;
  vec3 c = clamp(v.rgb, 0.0, 1.0);
  return vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)), v.a);
}
\`;
  const sustituido = fragmento
    .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);')
    .replace('#include <colorspace_fragment>', 'gl_FragColor = linearToOutputTexel(gl_FragColor);');
  const includesOk = !sustituido.includes('#include') && sustituido !== fragmento;
  const FRAG_REF = \`uniform sampler2D map; uniform float uGanancia; varying vec2 vUv; varying vec3 vVista;
void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb * uGanancia, 1.0); gl_FragColor.rgb = toneMapping(gl_FragColor.rgb); gl_FragColor = linearToOutputTexel(gl_FragColor); }\`;

  function crear(W, H) {
    const lienzo = document.createElement('canvas');
    lienzo.width = W; lienzo.height = H;
    const gl = lienzo.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const registros = [];
    const compilar = (tipo, fuente) => {
      const sh = gl.createShader(tipo);
      gl.shaderSource(sh, fuente); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) registros.push(gl.getShaderInfoLog(sh));
      return sh;
    };
    const programa = (fv, ff) => {
      const p = gl.createProgram();
      gl.attachShader(p, compilar(gl.VERTEX_SHADER, PRE_V + fv)); gl.attachShader(p, compilar(gl.FRAGMENT_SHADER, PRE_F + ff));
      gl.bindAttribLocation(p, 0, 'position'); gl.bindAttribLocation(p, 1, 'uv');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) registros.push('enlace: ' + gl.getProgramInfoLog(p));
      return p;
    };
    const foco = programa(vertice, sustituido), referencia = programa(vertice, FRAG_REF);

    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    const plano = (w, h) => gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-w/2,-h/2,0,0,0,  w/2,-h/2,0,1,0,  w/2,h/2,0,1,1,  -w/2,-h/2,0,0,0,  w/2,h/2,0,1,1,  -w/2,h/2,0,0,1]), gl.DYNAMIC_DRAW);

    const texturas = new Map();
    const textura = (fuente) => {                      // igual que three con una CanvasTexture sRGB con mipmaps
      if (texturas.has(fuente)) return texturas.get(fuente);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      texturas.set(fuente, t);
      return t;
    };
    const perspectiva = (fovGrados, aspecto, cerca, lejos) => {
      const f = 1 / Math.tan((fovGrados * Math.PI) / 360), m = new Float32Array(16);
      m[0] = f / aspecto; m[5] = f; m[10] = (lejos + cerca) / (cerca - lejos); m[11] = -1; m[14] = (2 * lejos * cerca) / (cerca - lejos);
      return m;
    };
    const proyeccion = perspectiva(50, W / H, 0.05, 500);
    function limpiar(r, g, b) {
      gl.viewport(0, 0, W, H);
      gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    function dibujar(prog, u) {
      gl.useProgram(prog);
      const U = (n) => gl.getUniformLocation(prog, n);
      plano(u.ancho, u.alto);
      gl.uniformMatrix4fv(U('modelViewMatrix'), false, u.modeloVista);
      gl.uniformMatrix4fv(U('projectionMatrix'), false, u.proyeccion ?? proyeccion);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textura(u.imagen)); gl.uniform1i(U('map'), 0);
      gl.uniform2f(U('uTam'), u.imagen.width, u.imagen.height);
      gl.uniform2f(U('uMargen'), u.margen[0], u.margen[1]);
      gl.uniform1f(U('uGanancia'), u.ganancia ?? 1);
      gl.uniform1f(U('uDioptrias'), u.dioptrias ?? 0);
      gl.uniform1f(U('uApertura'), u.apertura ?? 0);
      gl.uniform1f(U('toneMappingExposure'), u.exposicion ?? 1);
      gl.uniform1i(U('uSalida'), u.salida ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    const leer = () => { const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    return { gl, lienzo, W, H, registros, foco, referencia, limpiar, dibujar, leer, perspectiva, includesOk, error: () => gl.getError() };
  }
  const mv = (z, giroY = 0) => { const c = Math.cos(giroY), s = Math.sin(giroY); return new Float32Array([c, 0, -s, 0,  0, 1, 0, 0,  s, 0, c, 0,  0, 0, z, 1]); };
  const lienzoLiso = (pintar, w = 1024, h = 1024) => { const l = document.createElement('canvas'); l.width = w; l.height = h; pintar(l.getContext('2d'), w, h); return l; };
  window.__banco = { crear, mv, lienzoLiso };
})();`;

(async () => {
  fs.mkdirSync(salida, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await context.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('https://gravimind.test/')) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
      if (url.endsWith('three.module.js')) return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: threeSim });
      if (url.endsWith('RGBELoader.js')) return route.fulfill({ status: 200, contentType: 'text/javascript', headers: CORS, body: rgbeSim });
      if (url.endsWith('.hdr')) return route.fulfill({ status: 200, headers: CORS, body: Buffer.from('#?RADIANCE simulado') });
      return route.abort();
    });
    const page = await context.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await page.goto('https://gravimind.test/');
    await page.waitForFunction(() => window.gravimind, null, { timeout: 15000 });
    await page.evaluate(BANCO);

    console.log('\nA. Compilación en WebGL2');
    const comp = await page.evaluate(() => {
      const b = window.__banco.crear(800, 500);
      if (!b) return { sinWebgl: true };
      window.__b = b;
      return { registros: b.registros, includesOk: b.includesOk, version: b.gl.getParameter(b.gl.VERSION), motor: b.gl.getParameter(b.gl.RENDERER) };
    });
    if (comp.sinWebgl) { console.log('  Este Chromium no dio un contexto WebGL2; no se pudo probar el sombreador.'); process.exitCode = 2; return; }
    console.log(`      ${comp.version} · ${comp.motor}`);
    comprobar('los dos "#include" de three.js están donde se espera', comp.includesOk);
    comprobar('vértices y fragmentos compilan y enlazan sin avisos de error', comp.registros.length === 0, comp.registros.join('\n      '));
    if (comp.registros.length) return;

    console.log('\nB. Una tarjeta sola, medida (800 × 500, campo de 50°, a 2 m)');
    const m = await page.evaluate(() => {
      const b = window.__b, { mv, lienzoLiso } = window.__banco, W = b.W, H = b.H;
      const tarjeta = window.__three.lienzos[0];
      const radPorPixel = (2 * Math.tan((25 * Math.PI) / 180)) / H;
      const base = { ancho: 1.6, alto: 1.0, imagen: tarjeta, modeloVista: mv(-2), margen: [0, 0] };
      const toma = (prog, u, fondo = [0.5, 0.5, 0.5]) => { b.limpiar(...fondo); b.dibujar(prog, { ...base, ...u }); return b.leer(); };
      const r = {};

      // 1. Enfocada: debe ser idéntica a dibujar la textura sin más.
      const ref = toma(b.referencia, {}), enf = toma(b.foco, { dioptrias: 0.5, apertura: 0.025, margen: [0.01, 0.01] });
      let maxDif = 0, n = 0, bordeDif = 0;
      const dentro = (x, y) => Math.abs(x - W / 2) < 205 && Math.abs(y - H / 2) < 126;     // interior de la tarjeta (mide 429 × 268 px)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, d = Math.max(Math.abs(ref[i] - enf[i]), Math.abs(ref[i + 1] - enf[i + 1]), Math.abs(ref[i + 2] - enf[i + 2]));
        if (dentro(x, y)) { maxDif = Math.max(maxDif, d); n++; }
      }
      r.enfocada = { maxDif, n };

      // 2. Desenfocada: conserva el brillo medio y suaviza el detalle.
      const media = (px, x0, x1, y0, y1) => { let s = [0, 0, 0], c = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; s[0] += px[i]; s[1] += px[i + 1]; s[2] += px[i + 2]; c++; } return s.map((v) => v / c / 255); };
      const aspereza = (px, x0, x1, y0, y1) => { let s = 0, c = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1 - 1; x++) { const i = (y * W + x) * 4; s += Math.abs(px[i + 1] - px[i + 5]); c++; } return s / c; };
      const caja = [W / 2 - 250, W / 2 + 250, H / 2 - 150, H / 2 + 150];
      r.series = [];
      for (const apertura of [0.0, 0.012, 0.025, 0.05, 0.08, 0.16]) {
        const beta = apertura * 0.5, radio = (0.5 * beta) / radPorPixel;                  // enfocando al infinito, tarjeta a 2 m
        const margen = [0.5 * beta * 2 * 1.5 / 1.6 + 0.01, 0.5 * beta * 2 * 1.5 / 1.0 + 0.01];
        const px = toma(b.foco, { dioptrias: 0, apertura, margen });
        r.series.push({ apertura, radio, media: media(px, ...caja), aspereza: aspereza(px, ...caja) });
      }

      // 3. Borde: con una textura blanca sobre fondo negro, cada pixel vale lo que la tarjeta lo cubre.
      const blanca = lienzoLiso((g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }, 64, 64);
      const perfil = (apertura) => {
        const beta = apertura * 0.5, radio = (0.5 * beta) / radPorPixel;
        const px = toma(b.foco, { imagen: blanca, dioptrias: 0, apertura, margen: [0.5 * beta * 2 * 1.6 / 1.6 + 0.01, 0.5 * beta * 2 * 1.6 / 1.0 + 0.01] }, [0, 0, 0]);
        const y = H / 2, fila = []; for (let x = 0; x < W / 2; x++) fila.push(px[(y * W + x) * 4] / 255);
        const cruce = (nivel) => { for (let x = 1; x < fila.length; x++) if (fila[x - 1] < nivel && fila[x] >= nivel) return x - 1 + (nivel - fila[x - 1]) / (fila[x] - fila[x - 1]); return NaN; };
        let monotono = true; for (let x = 1; x < fila.length; x++) if (fila[x] < fila[x - 1] - 0.012) monotono = false;
        const bordeGeometrico = W / 2 - (0.8 / 2) / radPorPixel;                              // donde cae la orilla izquierda
        return { apertura, radio, de10a90: cruce(0.9) - cruce(0.1), mitad: cruce(0.5) + 0.5 - bordeGeometrico, monotono, lleno: fila[fila.length - 1], vacio: fila[2] };
      };
      r.bordes = [0.0, 0.025, 0.08, 0.16].map(perfil);

      // 4. Detalle interior: un escalón negro/blanco dentro de la textura se difumina el ancho que dicta la óptica.
      const escalon = lienzoLiso((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 2, 0, w / 2, h); });
      const cruceEn = (fila, nivel) => { for (let x = 1; x < fila.length; x++) if (fila[x - 1] < nivel && fila[x] >= nivel) return x - 1 + (nivel - fila[x - 1]) / (fila[x] - fila[x - 1]); return NaN; };
      r.escalones = [0.025, 0.08, 0.16].map((apertura) => {
        const beta = apertura * 0.5, radio = (0.5 * beta) / radPorPixel;
        const px = toma(b.foco, { imagen: escalon, dioptrias: 0, apertura, margen: [0.2, 0.3] }, [0, 0, 0]);
        const y = H / 2, fila = []; for (let x = W / 2 - 150; x < W / 2 + 150; x++) fila.push(px[(y * W + x) * 4] / 255);
        return { apertura, radio, de10a90: cruceEn(fila, 0.9) - cruceEn(fila, 0.1), mitad: cruceEn(fila, 0.5) + 0.5 - 150 };
      });
      // El mismo escalón en diagonal y acostado: el ancho, medido perpendicular al borde, debe salir igual.
      const diagonal = lienzoLiso((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill(); });
      const acostado = lienzoLiso((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h / 2, w, h / 2); });
      const cuadro = { ancho: 1.0, alto: 1.0 };            // tarjeta cuadrada, para que la diagonal quede a 45°
      r.direcciones = [0.08].map((apertura) => {
        const u = { dioptrias: 0, apertura, margen: [0.3, 0.3], ...cuadro };
        const fila = (px) => { const f = []; for (let x = W / 2 - 120; x < W / 2 + 120; x++) f.push(px[((H / 2) * W + x) * 4] / 255); return f; };
        const columna = (px) => { const f = []; for (let y = H / 2 + 120; y > H / 2 - 120; y--) f.push(px[(y * W + W / 2) * 4] / 255); return f; };
        const ancho = (f) => Math.abs(cruceEn(f, 0.9) - cruceEn(f, 0.1));
        const invertir = (f) => (f[0] > f[f.length - 1] ? f.slice().reverse() : f);
        return {
          radio: (0.5 * apertura * 0.5) / radPorPixel,
          vertical: ancho(invertir(fila(toma(b.foco, { ...u, imagen: escalon }, [0, 0, 0])))),
          diagonal: ancho(invertir(fila(toma(b.foco, { ...u, imagen: diagonal }, [0, 0, 0])))) / Math.SQRT2,
          horizontal: ancho(invertir(columna(toma(b.foco, { ...u, imagen: acostado }, [0, 0, 0])))),
        };
      })[0];

      // 5. Continuidad al empezar a desenfocar (radio de 0.3 a 1.8 px): sin brincos entre pasos.
      const pasos = [];
      let anterior = null;
      for (let radio = 0.3; radio <= 1.8001; radio += 0.1) {
        const apertura = (radio * radPorPixel * 2) / 0.5;
        const px = toma(b.foco, { dioptrias: 0, apertura, margen: [0.02, 0.02] });
        if (anterior) { let s = 0, c = 0; for (let y = caja[2]; y < caja[3]; y++) for (let x = caja[0]; x < caja[1]; x++) { const i = (y * W + x) * 4; s += Math.abs(px[i + 1] - anterior[i + 1]); c++; } pasos.push(s / c); }
        anterior = px;
      }
      r.continuidad = pasos;
      r.glError = b.error();

      // Imágenes para ver: enfocada, tres desenfoques y una de canto.
      const foto = (u) => { b.limpiar(0.22, 0.34, 0.6); b.dibujar(b.foco, { ...base, salida: 1, ...u }); return b.lienzo.toDataURL('image/png'); };
      r.fotos = {
        'foco-0-enfocada.png': foto({ dioptrias: 0.5, apertura: 0.025, margen: [0.01, 0.01] }),
        'foco-1-leve.png': foto({ dioptrias: 0, apertura: 0.025, margen: [0.03, 0.04] }),
        'foco-2-medio.png': foto({ dioptrias: 0, apertura: 0.08, margen: [0.07, 0.11] }),
        'foco-3-fuerte.png': foto({ dioptrias: 0, apertura: 0.16, margen: [0.13, 0.2] }),
        'foco-4-de-canto.png': foto({ dioptrias: 0, apertura: 0.08, margen: [0.15, 0.11], modeloVista: mv(-2, 1.05) }),
      };
      return r;
    });
    for (const [nombre, url] of Object.entries(m.fotos)) guardar(nombre, url);
    comprobar('enfocada: idéntica a la textura sin sombreador en todo el interior', m.enfocada.maxDif <= 1 && m.enfocada.n > 100000, JSON.stringify(m.enfocada));
    const m0 = m.series[0];
    console.log('      apertura → radio en px · brillo medio (verde) · aspereza');
    for (const s of m.series) console.log(`      ${String(s.apertura).padEnd(6)} → ${s.radio.toFixed(1).padStart(5)} px · ${s.media[1].toFixed(4)} · ${s.aspereza.toFixed(2)}`);
    comprobar('desenfocar no cambia el brillo medio (menos de 1.5 %)', m.series.every((s) => s.media.every((v, i) => Math.abs(v - m0.media[i]) < 0.015 * Math.max(m0.media[i], 0.2))), JSON.stringify(m.series.map((s) => s.media)));
    comprobar('a más apertura, menos detalle fino, sin excepción', m.series.every((s, i) => i === 0 || s.aspereza < m.series[i - 1].aspereza), m.series.map((s) => s.aspereza.toFixed(2)).join(' '));
    console.log('      borde: apertura → radio · ancho 10–90 % · corrimiento del 50 %');
    for (const p of m.bordes) console.log(`      ${String(p.apertura).padEnd(6)} → ${p.radio.toFixed(1).padStart(5)} px · ${p.de10a90.toFixed(2).padStart(6)} px · ${p.mitad.toFixed(2)} px`);
    comprobar('el borde enfocado mide un pixel y cae en su lugar', m.bordes[0].de10a90 < 1.8 && Math.abs(m.bordes[0].mitad) < 0.3, JSON.stringify(m.bordes[0]));
    comprobar('el borde desenfocado se abre como un disco (10–90 % entre 1.0 y 2.0 radios), centrado en la orilla, sin escalones', m.bordes.slice(1).every((p) => p.de10a90 > 1.0 * p.radio && p.de10a90 < 2.0 * p.radio && Math.abs(p.mitad) < 0.04 * p.radio + 0.3 && p.monotono && p.lleno > 0.99 && p.vacio < 0.01), JSON.stringify(m.bordes));
    console.log('      escalón interior: apertura → radio · ancho 10–90 %');
    for (const p of m.escalones) console.log(`      ${String(p.apertura).padEnd(6)} → ${p.radio.toFixed(1).padStart(5)} px · ${p.de10a90.toFixed(2).padStart(6)} px (un disco ideal daría ${(1.374 * p.radio).toFixed(2)})`);
    comprobar('el detalle interior se difumina lo que dicta la óptica (10–90 % entre 1.0 y 2.0 radios) sin correrse', m.escalones.every((p) => p.de10a90 > 1.0 * p.radio && p.de10a90 < 2.0 * p.radio && Math.abs(p.mitad) < 0.04 * p.radio + 0.3), JSON.stringify(m.escalones));
    const dir = m.direcciones, anchos = [dir.vertical, dir.diagonal, dir.horizontal];
    console.log(`      mismo desenfoque en tres direcciones (radio ${dir.radio.toFixed(1)} px): vertical ${dir.vertical.toFixed(2)} · diagonal ${dir.diagonal.toFixed(2)} · horizontal ${dir.horizontal.toFixed(2)} px`);
    comprobar('el desenfoque es parejo en todas direcciones (menos de 12 % de diferencia)', (Math.max(...anchos) - Math.min(...anchos)) / Math.min(...anchos) < 0.12, anchos.join(' '));
    comprobar('al empezar a desenfocar no hay brincos entre pasos', Math.max(...m.continuidad) < 2.5, m.continuidad.map((v) => v.toFixed(2)).join(' '));
    comprobar('WebGL no reportó errores', m.glError === 0, String(m.glError));

    console.log('\nC. Las tres tarjetas de la página, con sus matrices y uniformes reales');
    await page.evaluate(() => {
      // Mini dibujante: pinta cada malla con ShaderMaterial de la escena simulada, de atrás hacia adelante.
      const b = window.__banco.crear(1040, 448);
      window.__escena = () => {
        const T = window.__three, cam = T.camara, e = cam.matrixWorld.elements;
        const vista = new Float32Array([e[0], e[4], e[8], 0, e[1], e[5], e[9], 0, e[2], e[6], e[10], 0,
          -(e[0] * e[12] + e[1] * e[13] + e[2] * e[14]), -(e[4] * e[12] + e[5] * e[13] + e[6] * e[14]), -(e[8] * e[12] + e[9] * e[13] + e[10] * e[14]), 1]);
        const por = (a, m) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) { let v = 0; for (let k = 0; k < 4; k++) v += a[k * 4 + f] * m[c * 4 + k]; r[c * 4 + f] = v; } return r; };
        const mallas = [];
        const baja = (o) => { if (o.type === 'Mesh' && o.material.type === 'ShaderMaterial') mallas.push(o); o.children.forEach(baja); };
        baja(T.escena);
        const conVista = mallas.map((malla) => ({ malla, mv: por(vista, malla.matrixWorld.elements) })).sort((p, q) => p.mv[14] - q.mv[14]);
        b.limpiar(0.22, 0.34, 0.6);
        const proyeccion = b.perspectiva(cam.fov, 1040 / 448, 0.05, 500);
        for (const { malla, mv } of conVista) {
          const u = malla.material.uniforms;
          b.dibujar(b.foco, { ancho: malla.geometry.args[0], alto: malla.geometry.args[1], imagen: u.map.value.image, modeloVista: mv, proyeccion,
            margen: [u.uMargen.value.x, u.uMargen.value.y], ganancia: u.uGanancia.value, dioptrias: u.uDioptrias.value, apertura: u.uApertura.value,
            exposicion: T.renderer.toneMappingExposure, salida: 1 });
        }
        return { foto: b.lienzo.toDataURL('image/png'), mallas: mallas.length, error: b.error(), estado: window.gravimind.estado() };
      };
    });
    const caja = await page.locator('#lienzo').boundingBox();
    const cx = caja.x + caja.width / 2, cy = caja.y + caja.height / 2;
    const arrastrar = async (dx, dy) => { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 10 }); await page.mouse.up(); };
    const tomar = async (nombre) => { const r = await page.evaluate(() => window.__escena()); guardar(nombre, r.foto); return r; };
    await espera(400);
    const e1 = await tomar('escena-1-foco-en-medio.png');
    comprobar('dibuja las 8 caras con sombreador (4 tarjetas × 2), foco a 2 m', e1.mallas === 8 && e1.error === 0 && Math.abs(e1.estado.dioptrias - 0.5) < 0.01, JSON.stringify([e1.mallas, e1.error, e1.estado.dioptrias]));
    await arrastrar(45, -8); await espera(1500);                 // un poco hacia la izquierda: se ven la de en medio y la de cerca
    const e2 = await tomar('escena-2-hacia-la-izquierda.png');
    await arrastrar(65, -13); await espera(1600);                // ya sobre la tarjeta de cerca (31.5° a la izquierda, 6° abajo)
    const e3 = await tomar('escena-3-foco-cerca.png');
    comprobar('al mirar la tarjeta de cerca, el foco llega a 0.9 m', Math.abs(1 / e3.estado.dioptrias - 0.9) < 0.03, String(1 / e3.estado.dioptrias));
    await arrastrar(-110, 21); await arrastrar(-110, 17); await espera(1700);   // de vuelta y hasta la de lejos (31.5° a la derecha, 5° arriba)
    const e4 = await tomar('escena-4-foco-lejos.png');
    comprobar('al mirar la tarjeta de lejos, el foco llega a 9 m', Math.abs(1 / e4.estado.dioptrias - 9) < 0.5, String(1 / e4.estado.dioptrias));
    await arrastrar(50, 0); await espera(1500);                  // entre la de lejos y la de en medio
    const e5 = await tomar('escena-5-entre-dos.png');
    console.log(`      focos: ${[e1, e2, e3, e4, e5].map((e) => (e.estado.dioptrias < 0.02 ? '∞' : (1 / e.estado.dioptrias).toFixed(2) + ' m')).join(' · ')} · pupila ${e1.estado.pupilaMm.toFixed(1)} mm`);
    comprobar('sin excepciones en la página', errores.length === 0, errores.join(' | '));
    await context.close();
  } catch (e) {
    fallas++;
    console.log(`\nLA PRUEBA SE CAYÓ: ${e.stack}`);
  } finally {
    await browser.close();
  }
  console.log(`\n${hechas - fallas} de ${hechas} comprobaciones pasaron${fallas ? ' — HUBO FALLAS' : ''}`);
  if (fallas) process.exitCode = 1;
})();
