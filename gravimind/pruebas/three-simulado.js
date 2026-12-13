// three.js SIMULADO y ESTRICTO, solo para pruebas: no dibuja nada.
// Sirve para ejercitar el código de la página y cazar nombres mal escritos:
// leer o asignar cualquier miembro que no esté declarado aquí lanza un error.
// No valida que la API real de three.js se comporte así.

export const REVISION = '170';
export const SRGBColorSpace = 'srgb', LinearSRGBColorSpace = 'srgb-linear';
export const FrontSide = 0, BackSide = 1, DoubleSide = 2;
export const NoToneMapping = 0, LinearToneMapping = 1, ReinhardToneMapping = 2, CineonToneMapping = 3,
  ACESFilmicToneMapping = 4, AgXToneMapping = 6, NeutralToneMapping = 7;
export const RGBAFormat = 1023, HalfFloatType = 1016, FloatType = 1015, LinearFilter = 1006, NearestFilter = 1003;
export const EquirectangularReflectionMapping = 303;

const T = (window.__three = { renders: 0, lienzos: [], texturasDeDatos: [], sombreadores: [], fondosBorrosos: [], escena: null, camara: null, renderer: null, avisos: [], tubos: { hechos: 0, desechados: 0 } });

function estricto(obj, nombre) {
  return new Proxy(obj, {
    get(t, p, r) {
      if (typeof p === 'symbol' || p in t || p === 'then' || p === 'toJSON') return Reflect.get(t, p, r);
      throw new Error(`[three simulado] ${nombre}.${String(p)} no existe`);
    },
    set(t, p, v, r) {
      if (!(p in t)) throw new Error(`[three simulado] ${nombre}.${String(p)} no existe (asignación)`);
      return Reflect.set(t, p, v, r);
    },
  });
}
function soloClaves(params, permitidas, nombre) {
  for (const k of Object.keys(params ?? {})) if (!permitidas.includes(k)) throw new Error(`[three simulado] ${nombre}: parámetro desconocido «${k}»`);
}
function numero(v, que) { if (typeof v !== 'number' || Number.isNaN(v)) throw new Error(`[three simulado] ${que} debe ser número, llegó ${v}`); return v; }

// ── medio flotante (IEEE 754 de 16 bits) ──
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function toHalfFloat(v) {
  f32[0] = Math.max(-65504, Math.min(65504, v));
  const x = u32[0], signo = (x >>> 16) & 0x8000;
  let exp = ((x >>> 23) & 0xff) - 127 + 15, mant = x & 0x7fffff;
  if (exp <= 0) { if (exp < -10) return signo; mant = (mant | 0x800000) >> (1 - exp); return signo | ((mant + 0x1000) >> 13); }
  if (exp >= 31) return signo | 0x7c00;
  return signo | (exp << 10) | ((mant + 0x1000) >> 13);
}
function fromHalfFloat(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return s * Math.pow(2, -14) * (m / 1024);
  if (e === 31) return m ? NaN : s * Infinity;
  return s * Math.pow(2, e - 15) * (1 + m / 1024);
}
export const DataUtils = { toHalfFloat, fromHalfFloat };

