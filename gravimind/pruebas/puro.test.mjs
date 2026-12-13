// Pruebas de las funciones de cálculo puro de index.html (sin three.js ni navegador).
// Uso: node puro.test.mjs /ruta/a/index.html
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(process.argv[2], 'utf8');
const bloque = html.match(/\/\/ <puro>([\s\S]*?)\/\/ <\/puro>/);
assert.ok(bloque, 'no encontré el bloque <puro>');
const P = new Function(`${bloque[1]}
return { crearRejilla, medir, evDeReferencia, evObjetivo, adaptar, frenteDe, colocacion, entornoDeRespaldo, conSigno,
  rayoContraRectangulo, rayoContraEsfera, dioptriasDeLaMirada, pupila, circuloDeConfusion, margenDePanel, desenfoqueDeFondo, adaptarFoco,
  pintarPlano, objetivoDeLaMirada, ejeDePalanca, ejeVerticalDePalanca, pasoDePalanca, origenParaGirar,
  velocidadDeCorrido, pulsoDePalanca, pasoConRepeticion, rumboHorizontal, repartirPalancas, movimientoDelCuadro,
  alAncla, delAncla, puertosDePanel, delPanel, curvaDeCable, apuntado, puntoEnRectangulo, rectanguloDePanel, detrasDePanel, giroParaVer,
  letraDePanel, teclasDelTeclado, teclaEn, aplicarTecla, limpiarTitulo, empacarTablero, leerTablero };`)();

let pasadas = 0;
function prueba(nombre, fn) {
  try { fn(); pasadas++; console.log(`  ok  ${nombre}`); }
  catch (e) { console.log(`FALLA ${nombre}\n      ${e.message}`); process.exitCode = 1; }
}
const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

// Referencia independiente: rotar un vector por un cuaternión con v' = q v q*
function rotar(q, v) {
  const [x, y, z] = v, { x: qx, y: qy, z: qz, w: qw } = q;
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
}
function cuatAleatorio(rnd) {
  const q = { x: rnd() * 2 - 1, y: rnd() * 2 - 1, z: rnd() * 2 - 1, w: rnd() * 2 - 1 };
  const n = Math.hypot(q.x, q.y, q.z, q.w);
  return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
}
function semilla(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

console.log('frenteDe');
prueba('identidad mira a −Z', () => assert.deepEqual(P.frenteDe({ x: 0, y: 0, z: 0, w: 1 }).map((v) => Math.round(v * 1e6) / 1e6 + 0), [0, 0, -1]));
prueba('girar 90° a la izquierda mira a −X', () => {
  const f = P.frenteDe({ x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 });
  assert.ok(cerca(f[0], -1) && cerca(f[1], 0) && cerca(f[2], 0), f.join(','));
});
prueba('levantar 90° mira al cenit', () => {
  const f = P.frenteDe({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
  assert.ok(cerca(f[0], 0) && cerca(f[1], 1) && cerca(f[2], 0), f.join(','));
});
prueba('coincide con q·v·q* en 500 orientaciones al azar', () => {
  const rnd = semilla(7);
  for (let i = 0; i < 500; i++) {
    const q = cuatAleatorio(rnd), a = P.frenteDe(q), b = rotar(q, [0, 0, -1]);
    assert.ok(cerca(a[0], b[0], 1e-9) && cerca(a[1], b[1], 1e-9) && cerca(a[2], b[2], 1e-9), `${a} vs ${b}`);
  }
});

console.log('colocacion');
prueba('de frente: 2 m adelante, sin giro', () => {
  const c = P.colocacion({ x: 1, y: 1.6, z: 2 }, [0, 0, -1], 2);
  assert.ok(cerca(c.x, 1) && cerca(c.y, 1.65) && cerca(c.z, 0) && cerca(c.giroY, 0), JSON.stringify(c));
});
prueba('la cara A siempre queda viendo hacia ti (300 direcciones)', () => {
  const rnd = semilla(11);
  for (let i = 0; i < 300; i++) {
    const f = P.frenteDe(cuatAleatorio(rnd));
    if (Math.hypot(f[0], f[2]) < 0.05) continue;
    const cabeza = { x: rnd() * 4 - 2, y: 1 + rnd(), z: rnd() * 4 - 2 };
    const c = P.colocacion(cabeza, f, 2);
    const normal = [Math.sin(c.giroY), 0, Math.cos(c.giroY)];           // +Z del panel girado en Y
    const haciaCabeza = [cabeza.x - c.x, 0, cabeza.z - c.z];
    const largo = Math.hypot(haciaCabeza[0], haciaCabeza[2]);
    assert.ok(cerca(largo, 2, 1e-9), `distancia ${largo}`);
    const punto = (normal[0] * haciaCabeza[0] + normal[2] * haciaCabeza[2]) / largo;
    assert.ok(punto > 0.999999, `la normal no apunta a la cabeza: ${punto}`);
  }
});
prueba('mirando al cenit no truena y usa −Z', () => {
  const c = P.colocacion({ x: 0, y: 1.6, z: 0 }, [0, 1, 0], 2);
  assert.ok(cerca(c.x, 0) && cerca(c.z, -2) && cerca(c.giroY, 0), JSON.stringify(c));
});

console.log('rejilla y convención equirrectangular');
// Sentido directo, tal como lo hace three.js en su shader: dirección → (u, v) → píxel (fila 0 = cenit por flipY).
function pixelDe(d, W, H) {
  const u = Math.atan2(d[2], d[0]) / (2 * Math.PI) + 0.5, v = Math.asin(Math.max(-1, Math.min(1, d[1]))) / Math.PI + 0.5;
  return [Math.min(W - 1, Math.floor(u * W)), Math.min(H - 1, Math.floor((1 - v) * H))];
}
function entornoConFoco(d, W = 256, H = 128) {
  const datos = new Float32Array(W * H * 4).fill(0.1);
  const [px, py] = pixelDe(d, W, H);
  for (let y = Math.max(0, py - 1); y <= Math.min(H - 1, py + 1); y++) for (let x = px - 1; x <= px + 1; x++) {
    const i = (y * W + ((x + W) % W)) * 4;
    datos[i] = datos[i + 1] = datos[i + 2] = 5000;
  }
  return { datos, W, H };
}
const norm = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
prueba('la celda más brillante apunta al foco (12 direcciones)', () => {
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, 0.5, 1], [0.3, -0.8, -0.5], [0.2, 0.9, 0.3], [-0.7, -0.2, -0.7], [0.5, 0.1, -0.9], [-0.9, 0.4, 0.1], [0.1, -0.3, 0.95]].map(norm);
  for (const d of dirs) {
    const { datos, W, H } = entornoConFoco(d);
    const r = P.crearRejilla(datos, W, H, (v) => v);
    const k = r.brillante, punto = r.dx[k] * d[0] + r.dy[k] * d[1] + r.dz[k] * d[2];
    assert.ok(punto > Math.cos((6 * Math.PI) / 180), `foco en ${d.map((c) => c.toFixed(2))}: la celda apunta a ${Math.acos(punto) * 180 / Math.PI}°`);
  }
});
prueba('las direcciones de las celdas son unitarias y cubren la esfera', () => {
  const r = P.crearRejilla(new Float32Array(64 * 32 * 4).fill(1), 64, 32, (v) => v);
  let sx = 0, sy = 0, sz = 0, so = 0;
  for (let k = 0; k < r.lum.length; k++) {
    assert.ok(cerca(Math.hypot(r.dx[k], r.dy[k], r.dz[k]), 1, 1e-5));
    sx += r.omega[k] * r.dx[k]; sy += r.omega[k] * r.dy[k]; sz += r.omega[k] * r.dz[k]; so += r.omega[k];
  }
  assert.ok(Math.abs(sx / so) < 1e-3 && Math.abs(sy / so) < 1e-3 && Math.abs(sz / so) < 1e-3, 'el promedio de direcciones no es cero');
  assert.ok(cerca(r.media, 1, 1e-5), `media de un entorno uniforme = ${r.media}`);
});
prueba('ignora NaN e infinitos; un entorno negro no da NaN', () => {
  const datos = new Float32Array(64 * 32 * 4).fill(2);
  datos[0] = NaN; datos[40] = Infinity; datos[81] = -5;
  const r = P.crearRejilla(datos, 64, 32, (v) => v);
  assert.ok(Number.isFinite(r.media) && r.media > 0, `media ${r.media}`);
  const negro = P.crearRejilla(new Float32Array(64 * 32 * 4), 64, 32, (v) => v);
  assert.ok(Number.isFinite(negro.media) && negro.media > 0, `media negra ${negro.media}`);
  assert.ok(Number.isFinite(P.medir(negro, 0, 0, -1, 55, 1.5)));
});
prueba('un entorno 8k se submuestrea y da la misma media', () => {
  const W = 8192, H = 64;                                   // muy ancho, pocas filas: basta para probar el salto
  const r = P.crearRejilla(new Float32Array(W * H * 4).fill(3), W, H, (v) => v);
  assert.ok(cerca(r.media, 3, 1e-4), `media ${r.media}`);
});
prueba('un entorno diminuto (16 × 8) deja celdas vacías que no cuentan', () => {
  const r = P.crearRejilla(new Float32Array(16 * 8 * 4).fill(3), 16, 8, (v) => v);
  assert.ok(cerca(r.media, 3, 1e-4), `media ${r.media}`);
  assert.ok(cerca(P.medir(r, 0, 0, -1, 55, 1.5), 3, 1e-4));
  assert.ok(cerca(P.medir(r, 0, 1, 0, 20, 1.5), 3, 1e-4));
});

console.log('medición sobre el entorno de respaldo');
const W = 512, H = 256;
const respaldo = P.entornoDeRespaldo(W, H);
const R = P.crearRejilla(respaldo, W, H, (v) => v);
const solAz = -Math.PI / 2 + 0.9, solEl = 0.5;
const sol = [Math.cos(solEl) * Math.cos(solAz), Math.sin(solEl), Math.cos(solEl) * Math.sin(solAz)];
prueba('todos los valores son finitos y no negativos', () => {
  for (const v of respaldo) assert.ok(Number.isFinite(v) && v >= 0);
});
prueba('la celda más brillante es la del sol', () => {
  const k = R.brillante, punto = R.dx[k] * sol[0] + R.dy[k] * sol[1] + R.dz[k] * sol[2];
  assert.ok(punto > Math.cos((6 * Math.PI) / 180), `a ${Math.acos(punto) * 180 / Math.PI}° del sol`);
});
const M = (d) => P.medir(R, d[0], d[1], d[2], 55, 1.5);
prueba('hacia el sol mide más que en contra; el piso mide menos que el cielo', () => {
  const aFavor = M(sol), enContra = M([-sol[0], sol[1], -sol[2]].map((c, i, a) => c / Math.hypot(...a)));
  const arriba = M([0, 1, 0]), abajo = M([0, -1, 0]);
  console.log(`      media ${R.media.toFixed(3)} · sol ${aFavor.toFixed(3)} · contra ${enContra.toFixed(3)} · cenit ${arriba.toFixed(3)} · piso ${abajo.toFixed(3)}`);
  assert.ok(aFavor > enContra * 1.5, 'el lado del sol no destaca');
  assert.ok(arriba > abajo * 3, 'cielo y piso se parecen demasiado');
  assert.ok(abajo < R.media && R.media < aFavor);
});
prueba('la medición cambia suave al girar la cabeza (sin saltos)', () => {
  let anterior = null, saltoMax = 0;
  for (let g = 0; g <= 3600; g++) {                         // una vuelta en pasos de 0.1°
    const a = (g / 10) * Math.PI / 180, v = Math.log2(M([Math.sin(a), 0, -Math.cos(a)]));
    if (anterior !== null) saltoMax = Math.max(saltoMax, Math.abs(v - anterior));
    anterior = v;
  }
  console.log(`      salto máximo por 0.1° de giro: ${saltoMax.toFixed(4)} pasos`);
  assert.ok(saltoMax < 0.05, `salto de ${saltoMax} pasos`);
});
prueba('cono más ancho que la esfera o potencia 0 no truenan', () => {
  assert.ok(Number.isFinite(P.medir(R, 0, 0, -1, 89, 0)));
  assert.ok(Number.isFinite(P.medir(R, 0, 0, -1, 5, 8)));
});

console.log('exposición');
const A = { clave: 0.18, comp: 0, fuerza: 1, evmin: -6, evmax: 4, tclaro: 0.4, toscuro: 1.6 };
const evRef = P.evDeReferencia(R, A.clave);
prueba('mirar algo de brillo medio deja la exposición de referencia', () => assert.ok(cerca(P.evObjetivo(R.media, evRef, A), evRef, 1e-9)));
prueba('más brillo cierra, menos brillo abre, un paso por cada doble', () => {
  assert.ok(cerca(P.evObjetivo(R.media * 2, evRef, A), evRef - 1, 1e-9));
  assert.ok(cerca(P.evObjetivo(R.media / 4, evRef, A), evRef + 2, 1e-9));
});
prueba('respeta los topes, la fuerza y la compensación', () => {
  assert.ok(cerca(P.evObjetivo(R.media * 1e6, evRef, A), evRef - 6, 1e-9));
  assert.ok(cerca(P.evObjetivo(R.media / 1e6, evRef, A), evRef + 4, 1e-9));
  assert.ok(cerca(P.evObjetivo(R.media * 8, evRef, { ...A, fuerza: 0 }), evRef, 1e-9));
  assert.ok(cerca(P.evObjetivo(R.media * 4, evRef, { ...A, fuerza: 0.5 }), evRef - 1, 1e-9));
  assert.ok(cerca(P.evObjetivo(R.media, evRef, { ...A, comp: 1.5 }), evRef + 1.5, 1e-9));
});
prueba('adaptar: converge sin pasarse, y cerrar es más rápido que abrir', () => {
  let cerrando = 0, abriendo = 0;
  for (let i = 0; i < 36; i++) { cerrando = P.adaptar(cerrando, -2, 1 / 72, A); abriendo = P.adaptar(abriendo, 2, 1 / 72, A); }  // medio segundo
  console.log(`      tras 0.5 s: cerrando llegó a ${cerrando.toFixed(2)} de −2; abriendo a ${abriendo.toFixed(2)} de +2`);
  assert.ok(cerrando < 0 && cerrando > -2 && abriendo > 0 && abriendo < 2, 'se pasó o no se movió');
  assert.ok(Math.abs(cerrando) > Math.abs(abriendo) * 1.5, 'cerrar no es más rápido');
  let e = 0; for (let i = 0; i < 72 * 20; i++) e = P.adaptar(e, 2, 1 / 72, A);
  assert.ok(cerca(e, 2, 1e-4), `no convergió: ${e}`);
  assert.equal(P.adaptar(1, 3, 0, A), 1);
  assert.ok(Number.isFinite(P.adaptar(1, 3, 0.1, { ...A, toscuro: 0 })), 'tau 0 da NaN');
});
prueba('independiente de los cuadros por segundo (72 vs 120)', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 72; i++) a = P.adaptar(a, -3, 1 / 72, A);
  for (let i = 0; i < 120; i++) b = P.adaptar(b, -3, 1 / 120, A);
  assert.ok(cerca(a, b, 1e-9), `${a} vs ${b}`);
});
prueba('vuelta completa a 72 cps: dentro de topes, sin brincos, y lo más cerrado cae del lado del sol', () => {
  let ev = evRef, min = Infinity, azMin = 0, brinco = 0;
  const vueltas = 72 * 12;                                  // 12 s por vuelta
  for (let pasada = 0; pasada < 2; pasada++) for (let i = 0; i < vueltas; i++) {
    const a = (i / vueltas) * 2 * Math.PI, f = [Math.sin(a), 0, -Math.cos(a)];
    const nuevo = P.adaptar(ev, P.evObjetivo(M(f), evRef, A), 1 / 72, A);
    brinco = Math.max(brinco, Math.abs(nuevo - ev)); ev = nuevo;
    assert.ok(ev >= evRef + A.evmin - 1e-9 && ev <= evRef + A.evmax + 1e-9);
    if (pasada === 1 && ev < min) { min = ev; azMin = Math.atan2(f[2], f[0]); }
  }
  let dif = Math.abs(azMin - solAz); if (dif > Math.PI) dif = 2 * Math.PI - dif;
  console.log(`      lo más cerrado: ${(min - evRef).toFixed(2)} pasos, a ${(dif * 180 / Math.PI).toFixed(0)}° del azimut del sol; brinco máximo por cuadro ${brinco.toFixed(4)}`);
  assert.ok(dif < (25 * Math.PI) / 180, 'el mínimo no cae hacia el sol');
  assert.ok(brinco < 0.08, 'brinca entre cuadros');
});

