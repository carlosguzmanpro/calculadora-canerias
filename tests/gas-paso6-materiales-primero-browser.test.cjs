const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const fixture = require('./helpers/terminales-sigas58.cjs');
const anterior = execFileSync('git', ['show', 'b41761f:index.html'], { encoding: 'utf8', maxBuffer: 10e6 });
const grupos = ['guiadoPaso6Memoria', 'guiadoPaso6Recorridos', 'guiadoPaso6Pendientes', 'guiadoPaso6Cortes', 'guiadoPaso6Conjuntos'];
async function pagina(browser, html = fs.readFileSync('index.html', 'utf8')) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(15000);
  page.on('dialog', d => d.accept());
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.route('https://paso6.invalid/**', r => r.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('https://paso6.invalid');
  await page.evaluate(fixture);
  await page.evaluate(() => {
    // Reproducción explícita: 17 codos y una recta, sin posiciones inventadas.
    proyectoGasActual().conteosRapidosGas[tramos[0].id].codo90 = 6;
    guardarCantidadRectasSalidaGas(tramos[0].id, 1);
    calcularMaterialesManualGas();
    editarPasoGuiadoGas(8);
  });
  return { page, errores };
}
async function numeros(page) {
  return page.evaluate(() => {
    const m = resultadoPreliminarSigasGas();
    return JSON.parse(JSON.stringify({ resultado: m.resultado, memoria: m.memoria, compra: m.compra, cuplas: m.cuplas, cantidades: m.cantidadesDeclaradas }));
  });
}
async function fisico(page) {
  return page.evaluate(() => JSON.stringify({ tramos, artefactos, conteos: proyectoGasActual().conteosRapidosGas, conexiones: proyectoGasActual().conexionesRectasSalidaGas, sigas: proyectoGasActual().calculoSigas, cortes: datosPlanGas().cortesCompra }));
}
async function csv(page) {
  const descarga = page.waitForEvent('download');
  await page.locator('#guiadoPaso8 button[onclick="descargarMaterialesGas()"]').tap();
  return fs.readFileSync(await (await descarga).path(), 'utf8');
}
test('58 m: materiales primero, cinco detalles cerrados y PDF/CSV idénticos a b41761f', async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const { page, errores } = await pagina(browser);
    const { page: base, errores: erroresBase } = await pagina(browser, anterior);
    assert.deepEqual(await numeros(page), await numeros(base));
    const datos = await fisico(page);
    assert.match(await page.locator('#guiadoResumenFinal').innerText(), /5 tramos.*58,00 m.*29.200 kcal/);
    assert.equal(await page.locator('#guiadoListaCompra').isVisible(), true);
    assert.match(await page.locator('#guiadoAlcanceCompra').innerText(), /cuplas estimadas.*no son cortes exactos/);
    for (const id of grupos) {
      assert.equal(await page.locator('#' + id).evaluate(n => n.open), false, id);
      assert.ok(await page.locator('#' + id).locator(':scope > :not(summary)').count() > 0, id);
    }
    assert.equal(await page.locator('#guiadoListaCompra .materiales-diametro tbody tr:visible').filter({ has: page.locator('td:first-child', { hasText: /^Caño$/ }) }).count(), 0);
    const texto = await page.locator('#guiadoListaCompra').innerText();
    for (const pieza of ['32 mm', '25 mm', '20 mm', 'Codo', 'Te Normal', 'Buje', 'Llave', 'cuplas presupuestadas', 'sobrante']) assert.ok(texto.includes(pieza), pieza);
    assert.equal(await page.locator('#guiadoListaCompra .compra-estimada').count(), 1);
    assert.equal(await page.locator('#guiadoListaCompra .materiales-diametro').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await csv(page), await csv(base));
    await page.evaluate(() => window.print = () => window.impreso = true);
    await page.locator('#guiadoPDF').tap();
    assert.equal(await page.evaluate(() => window.impreso), true);
    assert.equal(await page.locator('#informeImpresion').innerHTML(), await base.evaluate(() => {const n=document.createElement('div');n.innerHTML=InformeProyecto.documento(modeloInformeActual());return n.innerHTML;}));
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: '/tmp/gas-paso6-materiales.pdf', format: 'A4' });
    await page.emulateMedia({ media: 'screen' });
    assert.equal(await fisico(page), datos);
    await page.locator('#guiadoPaso8').screenshot({ path: '/tmp/gas-paso6-materiales-android.png' });
    assert.deepEqual(errores, []); assert.deepEqual(erroresBase, []);
  } finally { await browser.close(); }
});
test('Sin distancias: editar, largo 4/6, modos y recuperación conservan datos y no duplican listas', async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const { page, errores } = await pagina(browser);
    const { page: base, errores: erroresBase } = await pagina(browser, anterior);
    const datos = await fisico(page), inicial = await numeros(page);
    for (const paso of [7, 8, 4, 8, 7, 8]) await page.evaluate(n => editarPasoGuiadoGas(n), paso);
    assert.equal(await fisico(page), datos);
    assert.deepEqual(await numeros(page), inicial);
    assert.equal(await page.locator('#guiadoListaCompra').count(), 1);
    assert.equal(await page.locator('#guiadoDetallesPaso6 > details').count(), 5);
    await page.locator('#matLargo').fill('6'); await page.locator('#matLargo').press('Tab');
    assert.equal(await page.evaluate(() => resultadoPreliminarSigasGas().compra.largoComercial), 6);
    assert.equal(await fisico(page), datos);
    await page.locator('#matLargo').fill('4'); await page.locator('#matLargo').press('Tab');
    for(const valor of ['6','4']){await base.locator('#matLargo').fill(valor);await base.locator('#matLargo').press('Tab');}
    const elegido=await numeros(base);assert.deepEqual(await numeros(page), elegido);
    await page.evaluate(() => { elegirPresentacionGas('rapido'); editarPasoGuiadoGas(7); });
    assert.equal(await page.locator('#guiadoListaCompra').isVisible(), false);
    assert.equal(await fisico(page), datos);
    await page.evaluate(() => { elegirPresentacionGas('completo'); editarPasoGuiadoGas(8); });
    assert.equal(await page.locator('#guiadoListaCompra').isVisible(), true);
    assert.equal(await fisico(page), datos);
    await page.reload();
    await page.getByRole('button', { name: 'Mis proyectos', exact: true }).tap();
    await page.getByRole('button', { name: 'Regresión terminales 58 m', exact: true }).tap();
    await page.evaluate(() => editarPasoGuiadoGas(8));
    assert.equal(await fisico(page), datos);
    assert.deepEqual(await numeros(page), elegido);
    assert.deepEqual(erroresBase, []);
    for (const id of grupos) {
      await page.locator('#' + id + ' > summary').tap();
      assert.equal(await page.locator('#' + id).evaluate(n => n.open), true);
    }
    assert.match(await page.locator('#guiadoPaso6Recorridos').innerText(), /17,349|17,35/);
    assert.match(await page.locator('#guiadoPaso6Conjuntos').innerText(), /Conexiones rectas/);
    assert.deepEqual(errores, []);
  } finally { await browser.close(); }
});
