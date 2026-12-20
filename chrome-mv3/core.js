export const tiers = ['Unrated', ...['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ruby']
  .flatMap(name => ['V', 'IV', 'III', 'II', 'I'].map(rank => name + ' ' + rank)), 'Master'];

export function webhookUrl(value) {
  const match = /^https:\/\/discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{15,22})\/([\w.-]{20,256})\/?$/.exec(value.trim());
  return match ? 'https://discord.com/api/webhooks/' + match[1] + '/' + match[2] : null;
}

export function accepts(hook, tier) {
  if (!hook.active) return false;
  if (tier === null) return hook.min === 1 && hook.max === 31 && hook.unrated;
  return tier === 0 ? hook.unrated : hook.min <= tier && tier <= hook.max;
}

export function seen(history, submission, hook, firstOnly) {
  return history.some(item => item.hook === hook.id && item.judge === submission.judge &&
    item.user === submission.user.toLowerCase() &&
    (item.id === submission.id || (firstOnly && item.problem === submission.problem)));
}

export function payload(hook, sub) {
  const base = sub.judge === 'BOJ' ? 'https://www.acmicpc.net' : 'https://doj.kr';
  const fields = [
    ['언어', sub.language], ['메모리', sub.memory], ['실행 시간', sub.time],
    ['코드 길이', sub.length], ['제출 번호', '[#' + sub.id + '](' + base + '/source/' + sub.id + ')']
  ].filter(([, value]) => value).map(([name, value]) => ({ name, value, inline: true }));
  const title = sub.problem + '번' + (sub.title && sub.title !== sub.problem ? ' · ' + sub.title : '');
  return {
    username: hook.alias || sub.user,
    allowed_mentions: { parse: [] },
    embeds: [{
      title: '[' + (tiers[sub.tier] || '난이도 미확인') + '] ' + title,
      url: base + '/problem/' + sub.problem,
      description: sub.user + ' 님이 문제를 맞았습니다!',
      color: 0x08785e, fields, footer: { text: sub.judge + ' · Accepted' }
    }]
  };
}

export async function post(hook, body, request = fetch) {
  const url = webhookUrl(hook.url);
  if (!url) return '웹훅 주소를 다시 저장하세요.';
  try {
    const response = await request(url + '?wait=true', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      body: JSON.stringify(body), signal: AbortSignal.timeout(10000)
    });
    if (response.ok) return null;
    if (response.status === 429) return '요청이 많습니다. 잠시 후 다시 시도하세요.';
    if ([401, 403, 404].includes(response.status)) return '웹훅 주소와 채널 권한을 확인하세요.';
    return 'Discord 오류 (' + response.status + '). 표시 이름과 채널 설정을 확인하세요.';
  } catch {
    return '응답을 확인하지 못했습니다. 다시 보내기 전에 채널을 확인하세요.';
  }
}

export async function deliver(sub, settings, history, save, send = post) {
  const eligible = settings.hooks.filter(h => accepts(h, sub.tier));
  if (!eligible.length) return { error: sub.tier === null
    ? '난이도 미확인 · 전체 범위와 Unrated를 허용하거나 팝업에서 난이도를 지정하세요.'
    : '이 난이도를 허용하는 활성 웹훅이 없습니다.' };
  const pending = eligible.filter(h => !seen(history, sub, h, settings.firstOnly));
  if (!pending.length) return { error: '이미 알린 제출 또는 문제입니다. 중복 전송하지 않았습니다.' };

  const results = await Promise.all(pending.map(async hook => ({
    hook, error: await send(hook, payload(hook, sub))
  })));
  const sent = results.filter(r => !r.error);
  const lines = results.map(r => r.hook.name + ' · ' + (r.error || '전송 완료'));
  let warning = false;
  if (sent.length) {
    const entries = sent.map(({ hook }) => ({
      hook: hook.id, judge: sub.judge, user: sub.user.toLowerCase(), id: sub.id, problem: sub.problem
    }));
    try {
      await save([...entries, ...history].slice(0, 100));
    } catch {
      warning = true;
      lines.push('전송 기록 저장 실패 · 다시 누르면 중복될 수 있습니다.');
    }
  }
  return { summary: sub.user + ' · ' + sub.problem + '번 · ' + (tiers[sub.tier] || '난이도 미확인') +
    '\n' + lines.join('\n'), warning: warning || sent.length !== results.length };
}