console.log('enfoque: rayos');
// Tarjeta de 1.6 × 1 m, 2 m al frente (−Z), viendo hacia +Z.
const tarjeta = { c: [0, 1.55, -2], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], mx: 0.8, my: 0.5 };
const ojo = [0, 1.5, 0];
const haciaPunto = (p) => { const d = [p[0] - ojo[0], p[1] - ojo[1], p[2] - ojo[2]]; const n = Math.hypot(...d); return d.map((c) => c / n); };
prueba('de frente cruza a 2 m; por atrás también (es de dos caras)', () => {
  assert.ok(cerca(P.rayoContraRectangulo(ojo, [0, 0, -1], tarjeta), 2, 1e-12));
  assert.ok(cerca(P.rayoContraRectangulo([0, 1.5, -5], [0, 0, 1], tarjeta), 3, 1e-12));
});
prueba('no cruza: de espaldas, por fuera de la orilla, o paralelo', () => {
  assert.equal(P.rayoContraRectangulo(ojo, [0, 0, 1], tarjeta), Infinity);
  assert.equal(P.rayoContraRectangulo(ojo, haciaPunto([0.81, 1.55, -2]), tarjeta), Infinity);
  assert.ok(Number.isFinite(P.rayoContraRectangulo(ojo, haciaPunto([0.79, 1.55, -2]), tarjeta)));
  assert.equal(P.rayoContraRectangulo(ojo, haciaPunto([0, 2.06, -2]), tarjeta), Infinity);
  assert.equal(P.rayoContraRectangulo(ojo, [1, 0, 0], tarjeta), Infinity);
});
prueba('rectángulo girado y movido: el cruce cae donde debe (400 casos al azar)', () => {
  const rnd = semilla(21);
  for (let i = 0; i < 400; i++) {
    const g = rnd() * Math.PI * 2;
    const r = { c: [rnd() * 6 - 3, rnd() * 2, rnd() * 6 - 3], u: [Math.cos(g), 0, -Math.sin(g)], v: [0, 1, 0], n: [Math.sin(g), 0, Math.cos(g)], mx: 0.3 + rnd(), my: 0.2 + rnd() };
    const a = rnd() * 2 - 1, b = rnd() * 2 - 1;               // punto dentro del rectángulo
    const punto = [r.c[0] + a * r.mx * r.u[0] + b * r.my * r.v[0], r.c[1] + a * r.mx * r.u[1] + b * r.my * r.v[1], r.c[2] + a * r.mx * r.u[2] + b * r.my * r.v[2]];
    const o = [rnd() * 8 - 4, rnd() * 3, rnd() * 8 - 4];
    const d = [punto[0] - o[0], punto[1] - o[1], punto[2] - o[2]], largo = Math.hypot(...d);
    const lado = Math.abs((d[0] * r.n[0] + d[1] * r.n[1] + d[2] * r.n[2]) / largo);
    if (largo < 0.2 || lado < 0.05) continue;
    const t = P.rayoContraRectangulo(o, d.map((c) => c / largo), r);
    assert.ok(cerca(t, largo, 1e-9), `esperaba ${largo}, salió ${t}`);
  }
});
prueba('esfera: de frente cruza en su cara cercana; rozando por fuera, no', () => {
  const e = { c: [0, 1.5, -3], radio: 0.1 };
  assert.ok(cerca(P.rayoContraEsfera(ojo, [0, 0, -1], e), 2.9, 1e-12));
  assert.equal(P.rayoContraEsfera(ojo, haciaPunto([0.11, 1.5, -3]), e), Infinity);
  assert.equal(P.rayoContraEsfera(ojo, [0, 0, 1], e), Infinity);
});

