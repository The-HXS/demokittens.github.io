// Herramienta para pasar a inglés los comentarios de index.html sin tocar el código.
//   node comentarios.cjs listar  index.html                    → lista todos los comentarios del script, con su id
//   node comentarios.cjs aplicar index.html traducciones.json salida.html
//   node comentarios.cjs comparar viejo.html nuevo.html        → ¿el código, sin comentarios, es idéntico?
const fs = require('node:fs');
let acorn;
try { acorn = require('acorn'); } catch { acorn = require('/opt/npm-tools/node_modules/acorn'); }   // donde lo haya

function partes(html) {
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  const inicio = m.index + '<script type="module">'.length;
  return { antes: html.slice(0, inicio), codigo: m[1], despues: html.slice(inicio + m[1].length) };
}
function comentariosDe(codigo) {
  const lista = [];
  acorn.parse(codigo, { ecmaVersion: 'latest', sourceType: 'module', locations: true, onComment: (bloque, texto, start, end, loc) => lista.push({ bloque, texto, start, end, linea: loc.line, col: loc.column }) });
  return lista;
}
// Agrupa los comentarios de renglón que ocupan renglones completos y seguidos: son un párrafo.
function agrupar(codigo) {
  const renglones = codigo.split('\n'), grupos = [];
  for (const c of comentariosDe(codigo)) {
    const solo = !c.bloque && renglones[c.linea - 1].slice(0, c.col).trim() === '';
    const ultimo = grupos[grupos.length - 1];
    if (solo && ultimo?.tipo === 'corrida' && ultimo.linea + ultimo.textos.length === c.linea && ultimo.col === c.col) { ultimo.textos.push(c.texto); ultimo.end = c.end; continue; }
    grupos.push({ tipo: c.bloque ? 'bloque' : solo ? 'corrida' : 'cola', linea: c.linea, col: c.col, start: c.start, end: c.end, textos: [c.texto] });
  }
  grupos.forEach((g, i) => { g.id = i; });
  return grupos;
}
// El GLSL va dentro de dos cadenas: ahí los comentarios no los ve el analizador de JavaScript.
const sinComentariosGlsl = (codigo) => codigo.replace(/\/\* glsl \*\/`([\s\S]*?)`/g, (_, glsl) => '/* glsl */`' + glsl.split('\n').map((r) => r.replace(/\s*\/\/.*$/, '')).filter((r) => r.trim() !== '').join('\n') + '`');
function soloCodigo(html) {
  let codigo = sinComentariosGlsl(partes(html).codigo);
  const cs = comentariosDe(codigo);
  for (let i = cs.length - 1; i >= 0; i--) codigo = codigo.slice(0, cs[i].start) + codigo.slice(cs[i].end);
  return codigo.split('\n').map((r) => r.replace(/\s+$/, '')).filter((r) => r !== '').join('\n');
}

const [orden, a, b, c] = process.argv.slice(2);
if (orden === 'listar') {
  const html = fs.readFileSync(a, 'utf8'), { antes, codigo } = partes(html), base = antes.split('\n').length - 1;
  for (const g of agrupar(codigo)) console.log(`#${g.id} ${g.tipo[0]} L${g.linea + base}\n${g.textos.map((t) => `   |${t}`).join('\n')}`);
} else if (orden === 'aplicar') {
  const html = fs.readFileSync(a, 'utf8'), { antes, codigo, despues } = partes(html), trad = JSON.parse(fs.readFileSync(b, 'utf8'));
  const grupos = agrupar(codigo);
  let nuevo = codigo, hechos = 0;
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i], t = trad[g.id];
    if (t === undefined) continue;
    const lineas = Array.isArray(t) ? t : [t];
    let texto;
    if (g.tipo === 'bloque') texto = `/* ${lineas.join(' ')} */`;
    else if (g.tipo === 'cola') texto = `// ${lineas.join(' ')}`;
    else texto = lineas.map((l, k) => `${k ? ' '.repeat(g.col) : ''}//${l === '' ? '' : ' '}${l}`).join('\n');
    nuevo = nuevo.slice(0, g.start) + texto + nuevo.slice(g.end);
    hechos++;
  }
  fs.writeFileSync(c, antes + nuevo + despues);
  console.log(`${hechos} comentarios cambiados de ${grupos.length}; faltan ${grupos.filter((g) => trad[g.id] === undefined).length}`);
} else if (orden === 'comparar') {
  const viejo = soloCodigo(fs.readFileSync(a, 'utf8')), nuevo = soloCodigo(fs.readFileSync(b, 'utf8'));
  if (viejo === nuevo) { console.log(`código idéntico sin comentarios (${viejo.split('\n').length} renglones de código)`); process.exit(0); }
  const va = viejo.split('\n'), vb = nuevo.split('\n');
  for (let i = 0; i < Math.max(va.length, vb.length); i++) if (va[i] !== vb[i]) { console.log(`DIFERENTE en el renglón de código ${i + 1}:\n  antes: ${va[i]}\n  ahora: ${vb[i]}`); break; }
  process.exit(1);
}
