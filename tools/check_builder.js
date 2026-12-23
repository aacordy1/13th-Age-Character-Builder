// Test the whole page, and compare it with the version it replaces.
// Usage: node check_builder.js SHEETS_DIR NEW.html [OLD.html]
// SHEETS_DIR holds your own copies of the official sheet PDFs. They must never be added to this repository.
// Exits 1 if anything fails. Differences from OLD are listed for a person to judge; they are not failures.
const {chromium} = require('playwright');
const path = require('path');
const fs = require('fs');
const [DIR, NEW, OLD] = process.argv.slice(2);
const SHEETS = fs.readdirSync(DIR).filter(f => /\.pdf$/i.test(f)).map(f => path.join(DIR, f));
const url = f => 'file://' + path.resolve(f);

async function run(browser, file, cls) {
  const page = await (await browser.newContext()).newPage(), problems = [], values = {};
  page.on('pageerror', e => problems.push(cls + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(cls + ': ' + m.text()); });
  page.on('request', r => { if (/^https?:/.test(r.url())) problems.push(cls + ': outside request to ' + r.url()); });
  await page.goto(url(file));
  if (file === NEW) {
    await page.setInputFiles('#file-pdf', SHEETS.filter(f => /Fillable/.test(f) || f.includes(cls)));
    await page.waitForFunction(c => { const s = window.__builder.sheets(); return s.General && s[c] && s.General.known && s[c].known; }, cls, {timeout: 15000});
    await page.click('#sh-close');
  }
  for (let level = 1; level <= 10; level++) {
    // Take as much as the page offers, so that rows for talents, powers and feats are exercised.
    const got = await page.evaluate(([cls, level]) => {
      const B = window.__builder, D = B.state();
      B.set({cls, level, kin: 'Human', name: 'Test'});
      for (const box of ['#tal-opts', '#pow-opts', '#feat-opts']) {
        const n = document.querySelectorAll(box + ' input[type=checkbox]').length;
        for (let i = 0; i < n; i++) {
          const el = document.querySelectorAll(box + ' input[type=checkbox]')[i];
          if (el && !el.checked && !el.disabled) el.click();
          const ask = document.getElementById('cap-no'); if (ask) ask.click();
        }
      }
      return B.values();
    }, [cls, level]);
    for (const k in got) values[cls + ' ' + level + ' ' + k] = String(got[k] ?? '');
    if (file === NEW && [1, 5, 10].includes(level)) for (const kind of ['general', 'class']) {
      const size = await page.evaluate(kind => new Promise(ok => {
        const B = window.__builder, t = Date.now(); B.state().sheetKind = kind; B.state().extraPages = 'ref';
        window.__lastPDF = null; B.makePDF(false);
        (function wait() { if (window.__lastPDF) ok(window.__lastPDF.length); else if (Date.now() - t > 30000) ok(0); else setTimeout(wait, 30); })();
      }), kind);
      if (size < 20000) problems.push(`${cls} ${level}: no ${kind} PDF`);
    }
  }
  for (const k in values) if (/undefined|NaN|\[object/.test(values[k])) problems.push('bad value in ' + k + ': ' + values[k].slice(0, 80));
  await page.context().close();
  return {problems, values};
}

// Saved characters, sheet detection, feedback button and the offline copy.
async function features(browser) {
  const bad = [], ok = (name, t) => { if (!t) bad.push(name); };
  const ctx = await browser.newContext({acceptDownloads: true, viewport: {width: 1180, height: 800}});
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host === 'builder.test') return r.fulfill({contentType: 'text/html', body: fs.readFileSync(NEW)});
    if (u.protocol === 'https:') return r.fulfill({body: 'stub'});
    return r.continue();
  });
  const page = await ctx.newPage(); page.on('pageerror', e => bad.push('page error: ' + e.message));
  const state = () => page.evaluate(() => window.__builder.state());
  const roster = () => page.$$eval('#roster option', o => o.map(x => x.textContent));
  const upload = async f => { await page.evaluate(() => document.querySelector('[data-act=sheet]').click()); await page.setInputFiles('#file-pdf', f); await page.waitForTimeout(400); };

  // a character from an earlier one-character builder, with an old name, joins the roster
  await page.goto('https://builder.test/x');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('13a2e-builder-v1', JSON.stringify({name: 'Old Friend', cls: 'Ranger', kin: 'Elf', level: 3, kinPower: "Queen's Eye", talents: ["Fey Queen's Enchantments"]})); });
  await page.goto('https://builder.test/');
  let s = await state();
  ok('old save opens', s.name === 'Old Friend' && s.level === 3);
  ok('old names upgraded', s.kinPower === "Monarch's Eye" && s.talents[0] === "Fey Monarch's Enchantments");
  await page.click('.roster [data-act=new]'); await page.fill('[data-k=name]', 'Second'); await page.selectOption('[data-k=cls]', 'Wizard');
  ok('two characters', (await roster()).length === 2);
  await page.click('.roster [data-act=new]'); await page.click('.roster [data-act=new]');
  await page.selectOption('#roster', {label: (await roster()).find(x => /^Old Friend/.test(x))});
  ok('empty characters are not kept', (await roster()).length === 2);
  await page.selectOption('[data-k=level]', '4'); await page.reload(); s = await state();
  ok('level up survives a reload', s.name === 'Old Friend' && s.level === 4 && (await roster()).length === 2);
  await page.click('.roster [data-act=copy]'); await page.selectOption('[data-k=level]', '5');
  ok('copy leaves the original', (await roster()).some(x => /^Old Friend . Level 4/.test(x)) && (await roster()).some(x => /\(copy\) . Level 5/.test(x)));
  await page.click('.roster [data-act=delete]'); await page.click('#ask-yes');
  ok('delete removes one', (await roster()).length === 2);
  const save = async act => { const [d] = await Promise.all([page.waitForEvent('download'), page.evaluate(a => document.querySelector(`[data-act=${a}]`).click(), act)]); return d; };
  const all = await (await save('exportall')).path();
  await page.setInputFiles('#file-json', {name: 'a.json', mimeType: 'application/json', buffer: fs.readFileSync(all)}); await page.waitForTimeout(200);
  ok('import adds', (await roster()).length === 4);
  await page.setInputFiles('#file-json', {name: 'b.json', mimeType: 'application/json', buffer: Buffer.from('{"x":1}')}); await page.waitForTimeout(200);
  ok('bad import changes nothing', (await roster()).length === 4);

  // which sheet is it?
  await page.selectOption('#roster', {label: (await roster()).find(x => /Wizard/.test(x))});
  await page.click('#btn-pdf'); ok('asks for a sheet', await page.locator('#sh-title').count() === 1); await page.keyboard.press('Escape');
  await upload(SHEETS.find(f => /Cleric/.test(f)));
  ok('other class explained', /This character is a Wizard/.test(await page.textContent('#askbox')));
  const wiz = fs.readFileSync(SHEETS.find(f => /Wizard/.test(f)));
  await upload({name: 'Wizard new.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([wiz, Buffer.from('\n')])});
  ok('unknown version asks', await page.locator('[data-which]').inputValue() === 'Wizard'); await page.click('[data-use]'); await page.waitForTimeout(200);
  ok('unknown version kept, marked', await page.evaluate(() => window.__builder.sheets().Wizard.known === false));
  await upload({name: 'junk.pdf', mimeType: 'application/pdf', buffer: Buffer.from('junk')});
  ok('junk refused', /could not be read/.test(await page.textContent('#askbox'))); await page.keyboard.press('Escape');
  await page.reload(); await page.waitForTimeout(400);
  ok('sheets survive a reload', (await page.evaluate(() => Object.keys(window.__builder.sheets()).sort().join())) === 'Cleric,Wizard');

  // feedback: rules choices only
  await page.fill('[data-k=name]', 'Private Name'); await page.click('#btn-feedback');
  const setup = await page.inputValue('#fb-setup'); ok('feedback leaves out the name', /Class: Wizard/.test(setup) && !/Private/.test(setup));
  const [pop] = await Promise.all([ctx.waitForEvent('page'), page.click('#fb-go')]);
  ok('feedback opens the issue form', /github\.com\/.+\/issues\/new\?template=feedback\.yml&setup=Class/.test(pop.url())); await pop.close();

  // the downloaded copy is the same file and opens from disk
  const copy = await (await save('download')).path();
  ok('download is the page itself', fs.readFileSync(copy).equals(fs.readFileSync(NEW)));
  for (const w of [390, 768, 1180]) { await page.setViewportSize({width: w, height: 800}); ok('no sideways scroll at ' + w, await page.evaluate(() => document.documentElement.scrollWidth) <= w); }
  await ctx.close();
  return bad;
}

(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.goto(url(NEW));
  const classes = await page.$$eval('[data-k=cls] option', o => o.map(x => x.value).filter(Boolean));
  const problems = await features(browser), a = {}, b = {}, jobs = [];
  for (const c of classes) { jobs.push([NEW, c, a]); if (OLD) jobs.push([OLD, c, b]); }
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) { const r = await run(browser, j[0], j[1]); Object.assign(j[2], r.values); if (j[0] === NEW) problems.push(...r.problems); }
  }));
  await browser.close();
  console.log(`${classes.length} classes, 10 levels each, ${Object.keys(a).length} sheet values, ${problems.length} problems`);
  problems.slice(0, 40).forEach(p => console.log('PROBLEM ' + p));
  if (OLD) {
    const diff = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
    console.log(`${diff.length} values differ from the old version`);
    for (const k of diff.slice(0, Number(process.env.SHOW || 40))) {
      const x = (b[k] || '').split('\n'), y = (a[k] || '').split('\n'), i = [...(x.length > y.length ? x : y)].findIndex((_, n) => x[n] !== y[n]);
      console.log(`DIFF ${k}: ${x[i] ?? '(none)'} -> ${y[i] ?? '(none)'}`);
    }
  }
  process.exitCode = problems.length ? 1 : 0;
})();