console.log('enfoque: a dónde miras');
const esfera = { c: [-0.68, 0.89, -1.95], radio: 0.1 };
const lejana = { c: [6, 2.4, -6.6], u: [Math.SQRT1_2, 0, Math.SQRT1_2], v: [0, 1, 0], n: [-Math.SQRT1_2, 0, Math.SQRT1_2], mx: 1.8, my: 1.125 };
const mundo = [tarjeta, esfera, lejana];
prueba('mirando la tarjeta: 0.5 dioptrías (2 m)', () => assert.ok(cerca(P.dioptriasDeLaMirada(mundo, ojo, [0, 0, -1]), 0.5, 1e-12)));
prueba('mirando la esfera: su distancia', () => {
  const d = haciaPunto(esfera.c), dist = Math.hypot(esfera.c[0] - ojo[0], esfera.c[1] - ojo[1], esfera.c[2] - ojo[2]) - 0.1;
  assert.ok(cerca(P.dioptriasDeLaMirada(mundo, ojo, d), 1 / dist, 1e-9));
});
prueba('mirando la tarjeta lejana: su distancia', () => {
  const d = haciaPunto(lejana.c), dist = Math.hypot(lejana.c[0] - ojo[0], lejana.c[1] - ojo[1], lejana.c[2] - ojo[2]);
  assert.ok(cerca(P.dioptriasDeLaMirada(mundo, ojo, d), 1 / dist, 1e-9));
});
prueba('mirando al cielo o hacia atrás: infinito (0 dioptrías)', () => {
  assert.equal(P.dioptriasDeLaMirada(mundo, ojo, [0, 1, 0]), 0);
  assert.equal(P.dioptriasDeLaMirada(mundo, ojo, [0, 0, 1]), 0);
  assert.equal(P.dioptriasDeLaMirada(mundo, ojo, haciaPunto([-3, 4, -2])), 0);
});
prueba('por fuera de la orilla el foco se queda hasta unos 8°; a 11° ya se suelta', () => {
  const orilla = Math.atan2(0.8, 2);                          // ángulo de la orilla derecha
  const a = (grados) => { const g = orilla + (grados * Math.PI) / 180; return [Math.sin(g), 0.025, -Math.cos(g)].map((c, i, v) => c / Math.hypot(...v)); };
  for (const grados of [1, 2, 3, 5, 6.5, 7.5]) {
    const D = P.dioptriasDeLaMirada([tarjeta], ojo, a(grados));
    assert.ok(D > 0.4 && D < 0.5, `a ${grados}°: ${D}`);
  }
  assert.equal(P.dioptriasDeLaMirada([tarjeta], ojo, a(11)), 0);
  assert.equal(P.dioptriasDeLaMirada([tarjeta], ojo, a(2), [3.5]), P.dioptriasDeLaMirada([tarjeta], ojo, a(2)));
  assert.equal(P.dioptriasDeLaMirada([tarjeta], ojo, a(6), [3.5]), 0, 'con un solo anillo de 3.5° a 6° debe soltarse');
});
prueba('entre dos tarjetas a distinta distancia gana la más cercana del anillo que toca primero', () => {
  const cercana = { c: [-0.5, 1.5, -1], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], mx: 0.2, my: 0.2 };   // orilla derecha en x = −0.3 a 1 m
  const alFondo = { c: [0.9, 1.5, -6], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], mx: 0.5, my: 0.5 };    // orilla izquierda en x = 0.4 a 6 m
  const D = P.dioptriasDeLaMirada([cercana, alFondo], ojo, [0, 0, -1]);       // el centro pasa entre las dos
  assert.ok(cerca(D, 1 / Math.hypot(0.4, 6), 0.01), `esperaba la del fondo (queda a 3.8° del centro; la otra, a 16.7°): ${D}`);
});
prueba('nunca da negativo, NaN ni infinito (2000 miradas al azar)', () => {
  const rnd = semilla(33);
  for (let i = 0; i < 2000; i++) {
    const d = P.frenteDe(cuatAleatorio(rnd)), o = [rnd() * 6 - 3, rnd() * 3, rnd() * 6 - 3];
    const D = P.dioptriasDeLaMirada(mundo, o, d);
    assert.ok(Number.isFinite(D) && D >= 0 && D <= 20, `${D}`);
  }
});

console.log('enfoque: óptica');
prueba('pupila: sigue a la luz, raíz de 2 por paso, entre la mitad y el doble', () => {
  assert.ok(cerca(P.pupila(25, 1, 0), 0.025, 1e-12));
  assert.ok(cerca(P.pupila(25, 1, 1), 0.025 * Math.SQRT2, 1e-12));
  assert.ok(cerca(P.pupila(25, 1, -2), 0.0125, 1e-12));
  assert.ok(cerca(P.pupila(25, 1, -6), 0.0125, 1e-12) && cerca(P.pupila(25, 1, 9), 0.05, 1e-12));
  assert.ok(cerca(P.pupila(25, 0, 3), 0.025, 1e-12), 'con iris 0 no debe moverse');
  assert.ok(cerca(P.pupila(25, 0.5, 2), 0.025 * Math.SQRT2, 1e-12));
  assert.equal(P.pupila(0, 1, 2), 0);
});
prueba('círculo de confusión: pupila × dioptrías de desenfoque', () => {
  assert.equal(P.circuloDeConfusion(0.025, 0.5, 2), 0);
  assert.ok(cerca(P.circuloDeConfusion(0.025, 0.5, Infinity), 0.0125, 1e-12));
  assert.ok(cerca(P.circuloDeConfusion(0.025, 0.5, 0.9), 0.025 * (1 / 0.9 - 0.5), 1e-12));
  assert.ok(cerca(P.circuloDeConfusion(0.025, 0, 9), 0.025 / 9, 1e-12));
  assert.equal(P.circuloDeConfusion(0.05, 0, 0.1), 0.1);       // con tope
  // Coincide con la fórmula clásica de lente delgada (diámetro en el sensor / distancia focal) para un 50 mm a f/2.
  const f = 0.05, A = 0.025, sf = 2, s = 5;
  const enSensor = (A * f * Math.abs(s - sf)) / (s * (sf - f));
  const angular = enSensor / (f * sf / (sf - f));              // visto desde la lente: diámetro / distancia a la imagen
  assert.ok(cerca(P.circuloDeConfusion(A, 1 / sf, s), angular, 1e-9), `${P.circuloDeConfusion(A, 1 / sf, s)} vs ${angular}`);
});
prueba('margen del panel: mínimo si está enfocado, crece con el desenfoque y alcanza para cubrirlo', () => {
  const enFoco = P.margenDePanel(tarjeta, ojo, 0, 0.5);
  assert.ok(cerca(enFoco[0], 0.004, 1e-9) && cerca(enFoco[1], 0.004, 1e-9), enFoco.join());
  const fuera = P.margenDePanel(tarjeta, ojo, 0.025, 0);      // enfocando al infinito
  const radio = 0.5 * 0.0125 * 2;                             // radio del desenfoque sobre la tarjeta, en metros (centro)
  assert.ok(fuera[0] * 1.6 >= radio && fuera[1] * 1.0 >= radio, `${fuera} no cubre ${radio} m`);
  assert.ok(fuera[0] < 0.05 && fuera[1] < 0.08, `margen exagerado: ${fuera}`);
  const masAbierto = P.margenDePanel(tarjeta, ojo, 0.05, 0);
  assert.ok(masAbierto[0] > fuera[0] && masAbierto[1] > fuera[1]);
  const deCanto = P.margenDePanel({ ...tarjeta, u: [0, 0, -1], n: [1, 0, 0] }, ojo, 0.025, 0);
  assert.ok(deCanto.every(Number.isFinite) && deCanto[0] < 0.5, `de canto: ${deCanto}`);
});
prueba('fondo: sigma → blurriness de three.js y de regreso', () => {
  assert.equal(P.desenfoqueDeFondo(0), 0);
  for (const sigma of [0.004, 0.0078, 0.0156, 0.03]) {
    const b = P.desenfoqueDeFondo(sigma);
    assert.ok(cerca((1.16 * b) ** 2, sigma, 1e-12));
    const cara = 2 ** (-2 * Math.log2(1.16 * b));              // tamaño de cara del nivel que three.js elegiría
    assert.ok(cerca(cara, 1 / sigma, 1e-6), `sigma ${sigma}: cara ${cara}`);
  }
  assert.equal(P.desenfoqueDeFondo(50), 1);
  assert.equal(P.desenfoqueDeFondo(-1), 0);
});
prueba('el foco llega suave y no depende de los cuadros por segundo', () => {
  let a = 0.5, b = 0.5;
  for (let i = 0; i < 72; i++) a = P.adaptarFoco(a, 1.1, 1 / 72, 0.35);
  for (let i = 0; i < 120; i++) b = P.adaptarFoco(b, 1.1, 1 / 120, 0.35);
  assert.ok(cerca(a, b, 1e-9) && a > 1.0 && a < 1.1, `${a} vs ${b}`);
  assert.equal(P.adaptarFoco(0.5, 1.1, 0, 0.35), 0.5);
  assert.ok(Number.isFinite(P.adaptarFoco(0.5, 1.1, 0.1, 0)));
});

