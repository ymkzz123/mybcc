import { tiers } from './core.js';

const $ = id => document.getElementById(id);
const local = chrome.storage.local;
$('settings').onclick = () => chrome.runtime.openOptionsPage();
tiers.forEach((label, index) => $('tier').add(new Option(label, index)));

function show(message, warn = false) {
  $('status').hidden = false;
  $('status').textContent = message;
  $('status').className = warn ? 'warn' : '';
}

async function render() {
  const { settings } = await local.get('settings');
  const hooks = settings?.hooks || [];
  $('hooks').replaceChildren();
  $('count').textContent = hooks.filter(h => h.active).length + ' / ' + hooks.length;
  if (!hooks.length) $('hooks').textContent = '설정에서 Discord 웹훅을 등록하세요.';
  for (const hook of hooks) {
    const label = document.createElement('label');
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = hook.active;
    toggle.onchange = async () => {
      toggle.disabled = true;
      try {
        const { settings } = await local.get('settings');
        const current = settings.hooks.find(h => h.id === hook.id);
        if (current) {
          current.active = toggle.checked;
          await local.set({ settings });
        }
      } finally { await render(); }
    };
    label.append(toggle, hook.name);
    $('hooks').append(label);
  }
  const url = new URL('https://www.acmicpc.net/status');
  if (settings?.BOJ) url.searchParams.set('user_id', settings.BOJ);
  $('open').href = url.href;
}

async function scan(judge) {
  $('BOJ').disabled = $('DOJ').disabled = true;
  show('채점표를 확인하고 있습니다…');
  const tier = $('tier').value;
  $('tier').value = '';
  try {
    const result = await chrome.runtime.sendMessage({
      action: 'scan', judge, tier: tier === '' ? null : Number(tier)
    });
    show(result.error || result.summary, result.error || result.warning);
  } catch {
    show('처리 결과를 확인하지 못했습니다. 채널을 먼저 확인하세요.', true);
  } finally { $('BOJ').disabled = $('DOJ').disabled = false; }
}

for (const judge of ['BOJ', 'DOJ']) $(judge).onclick = () => scan(judge);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.settings) render();
  if (changes.last && !changes.last.newValue) $('status').hidden = true;
});
await render();
const { last } = await local.get('last');
if (last) show('지난 결과 · ' + (last.error || last.summary), last.error || last.warning);