// ── objetos ──
function vec3(x = 0, y = 0, z = 0) {
  return estricto({
    isVector3: true, x, y, z,
    set(a, b, c) { this.x = numero(a, 'x'); this.y = numero(b, 'y'); this.z = numero(c, 'z'); return this; },
  }, 'Vector3');
}
function euler() {
  return estricto({
    x: 0, y: 0, z: 0, order: 'XYZ',
    set(a, b, c) { this.x = numero(a, 'x'); this.y = numero(b, 'y'); this.z = numero(c, 'z'); return this; },
  }, 'Euler');
}
function cuaternionDe(e) {                                   // igual que Quaternion.setFromEuler de three
  const c1 = Math.cos(e.x / 2), c2 = Math.cos(e.y / 2), c3 = Math.cos(e.z / 2);
  const s1 = Math.sin(e.x / 2), s2 = Math.sin(e.y / 2), s3 = Math.sin(e.z / 2);
  if (e.order === 'YXZ') return { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 - s1 * s2 * c3, w: c1 * c2 * c3 + s1 * s2 * s3 };
  if (e.order === 'XYZ') return { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 + s1 * s2 * c3, w: c1 * c2 * c3 - s1 * s2 * s3 };
  throw new Error(`[three simulado] orden de Euler no cubierto: ${e.order}`);
}
function matrizLocal(o) {                                    // igual que Matrix4.compose + makeRotationFromEuler de three
  const { x, y, z, order } = o.rotation;
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  const te = new Float64Array(16);
  if (order === 'XYZ') {
    const ae = a * e, af = a * f, be = b * e, bf = b * f;
    te[0] = c * e; te[4] = -c * f; te[8] = d;
    te[1] = af + be * d; te[5] = ae - bf * d; te[9] = -b * c;
    te[2] = bf - ae * d; te[6] = be + af * d; te[10] = a * c;
  } else if (order === 'YXZ') {
    const ce = c * e, cf = c * f, de = d * e, df = d * f;
    te[0] = ce + df * b; te[4] = de * b - cf; te[8] = a * d;
    te[1] = a * f; te[5] = a * e; te[9] = -b;
    te[2] = cf * b - de; te[6] = df + ce * b; te[10] = a * c;
  } else throw new Error(`[three simulado] orden de Euler no cubierto: ${order}`);
  for (let i = 0; i < 3; i++) { te[i] *= o.scale.x; te[4 + i] *= o.scale.y; te[8 + i] *= o.scale.z; }
  te[12] = o.position.x; te[13] = o.position.y; te[14] = o.position.z; te[15] = 1;
  return te;
}
function multiplicar(a, b) {
  const r = new Float64Array(16);
  for (let col = 0; col < 4; col++) for (let fil = 0; fil < 4; fil++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += a[k * 4 + fil] * b[col * 4 + k];
    r[col * 4 + fil] = v;
  }
  return r;
}
function objeto3D(tipo, extra = {}) {
  const rotation = euler();
  const crudo = {
    isObject3D: true, type: tipo, visible: true, frustumCulled: true, renderOrder: 0, children: [], parent: null,
    position: vec3(), scale: vec3(1, 1, 1), rotation,
    add(...hijos) {
      for (const h of hijos) {
        if (!h?.isObject3D) throw new Error(`[three simulado] ${tipo}.add: no es un objeto 3D`);
        if (h.parent) throw new Error(`[three simulado] ${tipo}.add: el objeto ya tenía padre`);
        h.parent = this; this.children.push(h);
      }
      return this;
    },
    remove(...hijos) {
      for (const h of hijos) {
        const i = this.children.indexOf(h);
        if (i < 0) throw new Error(`[three simulado] ${tipo}.remove: ese objeto no es hijo de este`);
        this.children.splice(i, 1); h.parent = null;
      }
      return this;
    },
    lookAt(x, y, z) { numero(x, 'lookAt x'); numero(y, 'lookAt y'); numero(z, 'lookAt z'); },
    updateMatrixWorld() {},
    ...extra,
  };
  let cuat = null;                                           // si alguien lo pone a mano con quaternion.set, manda sobre la rotación
  Object.defineProperty(crudo, 'quaternion', { enumerable: true, get() {
    const q = cuat ?? cuaternionDe(rotation);
    return estricto({ x: q.x, y: q.y, z: q.z, w: q.w,
      set(x, y, z, w) { cuat = { x: numero(x, 'qx'), y: numero(y, 'qy'), z: numero(z, 'qz'), w: numero(w, 'qw') }; return this; } }, 'Quaternion');
  } });
  Object.defineProperty(crudo, 'matrixWorld', { enumerable: true, get() {
    if (cuat) throw new Error(`[three simulado] ${tipo}.matrixWorld: no cubierto con el cuaternión puesto a mano`);
    const local = matrizLocal(crudo);
    return estricto({ elements: crudo.parent ? multiplicar(crudo.parent.matrixWorld.elements, local) : local }, 'Matrix4');
  } });
  return estricto(crudo, tipo);
}

