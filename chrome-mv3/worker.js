import { readStatus } from './scan.js';
import { deliver, post, tiers } from './core.js';

const local = chrome.storage.local;
const popup = chrome.runtime.getURL('popup.html');
const options = chrome.runtime.getURL('options.html');

async function run(message, origin) {
  const { settings, history = [] } = await local.get(['settings', 'history']);
  if (message.action === 'test' && origin === options) {
    const hook = settings?.hooks.find(h => h.id === message.id);
    if (!hook) return { error: '저장된 웹훅을 찾을 수 없습니다.' };
    const error = await post(hook, {
      content: '✅ BOJ Discord Notifier 연결 테스트입니다.', allowed_mentions: { parse: [] }
    });
    return error ? { error } : { summary: '테스트 메시지를 보냈습니다. Discord 채널을 확인하세요.' };
  }
  if (message.action !== 'scan' || origin !== popup) return { error: '알 수 없는 요청입니다.' };
  if (!settings?.hooks.some(h => h.active)) return { error: '설정에서 웹훅을 추가하고 활성화하세요.' };
  const { judge, tier } = message;
  if (!['BOJ', 'DOJ'].includes(judge) || (tier !== null && (!Number.isInteger(tier) || !tiers[tier]))) {
    return { error: '채점 사이트와 난이도를 확인하세요.' };
  }
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const host = judge === 'BOJ' ? /^(www\.)?acmicpc\.net$/ : /^(www\.)?doj\.kr$/;
  if (!tab?.url || !host.test(new URL(tab.url).hostname)) {
    return { error: judge + ' 채점 현황을 연 뒤 다시 눌러 주세요.' };
  }
  const [frame] = await chrome.scripting.executeScript({
    target: { tabId: tab.id }, func: readStatus, args: [judge, settings[judge] || '']
  });
  const sub = frame?.result;
  if (!sub || sub.error) return { error: sub?.error || '채점표를 읽지 못했습니다.' };
  if (tier !== null) sub.tier = tier;
  return deliver(sub, settings, history, history => local.set({ history }));
}

// Keep the request alive if the popup closes. Serialize history updates across windows.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || ![popup, options].includes(sender.url)) return;
  navigator.locks.request('notify', async () => {
    const result = await run(message, sender.url);
    if (message.action === 'scan') await local.set({ last: result });
    return result;
  }).then(respond, () => respond({ error: '처리 실패 · 탭 권한과 저장 공간을 확인하세요. 재시도 전 채널을 확인하세요.' }));
  return true;
});
