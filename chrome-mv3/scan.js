// This function runs in Chrome's isolated world. Do not close over module state
// or pass any webhook information into the tab.
export function readStatus(judge, fallback) {
  const boj = judge === 'BOJ';
  const host = boj ? /^(www\.)?acmicpc\.net$/ : /^(www\.)?doj\.kr$/;
  const path = boj ? /^\/status\/?$/ : /^\/(?:[a-z]{2}\/)?(?:submissions|status)\/?$/;
  if (!['BOJ', 'DOJ'].includes(judge) || location.protocol !== 'https:' || location.port ||
      !host.test(location.hostname) || !path.test(location.pathname)) {
    return { error: judge + ' 채점 현황 탭에서 다시 눌러 주세요.' };
  }
  const text = el => el?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const table = document.querySelector(boj ? '#status-table' : '#status-table, table');
  if (!table) return { error: '채점표를 찾지 못했습니다. 페이지 로딩과 로그인 상태를 확인하세요.' };

  const account = (document.querySelector('meta[name="username"]')?.content?.trim() ||
    text(document.querySelector('a.username[href*="/user/"]')) || fallback || '').trim();
  if (!account) return { error: '로그인하거나 설정에서 본인 아이디를 입력하세요.' };
  if (fallback && account.toLowerCase() !== fallback.toLowerCase()) {
    return { error: '로그인한 계정과 설정에 저장된 아이디가 다릅니다.' };
  }

  const headings = Array.from(table.querySelectorAll('thead th'), th =>
    text(th).toLowerCase().replace(/[\s_():.]/g, ''));
  const column = (...names) => headings.findIndex(name => names.includes(name));
  const userCol = column('아이디', '사용자', '제출자', 'user', 'userid', 'username');
  const idCol = column('번호', '제출번호', 'submissionid', 'id');
  const problemCol = column('문제', '문제번호', 'problem', 'problemid');
  const resultCol = column('결과', '점수', 'result', 'score', 'verdict');
  let latest;
  for (const row of table.querySelectorAll('tbody tr')) {
    if (row.cells.length < 2) continue;
    const user = text(row.querySelector('a[href*="/user/"]')) || text(row.cells[userCol]);
    if (!user) return { error: '제출자를 확인할 수 없어 전송을 중단했습니다.' };
    if (user.toLowerCase() !== account.toLowerCase()) continue;
    const id = row.id.match(/^(?:solution|submission)[-_](\d+)$/i)?.[1] ||
      row.dataset.submissionId || row.dataset.id ||
      row.querySelector('a[href*="/submissions/"]')?.pathname.match(/\/submissions\/(\d+)/)?.[1] ||
      text(row.cells[idCol < 0 ? 0 : idCol]).replaceAll(',', '');
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return { error: '최신 제출 번호를 판별할 수 없습니다.' };
    }
    if (!latest || Number(id) > Number(latest.id)) latest = { row, id, user };
  }
  if (!latest) return { error: '현재 표에 내 제출이 없습니다. 아이디로 검색한 뒤 다시 눌러 주세요.' };

  const { row, id, user } = latest;
  const cell = row.cells[problemCol];
  const link = row.querySelector('a.problem_title') || cell?.querySelector('a') ||
    row.querySelector('a[href*="/problem/"], a[href*="/problems/"]');
  const problem = link?.pathname.match(/^\/problems?\/(\d+)\/?$/)?.[1] ||
    text(cell).match(/^(\d+)\b/)?.[1];
  if (!problem) return { error: '최신 행에서 문제 번호를 읽을 수 없습니다.' };

  const resultNode = row.querySelector(boj ? '.result-text' : '.doj-score-bar-label, .result-text') ||
    row.cells[resultCol];
  const verdict = text(resultNode) || (!boj && row.querySelector('[aria-label*="/"]')?.ariaLabel);
  const accepted = boj
    ? resultNode?.classList.contains('result-ac') || /^(맞았습니다[!！]*|accepted[!！]*|100\s*점)$/i.test(verdict)
    : /^100\s*\/\s*100$/.test(verdict);
  if (!accepted) return { error: '#' + id + ' · ' + (verdict || '결과 미확인') + ' — 정답일 때만 보냅니다.' };

  const badge = cell?.querySelector('img[src*="solved.ac/"]')?.src || '';
  const level = /^https:\/\/(?:static\.)?solved\.ac\/tier(?:_small)?\/(\d+)\.svg(?:\?.*)?$/.exec(badge)?.[1];
  const usage = text(row.querySelector('.doj-status-usage'));
  const metric = (value, unit) => {
    const match = value.replaceAll(',', '').match(/^(\d+(?:\.\d+)?)\s*(KB|MB|ms|B)?$/i);
    return match ? match[1] + ' ' + (match[2] || unit) : '';
  };
  return {
    judge, id, user, problem,
    title: (link?.title || text(link) || '').trim().slice(0, 160),
    tier: level && Number(level) <= 31 ? Number(level) : null,
    language: text(row.cells[column('언어', 'language')]).slice(0, 60),
    memory: metric(usage.match(/(?:memory|메모리)\s*:\s*([\d.]+\s*MB)/i)?.[1] ||
      text(row.querySelector('td.memory') || row.cells[column('메모리', 'memory')]), 'KB'),
    time: metric(usage.match(/(?:time|시간)\s*:\s*([\d.]+\s*ms)/i)?.[1] ||
      text(row.querySelector('td.time') || row.cells[column('시간', 'time', 'runtime')]), 'ms'),
    length: metric(text(row.querySelector('.doj-status-length') ||
      row.cells[column('코드길이', '길이', 'codelength')]), 'B')
  };
}
