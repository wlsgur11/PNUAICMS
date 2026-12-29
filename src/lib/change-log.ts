/**
 * src/lib/change-log.ts
 * ---------------------------------------------------------
 * 수정 이력 (12/10 전문가 점검 #5). 누가, 언제, 무엇을 바꿨는지 change_logs 에 남긴다.
 *
 * 기록이 실패해도 저장은 막지 않는다. 운영 DB 에 표를 만들기 전에 배포돼도
 * 수정은 그대로 되고, 이력만 안 남는다.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';

export type Scope = 'company' | 'student';
export type Target = 'company' | 'collaboration' | 'person' | 'student';
export type Action = 'create' | 'update' | 'deactivate' | 'delete';
type Row = Record<string, unknown>;

// 사람이 고치는 칸이 아니거나 매번 바뀌는 칸
const SKIP = new Set(['id', 'code', 'companyId', 'version', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'nameMasked']);
// 개인정보라 이력에 값을 다시 적지 않는다. 바뀐 사실만 남긴다
const HIDDEN = new Set(['phone', 'email']);
const HIDDEN_MARK = '(값 숨김)';
const MAX_LEN = 200;

const show = (v: unknown): string | null => {
  if (v == null || v === '') return null;
  if (Array.isArray(v) && v.length === 0) return null;
  if (typeof v === 'boolean') return v ? '예' : '아니오';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > MAX_LEN ? `${s.slice(0, MAX_LEN)}…` : s;
};

/** 바뀐 칸만 { 칸: [이전, 이후] }. before 가 없으면(새로 만듦) 값이 있는 칸만 */
export function diffFields(before: Row | null, after: Row): Record<string, [string | null, string | null]> {
  const out: Record<string, [string | null, string | null]> = {};
  for (const [k, v] of Object.entries(after)) {
    if (SKIP.has(k) || v === undefined) continue;
    if (v === false && before?.[k] == null) continue; // 새로 만들 때 꺼진 체크는 적을 것이 없다
    if (!before && k === 'isActive') continue; // 새로 만들면 늘 활성
    const a = show(before?.[k]);
    const b = show(v);
    if (a === b) continue;
    out[k] = HIDDEN.has(k) ? [a && HIDDEN_MARK, b && HIDDEN_MARK] : [a, b];
  }
  return out;
}

export async function logChange(e: {
  scope: Scope; scopeId: string; target: Target; action: Action;
  label?: string | null; before?: Row | null; after?: Row | null; by?: string | null;
}) {
  const changes = e.after ? diffFields(e.before ?? null, e.after) : null;
  // 저장은 했는데 실제로 바뀐 칸이 없으면(같은 값 다시 저장) 남기지 않는다
  if (e.action === 'update' && changes && Object.keys(changes).length === 0) return;
  try {
    await prisma.changeLog.create({
      data: {
        scope: e.scope, scopeId: e.scopeId, target: e.target, action: e.action,
        label: e.label ?? null, by: e.by ?? null,
        changes: changes && Object.keys(changes).length ? (changes as Prisma.InputJsonValue) : undefined,
      },
    });
  } catch (err) {
    console.error('[change-log] 기록 실패', err);
  }
}

/** 화면에 보일 칸 이름 */
export const FIELD_LABELS: Record<string, string> = {
  // 기업
  name: '이름', aliases: '별칭', joinYear: '사업참여연도', region: '지역', addressDetail: '소재지',
  orgType: '유형', employeeCount: '직원수', revenueScale: '매출규모', avgSalary: '평균연봉',
  newcomerSalary: '신입사원연봉', homepage: '홈페이지', mainIndustry: '주요산업', aiField: 'AI 기술분야',
  professor1: '담당교수1', professor2: '담당교수2', mou: 'MOU', priority: '우선순위', status: '진행상태',
  summary: '특이사항', note: '비고', isActive: '활성',
  // 협업정보
  internship: '인턴십', industryProject: '산학프로젝트', curriculumCommittee: '교과과정혁신위원회',
  guestLecture: '특강연계', employment: '채용연계', fieldTrainingOrg: '현장실습기관 등록',
  overseasEducation: '해외교육', valueSpread: '가치확산', startup: '창업', etc: '기타협력',
  requiredSkills: '요구역량', preferredMajor: '우대전공', capacity: '수용가능인원',
  // 실무자
  dept: '부서', position: '직책', contactPref: '선호연락방식', lastContactAt: '최근컨택일',
  // 학생
  studentNo: '학번', department: '학과', major: '전공', grade: '학년', gpa: '학점', careerGoal: '진로희망',
  phone: '연락처', email: '이메일', certificates: '자격증', foreignLanguages: '외국어', clubs: '동아리',
  graduationDate: '졸업일자', employmentCompany: '취업기업', swPrograms: 'SW중심대학 사업참여',
  bootcampPrograms: '부트캠프 사업참여', memo: '메모',
};