console.log('voltear: qué tarjeta miras');
prueba('al centro, la tarjeta; hacia la esfera, la esfera; al cielo, ninguna', () => {
  assert.equal(P.objetivoDeLaMirada(mundo, ojo, [0, 0, -1]), 0);
  assert.equal(P.objetivoDeLaMirada(mundo, ojo, haciaPunto(esfera.c)), 1);
  assert.equal(P.objetivoDeLaMirada(mundo, ojo, haciaPunto(lejana.c)), 2);
  assert.equal(P.objetivoDeLaMirada(mundo, ojo, [0, 1, 0]), -1);
  assert.equal(P.objetivoDeLaMirada([], ojo, [0, 0, -1]), -1);
});
prueba('rozando la orilla por fuera todavía la toma (los anillos), y más lejos la suelta', () => {
  // `grados` por fuera de la orilla derecha de la tarjeta, que queda a atan(0.8 / 2) del centro
  const a = (grados) => { const r = Math.atan(0.8 / 2) + (grados * Math.PI) / 180; return haciaPunto([2 * Math.tan(r), 1.5, -2]); };
  assert.equal(P.objetivoDeLaMirada([tarjeta], ojo, a(2)), 0);
  assert.equal(P.objetivoDeLaMirada([tarjeta], ojo, a(6)), 0);
  assert.equal(P.objetivoDeLaMirada([tarjeta], ojo, a(11)), -1);
});
prueba('coincide con el enfoque: toca algo justo cuando el enfoque encuentra distancia (2000 miradas al azar)', () => {
  const rnd = semilla(57);
  let tocadas = 0;
  for (let i = 0; i < 2000; i++) {
    const d = P.frenteDe(cuatAleatorio(rnd)), o = [rnd() * 6 - 3, rnd() * 3, rnd() * 6 - 3];
    const k = P.objetivoDeLaMirada(mundo, o, d), D = P.dioptriasDeLaMirada(mundo, o, d);
    assert.equal(k >= 0, D > 0, `índice ${k} con ${D} dioptrías`);
    if (k >= 0) tocadas++;
  }
  assert.ok(tocadas > 50, `muy pocas miradas tocaron algo: ${tocadas}`);
});

console.log('giro de la vista con la palanca');
prueba('ejeDePalanca: toma la palanca (ejes 2 y 3) y, si el control no la trae, el primer eje', () => {
  assert.equal(P.ejeDePalanca([0, 0, 0.7, -0.2]), 0.7);
  assert.equal(P.ejeDePalanca(new Float32Array([0, 0, -1, 0])), -1);
  assert.equal(P.ejeDePalanca([0.5, 0.1]), 0.5);
  assert.equal(P.ejeDePalanca([]), 0); assert.equal(P.ejeDePalanca(undefined), 0); assert.equal(P.ejeDePalanca([0.3]), 0);
  assert.equal(P.ejeDePalanca([0, 0, NaN, 0]), 0);
});
prueba('pasoDePalanca: un salto por empujón; hay que soltarla para el siguiente', () => {
  const estado = { armada: true };
  const serie = [0, 0.3, 0.59, 0.65, 0.9, 1, 0.5, 0.31, 0.2, -0.7, -1, 0, 0.61, 0.1, -0.6];
  assert.deepEqual(serie.map((x) => P.pasoDePalanca(estado, x)), [0, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, -1]);
});

// Modelo independiente de un espacio de referencia desplazado, como lo define WebXR: si el origen
// nuevo se pone en (t, R), medido en el espacio actual, lo que estaba en x pasa a estar en R⁻¹·(x − t).
// Es la regla del ejemplo de teletransporte de three.js: poner el origen en −P te lleva a P.
const conjugado = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const producto = (a, b) => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
function poseTrasGirar(pose, grados) {
  const o = P.origenParaGirar(pose.p, grados), inv = conjugado(o.orientacion);
  const [x, y, z] = rotar(inv, [pose.p.x - o.posicion.x, pose.p.y - o.posicion.y, pose.p.z - o.posicion.z]);
  return { p: { x, y, z }, q: producto(inv, pose.q), o };
}
const identidad = { x: 0, y: 0, z: 0, w: 1 };
const rumbo = (f) => (Math.atan2(f[0], -f[2]) * 180) / Math.PI;      // grados hacia la derecha, desde −Z
prueba('90° a la derecha: de mirar a −Z pasas a mirar a +X, sin moverte del sitio', () => {
  const d = poseTrasGirar({ p: { x: 0.3, y: 1.62, z: 0.2 }, q: identidad }, 90), f = P.frenteDe(d.q);
  assert.ok(cerca(f[0], 1, 1e-12) && cerca(f[1], 0, 1e-12) && cerca(f[2], 0, 1e-12), f.join());
  assert.ok(cerca(d.p.x, 0.3, 1e-12) && cerca(d.p.y, 1.62, 1e-12) && cerca(d.p.z, 0.2, 1e-12), JSON.stringify(d.p));
  assert.equal(d.o.posicion.w, 1); assert.equal(d.o.posicion.y, 0);
  // Lo que tenías enfrente (2 m hacia −Z) conserva sus coordenadas: ahora te queda a la izquierda.
  const derecha = [-f[2], 0, f[0]];                                  // frente × arriba
  assert.ok(-2 * derecha[2] < -1.99);
});
prueba('con grados negativos giras a la izquierda; 30° son 30°', () => {
  const f = P.frenteDe(poseTrasGirar({ p: { x: -1, y: 1.5, z: 2 }, q: identidad }, -90).q);
  assert.ok(cerca(f[0], -1, 1e-12) && cerca(f[2], 0, 1e-12), f.join());
  assert.ok(cerca(rumbo(P.frenteDe(poseTrasGirar({ p: { x: 0, y: 1.5, z: 0 }, q: identidad }, 30).q)), 30, 1e-9));
});
prueba('la cabeza no se desplaza, el cabeceo no cambia y el giro es el pedido (500 casos al azar)', () => {
  const rnd = semilla(91);
  for (let i = 0; i < 500; i++) {
    const antes = { p: { x: rnd() * 8 - 4, y: rnd() * 2, z: rnd() * 8 - 4 }, q: cuatAleatorio(rnd) };
    const grados = rnd() * 180 - 90, d = poseTrasGirar(antes, grados);
    assert.ok(cerca(d.p.x, antes.p.x, 1e-9) && cerca(d.p.y, antes.p.y, 1e-9) && cerca(d.p.z, antes.p.z, 1e-9), `se movió: ${JSON.stringify(d.p)}`);
    const f0 = P.frenteDe(antes.q), f1 = P.frenteDe(d.q);
    assert.ok(cerca(f1[1], f0[1], 1e-9), 'cambió el cabeceo');
    if (Math.hypot(f0[0], f0[2]) < 0.05) continue;
    const sobra = ((rumbo(f1) - rumbo(f0) - grados + 540) % 360) - 180;
    assert.ok(Math.abs(sobra) < 1e-6, `giró ${sobra}° de más`);
  }
});
prueba('doce saltos de 30° dan la vuelta completa; dos de 45° equivalen a uno de 90°', () => {
  const inicio = { p: { x: 0.7, y: 1.6, z: -0.4 }, q: cuatAleatorio(semilla(5)) };
  let pose = inicio;
  for (let i = 0; i < 12; i++) pose = poseTrasGirar(pose, 30);
  const f0 = P.frenteDe(inicio.q), f1 = P.frenteDe(pose.q);
  assert.ok(f0.every((v, i) => cerca(v, f1[i], 1e-9)) && cerca(pose.p.x, 0.7, 1e-9) && cerca(pose.p.z, -0.4, 1e-9), `${f0} vs ${f1}`);
  const a = P.frenteDe(poseTrasGirar(poseTrasGirar(inicio, 45), 45).q), b = P.frenteDe(poseTrasGirar(inicio, 90).q);
  assert.ok(a.every((v, i) => cerca(v, b[i], 1e-9)), `${a} vs ${b}`);
});

console.log('moverse: saltos, corrido, subir y bajar');
prueba('ejeVerticalDePalanca: el vertical de la palanca (eje 3) y, si el control no la trae, el segundo eje', () => {
  assert.equal(P.ejeVerticalDePalanca([0, 0, 0.7, -0.2]), -0.2);
  assert.equal(P.ejeVerticalDePalanca([0.5, 0.1]), 0.1);
  assert.equal(P.ejeVerticalDePalanca([]), 0); assert.equal(P.ejeVerticalDePalanca(undefined), 0);
  assert.equal(P.ejeVerticalDePalanca([0, 0, 0, NaN]), 0);
});
// El modelo de espacio desplazado, para trasladarse: la página pone el origen nuevo en −d, sin girarlo.
function poseTrasMover(pose, d) {
  return { p: { x: pose.p.x + d[0], y: pose.p.y + d[1], z: pose.p.z + d[2] }, q: pose.q };
}
const AJ = { giro: 30, paso: 0.5, vel: 1.5, velmax: 6 };
const estadosNuevos = () => ({ giro: { armada: true, vista: false, ultimo: 0 }, sube: { armada: true, desde: 0 }, mueve: { armada: true, desde: 0 } });
const DOS = (izq, der) => ({ visto: true, izq: { x: izq[0], y: izq[1] }, der: { x: der[0], y: der[1] }, sola: null });
const UNA = (p) => ({ visto: true, izq: null, der: null, sola: { x: p[0], y: p[1] } });
const AL_FRENTE = [0, -1];                                            // rumbo horizontal [x, z] de quien mira a −Z

