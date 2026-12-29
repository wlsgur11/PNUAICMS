'use client';

import { Suspense, useState } from 'react';
import useSWR from 'swr';
import PageHeader from '@/components/PageHeader';
import FadeContent from '@/components/FadeContent';
import { useMe } from '@/components/MeProvider';
import GoalCard from '@/components/dashboard/GoalCard';
import TotalsCard from '@/components/dashboard/TotalsCard';
import PipelineBlock from '@/components/dashboard/PipelineBlock';
import SwcuBlock from '@/components/dashboard/SwcuBlock';
import DistributionBlock from '@/components/dashboard/DistributionBlock';
import CollabBlock from '@/components/dashboard/CollabBlock';
import FollowUpBlock from '@/components/dashboard/FollowUpBlock';
import StudentBlock from '@/components/dashboard/StudentBlock';
import InternshipStatsCard from '@/components/dashboard/InternshipStatsCard';
import SwcuAreaCard from '@/components/dashboard/SwcuAreaCard';
import ProjectHeadcountCard from '@/components/dashboard/ProjectHeadcountCard';
import LabRankCard from '@/components/dashboard/LabRankCard';
import RecentContactsBlock from '@/components/dashboard/RecentContactsBlock';
import ActivityBlock from '@/components/dashboard/ActivityBlock';
import SiteMetricsBlock from '@/components/dashboard/SiteMetricsBlock';
import SwcuSlidesBlock from '@/components/dashboard/SwcuSlidesBlock';
import DashHero from '@/components/dashboard/DashHero';
import DashMotion from '@/components/dashboard/DashMotion';
import DashSectionBar from '@/components/dashboard/DashSectionBar';
import GuideBlock from '@/components/dashboard/GuideBlock';
import LoginCta from '@/components/dashboard/LoginCta';
import type { DashboardData } from '@/lib/dashboard-shape';

// 위에 붙는 구역 바의 칩. 화면에 없는 구역(로그인 전)은 바가 알아서 뺀다
const SECTIONS = [
  { id: 'sec-goals', label: '목표와 실적' },
  { id: 'sec-companies', label: '기업' },
  { id: 'sec-records', label: '산학·인턴십' },
  { id: 'sec-swcu', label: 'SW중심대학' },
  { id: 'sec-services', label: '운영 서비스' },
  { id: 'sec-tracks', label: 'AI대학' },
];