export class Vector3 { constructor(x = 0, y = 0, z = 0) { return vec3(numero(x, 'x'), numero(y, 'y'), numero(z, 'z')); } }
export class Group { constructor() { return objeto3D('Group'); } }
export class Scene { constructor() { return (T.escena = objeto3D('Scene', { background: null, environment: null, backgroundBlurriness: 0 })); } }
export class Mesh {
  constructor(geometry, material) {
    if (!geometry?.isGeometry) throw new Error('[three simulado] Mesh: falta la geometría');
    if (!material?.isMaterial) throw new Error('[three simulado] Mesh: falta el material');
    return objeto3D('Mesh', { geometry, material });
  }
}
export class GridHelper {
  constructor(...a) {
    if (a.length !== 4) throw new Error('[three simulado] GridHelper: esperaba 4 argumentos');
    a.forEach((v) => numero(v, 'GridHelper argumento'));
    return objeto3D('GridHelper', { args: a, material: estricto({ isMaterial: true, type: 'LineBasicMaterial', transparent: false, opacity: 1, depthWrite: true, toneMapped: false, vertexColors: true }, 'LineBasicMaterial') });
  }
}
export class PerspectiveCamera {
  constructor(fov, aspect, near, far) {
    return (T.camara = objeto3D('PerspectiveCamera', {
      fov: numero(fov, 'fov'), aspect: numero(aspect, 'aspect'), near: numero(near, 'near'), far: numero(far, 'far'), zoom: 1,
      updateProjectionMatrix() { numero(this.aspect, 'aspect'); },
    }));
  }
}

export class Vector2 {
  constructor(x = 0, y = 0) {
    return estricto({ isVector2: true, x: numero(x, 'x'), y: numero(y, 'y'),
      set(a, b) { this.x = numero(a, 'x'); this.y = numero(b, 'y'); return this; } }, 'Vector2');
  }
}

export class Color {
  constructor(hex = 0xffffff) {
    return estricto({ isColor: true, r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255,
      setScalar(s) { this.r = this.g = this.b = numero(s, 'setScalar'); return this; } }, 'Color');
  }
}

const geometria = (tipo, args, cuantos) => {
  if (args.length !== cuantos) throw new Error(`[three simulado] ${tipo}: esperaba ${cuantos} argumentos`);
  args.forEach((a) => numero(a, `${tipo} argumento`));
  return estricto({ isGeometry: true, type: tipo, args, desechada: false, dispose() { this.desechada = true; } }, tipo);
};
export class PlaneGeometry { constructor(...a) { return geometria('PlaneGeometry', a, 2); } }
export class SphereGeometry { constructor(...a) { return geometria('SphereGeometry', a, 3); } }
export class RingGeometry { constructor(...a) { return geometria('RingGeometry', a, 3); } }
export class BoxGeometry { constructor(...a) { return geometria('BoxGeometry', a, 3); } }
export class CylinderGeometry { constructor(...a) { return geometria('CylinderGeometry', a, 4); } }
export class ConeGeometry { constructor(...a) { return geometria('ConeGeometry', a, 3); } }
export class TetrahedronGeometry { constructor(...a) { return geometria('TetrahedronGeometry', a, 1); } }
export class OctahedronGeometry { constructor(...a) { return geometria('OctahedronGeometry', a, 1); } }
export class DodecahedronGeometry { constructor(...a) { return geometria('DodecahedronGeometry', a, 1); } }
export class IcosahedronGeometry { constructor(...a) { return geometria('IcosahedronGeometry', a, 1); } }
export class CircleGeometry {                               // (radio, segmentos) o (radio, segmentos, ángulo inicial, ángulo que abarca)
  constructor(...a) {
    if (a.length !== 2 && a.length !== 4) throw new Error('[three simulado] CircleGeometry: esperaba 2 o 4 argumentos');
    return geometria('CircleGeometry', a, a.length);
  }
}
export class CubicBezierCurve3 {
  constructor(...puntos) {
    if (puntos.length !== 4 || !puntos.every((v) => v?.isVector3 && [v.x, v.y, v.z].every(Number.isFinite))) throw new Error('[three simulado] CubicBezierCurve3: esperaba cuatro Vector3 con números finitos');
    return estricto({ isCurve: true, type: 'CubicBezierCurve3', puntos: puntos.map((v) => [v.x, v.y, v.z]) }, 'CubicBezierCurve3');
  }
}
export class TubeGeometry {
  constructor(path, segmentos, radio, radiales, cerrado) {
    if (!path?.isCurve) throw new Error('[three simulado] TubeGeometry: falta la curva');
    numero(segmentos, 'TubeGeometry segmentos'); numero(radio, 'TubeGeometry radio'); numero(radiales, 'TubeGeometry radiales');
    if (typeof cerrado !== 'boolean') throw new Error('[three simulado] TubeGeometry: «closed» debe ser booleano');
    T.tubos.hechos++;
    return estricto({ isGeometry: true, type: 'TubeGeometry', args: [segmentos, radio, radiales, cerrado], puntos: path.puntos, desechada: false,
      dispose() { if (this.desechada) throw new Error('[three simulado] TubeGeometry: se desechó dos veces'); this.desechada = true; T.tubos.desechados++; } }, 'TubeGeometry');
  }
}