prueba('velocidadDeCorrido: arranca en vel, sube parejo y llega a velmax a los 3 s', () => {
  assert.equal(P.velocidadDeCorrido(0, 1.5, 6), 1.5);
  assert.ok(cerca(P.velocidadDeCorrido(1.5, 1.5, 6), 3.75, 1e-12));
  assert.equal(P.velocidadDeCorrido(3, 1.5, 6), 6); assert.equal(P.velocidadDeCorrido(30, 1.5, 6), 6);
  assert.equal(P.velocidadDeCorrido(-1, 1.5, 6), 1.5);
  assert.equal(P.velocidadDeCorrido(2, 4, 1), 4, 'un tope más bajo que el arranque no frena');
  assert.ok(cerca(P.velocidadDeCorrido(1, 2, 4, 2), 3, 1e-12));
});
prueba('pulsoDePalanca: un salto al empujar; si sigue empujada 0.35 s, corre hasta que se suelta', () => {
  const e = { armada: true, desde: 0 };
  assert.deepEqual(P.pulsoDePalanca(e, 0.2, 0.9), { salto: 0, corrido: 0 });
  assert.deepEqual(P.pulsoDePalanca(e, 0.7, 1.0), { salto: 1, corrido: 0 });
  assert.deepEqual(P.pulsoDePalanca(e, 0.7, 1.2), { salto: 0, corrido: 0 }, 'todavía dentro de la espera');
  assert.ok(cerca(P.pulsoDePalanca(e, 0.9, 1.4).corrido, 0.05, 1e-12));
  assert.ok(cerca(P.pulsoDePalanca(e, 1, 2.35).corrido, 1, 1e-12));
  assert.ok(cerca(P.pulsoDePalanca(e, 0.5, 2.5).corrido, 1.15, 1e-12), 'a medio empujar sigue corriendo');
  assert.deepEqual(P.pulsoDePalanca(e, 0.2, 2.6), { salto: 0, corrido: 0 });
  assert.deepEqual(P.pulsoDePalanca(e, 0.7, 2.7), { salto: 1, corrido: 0 }, 'tras soltarla, el siguiente empujón vuelve a saltar');
  assert.deepEqual(P.pulsoDePalanca({ armada: true, desde: 0 }, NaN, 1), { salto: 0, corrido: 0 });
});
prueba('pasoConRepeticion: un giro al empujar y otro cada 0.45 s mientras siga empujada', () => {
  const e = { armada: true, ultimo: 0 };
  const serie = [[0.9, 10], [0.9, 10.2], [0.9, 10.46], [0.9, 10.6], [0.9, 10.92], [0.5, 11.4], [0.1, 11.5], [-0.9, 11.6], [-0.9, 11.7], [-0.9, 12.07]];
  assert.deepEqual(serie.map(([x, t]) => P.pasoConRepeticion(e, x, t)), [1, 0, 1, 0, 1, 0, 0, -1, 0, -1]);
});
prueba('rumboHorizontal: hacia dónde miras, aplanado; sin rumbo si miras derecho arriba o abajo', () => {
  assert.deepEqual(P.rumboHorizontal([0, 0, -1]), [0, -1]);
  const r = P.rumboHorizontal([0.6, 0.64, -0.48]);
  assert.ok(cerca(r[0], 0.6 / Math.hypot(0.6, 0.48), 1e-12) && cerca(Math.hypot(r[0], r[1]), 1, 1e-12));
  assert.equal(P.rumboHorizontal([0, 1, 0]), null); assert.equal(P.rumboHorizontal([0.01, -0.9999, 0.01]), null);
});
prueba('repartirPalancas: con los dos controles, izquierda y derecha; con uno, esa palanca hace todo', () => {
  const mando = (mano, ejes) => ({ handedness: mano, gamepad: { axes: ejes } });
  assert.deepEqual(P.repartirPalancas([mando('left', [0, 0, 0.1, -0.2]), mando('right', [0, 0, 0.3, 0.4])]), { visto: true, izq: { x: 0.1, y: -0.2 }, der: { x: 0.3, y: 0.4 }, sola: null });
  assert.deepEqual(P.repartirPalancas([mando('right', [0, 0, 0.3, 0.4])]), { visto: true, izq: null, der: null, sola: { x: 0.3, y: 0.4 } });
  assert.deepEqual(P.repartirPalancas([mando('left', [0.5, -0.6])]), { visto: true, izq: null, der: null, sola: { x: 0.5, y: -0.6 } }, 'un control con solo dos ejes');
  assert.deepEqual(P.repartirPalancas([]), { visto: false, izq: null, der: null, sola: null });
  assert.deepEqual(P.repartirPalancas([{ handedness: 'right' }, { handedness: 'left', gamepad: { axes: [] } }, null]), { visto: false, izq: null, der: null, sola: null }, 'sin palanca no cuentan');
  assert.deepEqual(P.repartirPalancas([mando('none', [0, 0, 0.1, 0]), mando('none', [0, 0, -0.8, 0.2])]).sola, { x: -0.8, y: 0.2 }, 'sin mano declarada: la más empujada');
});
prueba('dos controles, palanca derecha: un toque salta medio metro al frente, atrás o de lado, según tu rumbo', () => {
  for (const [palanca, espera_] of [[[0, -0.9], [0, 0, -0.5]], [[0, 0.9], [0, 0, 0.5]], [[0.9, 0], [0.5, 0, 0]], [[-0.9, 0], [-0.5, 0, 0]], [[0.7, -0.9], [0, 0, -0.5]], [[0.9, 0.7], [0.5, 0, 0]]]) {
    const m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, 0], palanca), AL_FRENTE, 10, 1 / 72, AJ);
    assert.ok(m.d.every((v, i) => cerca(v, espera_[i], 1e-12)) && m.saltos === 1 && m.grados === 0 && m.corre === false, `${palanca} → ${m.d}`);
  }
  const girado = P.rumboHorizontal(P.frenteDe({ x: 0, y: Math.sin(0.4), z: 0, w: Math.cos(0.4) }));   // mirando 0.8 rad a la izquierda
  const m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, 0], [0.9, 0]), girado, 10, 1 / 72, AJ);
  assert.ok(cerca(m.d[0], 0.5 * Math.cos(0.8), 1e-12) && cerca(m.d[2], -0.5 * Math.sin(0.8), 1e-12), 'a tu derecha, según hacia dónde miras');
});
prueba('dos controles, palanca derecha sostenida: tras el salto corre hacia donde apunta la palanca, cada vez más rápido', () => {
  const e = estadosNuevos(), dt = 1 / 72;
  let m = P.movimientoDelCuadro(e, DOS([0, 0], [0, -1]), AL_FRENTE, 10, dt, AJ);
  assert.equal(m.saltos, 1);
  m = P.movimientoDelCuadro(e, DOS([0, 0], [0, -1]), AL_FRENTE, 10.3, dt, AJ);
  assert.deepEqual([m.d, m.saltos, m.corre], [[0, 0, 0], 0, false], 'antes de 0.35 s no corre');
  m = P.movimientoDelCuadro(e, DOS([0, 0], [0, -1]), AL_FRENTE, 10.35 + 1e-9, dt, AJ);
  assert.ok(m.corre && m.saltos === 0 && cerca(m.d[2], -1.5 * dt, 1e-6) && m.d[0] === 0 && m.d[1] === 0, `arranca a 1.5 m/s: ${m.d}`);
  m = P.movimientoDelCuadro(e, DOS([0, 0], [0, -1]), AL_FRENTE, 13.35, dt, AJ);
  assert.ok(cerca(m.d[2], -6 * dt, 1e-9), 'a los 3 s va a 6 m/s');
  m = P.movimientoDelCuadro(e, DOS([0, 0], [0.5, -0.5]), AL_FRENTE, 14, dt, AJ);
  assert.ok(cerca(m.d[0], 6 * dt * 0.5, 1e-9) && cerca(m.d[2], -6 * dt * 0.5, 1e-9), 'en diagonal, de corrido sí va en diagonal');
  m = P.movimientoDelCuadro(e, DOS([0, 0], [1, -1]), AL_FRENTE, 14.1, dt, AJ);
  assert.ok(cerca(Math.hypot(m.d[0], m.d[2]), 6 * dt, 1e-9), 'una palanca a tope en diagonal no corre más que derecha');
  m = P.movimientoDelCuadro(e, DOS([0, 0], [0, 0]), AL_FRENTE, 14.2, dt, AJ);
  assert.deepEqual([m.d, m.corre], [[0, 0, 0], false], 'al soltarla se detiene');
});
prueba('dos controles, palanca izquierda: arriba y abajo te sube y te baja; a los lados gira; manda el eje más empujado', () => {
  let m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, -0.9], [0, 0]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0.5, 0], 1, 0]);
  m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, 0.9], [0, 0]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, -0.5, 0], 1, 0]);
  m = P.movimientoDelCuadro(estadosNuevos(), DOS([0.9, 0], [0, 0]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0, 0], 0, 30]);
  m = P.movimientoDelCuadro(estadosNuevos(), DOS([-0.9, 0.5], [0, 0]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0, 0], 0, -30], 'más a un lado que hacia atrás: gira y no baja');
  m = P.movimientoDelCuadro(estadosNuevos(), DOS([0.5, -0.9], [0, 0]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0.5, 0], 1, 0], 'más hacia arriba que a un lado: sube y no gira');
  const e = estadosNuevos(), dt = 1 / 72;
  P.movimientoDelCuadro(e, DOS([0, -1], [0, 0]), AL_FRENTE, 10, dt, AJ);
  m = P.movimientoDelCuadro(e, DOS([0, -1], [0, 0]), AL_FRENTE, 13.35, dt, AJ);
  assert.ok(m.corre && cerca(m.d[1], 0.6 * 6 * dt, 1e-9) && m.d[0] === 0 && m.d[2] === 0, `de corrido sube a 0.6 de la velocidad: ${m.d}`);
});
prueba('dos controles a la vez: subir con la izquierda y avanzar con la derecha en el mismo cuadro; y sin rumbo, solo se sube', () => {
  let m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, -0.9], [0, -0.9]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos], [[0, 0.5, -0.5], 2]);
  m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, -0.9], [0, -0.9]), null, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos], [[0, 0.5, 0], 1], 'mirando al cenit no hay hacia dónde avanzar, pero sí se puede subir');
});
prueba('un solo control: a los lados gira y adelante o atrás avanza, como en la 0.2', () => {
  let m = P.movimientoDelCuadro(estadosNuevos(), UNA([0, -0.9]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0, -0.5], 1, 0]);
  m = P.movimientoDelCuadro(estadosNuevos(), UNA([0, 0.9]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0, 0.5], 1, 0]);
  m = P.movimientoDelCuadro(estadosNuevos(), UNA([0.9, 0]), AL_FRENTE, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos, m.grados], [[0, 0, 0], 0, 30]);
  m = P.movimientoDelCuadro(estadosNuevos(), UNA([0, -0.9]), null, 10, 1 / 72, AJ);
  assert.deepEqual([m.d, m.saltos], [[0, 0, 0], 0], 'sin rumbo no avanza');
  const e = estadosNuevos();
  P.movimientoDelCuadro(e, UNA([0, -1]), AL_FRENTE, 10, 1 / 72, AJ);
  m = P.movimientoDelCuadro(e, UNA([0, -1]), AL_FRENTE, 13.35, 1 / 72, AJ);
  assert.ok(m.corre && cerca(m.d[2], -6 / 72, 1e-9) && m.d[1] === 0, 'sostenida también corre, sin subir');
});
prueba('cada cosa se apaga por separado: giro=0 no gira, paso=0 no salta, vel=0 no corre', () => {
  let m = P.movimientoDelCuadro(estadosNuevos(), DOS([0.9, 0], [0, 0]), AL_FRENTE, 10, 1 / 72, { ...AJ, giro: 0 });
  assert.equal(m.grados, 0);
  m = P.movimientoDelCuadro(estadosNuevos(), DOS([0, -0.9], [0, -0.9]), AL_FRENTE, 10, 1 / 72, { ...AJ, paso: 0 });
  assert.deepEqual([m.d, m.saltos], [[0, 0, 0], 0]);
  const e = estadosNuevos(), sinCorrer = { ...AJ, vel: 0 };
  P.movimientoDelCuadro(e, DOS([0, -1], [0, -1]), AL_FRENTE, 10, 1 / 72, sinCorrer);
  m = P.movimientoDelCuadro(e, DOS([0, -1], [0, -1]), AL_FRENTE, 12, 1 / 72, sinCorrer);
  assert.deepEqual([m.d, m.saltos, m.corre], [[0, 0, 0], 0, false]);
  const e2 = estadosNuevos(), sinSaltar = { ...AJ, paso: 0 };
  P.movimientoDelCuadro(e2, DOS([0, 0], [0, -1]), AL_FRENTE, 10, 1 / 72, sinSaltar);
  m = P.movimientoDelCuadro(e2, DOS([0, 0], [0, -1]), AL_FRENTE, 11, 1 / 72, sinSaltar);
  assert.ok(m.corre && m.d[2] < 0, 'sin saltos, sostenerla todavía corre');
});
prueba('lo que te mueves es justo lo que cambia tu pose: ir y volver te deja donde estabas (300 casos al azar)', () => {
  const rnd = semilla(77);
  for (let i = 0; i < 300; i++) {
    const pose = { p: { x: rnd() * 8 - 4, y: rnd() * 2, z: rnd() * 8 - 4 }, q: cuatAleatorio(rnd) };
    const rumbo = P.rumboHorizontal(P.frenteDe(pose.q));
    if (!rumbo) continue;
    const ida = P.movimientoDelCuadro(estadosNuevos(), DOS([0, -0.9], [0.9, 0]), rumbo, 5, 1 / 72, AJ);
    const vuelta = P.movimientoDelCuadro(estadosNuevos(), DOS([0, 0.9], [-0.9, 0]), rumbo, 5, 1 / 72, AJ);
    const fin = poseTrasMover(poseTrasMover(pose, ida.d), vuelta.d);
    assert.ok(cerca(fin.p.x, pose.p.x, 1e-9) && cerca(fin.p.y, pose.p.y, 1e-9) && cerca(fin.p.z, pose.p.z, 1e-9));
    assert.ok(cerca(Math.hypot(ida.d[0], ida.d[2]), 0.5, 1e-9) && cerca(ida.d[1], 0.5, 1e-12), 'medio metro de lado y medio hacia arriba');
    assert.ok(cerca(ida.d[0] * rumbo[0] + ida.d[2] * rumbo[1], 0, 1e-9), 'de lado es perpendicular a tu rumbo');
  }
});

