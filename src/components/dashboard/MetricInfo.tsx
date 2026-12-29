'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * 지표 이름 옆 (i) 버튼. 누르면 산출식, 데이터 기준일, 출처를 보여 준다.
 * 외부 자문(2026-12-10) 의견: 지표마다 산출 근거가 없으면 같은 숫자를 사람마다 다르게 읽는다.
 * 마우스를 올리는 툴팁은 터치 화면에서 못 열어서 누르는 방식으로 둔다.
 */
export default function MetricInfo({ label, formula, asOf, source }: {
  /** 버튼 읽기용 지표 이름 */
  label: string;
  formula: string;
  /** ISO 시각이면 한국 날짜로, 그 밖의 글이면 그대로, null 이면 '들어온 자료 없음' */
  asOf: string | null;
  source: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const date = asOf == null ? '들어온 자료 없음'
    : /^\d{4}-\d\d-\d\dT/.test(asOf) ? new Date(asOf).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
      : asOf;

  return (
    <span className="metric-info" ref={box}>
      <button type="button" className="metric-info-btn" aria-label={`${label} 산출 기준`} aria-expanded={open}
        aria-controls={id} onClick={() => setOpen((v) => !v)}>i</button>
      {open && (
        <span className="metric-info-box" id={id} role="note">
          <b>산출</b><span>{formula}</span>
          <b>기준일</b><span>{date}</span>
          <b>출처</b><span>{source}</span>
        </span>
      )}
    </span>
  );
}
