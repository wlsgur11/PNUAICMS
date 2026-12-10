'use client';

import CountUp from '@/components/CountUp';
import { goSection } from './DashSectionBar';
import type { DashboardData, GoalMetric } from '@/lib/dashboard-shape';

/**
 * 대시보드 첫머리. 로그인 없이 처음 들어오는 화면이라 랜딩 역할을 한다.
 * 2026-12-10 파란 띠, 노란 알약을 걷고(사용자: AI 같음) 흰 판 하나에 결론부터 말하게 바꿨다(사용자: 처음에 힘을 줘야 함).
 *  - 결론 문장: 산학 과제 건수와 증가 흐름이 제목. 그 아래 누적 과제, 협력 기업, 참여 학부생 한 줄(2026-11-26 실장님이 고른 자랑 숫자)
 *  - 오른쪽: 최근 4년 산학 과제 막대. 결론 문장의 근거. 고른 해만 파랑
 *  - 아래: 산학, 인턴십, SW중심대학 요약 셋(사용자: 세 영역 요약을 위에). 못 미친 지표도 남은 폭으로 적는다.
 *    칸마다 막대를 넣어 봤다가 뺐다(사용자: 숫자와 한 줄이 낫다)
 */
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

// 로그인 전에는 기업, 실적 구역이 없어 목표 카드로 보낸다
const go = (id: string) => goSection(document.getElementById(id) ? id : 'sec-goals');

function Fig({ to, label, children }: { to: string; label: string; children: React.ReactNode }) {
  return (
    <div className="dash-hero-fig" role="link" tabIndex={0} aria-label={`${label}, 자세히 보기`}
      onClick={() => go(to)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(to); } }}>
      {children}
    </div>
  );
}

// 참여율 한 줄: 넘겼으면 달성, 아니면 목표까지 남은 폭
function goalLine(m: GoalMetric) {
  if (m.achieved == null) return null;
  if (m.target == null) return { ok: false, text: `참여율 ${pct(m.achieved)}` };
  return m.achieved >= m.target
    ? { ok: true, text: `참여율 ${pct(m.achieved)}, 목표 ${pct(m.target)} 달성` }
    : { ok: false, text: `참여율 ${pct(m.achieved)}, 목표까지 ${((m.target - m.achieved) * 100).toFixed(1)}%p` };
}

export default function DashHero({ data, years, onYear }: {
  data: DashboardData;
  years: number[];
  onYear: (y: number) => void;
}) {
  const t = data.totals;
  const g = data.goals;
  const sw = g.swcu;

  // 산학 과제: 고른 해까지 최근 4년에서 연속 증가 햇수
  const trend = data.trend.filter((p) => p.year <= data.year).slice(-4);
  let streak = 0;
  for (let i = trend.length - 1; i > 0 && trend[i].projects > trend[i - 1].projects; i--) streak++;

  const n = t.projects.value.toLocaleString('ko-KR');
  const d = t.projects.delta;
  const from = trend[trend.length - 1 - streak];
  const headline = streak >= 2
    ? `산학 과제 ${n}건, ${streak}년 연속 증가`
    : d != null && d > 0 ? `산학 과제 ${n}건, 전년보다 ${d}건 증가` : `산학 과제 ${n}건`;
  const sub = streak >= 2 ? `${from.year}년 ${from.projects.toLocaleString('ko-KR')}건에서 해마다 늘었습니다` : null;
  const max = Math.max(1, ...trend.map((p) => p.projects));

  const ind = goalLine(g.industry);
  const intern = goalLine(g.internship);
  const swDiff = sw.prevMet != null ? sw.met - sw.prevMet : 0;
  const swLine = sw.prevMet != null && sw.prevTotal != null
    ? `전년 ${sw.prevMet}/${sw.prevTotal}${swDiff !== 0 ? `, ${swDiff > 0 ? '+' : ''}${swDiff}개` : ''}`
    : sw.unmetCount > 0 ? `미달 ${sw.unmetCount}개` : null;

  return (
    <section className="dash-hero" aria-labelledby="dash-hero-title">
      <div className="dash-hero-top">
        <p className="dash-hero-kicker">{data.year}년 AI융합교육원 산학협력 성과</p>
        {years.length > 1 && (
          <div className="dash-hero-years" role="group" aria-label="연도">
            {years.map((y) => (
              <button key={y} type="button" aria-pressed={y === data.year}
                      className={y === data.year ? 'on' : undefined} onClick={() => onYear(y)}>
                {y}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="dash-hero-body">
        <div className="dash-hero-lead">
          <h1 id="dash-hero-title" className="dash-hero-title">{headline}</h1>
          {sub && <p className="dash-hero-sub">{sub}</p>}
          <p className="dash-hero-meta">
            <span>누적 산학 과제 <b>{t.projects.total.toLocaleString('ko-KR')}건</b></span>
            <span>협력 기업 <b>{t.companies.value.toLocaleString('ko-KR')}곳</b></span>
            {g.industry.students != null && <span>산학 참여 학부생 <b>{g.industry.students.toLocaleString('ko-KR')}명</b></span>}
          </p>
        </div>

        {trend.length > 1 && (
          <figure className="dash-hero-trend" aria-label="연도별 산학 과제 건수">
            <div className="dash-hero-cols">
              {trend.map((p) => (
                <div key={p.year} className={p.year === data.year ? 'col on' : 'col'}>
                  <b>{p.projects.toLocaleString('ko-KR')}</b>
                  <i style={{ height: `${Math.round((p.projects / max) * 120)}px` }} />
                  <span>{p.year}</span>
                </div>
              ))}
            </div>
            <figcaption>연도별 산학 과제 (건)</figcaption>
          </figure>
        )}
      </div>

      {/* 키는 자리 번호. 이름에 연도가 들어가 키로 쓰면 연도를 바꿀 때 새로 그려져 0 부터 다시 굴러간다 */}
      <div className="dash-hero-goals">
        <Fig to="sec-records" label={`${data.year}년 산학 과제 ${t.projects.value}건`}>
          <div className="dash-hero-label">산학협력</div>
          <div className="dash-hero-big"><CountUp end={t.projects.value} duration={1300} /><span className="u">건</span></div>
          {ind && <div className={ind.ok ? 'dash-hero-status ok' : 'dash-hero-status'}>{ind.text}</div>}
        </Fig>

        <Fig to="sec-records" label={`${data.year}년 인턴십 ${t.internships.value}건`}>
          <div className="dash-hero-label">인턴십</div>
          <div className="dash-hero-big"><CountUp end={t.internships.value} duration={1300} /><span className="u">건</span></div>
          {intern && <div className={intern.ok ? 'dash-hero-status ok' : 'dash-hero-status'}>{intern.text}</div>}
        </Fig>

        <Fig to="sec-swcu" label={`SW중심대학 지표 ${sw.total}개 중 ${sw.met}개 달성`}>
          <div className="dash-hero-label">SW중심대학 성과지표</div>
          <div className="dash-hero-big">
            <CountUp end={sw.met} duration={1300} /><span className="u">/ {sw.total}개 달성</span>
          </div>
          {swLine && <div className="dash-hero-status">{swLine}</div>}
        </Fig>
      </div>
    </section>
  );
}