console.log('figuras, paneles y cables');
prueba('alAncla y delAncla: una deshace a la otra, con la misma convención de giro que three.js', () => {
  const a = P.delAncla({ x: 1, y: 2, z: 3, giroY: Math.PI / 2 }, [1, 0, 0]);
  assert.ok(cerca(a[0], 1, 1e-12) && cerca(a[1], 2, 1e-12) && cerca(a[2], 2, 1e-12), `girar +90° sobre Y lleva +X a −Z: ${a}`);
  const rnd = semilla(4);
  for (let i = 0; i < 200; i++) {
    const marco = { x: rnd() * 6 - 3, y: rnd() * 2, z: rnd() * 6 - 3, giroY: rnd() * 7 - 3.5 }, p = [rnd() * 4 - 2, rnd() * 4 - 2, rnd() * 4 - 2];
    const ida = P.alAncla(marco, P.delAncla(marco, p)), vuelta = P.delAncla(marco, P.alAncla(marco, p));
    assert.ok(ida.every((v, k) => cerca(v, p[k], 1e-9)) && vuelta.every((v, k) => cerca(v, p[k], 1e-9)));
  }
});
prueba('puertosDePanel: ocho conectores, dos por lado, a un tercio y a dos tercios, cada uno saliendo de su orilla', () => {
  const ps = P.puertosDePanel(1.2, 0.8);
  assert.equal(ps.length, 8);
  for (const [n, eje, fijo, libres] of [[[0, 1], 1, 0.4, [-0.2, 0.2]], [[0, -1], 1, -0.4, [-0.2, 0.2]], [[-1, 0], 0, -0.6, [-0.4 / 3, 0.4 / 3]], [[1, 0], 0, 0.6, [-0.4 / 3, 0.4 / 3]]]) {
    const lado = ps.filter((q) => q.n[0] === n[0] && q.n[1] === n[1]);
    assert.equal(lado.length, 2, `dos por lado (${n})`);
    assert.ok(lado.every((q) => cerca(q.p[eje], fijo, 1e-12)), 'sobre la orilla');
    assert.deepEqual(lado.map((q) => q.p[1 - eje]).sort((a, b) => a - b).map((v) => Math.round(v * 1e9)), libres.map((v) => Math.round(v * 1e9)));
  }
});
prueba('delPanel: un punto del panel puesto en el marco donde vive, y un rumbo que solo gira', () => {
  const panel = { x: 2, y: 1, z: -3, giroY: Math.PI / 2 };
  const p = P.delPanel(panel, [0.6, 0.1]), n = P.delPanel(panel, [1, 0], true);
  assert.ok(cerca(p[0], 2, 1e-12) && cerca(p[1], 1.1, 1e-12) && cerca(p[2], -3.6, 1e-12), `${p}`);
  assert.ok(cerca(n[0], 0, 1e-12) && n[1] === 0 && cerca(n[2], -1, 1e-12), `${n}`);
  assert.deepEqual(P.delPanel({ x: 5, y: 6, z: 7, giroY: 0.3 }, [0, 1], true), [0, 1, -0]);
});
prueba('curvaDeCable: sale de cada conector derecho hacia donde apunta; el tramo recto crece con la distancia, con mínimo y tope', () => {
  const c = P.curvaDeCable([0, 0, 0], [1, 0, 0], [1, 0, 0], [0, 1, 0]);
  assert.deepEqual(c[0], [0, 0, 0]); assert.deepEqual(c[3], [1, 0, 0]);
  assert.ok(cerca(c[1][0], 0.4, 1e-12) && c[1][1] === 0 && cerca(c[2][1], 0.4, 1e-12) && c[2][0] === 1);
  assert.ok(cerca(P.curvaDeCable([0, 0, 0], [1, 0, 0], [0.1, 0, 0], [1, 0, 0])[1][0], 0.12, 1e-12), 'mínimo 12 cm');
  assert.ok(cerca(P.curvaDeCable([0, 0, 0], [1, 0, 0], [20, 0, 0], [1, 0, 0])[1][0], 1.5, 1e-12), 'tope 1.5 m');
});
prueba('apuntado: el punto mejor centrado en el rayo, con su distancia; nada si el rayo pasa lejos o el punto queda atrás', () => {
  const o = [0, 0, 0], d = [0, 0, -1];
  assert.deepEqual(P.apuntado([[0, 0, -2]], o, d, 0.1), { i: 0, t: 2 });
  assert.equal(P.apuntado([[0.11, 0, -2]], o, d, 0.1).i, -1);
  assert.equal(P.apuntado([[0, 0, 2]], o, d, 0.1).i, -1, 'atrás del control');
  assert.equal(P.apuntado([], o, d, 0.1).i, -1);
  assert.equal(P.apuntado([[0.09, 0, -1], [0.02, 0, -3], [0.5, 0, -2]], o, d, 0.1).i, 1, 'gana el más centrado, no el más cercano');
  assert.equal(P.apuntado([[0.11, 0, -2]], o, d, 0.04, 5).i, 0, 'con grados, el radio crece con la distancia');
  assert.equal(P.apuntado([[0.03, 0, -0.2]], o, d, 0.04, 5).i, 0, '…y de cerca vale el radio fijo');
  assert.equal(P.apuntado([[0.05, 0, -0.2]], o, d, 0.04, 5).i, -1);
});
prueba('puntoEnRectangulo: dónde pega el rayo, medido desde el centro; coincide con rayoContraRectangulo (300 casos al azar)', () => {
  const r = { c: [0, 1, -2], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], mx: 0.6, my: 0.4 };
  const h = P.puntoEnRectangulo([0.2, 1.1, 0], [0, 0, -1], r);
  assert.ok(cerca(h.t, 2, 1e-12) && cerca(h.x, 0.2, 1e-12) && cerca(h.y, 0.1, 1e-12), JSON.stringify(h));
  assert.equal(P.puntoEnRectangulo([0.7, 1, 0], [0, 0, -1], r), null, 'fuera por un lado');
  assert.equal(P.puntoEnRectangulo([0, 1, 0], [1, 0, 0], r), null, 'paralelo');
  assert.equal(P.puntoEnRectangulo([0, 1, 0], [0, 0, 1], r), null, 'detrás');
  assert.ok(P.puntoEnRectangulo([0, 1, -4], [0, 0, 1], r), 'por la espalda también pega');
  const rnd = semilla(31);
  let pegaron = 0;
  for (let i = 0; i < 300; i++) {
    const panel = { x: rnd() * 2 - 1, y: 1 + rnd(), z: -2 - rnd(), giroY: rnd() * 2 - 1 };
    const rect = P.rectanguloDePanel(panel, { mx: 0.6, my: 0.4 });
    const o = [rnd() - 0.5, 1 + rnd(), 0.5], obj = [panel.x + rnd() * 1.6 - 0.8, panel.y + rnd() * 1.2 - 0.6, panel.z];
    const dd = [obj[0] - o[0], obj[1] - o[1], obj[2] - o[2]], n = Math.hypot(...dd), dir = dd.map((v) => v / n);
    const a = P.puntoEnRectangulo(o, dir, rect), b = P.rayoContraRectangulo(o, dir, rect);
    assert.equal(a === null, b === Infinity);
    if (a) {
      pegaron++;
      assert.ok(cerca(a.t, b, 1e-9));
      const p = [0, 1, 2].map((k) => rect.c[k] + rect.u[k] * a.x + rect.v[k] * a.y);
      assert.ok(p.every((v, k) => cerca(v, o[k] + dir[k] * a.t, 1e-9)), 'el punto está sobre el rayo y sobre el rectángulo');
    }
  }
  assert.ok(pegaron > 60 && pegaron < 290, String(pegaron));
});
prueba('rectanguloDePanel: ejes a escuadra, con la normal hacia donde mira el panel; alReves lo voltea; el centro se corre sobre el panel', () => {
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rnd = semilla(9);
  for (let i = 0; i < 100; i++) {
    const panel = { x: rnd() * 4 - 2, y: rnd() * 2, z: rnd() * 4 - 2, giroY: rnd() * 7 - 3.5 };
    for (const alReves of [false, true]) {
      const r = P.rectanguloDePanel(panel, { x: 0.3, y: -0.2, z: 0.06, mx: 0.5, my: 0.3, alReves });
      const n = cruz(r.u, r.v), k = alReves ? -1 : 1;
      assert.ok(n.every((v, j) => cerca(v, r.n[j], 1e-12)), 'u × v = n');
      assert.ok(cerca(r.n[0], k * Math.sin(panel.giroY), 1e-12) && cerca(r.n[2], k * Math.cos(panel.giroY), 1e-12));
      const esperado = [panel.x + 0.3 * Math.cos(panel.giroY) + 0.06 * Math.sin(panel.giroY), panel.y - 0.2, panel.z - 0.3 * Math.sin(panel.giroY) + 0.06 * Math.cos(panel.giroY)];
      assert.ok(r.c.every((v, j) => cerca(v, esperado[j], 1e-12)));
      const enPlano = P.delPanel(panel, [0.3, -0.2]);
      assert.ok(cerca(Math.hypot(r.c[0] - enPlano[0], r.c[1] - enPlano[1], r.c[2] - enPlano[2]), 0.06, 1e-12), 'a 6 cm del plano del panel');
    }
  }
});
prueba('giroParaVer y detrasDePanel: un panel girado para verte te da la cara; lo que queda del otro lado está detrás', () => {
  const rnd = semilla(12);
  for (let i = 0; i < 200; i++) {
    const pos = [rnd() * 6 - 3, rnd() * 2, rnd() * 6 - 3], tu = [rnd() * 6 - 3, rnd() * 2, rnd() * 6 - 3];
    if (Math.hypot(tu[0] - pos[0], tu[2] - pos[2]) < 0.1) continue;
    const panel = { x: pos[0], y: pos[1], z: pos[2], giroY: P.giroParaVer(pos, tu) };
    const r = P.rectanguloDePanel(panel, { mx: 1, my: 1 }), h = [tu[0] - pos[0], tu[2] - pos[2]], largo = Math.hypot(...h);
    assert.ok(cerca((r.n[0] * h[0] + r.n[2] * h[1]) / largo, 1, 1e-9), 'la normal apunta hacia ti');
    assert.equal(P.detrasDePanel(panel, tu), false);
    assert.equal(P.detrasDePanel(panel, [2 * pos[0] - tu[0], tu[1], 2 * pos[2] - tu[2]]), true);
  }
});

