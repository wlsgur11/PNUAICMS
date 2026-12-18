import type { Metadata } from 'next';
import 'pretendard/dist/web/static/pretendard.css';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import Toaster from '@/components/Toaster';
import SWRProvider from '@/components/SWRProvider';
import LogoutForm from '@/components/LogoutForm';
import { MeProvider } from '@/components/MeProvider';
import RoleGuard from '@/components/RoleGuard';
import { auth } from '@/auth';
import { getCurrentUser } from '@/lib/auth';
import pkg from '../../package.json';

export const metadata: Metadata = {
  // 현장평가 동안 잠시 PNU-ICEx 로 부른다. 평가 뒤 대시보드를 ICEx 로 떼어 내면 AICMS 이름으로 되돌린다
  title: 'PNU-ICEx',
  description: 'AI기업 인턴십·취업연계·산학협력 관리',
};

// 첫 그림 전에 테마와 글자 크기를 정한다. 나중에 적용하면 기본값으로 한 번
// 그렸다가 바뀌어서 화면이 튄다. 글자 크기는 정해 둔 단계만 받아들인다
const THEME_INIT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('theme');d.setAttribute('data-theme',(t==='dark'||t==='light')?t:'light');d.setAttribute('data-sidebar',localStorage.getItem('sidebarCollapsed')==='1'?'collapsed':'expanded');var s=Number(localStorage.getItem('fontScaleV2'));if([80,90,100,110,120,140].indexOf(s)>=0&&s!==100){d.style.setProperty('--fs',String(s/100*1.25));}}catch(e){d.setAttribute('data-theme','light');d.setAttribute('data-sidebar','expanded');}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const me = await getCurrentUser();
  // 로그인 전에도 같은 셸을 그린다. 사이드바는 메뉴를 대시보드만 남기고 로그인 버튼을 띄운다
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <SWRProvider>
          <MeProvider value={me}>
            <div className="app-shell">
              <Sidebar
                userEmail={session?.user?.email}
                userName={session?.user?.name}
                role={me?.role ?? null}
                logoutSlot={<LogoutForm />}
                version={pkg.version}
              />
              <main className="main">{children}</main>
            </div>
            <RoleGuard />
            <Toaster />
          </MeProvider>
        </SWRProvider>
      </body>
    </html>
  );
}
