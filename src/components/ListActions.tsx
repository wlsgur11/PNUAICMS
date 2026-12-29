'use client';

import Link from 'next/link';
import { filterParams, type FilterShape } from '@/lib/use-url-filters';

/**
 * 목록 화면 필터 줄 오른쪽 버튼. 메뉴마다 순서와 동작이 달라서 하나로 모았다 (12/10 전문가 점검).
 * 엑셀은 화면에 보이는 결과(applied)와 같은 조건, 같은 정렬로 받는다.
 */
export default function ListActions<T extends FilterShape>({ applied, onReset, exportPath, newHref }: {
  applied: T;
  onReset: () => void;
  exportPath: string;
  newHref?: string;
}) {
  const qs = filterParams(applied).toString();
  return (
    <div className="list-actions">
      <button type="button" className="btn" onClick={onReset}>초기화</button>
      {/* 필터는 이미 자동 반영된다. 이 버튼은 디바운스를 건너뛰고 지금 바로 조회하는 용도 */}
      <button className="btn btn-primary" type="submit">검색</button>
      <a className="btn" href={qs ? `${exportPath}?${qs}` : exportPath} title="지금 보이는 검색 결과를 엑셀(.xlsx)로 내려받습니다">
        엑셀 다운로드
      </a>
      {newHref && <Link className="btn" href={newHref}>＋ 신규 등록</Link>}
    </div>
  );
}
