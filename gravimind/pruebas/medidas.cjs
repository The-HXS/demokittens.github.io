// Mide el marco de la vista previa en tres tamaños de ventana (con los mismos simulados).
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const html = fs.readFileSync(process.argv[2], 'utf8');
const three = fs.readFileSync(path.join(__dirname, 'three-simulado.js'), 'utf8'), rgbe = fs.readFileSync(path.join(__dirname, 'rgbe-simulado.js'), 'utf8');
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1280, 800], [1024, 640], [390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    await c.route('**/*', (r) => { const u = r.request().url();
      if (u.startsWith('https://gravimind.test/')) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
      if (u.endsWith('three.module.js')) return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: three });
      if (u.endsWith('RGBELoader.js')) return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: rgbe });
      if (u.endsWith('.hdr')) return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: Buffer.from('#?RADIANCE') });
      return r.abort(); });
    const p = await c.newPage();
    await p.goto('https://gravimind.test/');
    await p.waitForFunction(() => window.gravimind);
    const m = await p.evaluate(() => { const r = document.getElementById('marco').getBoundingClientRect(), bt = document.getElementById('b-vr').getBoundingClientRect(); return { marco: [Math.round(r.width), Math.round(r.height)], botonAbajoEn: Math.round(bt.bottom), tamRender: window.__three.renderer.tamano, desborde: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    console.log(`${w}×${h}:`, JSON.stringify(m));
    if (w === 1024) await p.screenshot({ path: path.join(process.argv[3], 'pagina-1024.png') });
    await c.close();
  }
  await b.close();
})();
