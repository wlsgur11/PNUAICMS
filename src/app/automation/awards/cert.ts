/**
 * 상장 한 장 HTML. 상장_자동출력.html(2026-12-11)의 서식 코드를 그대로 옮김.
 * 한글 원본(2026-149~155 쪽)과 글자 좌표까지 맞춘 값이라 숫자와 보정 규칙은 건드리지 말 것.
 * 바뀐 것: 클래스 .page → .awd-cert(CMS 스타일과 겹치지 않게), 테두리 그림은 /award-frame.jpg 파일로.
 */

export const FRAME = '/award-frame.jpg';
export const COLS = ['일련번호', '발급일', '구분', '행사명', '이름', '소속/학과', '학번 (생년월일)', '담당자'];
export const KEYS = ['일련번호', '발급일', '구분', '행사명', '이름', '소속', '학번', '담당자'] as const;
export type AwardRow = { row: number } & Record<(typeof KEYS)[number], string>;
export type AwardCfg = { mode: 'team' | 'person'; body: string; org: string; signer: string; kern: number | string };

export const DEFAULT_CFG: AwardCfg = {
  mode: 'team',
  body: '위 팀은「2026학년도 {행사명}」과정의 최종 프로젝트에서 뛰어난 역량을 발휘하여 우수한 성과를 거두었기에 이 상장을 수여합니다.',
  org: '부산대학교 AI융합교육원장',
  signer: '백윤주',
  kern: -1,
};
// 처음 열었을 때 보여줄 예시 (26발급대장 2026-147~149)
export const SAMPLE = [
  ['2026-147', '2026.07.20', '대상', 'NVIDIA 딥러닝 PBL', 'Agent 포켓몬 마스터', '신예나, 이온규, 김동훈', '', '김다영'],
  ['2026-148', '2026.07.20', '최우수상', 'NVIDIA 딥러닝 PBL', '계약할래말래', '안현지, 제수지, 정예빈', '', '김다영'],
  ['2026-149', '2026.07.20', '최우수상', 'NVIDIA 딥러닝 PBL', '안녕하세요7조입니다잘부탁드립니다', '오창훈, 박남형, 안병훈, 윤원형', '', '김다영'],
];

// ── 값 변환 ──
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export function fmtDate(v: unknown) {
  const s = String(v ?? '').trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) { // 엑셀 날짜 일련값
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
    return `${d.getUTCFullYear()}년 ${String(d.getUTCMonth() + 1).padStart(2, '0')}월 ${String(d.getUTCDate()).padStart(2, '0')}일`;
  }
  const m = s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? `${m[1]}년 ${m[2].padStart(2, '0')}월 ${m[3].padStart(2, '0')}일` : s;
}
// 원본 서식 규칙: 3명 이하 "신예나,이온규,김동훈" 한 줄, 4명 이상은 두 명씩 "오창훈, 박남형" 줄바꿈
export const names = (s: unknown) => {
  const n = String(s ?? '').split(/\s*[,，]\s*/).filter(Boolean);
  if (n.length <= 3) return n.join(',');
  const out: string[] = [];
  for (let i = 0; i < n.length; i += 2) out.push(n.slice(i, i + 2).join(', '));
  return out.join('\n');
};