console.log('tablero: nombres, teclado y guardado');
prueba('letraDePanel: A, B, … Z, AA, AB, …', () => {
  assert.deepEqual([0, 1, 25, 26, 27, 51, 52, 701, 702].map(P.letraDePanel), ['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA']);
});
prueba('teclasDelTeclado: 43 teclas (44 con la del visor), todas dentro de la tabla, sin encimarse y con nombre único', () => {
  for (const conSistema of [false, true]) {
    const { teclas, ancho, alto } = P.teclasDelTeclado(conSistema);
    assert.equal(teclas.length, conSistema ? 44 : 43);
    assert.ok(cerca(ancho, 0.96, 1e-12) && cerca(alto, 0.62, 1e-12));
    assert.equal(new Set(teclas.map((t) => t.id)).size, teclas.length);
    assert.equal(teclas.some((t) => t.id === 'sistema'), conSistema);
    for (const id of ['Ñ', '0', '-', 'espacio', 'borrar', 'listo']) assert.ok(teclas.some((t) => t.id === id), id);
    for (const t of teclas) {
      assert.ok(Math.abs(t.x) + t.w / 2 <= ancho / 2 - 0.03 + 1e-9 && t.y - t.h / 2 >= -alto / 2 + 0.03 - 1e-9 && t.y + t.h / 2 <= alto / 2 - 0.03 - 0.11 + 1e-9, `${t.id} se sale`);
      assert.equal(P.teclaEn(teclas, t.x, t.y), t, 'cada tecla se encuentra en su centro');
      for (const o of teclas) if (o !== t) assert.ok(Math.abs(o.x - t.x) >= (o.w + t.w) / 2 - 1e-9 || Math.abs(o.y - t.y) >= (o.h + t.h) / 2 - 1e-9, `${t.id} y ${o.id} se enciman`);
    }
    assert.equal(P.teclaEn(teclas, 0, alto / 2 - 0.08), null, 'la franja de lectura no es tecla');
    assert.equal(P.teclaEn(teclas, ancho / 2 - 0.01, 0), null, 'el margen tampoco');
    assert.ok(cerca(teclas.filter((t) => t.id.length > 1).reduce((s, t) => s + t.w, 0), 0.9, 1e-12), 'el renglón de abajo llena las diez columnas');
  }
});
prueba('aplicarTecla: agrega letras hasta el tope, borra de una en una y no deja espacios al inicio ni dobles', () => {
  assert.equal(P.aplicarTecla('CAS', 'A', 28), 'CASA');
  assert.equal(P.aplicarTecla('CASA', 'borrar', 28), 'CAS'); assert.equal(P.aplicarTecla('', 'borrar', 28), '');
  assert.equal(P.aplicarTecla('CASA', 'espacio', 28), 'CASA '); assert.equal(P.aplicarTecla('CASA ', 'espacio', 28), 'CASA '); assert.equal(P.aplicarTecla('', 'espacio', 28), '');
  assert.equal(P.aplicarTecla('ABC', 'D', 3), 'ABC'); assert.equal(P.aplicarTecla('ABC', 'espacio', 3), 'ABC');
  assert.equal(P.aplicarTecla('ABC', 'listo', 28), 'ABC'); assert.equal(P.aplicarTecla('ABC', 'sistema', 28), 'ABC');
  assert.equal(P.aplicarTecla('NI', 'Ñ', 28), 'NIÑ');
  assert.equal(P.aplicarTecla('A😀', 'borrar', 28), 'A', 'un emoji dictado se borra entero');
});
prueba('limpiarTitulo: una sola línea, sin caracteres de control, un espacio entre palabras, sin orillas y con tope', () => {
  assert.equal(P.limpiarTitulo('  Casa   Lomas \n', 28), 'Casa Lomas');
  assert.equal(P.limpiarTitulo('a\tb\u0000c\u007fd', 28), 'a b c d');
  assert.equal(P.limpiarTitulo('Un título larguísimo que no cabe en el panel', 28), 'Un título larguísimo que no');
  assert.equal([...P.limpiarTitulo('😀'.repeat(40), 28)].length, 28, 'el tope cuenta letras, no pedazos de emoji');
  for (const v of [7, null, undefined, {}, ['x']]) assert.equal(P.limpiarTitulo(v, 28), '');
  assert.equal(P.limpiarTitulo('   ', 28), '');
});
const LIM = { paneles: 40, figuras: 300, tipos: 8, puertos: 8, titulo: 28 };
prueba('empacarTablero y leerTablero: lo guardado se recupera igual, al milímetro', () => {
  const paneles = [{ titulo: 'Casa Lomas', p: [0.12345, -0.05, 1.98765], giro: 1.23456 }, { titulo: '', p: [-1, 0, 2], giro: -2 }];
  const cables = [[0, 3, 1, 6]], figuras = [{ tipo: 0, p: [0.1, -0.5, 1.2] }, { tipo: 7, p: [0.33333, 0, 0] }];
  const paquete = P.empacarTablero(paneles, cables, figuras), texto = JSON.stringify(paquete);
  assert.equal(paquete.v, 1);
  assert.deepEqual(paquete.paneles[0], { t: 'Casa Lomas', p: [0.123, -0.05, 1.988], g: 1.235 });
  const leido = P.leerTablero(JSON.parse(texto), LIM);
  assert.deepEqual(leido, { paneles: [{ titulo: 'Casa Lomas', p: [0.123, -0.05, 1.988], giro: 1.235 }, { titulo: '', p: [-1, 0, 2], giro: -2 }], cables: [[0, 3, 1, 6]], figuras: [{ tipo: 0, p: [0.1, -0.5, 1.2] }, { tipo: 7, p: [0.333, 0, 0] }] });
  assert.deepEqual(P.leerTablero({ v: 1, paneles: [], cables: [], figuras: [] }, LIM), { paneles: [], cables: [], figuras: [] }, 'un tablero vacío es válido');
});
prueba('leerTablero: lo que no tiene sentido da null, y lo dudoso se descarta sin tumbar lo demás', () => {
  const bueno = { v: 1, paneles: [{ t: 'A', p: [0, 0, 0], g: 0 }, { t: 'B', p: [1, 0, 0], g: 0 }], cables: [], figuras: [] };
  for (const malo of [null, 7, 'x', [], { v: 2, paneles: [], cables: [], figuras: [] }, { v: 1, paneles: {}, cables: [], figuras: [] }, { v: 1, paneles: [], cables: [] }, { v: 1, paneles: [], cables: 'x', figuras: [] },
    { ...bueno, paneles: [{ t: 'A', p: [0, 0], g: 0 }] }, { ...bueno, paneles: [{ t: 'A', p: [0, 0, NaN], g: 0 }] }, { ...bueno, paneles: [{ t: 'A', p: [0, 0, 5000], g: 0 }] }, { ...bueno, paneles: [{ t: 'A', p: [0, 0, 0], g: '1' }] }, { ...bueno, paneles: [null] }]) {
    assert.equal(P.leerTablero(malo, LIM), null, JSON.stringify(malo));
  }
  const cables = [[0, 1, 1, 2], [0, 1, 1, 3], [1, 2, 0, 5], [0, 9, 1, 0], [0, 0, 0, 4], [0, 0, 5, 0], [0, -1, 1, 0], 'x', [1.5, 0, 0, 0], [0, 0, 1], [0, 7, 1, 7]];
  assert.deepEqual(P.leerTablero({ ...bueno, cables }, LIM).cables, [[0, 1, 1, 2], [0, 7, 1, 7]], 'un cable por conector, entre paneles distintos que existan');
  const figuras = [{ k: 3, p: [0, 0, 0] }, { k: 8, p: [0, 0, 0] }, { k: -1, p: [0, 0, 0] }, { k: 1.5, p: [0, 0, 0] }, { k: 1, p: [0, 0, 'x'] }, null, 'x', { k: 7, p: [1, 2, 3] }];
  assert.deepEqual(P.leerTablero({ ...bueno, figuras }, LIM).figuras, [{ tipo: 3, p: [0, 0, 0] }, { tipo: 7, p: [1, 2, 3] }]);
  const muchos = { v: 1, paneles: Array.from({ length: 60 }, (_, i) => ({ t: `P${i}`, p: [i, 0, 0], g: 0 })), cables: [[0, 0, 59, 0], [0, 1, 39, 0]], figuras: Array.from({ length: 400 }, () => ({ k: 0, p: [0, 0, 0] })) };
  const recortado = P.leerTablero(muchos, LIM);
  assert.deepEqual([recortado.paneles.length, recortado.figuras.length, recortado.cables], [40, 300, [[0, 1, 39, 0]]], 'los topes se respetan, y un cable hacia un panel que no entró se descarta');
  assert.equal(P.leerTablero({ ...bueno, paneles: [{ t: '  largo '.repeat(20), p: [0, 0, 0], g: 0 }] }, LIM).paneles[0].titulo.length <= 28, true);
});