export class MeshBasicMaterial {
  constructor(p = {}) {
    soloClaves(p, ['map', 'side', 'toneMapped', 'color', 'alphaMap', 'transparent', 'opacity', 'depthTest', 'depthWrite', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits'], 'MeshBasicMaterial');
    if (p.map && !p.map.isTexture) throw new Error('[three simulado] MeshBasicMaterial.map no es una textura');
    if (p.alphaMap && !p.alphaMap.isTexture) throw new Error('[three simulado] MeshBasicMaterial.alphaMap no es una textura');
    for (const k of ['transparent', 'depthTest', 'depthWrite', 'polygonOffset']) if (k in p && typeof p[k] !== 'boolean') throw new Error(`[three simulado] MeshBasicMaterial.${k} debe ser booleano`);
    return estricto({ isMaterial: true, type: 'MeshBasicMaterial', map: p.map ?? null, alphaMap: p.alphaMap ?? null, side: p.side ?? FrontSide,
      toneMapped: p.toneMapped ?? true, color: new Color(p.color ?? 0xffffff), transparent: p.transparent ?? false,
      opacity: numero(p.opacity ?? 1, 'opacity'), depthTest: p.depthTest ?? true, depthWrite: p.depthWrite ?? true,
      polygonOffset: p.polygonOffset ?? false, polygonOffsetFactor: numero(p.polygonOffsetFactor ?? 0, 'polygonOffsetFactor'), polygonOffsetUnits: numero(p.polygonOffsetUnits ?? 0, 'polygonOffsetUnits'),
      desechado: false, dispose() { this.desechado = true; } }, 'MeshBasicMaterial');
  }
}
export class MeshStandardMaterial {
  constructor(p = {}) {
    soloClaves(p, ['color', 'metalness', 'roughness'], 'MeshStandardMaterial');
    return estricto({ isMaterial: true, type: 'MeshStandardMaterial', color: new Color(p.color ?? 0xffffff),
      metalness: numero(p.metalness ?? 0, 'metalness'), roughness: numero(p.roughness ?? 1, 'roughness'), toneMapped: true,
      desechado: false, dispose() { this.desechado = true; } }, 'MeshStandardMaterial');
  }
}

export class ShaderMaterial {
  constructor(p = {}) {
    soloClaves(p, ['uniforms', 'vertexShader', 'fragmentShader', 'transparent', 'side'], 'ShaderMaterial');
    for (const [nombre, u] of Object.entries(p.uniforms ?? {})) if (!u || typeof u !== 'object' || !('value' in u)) throw new Error(`[three simulado] ShaderMaterial: el uniforme ${nombre} no tiene "value"`);
    if (typeof p.vertexShader !== 'string' || !p.vertexShader.includes('gl_Position')) throw new Error('[three simulado] ShaderMaterial: falta el sombreador de vértices');
    if (typeof p.fragmentShader !== 'string' || !p.fragmentShader.includes('gl_FragColor')) throw new Error('[three simulado] ShaderMaterial: falta el sombreador de fragmentos');
    for (const fuente of [p.vertexShader, p.fragmentShader]) if (/[^\x00-\x7e]/.test(fuente)) throw new Error('[three simulado] ShaderMaterial: el sombreador trae caracteres fuera de ASCII');
    T.sombreadores.push({ vertice: p.vertexShader, fragmento: p.fragmentShader });
    return estricto({ isMaterial: true, type: 'ShaderMaterial', uniforms: p.uniforms, vertexShader: p.vertexShader, fragmentShader: p.fragmentShader,
      transparent: p.transparent ?? false, side: p.side ?? FrontSide, toneMapped: true, desechado: false, dispose() { this.desechado = true; } }, 'ShaderMaterial');
  }
}

export class CanvasTexture {
  constructor(canvas) {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('[three simulado] CanvasTexture: no es un canvas');
    T.lienzos.push(canvas);
    return estricto({ isTexture: true, image: canvas, colorSpace: '', anisotropy: 1, needsUpdate: false, desechada: false, dispose() { this.desechada = true; } }, 'CanvasTexture');
  }
}
export class DataTexture {
  constructor(data, width, height, format, type) {
    if (!ArrayBuffer.isView(data)) throw new Error('[three simulado] DataTexture: datos inválidos');
    if (format !== RGBAFormat || type !== HalfFloatType) throw new Error('[three simulado] DataTexture: formato o tipo inesperado');
    if (!(data instanceof Uint16Array) || data.length !== width * height * 4) throw new Error('[three simulado] DataTexture: se esperaba Uint16Array RGBA');
    const t = estricto({ isTexture: true, image: { data, width, height }, format, type, mapping: 300, colorSpace: '',
      minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, flipY: false, needsUpdate: false }, 'DataTexture');
    T.texturasDeDatos.push(t);
    return t;
  }
}

// ── renderer y WebXR ──
function crearXR() {
  const oyentes = {};
  let tipoEspacio = 'local-floor', espacio = null, sesion = null, propio = null;
  const despachar = (type) => (oyentes[type] ?? []).forEach((fn) => fn({ type }));
  const xr = {
    enabled: false, isPresenting: false, foveation: 1, escala: 1,
    setFoveation(v) { this.foveation = numero(v, 'foveation'); },
    setFramebufferScaleFactor(v) { if (xr.isPresenting) throw new Error('[three simulado] no se cambia la escala durante la sesión'); this.escala = numero(v, 'escala'); },
    setReferenceSpaceType(t) { if (!['local', 'local-floor', 'bounded-floor', 'viewer'].includes(t)) throw new Error(`[three simulado] espacio ${t}`); tipoEspacio = t; },
    getReferenceSpace() { return propio || espacio; },
    // Como en three.js, un espacio puesto a mano manda sobre el de la sesión. A propósito NO se borra
    // al abrir otra sesión: si la página no lo quita al terminar, el siguiente cuadro falla y se nota.
    setReferenceSpace(e) {
      if (e !== null && typeof e?.getOffsetReferenceSpace !== 'function') throw new Error('[three simulado] setReferenceSpace: eso no es un espacio de referencia');
      propio = e;
    },
    getSession() { return sesion; },
    addEventListener(type, fn) { (oyentes[type] ??= []).push(fn); },
    removeEventListener(type, fn) { oyentes[type] = (oyentes[type] ?? []).filter((f) => f !== fn); },
    async setSession(s) {
      if (!xr.enabled) throw new Error('[three simulado] xr.enabled está apagado');
      sesion = s;
      s.addEventListener('end', () => { xr.isPresenting = false; espacio = null; sesion = null; despachar('sessionend'); });
      espacio = await s.requestReferenceSpace(tipoEspacio);
      xr.isPresenting = true;
      despachar('sessionstart');
    },
    __cuadro() {
      if (!sesion) return null;
      const s = sesion;
      return { session: s, getViewerPose: (esp) => {
        if (!esp || esp.__sesion !== s) throw new Error('[three simulado] getViewerPose: ese espacio de referencia no es de esta sesión');
        return s.__pose(esp);
      }, getPose: (rayo, esp) => {
        if (!esp || esp.__sesion !== s) throw new Error('[three simulado] getPose: ese espacio de referencia no es de esta sesión');
        if (!rayo?.__esRayo) throw new Error('[three simulado] getPose: eso no es el espacio del rayo de un control');
        return s.__poseDe(rayo, esp);
      } };
    },
  };
  return estricto(xr, 'WebXRManager');
}

export class WebGLRenderer {
  constructor(p = {}) {
    soloClaves(p, ['canvas', 'antialias', 'alpha'], 'WebGLRenderer');
    if (!(p.canvas instanceof HTMLCanvasElement)) throw new Error('[three simulado] WebGLRenderer: falta el canvas');
    const xr = crearXR();
    let bucle = null;
    const tic = (t) => {
      if (bucle) bucle(t, xr.isPresenting ? xr.__cuadro() : undefined);
      requestAnimationFrame(tic);
    };
    requestAnimationFrame(tic);
    const r = estricto({
      domElement: p.canvas, toneMapping: NoToneMapping, toneMappingExposure: 1, xr,
      capabilities: estricto({ getMaxAnisotropy: () => 16 }, 'capabilities'),
      debug: estricto({ checkShaderErrors: true, onShaderError: null }, 'debug'),
      pixelRatio: 1, tamano: null, exposiciones: [],
      setPixelRatio(v) { this.pixelRatio = numero(v, 'pixelRatio'); },
      setSize(w, h, estilo) {
        if (xr.isPresenting) { T.avisos.push('setSize durante la sesión'); return; }
        this.tamano = [numero(w, 'ancho'), numero(h, 'alto'), estilo];
      },
      setAnimationLoop(fn) { if (fn !== null && typeof fn !== 'function') throw new Error('[three simulado] setAnimationLoop'); bucle = fn; },
      render(scene, camera) {
        if (scene?.type !== 'Scene' || camera?.type !== 'PerspectiveCamera') throw new Error('[three simulado] render(escena, cámara)');
        numero(this.toneMappingExposure, 'toneMappingExposure');
        if (!(this.toneMappingExposure > 0) || !Number.isFinite(this.toneMappingExposure)) throw new Error(`[three simulado] exposición inválida: ${this.toneMappingExposure}`);
        numero(scene.backgroundBlurriness, 'backgroundBlurriness');
        if (scene.backgroundBlurriness < 0 || scene.backgroundBlurriness > 1) throw new Error(`[three simulado] backgroundBlurriness fuera de 0 a 1: ${scene.backgroundBlurriness}`);
        const revisar = (o) => {                           // rotaciones y opacidades con números válidos
          numero(o.rotation.x, 'rotation.x'); numero(o.rotation.y, 'rotation.y'); numero(o.rotation.z, 'rotation.z');
          for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z]) if (!Number.isFinite(v)) throw new Error(`[three simulado] ${o.type}: posición o escala no finita`);
          if (o.type === 'Mesh' && o.visible && o.geometry.desechada) throw new Error(`[three simulado] se dibuja una malla con una geometría ya desechada (${o.geometry.type})`);
          if (o.type === 'Mesh' && o.material.type === 'MeshBasicMaterial' && !(numero(o.material.opacity, 'opacity') >= 0 && o.material.opacity <= 1)) throw new Error(`[three simulado] opacidad fuera de 0 a 1: ${o.material.opacity}`);
          o.children.forEach(revisar);
        };
        revisar(scene);
        T.renders++;
        if (T.fondosBorrosos.length < 4) T.fondosBorrosos.push(scene.backgroundBlurriness);
        this.exposiciones.push(this.toneMappingExposure);
        if (this.exposiciones.length > 5000) this.exposiciones.shift();
      },
    }, 'WebGLRenderer');
    T.renderer = r;
    return r;
  }
}
