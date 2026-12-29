/**
 * GET /api/change-logs?scope=company|student&id=... — 한 기업(실무자, 협업정보 포함) 또는 한 학생의 수정 이력
 * 최근 100건. 표가 아직 없는 DB 면 빈 목록을 돌려준다(이력 카드만 비고 화면은 정상).
 */
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { ok, fail, handle } from '@/lib/http';
import { FIELD_LABELS } from '@/lib/change-log';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return handle(async () => {
    await requireRole('ADMIN');
    const sp = new URL(req.url).searchParams;
    const scope = sp.get('scope');
    const id = sp.get('id');
    if ((scope !== 'company' && scope !== 'student') || !id) return fail('scope, id 가 필요합니다.', 400);

    const logs = await prisma.changeLog
      .findMany({ where: { scope, scopeId: id }, orderBy: { at: 'desc' }, take: 100 })
      .catch((err) => { console.error('[change-logs] 조회 실패', err); return []; });

    // 이메일 대신 사용자 관리에 있는 이름을 보여 준다
    const emails = [...new Set(logs.map((l) => l.by).filter((v): v is string => !!v))];
    const users = emails.length ? await prisma.appUser.findMany({ where: { email: { in: emails } }, select: { email: true, name: true } }) : [];
    const nameOf = new Map(users.map((u) => [u.email, u.name]));

    return ok(logs.map((l) => ({
      id: l.id,
      at: l.at.toISOString(),
      by: l.by ? nameOf.get(l.by) || l.by.split('@')[0] : null,
      target: l.target,
      label: l.label,
      action: l.action,
      changes: Object.entries((l.changes ?? {}) as Record<string, [string | null, string | null]>)
        .map(([k, [before, after]]) => ({ field: FIELD_LABELS[k] ?? k, before, after })),
    })));
  });
}
