// Exercise the real popup, options, worker and DOM parser with synthetic data.
// Chrome extension APIs and all network responses are simulated.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

async function run(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const root = 'https://extension.test/';
  const status = 'https://www.acmicpc.net/status';
  const fixture = await browser.newPage();
  await fixture.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await fixture.goto(status);
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith(root) && /^[a-z]+\.(js|css|html)$/.test(url.slice(root.length))) {
      return route.fulfill({ path: path.join(__dirname, '../chrome-mv3', url.slice(root.length)) });
    }
    return route.abort();
  });
  await page.exposeFunction('readFixture', (source, args) =>
    fixture.evaluate('(' + source + ')(...' + JSON.stringify(args) + ')'));
  await page.addInitScript(() => {
    const listeners = [];
    const data = JSON.parse(localStorage.getItem('mock') || '{}');
    const save = (next) => {
      Object.assign(data, structuredClone(next));
      localStorage.setItem('mock', JSON.stringify(data));
      const changes = Object.fromEntries(Object.entries(next).map(([k, newValue]) => [k, { newValue }]));
      listeners.forEach(fn => fn(changes, 'local'));
    };
    let handler;
    window.sent = [];
    window.fetch = async (url, config) => {
      window.sent.push(JSON.parse(config.body));
      return { ok: true };
    };
    Object.assign(window.chrome, {
      runtime: {
        id: 'mock', getURL: path => location.origin + '/' + path,
        onMessage: { addListener: fn => { handler = fn; } },
        sendMessage: msg => new Promise(resolve => handler(msg, { id: 'mock', url: location.href }, resolve))
      },
      storage: {
        local: {
          get: async () => structuredClone(data), set: async obj => save(obj),
          remove: async keys => save(Object.fromEntries([keys].flat().map(k => [k, undefined])))
        },
        onChanged: { addListener: fn => listeners.push(fn) }
      },
      tabs: { query: async () => [{ id: 1, url: window.judgeUrl }] },
      scripting: { executeScript: async ({ func, args }) => [{ result: await window.readFixture(func.toString(), args) }] }
    });
  });
  page.on('dialog', d => d.accept());
  const open = async file => {
    await page.goto(root + file);
    await page.evaluate(async () => { await import('/worker.js'); });
  };
  const message = value => page.locator('#status').getByText(value, { exact: false }).waitFor();
  await open('options.html');
  await page.fill('#name', '알고리즘 스터디');
  await page.fill('#url', 'https://discord.com/api/webhooks/' + '9'.repeat(18) + '/' + 'a'.repeat(60));
  await page.click('#destination button.primary');
  await page.getByText('테스트', { exact: true }).click();
  await message('테스트 메시지를 보냈습니다');
  assert.equal(await page.evaluate(() => window.sent.length), 1);
  assert.equal(await page.inputValue('#url'), '');
  await page.reload();
  await page.waitForSelector('article');
  if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE });
  await open('popup.html');
  await page.evaluate(url => { window.judgeUrl = url; }, status);
  const row = (id, user, result, problem = 1000) =>
    '<tr id="solution-' + id + '"><td>' + id + '</td><td><a href="/user/' + user + '">' + user +
    '</a></td><td><a class="problem_title" title="A+B" href="/problem/' + problem + '">' + problem +
    '</a><img src="https://static.solved.ac/tier_small/1.svg"></td><td><span class="result-text">' +
    result + '</span></td><td class="memory">2,048</td><td class="time">0</td><td>C++17</td><td>110</td></tr>';
  const table = (rows, account = 'student') => fixture.setContent(
    '<meta name="username" content="' + account + '"><table id="status-table"><thead><tr>' +
    ['제출 번호','아이디','문제','결과','메모리','시간','언어','코드 길이'].map(h => '<th>' + h + '</th>').join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table>');
  const scan = async (expected, judge = 'BOJ') => {
    await page.click('#' + judge);
    await message(expected);
    await page.waitForSelector('#BOJ:enabled');
  };
  const ac = row(100, 'student', '맞았습니다!!');
  await table(ac, '');
  await scan('로그인하거나');
  await table(ac + row(102, 'student', '틀렸습니다') + row(103, 'other', 'Accepted'));
  await scan('틀렸습니다');
  await table(ac + row(102, 'student', '채점 중'));
  await scan('채점 중');
  await table(ac + row(102, 'student', 'Accepted', 'bad'));
  await scan('문제 번호를 읽을 수 없습니다');
  await table(ac + row(103, 'other', 'Accepted'));
  await scan('전송 완료');
  await scan('중복 전송');
  const [body] = await page.evaluate(() => window.sent);
  assert.equal(body.username, 'student');
  assert.match(body.embeds[0].title, /Bronze V.*1000.*A\+B/);
  assert.match(JSON.stringify(body), /2048 KB/);
  assert.match(JSON.stringify(body), /0 ms/);
  await fixture.goto('https://www.acmicpc.net/problem/1000');
  await scan('채점 현황 탭');
  await fixture.goto('https://doj.kr/status');
  await page.evaluate(() => { window.judgeUrl = 'https://doj.kr/status'; });
  await table(row(100, 'student', '100 / 100'));
  await scan('전송 완료', 'DOJ');
  assert.equal(await page.evaluate(() => window.sent.length), 2);
  assert.deepEqual(errors, []);
  console.log('PASS: options, test post, popup, worker, BOJ/DOJ, account, malformed/latest row, duplicate protection');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