// ── 글자 폭을 원본(한글 출력)과 똑같이 ──
// 원본은 '한양궁서'(한글 전용 글꼴)로 찍힘. 브라우저는 모양이 같은 HY궁서로 그리고, 글자 폭만 원본 값으로 보정.
// 원본 폭(em, 한글 PDF에서 측정): 한글 1, 공백 0.5, 숫자 0.5, 영문 0.6, '-' 0.557
const HY_W = '.417,.417,.625,.542,.667,.583,.292,.417,.417,.5,.625,.333,.832,.333,.375,.583,.583,.583,.583,.583,.583,.583,.583,.583,.583,.333,.333,.708,.625,.708,.583,.735,.688,.684,.688,.679,.657,.656,.7,.702,.463,.562,.688,.625,.812,.712,.673,.651,.702,.702,.619,.648,.713,.683,.793,.666,.668,.635,.5,.75,.5,.562,.5,.327,.613,.638,.615,.638,.61,.5,.638,.65,.47,.472,.642,.5,.875,.646,.657,.655,.655,.583,.583,.562,.646,.646,.75,.613,.647,.552,.5,.5,.5,.792'.split(',').map(Number); // HY궁서 '!'~'~' 폭
const YANG_W = (ch: string) => /[0-9]/.test(ch) ? .5 : /[A-Za-z]/.test(ch) ? .6 : ch === '-' ? .557 : null;
type Mode = '' | 'hcr' | 'hy';
// 글자 → [글꼴 class, letter-spacing(em)]. mode: '' 한양궁서 / 'hcr' 팀명·성명 줄 / 'hy' 팀명(HY궁서)
function glyphStyle(ch: string, mode: Mode, pct: number): [string, number] {
  const half = ch.charCodeAt(0) < 0x80;
  const k = pct / 100 * (half ? .5 : 1);              // HWP 자간은 반각 글자에 절반만 적용
  if (ch === ' ') return ['', .5 - .333 + k];          // HWP 공백은 어느 글꼴이든 반 글자
  if ('「」『』'.includes(ch)) return ['br', k];
  if (!half) return ['', k];
  if (mode === 'hcr') return ['hcr', k];
  if (mode === 'hy') return ['', k];
  const w = YANG_W(ch);
  return ['', (w == null ? 0 : w - HY_W[ch.charCodeAt(0) - 33]) + k];
}
// 글자별 보정을 span으로 묶어서 출력 (같은 보정끼리 한 span)
export function txt(t: unknown, mode: Mode = '', pct = 0) {
  let out = '', cur: [string, number] | null = null, buf = '';
  const flush = () => {
    if (buf && cur) out += `<span${cur[0] ? ` class="${cur[0]}"` : ''} style="letter-spacing:${+cur[1].toFixed(4)}em">${esc(buf)}</span>`;
    buf = '';
  };
  for (const ch of String(t ?? '')) {
    if (ch === '\n') { flush(); out += '\n'; cur = null; continue; }
    const st = glyphStyle(ch, mode, pct);
    if (!cur || cur[0] !== st[0] || Math.abs(cur[1] - st[1]) > 1e-6) { flush(); cur = st; }
    buf += ch;
  }
  flush();
  return out;
}
// 원본 서식에서 본문 끝부분에 손으로 준 자간 (모든 쪽 동일)
const TAIL: [string, number][] = [['우수한', -3], [' ', 2], ['성과를', -2], [' 거두었기에 이 상장을 수여합니다.', -4]];
const TAIL_TEXT = TAIL.map((x) => x[0]).join('');
function bodyHTML(b: string, base: number) {
  if (!b.endsWith(TAIL_TEXT)) return txt(b, '', base);
  return txt(b.slice(0, -TAIL_TEXT.length), '', base) + TAIL.map(([t, p]) => txt(t, '', p)).join('');
}

// ── 상장 한 장 ──
export function certHTML(r: AwardRow, cfg: AwardCfg) {
  const team = cfg.mode === 'team';
  const lines: [string, string][] = team ? [['팀명', r.이름], ['성명', names(r.소속)]] : [['소속', r.소속], ['성명', r.이름]];
  const body = cfg.body.replace(/\{(\S+?)\}/g, (all, k: string) => (k in r ? r[k as keyof AwardRow] as string : all));
  const award = String(r.구분 ?? '').trim();
  const spaced = (s: unknown) => [...String(s ?? '').replace(/\s/g, '')].join(' '); // 원본: "백 윤 주"
  const who = ([k, v]: [string, string], cls = '') => `<div class="c who"><div class="kv ${cls}"><span>${txt(k + ' : ', 'hcr')}</span><span>${txt(v, cls === 'team' ? 'hy' : 'hcr')}</span></div></div>`;
  return `<div class="awd-cert"><img src="${FRAME}" alt=""><div class="tbl">
    <div class="r0"><div class="no">${txt(`제 ${r.일련번호} 호`)}</div><div class="title">${txt('상   장')}</div></div>
    <div class="r1"></div>
    <div class="c award">${esc(award.length === 2 ? award[0] + '  ' + award[1] : award)}</div>${who(lines[0], team ? 'team' : '')}
    <div class="c blank"></div>${who(lines[1])}
    <div class="c r4"><div><div class="body">${bodyHTML(body.trim(), +cfg.kern || 0)}</div><div class="date">${txt(fmtDate(r.발급일))}</div></div></div>
    <div class="c r5a"></div><div class="c org"><span>${txt(cfg.org, '', -24)}</span></div><div class="c signer"><span>${txt(spaced(cfg.signer))}</span></div>
  </div></div>`;
}

// 자가검증 (원본 파일과 같은 assert)
console.assert(fmtDate('2026.7.20') === '2026년 07월 20일', 'fmtDate dot');
console.assert(fmtDate('2026.04-16') === '2026년 04월 16일', 'fmtDate mixed');
console.assert(fmtDate('46223') === '2026년 07월 20일', 'fmtDate serial');
console.assert(names('신예나, 이온규, 김동훈') === '신예나,이온규,김동훈', 'names 3');
console.assert(names('김동규, 정지운,박중신, 박세중') === '김동규, 정지운\n박중신, 박세중', 'names 4');
console.assert(txt('2') === '<span style="letter-spacing:-0.083em">2</span>', 'txt digit');
