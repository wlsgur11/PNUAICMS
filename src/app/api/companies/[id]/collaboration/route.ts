/**
 * PUT /api/companies/:id/collaboration — 협업정보(1:1) upsert (낙관적 락)
 */
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { ok, fail, handle } from '@/lib/http';
import { collaborationSchema } from '@/lib/validation';
import { logChange } from '@/lib/change-log';

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, ctx: Ctx) {
  const params = await ctx.params;
  return handle(async () => {
    const user = await requireRole('ADMIN');
    const parsed = collaborationSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? '입력값 오류', 422);
    const { version, mou, ...data } = parsed.data;

    // MOU 는 Company 에 저장한다 (데이터는 기업 단위 유지, 표시·수정만 협업정보 카드에서).
    const existing = await prisma.collaboration.findUnique({ where: { companyId: params.id } });
    if (existing && version != null && existing.version !== version) {
      return fail('다른 사용자가 먼저 수정했습니다. 새로고침 후 다시 시도하세요.', 409);
    }
    const oldMou = mou === undefined ? undefined
      : (await prisma.company.findUnique({ where: { id: params.id }, select: { mou: true } }))?.mou;
    if (mou !== undefined) {
      await prisma.company.update({ where: { id: params.id }, data: { mou } });
    }

    const saved = existing
      ? await prisma.collaboration.update({ where: { companyId: params.id }, data: { ...data, version: { increment: 1 } } })
      : await prisma.collaboration.create({ data: { companyId: params.id, ...data } });
    await logChange({
      scope: 'company', scopeId: params.id, target: 'collaboration', action: 'update', by: user.email,
      before: { ...(existing ?? {}), mou: oldMou }, after: { ...saved, mou },
    });
    return ok(saved);
  });
}
