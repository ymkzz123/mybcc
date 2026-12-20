import test from 'node:test';
import assert from 'node:assert/strict';
import { webhookUrl, accepts, seen, payload, deliver, post } from '../chrome-mv3/core.js';

const url = 'https://discord.com/api/webhooks/' + '9'.repeat(18) + '/' + 'a'.repeat(60);
const hook = { id: 'a', name: '공부', active: true, min: 1, max: 31, unrated: true, url };
const sub = { judge: 'BOJ', id: '123', problem: '1000', title: 'A+B', user: 'Student', tier: null };

test('only Discord incoming webhook endpoints are accepted', () => {
  assert.equal(webhookUrl(url), url);
  assert.equal(webhookUrl(url.replace('discord.com', 'discordapp.com') + '/'), url);
  for (const bad of [url.replace('https:', 'http:'), url.replace('.com', '.com.example.org'),
    url + '/github', url + '?thread_id=1', url.replace('discord.com', 'discord.com@example.com'),
    url + '#demo', url + '/../../messages']) assert.equal(webhookUrl(bad), null);
});

test('unconfirmed, unrated, rated, inactive and boundary conditions', () => {
  assert.equal(accepts(hook, null), true);
  assert.equal(accepts({ ...hook, unrated: false }, null), false);
  assert.equal(accepts({ ...hook, active: false }, 5), false);
  const narrow = { ...hook, min: 6, max: 10 };
  assert.deepEqual([null, 0, 5, 6, 10, 11].map(t => accepts(narrow, t)),
    [false, true, false, true, true, false]);
});

test('embed contains stats and links but no source text or credentials', () => {
  const data = payload({ ...hook, alias: '스터디' }, { ...sub, code: 'secret', time: '0 ms' });
  assert.deepEqual(data.allowed_mentions.parse, []);
  assert.equal(data.username, '스터디');
  assert.equal(data.embeds[0].url, 'https://www.acmicpc.net/problem/1000');
  assert.match(JSON.stringify(data), /0 ms/);
  assert.doesNotMatch(JSON.stringify(data), /secret|webhooks/);
});

test('partial failure retries just failed destinations and records successes', async () => {
  const settings = { hooks: [hook, { ...hook, id: 'b' }] };
  let history = [];
  const save = h => { history = h; };
  const calls = [];
  await deliver(sub, settings, history, save, h => {
    calls.push(h.id);
    return h.id === 'b' ? 'fail' : null;
  });
  assert.equal(history.length, 1);
  await deliver(sub, settings, history, save, h => { calls.push(h.id); });
  assert.equal(history.length, 2);
  assert.ok((await deliver(sub, settings, history, save, () => assert.fail('duplicate'))).error);
  assert.deepEqual(calls, ['a', 'b', 'b']);
  assert.equal(seen(history, { ...sub, judge: 'DOJ' }, hook, true), false);
  assert.equal(seen(history, { ...sub, user: 'someone' }, hook, true), false);
  assert.equal(seen(history, { ...sub, id: '124' }, hook, false), false);
  assert.equal(seen(history, { ...sub, id: '124' }, hook, true), true);
});

test('history is bounded and failed writes warn about duplicate risk', async () => {
  const history = Array(100).fill({ hook: 'other' });
  await deliver(sub, { hooks: [hook] }, history, h => {
    assert.equal(h.length, 100);
    assert.equal(h[0].id, sub.id);
  }, () => null);
  const result = await deliver(sub, { hooks: [hook] }, [], () => { throw Error(); }, () => null);
  assert.equal(result.warning, true);
});

test('no cookies, redirects, secrets in errors, or hidden retries', async () => {
  let calls = 0;
  assert.equal(await post(hook, {}, (target, config) => {
    calls++;
    assert.equal(target, url + '?wait=true');
    assert.equal(config.credentials, 'omit');
    assert.equal(config.redirect, 'error');
    return { ok: true };
  }), null);
  assert.match(await post(hook, {}, () => { calls++; return { status: 429 }; }), /잠시/);
  assert.doesNotMatch(await post(hook, {}, () => { throw Error(url); }), /webhooks/);
  assert.equal(calls, 2);
});
