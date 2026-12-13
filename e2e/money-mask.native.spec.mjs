import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {delimiter, join, resolve, sep} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {test} from 'node:test';

const chrome = [process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...process.env.PATH.split(delimiter).flatMap(dir => ['google-chrome', 'chromium', 'chromium-browser'].map(name => join(dir, name)))
].find(path => path && existsSync(path));

async function until(check, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await delay(25);
  }
  throw new Error(`Native browser test timed out after ${timeoutMs} ms`);
}

test('native cut, word deletion, plain model updates and clipboard amounts', {timeout: 60000}, async t => {
  assert.ok(chrome, 'Install Chrome/Chromium or set CHROME_BIN');
  const profile = await mkdtemp(join(tmpdir(), 'money-mask-chrome-'));
  const root = resolve('dist/native-tests/browser');
  const server = createServer(async (request, response) => {
    try {
      const name = new URL(request.url, 'http://localhost').pathname;
      const path = resolve(root, '.' + (name === '/' ? '/index.html' : name));
      if (!path.startsWith(root + sep)) { response.writeHead(403).end(); return; }
      const data = await readFile(path);
      response.setHeader('Content-Type', path.endsWith('.js') ? 'application/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html');
      response.end(data);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = spawn(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
  let diagnostics = '';
  browser.stderr.on('data', chunk => { diagnostics += chunk; });
  let socket;
  t.after(async () => {
    socket?.close();
    const exited = new Promise(resolve => browser.once('exit', resolve));
    browser.kill();
    await Promise.race([exited, delay(2000)]);
    if (browser.exitCode === null) { browser.kill('SIGKILL'); await exited; }
    await new Promise(resolve => server.close(resolve));
    await rm(profile, {recursive: true, force: true});
  });
  const port = await until(async () => {
    if (browser.exitCode !== null) throw new Error(diagnostics);
    try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch { return null; }
  }, 20000).catch(error => {
    throw new Error('Chrome startup failed: ' + diagnostics, {cause: error});
  });
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, {once: true}); socket.addEventListener('error', reject, {once: true}); });
  let sequence = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.resolve(message.result);
  });
  socket.addEventListener('close', () => { for (const request of pending.values()) request.reject(new Error('Chrome disconnected')); pending.clear(); });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence; pending.set(id, {resolve, reject}); socket.send(JSON.stringify({id, method, params}));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true, userGesture: true});
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const key = async (key, code, virtualKey, modifiers) => {
    const commands = key === 'x' ? ['cut'] : key === 'v' ? ['paste'] : ['deleteWordBackward'];
    await send('Input.dispatchKeyEvent', {type: 'rawKeyDown', key, code, windowsVirtualKeyCode: virtualKey, modifiers, commands});
    await send('Input.dispatchKeyEvent', {type: 'keyUp', key, code, windowsVirtualKeyCode: virtualKey, modifiers});
  };
  await send('Page.enable');
  await send('Page.navigate', {url: origin});
  await send('Page.bringToFront');
  await until(() => evaluate("document.querySelector('#amount')?.value === '2 USD 1.234,56 /3'"));

  await evaluate("{ const input = document.querySelector('#amount'); input.focus(); input.select(); }");
  await evaluate("{ window.nativeEvents = []; for (const type of ['keydown','cut','beforeinput','input']) document.querySelector('#amount').addEventListener(type, e => window.nativeEvents.push({type, inputType:e.inputType, key:e.key, trusted:e.isTrusted, selection:[e.target.selectionStart,e.target.selectionEnd], value:e.target.value})); }");
  await key('x', 'KeyX', 88, process.platform === 'darwin' ? 4 : 2);
  try { await until(() => evaluate("document.querySelector('#amount').dataset.value === '0'")); }
  catch (error) { throw new Error(error.message + ': ' + JSON.stringify(await evaluate('window.nativeEvents'))); }
  assert.equal(await evaluate("document.querySelector('#amount').dataset.input"), 'deleteByCut');
  assert.equal(await evaluate("document.querySelector('#amount').value"), '2 USD 0,00 /3');

  await evaluate("document.querySelector('#reset-amount').click()");
  await until(() => evaluate("document.querySelector('#amount').dataset.value === '1234.56'"));
  await evaluate("{ const input = document.querySelector('#amount'); input.focus(); input.setSelectionRange(6, 6); }");
  await key('Backspace', 'Backspace', 8, process.platform === 'darwin' ? 1 : 2);
  assert.equal(await evaluate("document.querySelector('#amount').value"), '2 USD 1.234,56 /3');
  assert.equal(await evaluate("document.querySelector('#amount').dataset.value"), '1234.56');

  await evaluate("{ const input = document.querySelector('#plain'); input.focus(); input.blur(); }");
  await until(() => evaluate("document.querySelector('#plain').value === '2,34'"));
  await evaluate("document.querySelector('#update-plain').click()");
  await until(() => evaluate("document.querySelector('#plain').dataset.value === '2.35'"));
  assert.equal(await evaluate("document.querySelector('#plain').value"), '22,35');

  await evaluate("{ const input = document.querySelector('#paste'); input.focus(); input.select(); }");
  await evaluate("navigator.clipboard.writeText('2,34')");
  await key('v', 'KeyV', 86, process.platform === 'darwin' ? 4 : 2);
  await until(() => evaluate("document.querySelector('#paste').dataset.value === '2.34'"));
  assert.equal(await evaluate("document.querySelector('#paste').value"), '22,344');
});