export default function DashboardPage() {
  const me = useMe();
  // 대시보드는 로그인 전에도 열린다. 그때와 일반 계정은 API 가 집계만 준다
  const isPublic = !me;
  const isGeneral = me?.role === 'GENERAL';
  // 연도를 안 고르면 서버가 가장 최근 연도를 쓴다. 고른 뒤에는 URL 로 넘겨
  // 목표 대비, 증감, SW중심대학 지표, 연도별 실적이 모두 그 연도를 따른다
  const [year, setYear] = useState<number | null>(null);
  const { data, error } = useSWR<DashboardData>(
    year == null ? '/api/dashboard' : `/api/dashboard?year=${year}`,
    { keepPreviousData: true },
  );

  if (error) return <><PageHeader title="산학협력 성과" /><div className="card empty">불러오기 실패: {(error as Error).message}</div></>;
  if (!data) return <><PageHeader title="산학협력 성과" /><div className="loading">불러오는 중…</div></>;

  return (
    <DashMotion>
      {/* 로그인 화면이 따로 없어서 로그인은 여기서 한다. 로그인 전에는 맨 위에 둔다(2026-11-26 실장님 의견).
          ?error= 를 읽어 Suspense 로 감싼다 */}
      {isPublic && <Suspense fallback={null}><LoginCta /></Suspense>}

      {/* 로그인 전에는 이용 안내가 로그인 띠 안에 들어가고, 로그인 뒤에는 이 띠만 맨 위에 남는다
          (2026-11-26 사용자 요청). 권한을 기다리는 일반 계정은 볼 데이터가 적으니 펼쳐 둔다 */}
      {!isPublic && <GuideBlock open={isGeneral} />}

      {/* 랜딩을 겸하는 첫 화면이라 처음 보면 바로 읽혀야 할 숫자를 파란 띠 하나에 담는다 */}
      <DashHero data={data} years={data.years} onYear={setYear} />
      <DashSectionBar sections={SECTIONS} years={data.years} year={data.year} onYear={setYear} />

      {isGeneral && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title"><span className="accent-bar" />접근 권한 대기 중</div>
          <div className="muted" style={{ fontSize: 'calc(14px * var(--fs, 1))', lineHeight: 1.6, marginTop: 6 }}>
            현재 일반 계정입니다. 관리자(슈퍼관리자)가 권한을 부여하면 기업, 학생, 실적 데이터에 접근할 수 있습니다.
          </div>
        </div>
      )}

      {/* 제목이 '산학협력 성과' 라서 목표 대비 카드가 첫 띠 바로 아래에 온다 */}
      <div className="dash-section" id="sec-goals">산학협력 목표와 실적</div>
      <FadeContent>
        <div className="dash-grid-7-5">
          <GoalCard
            industry={data.goals.industry}
            internship={data.goals.internship}
            swcu={data.goals.swcu}
            year={data.year}
            trend={data.trend}
            goalTrend={data.goalTrend}
            headcount={data.headcount}
            asOf={data.asOf}
          />
          <TotalsCard totals={data.totals} partnerCompanies={data.partnerCompanies} year={data.year} asOf={data.asOf} />
        </div>
      </FadeContent>



      {data.pipeline && data.distribution && (
        <>
          {/* 구역은 사이드바 메뉴 단위로 끊고, 구역마다 카드 수에 열 수를 맞춘다.
              카드 수가 기업 3 / 산학·인턴십 4 / 지표·학생 3 이라 어느 구역도
              행을 반만 채우지 않는다. 최근 컨택은 4열 표라 좁은 칸에 넣지 않고
              기업 구역 아래 전체 폭에 둔다 */}
          <FadeContent delay={100}>
            <div className="dash-section" id="sec-companies">기업</div>
            {/* 다음 컨택 대상을 파이프라인 왼쪽에 둔다. 파이프라인이 '몇 곳이
                어느 단계인가' 라면 이쪽은 '그래서 누구부터 연락하나' 라서,
                숫자를 보고 바로 이름으로 넘어가는 순서가 된다 */}
            <div className="dash-grid-auto">
              {data.followUp && <FollowUpBlock data={data.followUp} />}
              <PipelineBlock pipeline={data.pipeline} />
              <CollabBlock items={data.collaboration ?? []} region={data.distribution.region} />
            </div>
            {/* 최근 컨택은 다음 컨택 대상, 파이프라인과 같은 일이라 기업 구역 끝에 붙인다(2026-11-26) */}
            <div className="dash-row">
              <RecentContactsBlock rows={data.recentHistories} />
            </div>
          </FadeContent>

          <FadeContent delay={150}>
            <div className="dash-section" id="sec-records">산학·인턴십 실적</div>
            {/* 위 줄 산학 세 장, 아래 줄 인턴십 한 장(가로). 높이가 크게 다른 넷을 한 줄에 두면 빈 칸이 생겼다 */}
            <div className="dash-grid-records">
              <DistributionBlock distribution={data.distribution} />
              {data.projectHeadcount && (
                <ProjectHeadcountCard year={data.year} data={data.projectHeadcount} />
              )}
              {data.labs && <LabRankCard labs={data.labs} />}
              {data.internshipHeadcount && data.internshipComposition && (
                <InternshipStatsCard
                  year={data.year}
                  data={data.internshipHeadcount}
                  composition={data.internshipComposition}
                />
              )}
            </div>
          </FadeContent>

          <FadeContent delay={200}>
            {/* 학생을 지표와 같은 구역에 둔다. SW중심대학 참여율 지표의 분모가
                재학생이라 두 카드를 같이 보는 편이 맞다 */}
            <div className="dash-section" id="sec-swcu">SW중심대학 성과와 학생</div>
            <div className="dash-grid-auto">
              <SwcuBlock swcu={data.goals.swcu} year={data.year} />
              <SwcuAreaCard areas={data.goals.swcu.areas} year={data.year} />
              {data.students && <StudentBlock s={data.students} />}
            </div>
          </FadeContent>
        </>
      )}

      {/* 교육원 소개 두 구역은 산학 데이터 뒤로(2026-11-26). 로그인 전에는 위 데이터 구역이 없어
          첫 띠, 목표와 실적 바로 다음에 온다. 현장평가 뒤 ICEx 허브로 떼어 낼 대상이다 */}
      <div id="sec-services" className="dash-anchor" />
      {/* 교육원이 운영하는 서비스 다섯 개. 로그인 전에도 보인다. 학생 숫자는 그때 비어 있어 카드에서 빠진다 */}
      <FadeContent delay={100}>
        <SiteMetricsBlock aicms={{
          name: 'AICMS',
          url: 'https://aicms.pusan.ac.kr',
          summary: '산학협력 기업, 학생, 실적 관리',
          since: null,
          headline: { label: '관리 기업', value: data.totals.companies.value, unit: '곳' },
          metrics: [
            { label: '실적 보유 기업', value: data.partnerCompanies, unit: '곳' },
            { label: '관리 학생', value: data.students?.total ?? null, unit: '명' },
            { label: '산학 과제 누적', value: data.totals.projects.total, unit: '건' },
            { label: '인턴십 누적', value: data.totals.internships.total, unit: '건' },
            { label: 'SW중심대학 지표 달성', value: data.goals.swcu.met, unit: `/${data.goals.swcu.total}개` },
          ],
          usedIn: ['SW중심대학 성과지표', '산학협력 과제', '현장실습, 인턴십'],
          features: ['기업 컨택 파이프라인', '학생 이력과 상담', '실적 엑셀 업로드', '성과지표 대시보드'],
          description: '산학협력 기업 컨택부터 과제, 인턴십 실적, 학생 이력과 상담까지 한곳에서 관리하고, SW중심대학 성과지표를 실적에서 바로 계산합니다.',
          details: [
            { label: `${data.year}년 산학 과제`, value: data.totals.projects.value, unit: '건' },
            { label: `${data.year}년 인턴십`, value: data.totals.internships.value, unit: '건' },
            { label: 'MOU 체결', value: data.totals.mou.value, unit: '건' },
            { label: `${data.year}년 신규 컨택`, value: data.pipeline?.newThisYear ?? null, unit: '곳' },
            { label: '과제 참여 학생', value: data.students?.projectParticipants ?? null, unit: '명' },
            { label: '인턴십 참여 학생', value: data.students?.internParticipants ?? null, unit: '명' },
            { label: '과제 수행 연구실', value: data.labs?.labCount ?? null, unit: '곳' },
          ],
          asOf: null,
        }} />
        <div className="dash-section" id="sec-tracks">AI대학과 신기술 특화 트랙</div>
        <SwcuSlidesBlock />
      </FadeContent>

      {/* 성과가 아니라 시스템 사용 현황이라 맨 아래에 둔다 */}
      {data.activity && (
        <FadeContent delay={150}>
          <div className="dash-row">
            <ActivityBlock a={data.activity} />
          </div>
        </FadeContent>
      )}

    </DashMotion>
  );
}
