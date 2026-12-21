/* eslint-disable import/no-extraneous-dependencies, no-console */
// Smoke test for the built site: loads dist/ in jsdom, presses Start,
// double-clicks every desktop icon and fails on any console error.
// Run `npm run build` first, then `npm test`.
import fs from 'fs';
import path from 'path';
import { JSDOM, VirtualConsole } from 'jsdom';

const dist = path.resolve(process.argv[2] || 'dist');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
};

let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script type="module"[^>]*src="[^"]*?(assets\/[^"]+\.js)"[^>]*><\/script>/g)]
  .map((m) => m[1]);
if (!scripts.length) fail('no module script found in dist/index.html');
html = html.replace(/<script type="module"[^>]*><\/script>/g, '');

const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => errors.push(args.map(String).join(' ')));
virtualConsole.on('warn', (...args) => {
  const text = args.map(String).join(' ');
  if (text.includes('Vue warn')) errors.push(text);
});
virtualConsole.on('jsdomError', (e) => {
  if (!/Not implemented|Could not load/.test(e.message)) errors.push(e.message);
});

const dom = new JSDOM(html, {
  url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
});
const w = dom.window;
const d = w.document;
w.HTMLMediaElement.prototype.play = () => Promise.resolve();
w.HTMLMediaElement.prototype.pause = () => {};
w.HTMLCanvasElement.prototype.getContext = () => null;

scripts.forEach((file) => {
  const el = d.createElement('script');
  el.textContent = fs.readFileSync(path.join(dist, file), 'utf8');
  d.head.appendChild(el);
});

const run = async () => {
  await sleep(300);
  if (d.body.classList.contains('loading')) fail('page stayed on the loading screen');
  if (!(w.$fs.files.list.length > 100)) fail(`only ${w.$fs.files.list.length} files loaded`);

  const startButton = d.querySelector('#app button');
  if (!startButton) fail('no start button on the welcome page');
  startButton.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await sleep(300);

  const icons = [...d.querySelectorAll('#app *')]
    .filter((el) => el.querySelector(':scope > .name') && el.querySelector(':scope > .icons'));
  const names = icons.map((el) => el.querySelector('.name').textContent.trim());
  ['Computer', 'Control Panel', 'Notepad', 'Recycle Bin'].forEach((name) => {
    if (!names.includes(name)) fail(`desktop icon "${name}" is missing (found: ${names.join(', ')})`);
  });

  // jsdom has no camera, so the Camera app is left out.
  const toOpen = icons.filter((el) => el.querySelector('.name').textContent.trim() !== 'Camera');
  const sizeBefore = d.querySelector('#app').innerHTML.length;
  // eslint-disable-next-line no-restricted-syntax
  for (const icon of toOpen) {
    icon.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true }));
    // eslint-disable-next-line no-await-in-loop
    await sleep(100);
  }
  if (d.querySelector('#app').innerHTML.length <= sizeBefore) fail('double-clicking icons opened nothing');
  if (d.querySelector('#app').textContent.includes('Unhandled Error')) {
    fail(`an app showed an error: ${d.querySelector('#app').textContent.replace(/\s+/g, ' ').slice(0, 800)}`);
  }
  if (errors.length) fail(`console errors:\n${errors.join('\n')}`);

  console.log(`OK: ${w.$fs.files.list.length} files, ${toOpen.length} desktop icons opened`);
  w.close();
  process.exit(0);
};

run().catch((e) => fail(e.stack || e));
