/**
 * 이수증, 장학증서, 위촉장 한 장 HTML.
 * 서식: 「2027 AI Start Sprint Camp 계획(안)」 [서식5~7] (261207 추진계획 0.1). 한글 PDF에서 잰 위치(mm)와 글자 크기를 따름.
 * 상장(cert.ts)과 달리 아직 초안 서식이라 글자 단위 보정은 하지 않음. 글꼴은 윈도우 기본 궁서.
 */
import { esc, fmtDate, type AwardRow } from './cert';

export type DocKind = 'completion' | 'scholarship' | 'appoint';
export type DocCfg = { mode: 'team' | 'person'; period: string; body: string; org: string };

export const DOC_META: Record<DocKind, { label: string; title: string; periodLabel: string }> = {
  completion: { label: '이수증', title: '이 수 증', periodLabel: '교육기간' },
  scholarship: { label: '장학증서', title: '장학증서', periodLabel: '교육기간' },
  appoint: { label: '위촉장', title: '위 촉 장', periodLabel: '위촉기간' },
};

const ORG = '부산대학교 AI융합교육원장';
const PERIOD = '2027년 00월 00일 ~ 2027년 00월 00일';
export const DOC_DEFAULT: Record<DocKind, DocCfg> = {
  completion: { mode: 'team', period: PERIOD, org: ORG,
    body: '위는 「{행사명}」 (창업캠프)를 성공적으로 이수하였으므로 이에 이수증을 수여합니다.' },
  scholarship: { mode: 'team', period: PERIOD, org: ORG,
    body: '위는 「{행사명}」 (창업캠프)를 성공적으로 이수하고 창업을 완수하였으므로 장학증서를 수여합니다.' },
  appoint: { mode: 'person', period: PERIOD, org: ORG,
    body: '귀하를 부산대학교 AI융합교육원에서 주관하는 「{행사명}」 (AI창업캠프)의 멘토로 위촉합니다.' },
};

// 위촉장 시트는 발급대장의 '학번 (생년월일)' 자리를 '직책'으로 씀 (열 위치는 같게 두어 붙여넣기 호환)
export const APPOINT_COLS = ['일련번호', '발급일', '구분', '행사명', '성명', '소속', '직책', '담당자'];

export const DOC_SAMPLE: Record<DocKind, string[][]> = {
  completion: [['2027-001', '2027.01.23', '이수', '2027 AI Start Sprint Camp', '1팀 스프린터즈', '김민준(컴퓨터공학과), 이서연(경영학과), 박지호(산업공학과), 최유나(디자인학과)', '', '']],
  scholarship: [['2027-021', '2027.01.23', '장학', '2027 AI Start Sprint Camp', '1팀 스프린터즈', '김민준(컴퓨터공학과), 이서연(경영학과), 박지호(산업공학과), 최유나(디자인학과)', '', '']],
  appoint: [['2027-041', '2027.01.21', '위촉', '2027 AI Start Sprint Camp', '홍길동', '○○주식회사', '대표', '']],
};

// 팀원: 쉼표로 나눠 두 명씩 한 줄 ("김민준(컴퓨터공학과), 이서연(경영학과)")
export const members = (s: unknown) => {
  const n = String(s ?? '').split(/\s*[,，\n]\s*/).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < n.length; i += 2) out.push(n.slice(i, i + 2).join(', '));
  return out.join('\n');
};

// ── 한글 자간: 글자 모양은 그대로, 글자마다 제 폭의 k 만큼 간격을 더하거나 뺌 (원본 PDF 글자 폭을 재서 확인, 장평 아님) ──
// 브라우저 글꼴 폭은 캔버스로 잼. 공백은 한글에서 0.5글자
const GS = 'Gungsuh, 궁서, serif', DOTUM = '"HCR Dotum", 함초롬돋움, "Malgun Gothic", sans-serif';
const widths = new Map<string, number>();
let ctx: CanvasRenderingContext2D | null | undefined;
// 궁서는 작은 크기에서 힌팅으로 숫자 폭이 좁아짐. 실제 크기 폭과 원래 폭(100px)을 둘 다 써서 원본 간격에 맞춤
function width(font: string, ch: string, px: number) {
  const key = `${px}|${font}|${ch}`;
  let v = widths.get(key);
  if (v == null) {
    ctx ??= typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    if (!ctx) return 1;
    ctx.font = `${px}px ${font}`;
    v = ctx.measureText(ch).width / px;
    widths.set(key, v);
  }
  return v;
}
// pt: 글자 크기. center: 가운데 정렬 줄은 한글처럼 마지막 글자 뒤 간격을 빼서 가운데를 맞춤
export function sp(t: unknown, k: number, pt: number, { font = GS, center = false } = {}) {
  const chars = [...String(t ?? '')];
  return chars.map((ch, i) => {
    if (ch === '\n') return '\n';
    const w = width(font, ch, Math.round(pt * 4 / 3)); // 실제로 그려지는 폭
    const goal = (ch === ' ' ? .5 : width(font, ch, 100)) * (1 + k); // 한글 원본 간격 = 힌팅 없는 폭 x (1 + 자간)
    const ls = center && i === chars.length - 1 ? 0 : goal - w;
    // 브라우저 궁서의 '-' 는 원본보다 길게 그려져 원본 잉크 폭(0.75배)에 맞춤
    // 크롬은 양쪽정렬 때 「」 옆에도 간격을 벌림(한글은 공백만) → inline-block 으로 묶어서 막음 (cert.ts .br 와 같은 이유)
    const st = ch === '-' && font === GS ? 'display:inline-block;transform:scaleX(.75);' : '「」『』'.includes(ch) ? 'display:inline-block;text-indent:0;' : '';
    return `<span style="${st}letter-spacing:${+ls.toFixed(4)}em">${esc(ch)}</span>`;
  }).join('');
}

export function docHTML(kind: DocKind, r: AwardRow, cfg: DocCfg) {
  const meta = DOC_META[kind];
  const lines: [string, string][] = kind === 'appoint'
    ? [['소속', r.소속], ['직책', r.학번], ['성명', r.이름]]
    : cfg.mode === 'team' ? [['팀명', r.이름], ['팀원', members(r.소속)]] : [['성명', r.이름], ['소속', r.소속]];
  const body = cfg.body.replace(/\{(\S+?)\}/g, (all, k: string) => (k in r ? r[k as keyof AwardRow] as string : all));
  // 원본 자간(%): 번호, 항목 줄 -15, 제목 +20, 본문 -17, 날짜 0, 수여자 -9
  const kv = ([k, v]: [string, string], cls = '') => `<dt${cls}>${sp(k, -.15, 18, { font: DOTUM })}</dt><dd${cls}>${sp(v, -.15, 18)}</dd>`;
  return `<div class="awd-cert doc ${kind}"><div class="d-no">${sp(`제${r.일련번호}호`, -.15, 15)}</div><div class="d-title">${sp(meta.title, .2, 48, { center: true })}</div>
    <dl class="d-info">${lines.map((l) => kv(l)).join('')}${kv([meta.periodLabel, cfg.period], ' class="d-gap"')}</dl>
    <div class="d-tail"><div class="d-body">${sp(body.trim(), -.17, 24)}</div>
    <div class="d-date">${sp(fmtDate(r.발급일).replace(/년 /, '년  ').replace(/월 /, '월  '), 0, 20, { center: true })}</div><div class="d-org">${sp(cfg.org, -.09, 29, { center: true })}</div></div></div>`;
}

console.assert(members('가(a), 나(b), 다(c)') === '가(a), 나(b)\n다(c)', 'members');
