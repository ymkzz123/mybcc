import { tiers, webhookUrl } from './core.js';

const $ = id => document.getElementById(id);
const local = chrome.storage.local;
let editing = null;

function show(message, warn = false) {
  $('status').hidden = false;
  $('status').textContent = message;
  $('status').className = warn ? 'warn' : '';
  $('status').scrollIntoView({ block: 'nearest' });
}

async function load() {
  return (await local.get('settings')).settings || { hooks: [] };
}

async function update(change, message) {
  try {
    const settings = await load();
    const error = change(settings);
    if (error) return show(error, true);
    await local.set({ settings });
    show(message);
    return true;
  } catch {
    show('설정을 저장할 수 없습니다. Chrome 저장 공간을 확인하세요.', true);
  }
}

function edit(hook) {
  editing = hook?.id || null;
  $('heading').textContent = hook ? '웹훅 수정' : '웹훅 추가';
  $('cancel').hidden = !hook;
  for (const key of ['name', 'alias']) $(key).value = hook?.[key] || '';
  $('url').value = '';
  $('url').required = !hook;
  $('url').placeholder = hook ? '비워 두면 기존 주소 유지' : 'Discord에서 복사한 URL 붙여넣기';
  $('min').value = hook?.min ?? 1;
  $('max').value = hook?.max ?? 31;
  $('unrated').checked = hook?.unrated ?? true;
  $('active').checked = hook?.active ?? true;
  if (hook) $('name').focus();
}

async function test(hook, button) {
  if (!confirm(hook.name + ' 채널에 실제 테스트 메시지 한 건을 보낼까요?')) return;
  button.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({ action: 'test', id: hook.id });
    show(result.error || result.summary, !!result.error);
  } catch {
    show('테스트 결과를 확인할 수 없습니다. 채널을 확인하세요.', true);
  } finally { button.disabled = false; }
}

function render(hooks) {
  $('hooks').replaceChildren();
  if (!hooks.length) $('hooks').textContent = '아직 등록된 웹훅이 없습니다.';
  for (const hook of hooks) {
    const item = document.createElement('article');
    const title = document.createElement('strong');
    title.textContent = hook.name + (hook.active ? ' · 활성' : ' · 비활성');
    const details = document.createElement('p');
    details.textContent = tiers[hook.min] + ' – ' + tiers[hook.max] + (hook.unrated ? ' + Unrated' : '');
    const controls = document.createElement('div');
    controls.className = 'row';
    function action(label, fn) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = () => fn(button);
      controls.append(button);
    }
    action('테스트', button => test(hook, button));
    action('수정', () => edit(hook));
    action('삭제', async () => {
      if (!confirm(hook.name + ' 웹훅을 이 기기에서 지울까요?')) return;
      if (await update(s => { s.hooks = s.hooks.filter(h => h.id !== hook.id); }, '웹훅을 삭제했습니다.')) {
        if (editing === hook.id) edit();
        await local.remove('last');
      }
    });
    item.append(title, details, controls);
    $('hooks').append(item);
  }
}

$('destination').onsubmit = async event => {
  event.preventDefault();
  const saved = await update(s => {
    const existing = s.hooks.find(h => h.id === editing);
    if (editing && !existing) return '이미 삭제된 웹훅입니다. 취소하고 다시 등록하세요.';
    const name = $('name').value.trim();
    const alias = $('alias').value.trim();
    const url = webhookUrl($('url').value || existing?.url || '');
    const min = Number($('min').value);
    const max = Number($('max').value);
    if (!name || /\/api\/webhooks\//i.test(name + alias)) return '별명과 보내는 이름에 웹훅 주소를 넣지 마세요. 별명은 필수입니다.';
    if (!url) return 'Discord에서 복사한 기본 웹훅 주소를 입력하세요. 쿼리나 /github는 지원하지 않습니다.';
    if (min > max) return '최소 난이도가 최대 난이도보다 높습니다.';
    const sameId = h => h.url.split('/')[5] === url.split('/')[5];
    if (s.hooks.some(h => h !== existing && sameId(h))) return '이미 등록한 웹훅입니다.';
    const id = existing && sameId(existing) ? existing.id : crypto.randomUUID();
    const entry = { id, name, alias, url, min, max, unrated: $('unrated').checked, active: $('active').checked };
    if (existing) Object.assign(existing, entry);
    else s.hooks.push(entry);
  }, '저장했습니다. 등록한 채널에서 테스트를 눌러 보세요.');
  if (saved) edit();
};
$('cancel').onclick = () => edit();
$('profile').onsubmit = event => {
  event.preventDefault();
  update(s => {
    s.BOJ = $('BOJ').value.trim();
    s.DOJ = $('DOJ').value.trim();
    s.firstOnly = $('firstOnly').checked;
  }, '내 제출 설정을 저장했습니다.');
};
$('clear').onclick = async () => {
  if (!confirm('기록을 지우면 이미 알린 제출도 다시 보낼 수 있습니다. 계속할까요?')) return;
  await local.remove(['history', 'last']);
  show('전송 기록을 지웠습니다.');
};
for (let i = 1; i < tiers.length; i++) {
  for (const field of ['min', 'max']) $(field).add(new Option(tiers[i], i));
}
edit();
const initial = await load();
for (const key of ['BOJ', 'DOJ']) $(key).value = initial[key] || '';
$('firstOnly').checked = !!initial.firstOnly;
render(initial.hooks);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) render(changes.settings.newValue?.hooks || []);
});
