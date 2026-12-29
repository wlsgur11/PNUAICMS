'use client';

import { useState } from 'react';
import useSWR from 'swr';

type Log = {
  id: string; at: string; by: string | null; target: string; label: string | null; action: string;
  changes: { field: string; before: string | null; after: string | null }[];
};

const TARGET: Record<string, string> = { company: '기업 정보', collaboration: '협업 정보', person: '실무자', student: '학생 정보' };
const ACTION: Record<string, string> = { create: '등록', deactivate: '비활성으로 바꿈', delete: '삭제', update: '수정' };
const SHOW = 10;

const when = (iso: string) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);

/** 수정 이력 카드 (12/10 전문가 점검 #5). 누가, 언제, 무엇을 바꿨는지 */
export default function ChangeHistory({ scope, id }: { scope: 'company' | 'student'; id: string }) {
  const { data } = useSWR<Log[]>(`/api/change-logs?scope=${scope}&id=${encodeURIComponent(id)}`);
  const [all, setAll] = useState(false);
  const logs = data ?? [];
  const shown = all ? logs : logs.slice(0, SHOW);

  return (
    <div className="card" style={{ marginTop: 20 }}>
      <div className="card-head">
        <div className="card-title">
          <span className="accent-bar" />수정 이력 <span className="muted" style={{ fontWeight: 400 }}>({logs.length}건)</span>
        </div>
      </div>
      {logs.length === 0 ? (
        <div className="empty">{data ? '아직 수정 이력이 없습니다. 이 기능을 넣은 뒤 저장한 것부터 남습니다.' : '불러오는 중…'}</div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 150 }}>일시</th>
                <th style={{ width: 100 }}>수정자</th>
                <th style={{ width: 150 }}>대상</th>
                <th>내용</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id}>
                  <td className="nowrap">{when(l.at)}</td>
                  <td>{l.by ?? '-'}</td>
                  <td>{TARGET[l.target] ?? l.target}{l.label ? ` ${l.label}` : ''}</td>
                  <td>
                    {l.action !== 'update' || l.changes.length === 0 ? (ACTION[l.action] ?? l.action) : (
                      <ul className="change-list">
                        {l.changes.map((c) => (
                          <li key={c.field}>
                            <b>{c.field}</b> <span className="muted">{c.before ?? '(빈칸)'}</span> → {c.after ?? '(빈칸)'}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs.length > SHOW && (
            <button type="button" className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => setAll(!all)}>
              {all ? '최근 10건만 보기' : `전체 ${logs.length}건 보기`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
