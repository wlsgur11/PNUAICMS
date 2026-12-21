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

export function docHTML(kind: DocKind, r: AwardRow, cfg: DocCfg) {
  const meta = DOC_META[kind];
  const lines: [string, string][] = kind === 'appoint'
    ? [['소속', r.소속], ['직책', r.학번], ['성명', r.이름]]
    : cfg.mode === 'team' ? [['팀명', r.이름], ['팀원', members(r.소속)]] : [['성명', r.이름], ['소속', r.소속]];
  const body = cfg.body.replace(/\{(\S+?)\}/g, (all, k: string) => (k in r ? r[k as keyof AwardRow] as string : all));
  const kv = ([k, v]: [string, string]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`;
  return `<div class="awd-cert doc ${kind}"><div class="d-no">제${esc(r.일련번호)}호</div><div class="d-title">${esc(meta.title)}</div>
    <dl class="d-info">${lines.map(kv).join('')}<dt class="d-gap">${esc(meta.periodLabel)}</dt><dd class="d-gap">${esc(cfg.period)}</dd></dl>
    <div class="d-tail"><div class="d-body">${esc(body.trim())}</div>
    <div class="d-date">${esc(fmtDate(r.발급일).replace(/년 /, '년  ').replace(/월 /, '월  '))}</div><div class="d-org">${esc(cfg.org)}</div></div></div>`;
}

console.assert(members('가(a), 나(b), 다(c)') === '가(a), 나(b)\n다(c)', 'members');