console.log('plano negro en el entorno');
const RAD = Math.PI / 180;
const haciaAzEl = (az, el) => [Math.cos(el * RAD) * Math.cos(az * RAD), Math.sin(el * RAD), Math.cos(el * RAD) * Math.sin(az * RAD)];
prueba('cubre la fracción pedida de toda la esfera, esté donde esté', () => {
  const ancho = 512, alto = 256;
  for (const fraccion of [0.05, 1 / 9, 0.125, 0.25]) {
    for (const [az, el] of [[0, 90], [40, 65], [-120, 65], [170, 30], [10, 0]]) {
      const datos = new Float32Array(ancho * alto * 4).fill(1);
      const n = P.pintarPlano(datos, ancho, alto, haciaAzEl(az, el), fraccion, 0.25);
      let cubierto = 0, contados = 0, llenos = 0;
      for (let y = 0; y < alto; y++) {
        const w = Math.cos((0.5 - (y + 0.5) / alto) * Math.PI) * (Math.PI / alto) * ((2 * Math.PI) / ancho);
        for (let x = 0; x < ancho; x++) {
          const v = datos[(y * ancho + x) * 4];                     // 1 = sin tocar, 0.25 = plano lleno, en medio = orilla difuminada
          assert.ok(v >= 0.25 - 1e-6 && v <= 1 + 1e-6, `valor fuera de rango: ${v}`);
          if (v < 1) { cubierto += w * ((1 - v) / 0.75); contados++; if (v === 0.25) llenos++; }
        }
      }
      assert.ok(n >= contados && n - contados < 0.02 * n, `tocó ${n} y cambió ${contados}`);
      assert.ok(llenos > 0.6 * contados && llenos < contados, `llenos ${llenos} de ${contados}: debe haber interior y orilla`);
      assert.ok(Math.abs(cubierto / (4 * Math.PI) / fraccion - 1) < 0.02, `pedí ${fraccion} hacia (${az}°, ${el}°) y cubrió ${cubierto / (4 * Math.PI)}`);
    }
  }
});
prueba('pinta solo rojo, verde y azul; en el cenit llega a 36° por sus ejes y a 46° por las esquinas', () => {
  const ancho = 256, alto = 128, datos = new Float32Array(ancho * alto * 4).fill(1);
  P.pintarPlano(datos, ancho, alto, [0, 1, 0], 1 / 9, 0.5);
  assert.deepEqual(Array.from(datos.slice(0, 4)), [0.5, 0.5, 0.5, 1]);            // la fila 0 es el cenit; el alfa no se toca
  assert.equal(datos[(alto - 1) * ancho * 4], 1);                                  // el nadir no se toca
  const fila = (el) => Math.floor((0.5 - el / 180) * alto);
  for (let x = 0; x < ancho; x++) {
    assert.equal(datos[(fila(60) * ancho + x) * 4], 0.5, `a 30° del cenit debe estar pintado (columna ${x})`);
    assert.equal(datos[(fila(40) * ancho + x) * 4], 1, `a 50° del cenit ya no (columna ${x})`);
  }
});
prueba('la medición lo ve: mirándolo, la exposición quiere abrirse hasta el tope; de espaldas no cambia', () => {
  const ancho = 512, alto = 256, datos = new Float32Array(ancho * alto * 4).fill(1);
  const centro = [0, Math.sin(65 * RAD), -Math.cos(65 * RAD)];                     // alto y hacia −Z
  const limpio = P.crearRejilla(datos, ancho, alto, (v) => v);
  P.pintarPlano(datos, ancho, alto, centro, 0.11, limpio.media / 64);   // datos lineales: sin leer ni escribir
  const R = P.crearRejilla(datos, ancho, alto, (v) => v);
  const A = { clave: 0.18, fuerza: 1, evmin: -6, evmax: 4, comp: 0 };
  const evRef = P.evDeReferencia(limpio, A.clave);
  const alPlano = P.medir(R, centro[0], centro[1], centro[2], 55, 1.5), deEspaldas = P.medir(R, 0, 0, 1, 55, 1.5);
  console.log(`      mirando el plano se mide ${alPlano.toFixed(4)} (el entorno vale 1): ${Math.log2(1 / alPlano).toFixed(1)} pasos más oscuro`);
  assert.ok(alPlano < 0.08, `mirando el plano se midió ${alPlano}`);
  assert.ok(cerca(deEspaldas, 1, 1e-6), `de espaldas se midió ${deEspaldas}`);
  assert.ok(cerca(P.evObjetivo(alPlano, evRef, A) - evRef, 4, 1e-9), `abre ${P.evObjetivo(alPlano, evRef, A) - evRef} pasos`);
  assert.ok(cerca(P.evObjetivo(deEspaldas, evRef, A), evRef, 1e-6));
  assert.equal(R.brillante >= 0, true);
});

prueba('la orilla se difumina de afuera hacia adentro sin brincos, también con datos en otro formato', () => {
  const ancho = 1024, alto = 512, datos = new Float32Array(ancho * alto * 4).fill(2);
  // «formato» de mentiras: se guarda el doble del valor lineal
  P.pintarPlano(datos, ancho, alto, [0, 0, -1], 1 / 9, 0.01, (v) => v / 2, (v) => v * 2);
  const fila = alto / 2, col0 = Math.floor(0.25 * ancho);                          // el horizonte, mirando a −Z (azimut −90°)
  const perfil = [];
  for (let x = col0; x < col0 + 160; x++) perfil.push(datos[(fila * ancho + x) * 4] / 2);
  assert.ok(cerca(perfil[0], 0.01, 1e-9), `el centro debe ser plano lleno: ${perfil[0]}`);
  assert.ok(cerca(perfil[perfil.length - 1], 1, 1e-9), `lejos del plano no se toca: ${perfil[perfil.length - 1]}`);
  let orilla = 0;
  for (let k = 1; k < perfil.length; k++) {
    assert.ok(perfil[k] >= perfil[k - 1] - 1e-9, 'la orilla debe subir sin regresarse');
    assert.ok(perfil[k] - perfil[k - 1] < 0.5, `brinco de ${perfil[k] - perfil[k - 1]} entre píxeles vecinos`);
    if (perfil[k] > 0.011 && perfil[k] < 0.999) orilla++;
  }
  assert.ok(orilla >= 3 && orilla <= 8, `la orilla mide ${orilla} píxeles`);
});

console.log('conSigno');
prueba('formato', () => {
  assert.equal(P.conSigno(1.26), '+1.3'); assert.equal(P.conSigno(-0.84), '−0.8');
  assert.equal(P.conSigno(0.04), '0.0'); assert.equal(P.conSigno(-0.04), '0.0');
});

console.log(`\n${pasadas} pruebas pasaron${process.exitCode ? ' — HUBO FALLAS' : ''}`);
