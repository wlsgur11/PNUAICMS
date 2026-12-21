'use client';

import '@univerjs/preset-sheets-core/lib/index.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import PageHeader from '@/components/PageHeader';
import { COLS, DEFAULT_CFG, KEYS, SAMPLE, certHTML, type AwardCfg, type AwardRow } from './cert';
import { APPOINT_COLS, DOC_DEFAULT, DOC_META, DOC_SAMPLE, docHTML, type DocCfg, type DocKind } from './docs';

/**
 * 상장, 증서 출력. 상장_자동출력.html(2026-12-11)을 CMS 화면에 옮기고 이수증, 장학증서, 위촉장 탭을 더함.
 * 탭마다 시트와 문구 설정을 따로 저장 (상장 탭의 저장 키는 예전 그대로).
 * 발급대장 행을 시트(Univer, 무료 공개 코어만 사용)에 붙여넣으면 한글 원본과 같은 상장으로 미리보기, 인쇄.
 * 시트와 설정은 이 브라우저(localStorage)에만 저장. 서식 값은 cert.ts, 인쇄 규칙은 globals.css 의 .awd-*
 */
const MAX_ROWS = 1000;
const LS_SHEET = 'award.sheet.v1', LS_CFG = 'award.cfg.v3', LS_OFF = 'award.offset.v1', LS_KIND = 'award.kind.v1', LS_DOC = 'award.doccfg.v1';
type Kind = 'award' | DocKind;
const KINDS: [Kind, string][] = [['award', '상장'], ...(Object.keys(DOC_META) as DocKind[]).map((k): [Kind, string] => [k, DOC_META[k].label])];
const sheetKey = (k: Kind) => (k === 'award' ? LS_SHEET : `award.sheet.${k}.v1`);
const colsOf = (k: Kind) => (k === 'appoint' ? APPOINT_COLS : COLS);

function blankSnapshot(rows: string[][], cols: string[]) {
  const cellData: Record<number, Record<number, { v: string; s?: string }>> = { 0: Object.fromEntries(cols.map((c, i) => [i, { v: c, s: 'hdr' }])) };
  rows.forEach((row, ri) => { cellData[ri + 1] = Object.fromEntries(row.map((v, ci) => [ci, { v }])); });
  return {
    id: 'ledger', name: '발급대장', sheetOrder: ['s1'], styles: { hdr: { bl: 1, bg: { rgb: '#f1ead2' } } },
    sheets: { s1: {
      id: 's1', name: '발급대장', rowCount: MAX_ROWS, columnCount: COLS.length, cellData,
      freeze: { xSplit: 0, ySplit: 1, startRow: 1, startColumn: 0 },
      columnData: { 0: { w: 90 }, 1: { w: 95 }, 2: { w: 90 }, 3: { w: 200 }, 4: { w: 190 }, 5: { w: 240 }, 6: { w: 110 }, 7: { w: 70 } },
    } },
  };
}

// shortcut: Univer facade 타입을 쓰는 몇 메서드만 좁게 적음, Univer 판을 올리면 실제 타입으로 바꿀 것
type Range = {
  getValues(): unknown[][]; getDisplayValues?(): unknown[][]; activate(): void; clear(): void;
};
type Sheet = {
  getRange(r: number, c: number, rows?: number, cols?: number): Range;
  getSelection(): { getActiveRange(): { getRange(): { startRow: number; endRow: number } } | null } | null;
};
type Workbook = { getActiveSheet(): Sheet; save(): unknown };

export default function AwardsPage() {
  const sheetEl = useRef<HTMLDivElement>(null);
  const wbRef = useRef<Workbook | null>(null);
  const [kind, setKind] = useState<Kind | null>(null); // 저장된 탭을 읽은 뒤 시트를 띄움
  const [cfg, setCfg] = useState<AwardCfg>(DEFAULT_CFG);
  const [docCfg, setDocCfg] = useState<Record<DocKind, DocCfg>>(DOC_DEFAULT);
  const [rows, setRows] = useState<AwardRow[]>([]);
  const [sel, setSel] = useState<AwardRow[]>([]);
  const [cur, setCur] = useState(0);
  const [printing, setPrinting] = useState<AwardRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [off, setOff] = useState(['0', '0']); // 프린터마다 다른 인쇄 위치 보정 (mm)

  function readRows(): AwardRow[] {
    const wb = wbRef.current;
    if (!wb) return [];
    const range = wb.getActiveSheet().getRange(1, 0, MAX_ROWS - 1, COLS.length);
    const vals = range.getDisplayValues ? range.getDisplayValues() : range.getValues();
    const out: AwardRow[] = [];
    vals.forEach((v, i) => {
      if (!v.some((x) => String(x ?? '').trim())) return;
      if (String(v[0]).trim() === '일련번호') return; // 머리글까지 같이 붙여넣은 경우
      out.push({ row: i + 1, ...Object.fromEntries(KEYS.map((k, j) => [k, String(v[j] ?? '').replace(/\r\n?/g, '\n').trim()])) } as AwardRow);
    });
    return out;
  }
  function selectedRows(list: AwardRow[]) {
    const r = wbRef.current?.getActiveSheet().getSelection()?.getActiveRange()?.getRange();
    if (!r) return [];
    return list.filter((x) => x.row >= r.startRow && x.row <= r.endRow);
  }
  // 시트를 다시 읽어 목록, 선택, 미리보기 위치를 맞춘다
  function sync() {
    const list = readRows();
    const s = selectedRows(list);
    setRows(list);
    setSel(s);
    setCur((c) => Math.max(0, Math.min(s.length ? list.indexOf(s[0]) : c, list.length - 1)));
  }

  useEffect(() => {
    try { setCfg({ ...DEFAULT_CFG, ...JSON.parse(localStorage.getItem(LS_CFG) || '{}') }); } catch { /* 깨진 설정은 기본값 */ }
    try { const o = JSON.parse(localStorage.getItem(LS_OFF) || 'null'); if (Array.isArray(o)) setOff(o); } catch { /* 기본값 0 */ }
    try {
      const d = JSON.parse(localStorage.getItem(LS_DOC) || '{}');
      setDocCfg(Object.fromEntries((Object.keys(DOC_DEFAULT) as DocKind[]).map((k) => [k, { ...DOC_DEFAULT[k], ...d[k] }])) as Record<DocKind, DocCfg>);
    } catch { /* 깨진 설정은 기본값 */ }
    const k = localStorage.getItem(LS_KIND) as Kind | null;
    setKind(k && KINDS.some(([x]) => x === k) ? k : 'award');
  }, []);

  // 시트는 브라우저에서만 띄운다. 개발 모드에서 두 번 붙었다 떨어져도 하나만 남게 정리
  useEffect(() => {
    if (!kind) return;
    let dead = false;
    let dispose = () => {};
    setRows([]); setSel([]); setCur(0); setPrinting(null);
    (async () => {
      try {
        const [{ createUniver, LocaleType, mergeLocales }, { UniverSheetsCorePreset }, { default: koKR }] = await Promise.all([
          import('@univerjs/presets'),
          import('@univerjs/preset-sheets-core'),
          import('@univerjs/preset-sheets-core/locales/ko-KR'),
        ]);
        if (dead || !sheetEl.current) return;
        const { univer, univerAPI } = createUniver({
          locale: LocaleType.KO_KR,
          locales: { [LocaleType.KO_KR]: mergeLocales(koKR) },
          presets: [UniverSheetsCorePreset({ container: sheetEl.current, header: false, footer: false })],
        });
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(sheetKey(kind)) || 'null'); } catch { /* 깨진 저장본은 예시로 */ }
        const wb = (univerAPI as unknown as { createWorkbook(d: unknown): Workbook }).createWorkbook(saved ?? blankSnapshot(kind === 'award' ? SAMPLE : DOC_SAMPLE[kind], colsOf(kind)));
        wbRef.current = wb;
        wb.getActiveSheet().getRange(1, 0).activate(); // 바로 Ctrl+V 하면 A2에 들어가도록

        // 시트가 바뀔 때마다 미리보기 갱신 + 자동 저장
        let t: ReturnType<typeof setTimeout>;
        const sub = univerAPI.addEvent(univerAPI.Event.CommandExecuted, () => {
          clearTimeout(t);
          t = setTimeout(() => { sync(); localStorage.setItem(sheetKey(kind), JSON.stringify(wb.save())); }, 150);
        });
        sync();
        // Univer 는 안에 React 루트를 따로 가짐. 탭 전환 중(렌더 도중)에 바로 내리면 React 경고가 나서 한 박자 미룸
        dispose = () => { clearTimeout(t); sub.dispose(); wbRef.current = null; setTimeout(() => univer.dispose()); };
      } catch (e) {
        if (!dead) setErr(`시트를 불러오지 못했습니다: ${(e as Error).message}`);
      }
    })();
    return () => { dead = true; dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  function pickKind(k: Kind) {
    setKind(k);
    try { localStorage.setItem(LS_KIND, k); } catch { /* 저장 실패는 무시 */ }
  }
  function changeDoc(k: DocKind, patch: Partial<DocCfg>) {
    setDocCfg((all) => {
      const next = { ...all, [k]: { ...all[k], ...patch } };
      localStorage.setItem(LS_DOC, JSON.stringify(next));
      return next;
    });
  }
  const render = (r: AwardRow) => (!kind || kind === 'award' ? certHTML(r, cfg) : docHTML(kind, r, docCfg[kind]));
  const kindLabel = KINDS.find(([k]) => k === kind)?.[1] ?? '상장';

  function changeCfg(patch: Partial<AwardCfg>) {
    setCfg((c) => {
      const next = { ...c, ...patch };
      // 팀/개인 전환 시 본문 주어도 같이 바꿔 줌
      if (patch.mode) next.body = patch.mode === 'team' ? next.body.replace('위 사람은', '위 팀은') : next.body.replace('위 팀은', '위 사람은');
      localStorage.setItem(LS_CFG, JSON.stringify(next));
      return next;
    });
  }

  // 인쇄: 인쇄 영역을 그린 뒤 테두리 그림이 다 뜨면 인쇄 창
  const printRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!printing?.length || !printRef.current) return;
    const imgs = [...printRef.current.querySelectorAll('img')];
    Promise.all(imgs.map((i) => i.decode().catch(() => {}))).then(() => window.print());
  }, [printing]);
  const printRows = (list: AwardRow[]) => setPrinting([...list]);

  function go(d: number) {
    const n = cur + d;
    if (!rows[n]) return;
    setCur(n);
    wbRef.current?.getActiveSheet().getRange(rows[n].row, 0).activate();
  }
  function clearSheet() {
    if (!confirm('시트의 모든 행을 지웁니다. (머리글은 남습니다)')) return;
    wbRef.current?.getActiveSheet().getRange(1, 0, MAX_ROWS - 1, COLS.length).clear();
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const preview = useMemo(() => (rows[cur] ? render(rows[cur]) : null), [rows, cur, cfg, docCfg, kind]);
  function setOffset(x: string, y: string) {
    setOff([x, y]);
    try { localStorage.setItem(LS_OFF, JSON.stringify([x, y])); } catch { /* 저장 실패는 무시 */ }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const printHtml = useMemo(() => (printing ?? []).map(render).join(''), [printing, cfg, docCfg, kind]);

  return (
    <div>
      <PageHeader title="상장, 증서 출력" sub="발급대장 행을 복사해 시트 A2 칸에 붙여넣기 (Ctrl+V) → 행을 누르면 오른쪽에 미리보기 → 인쇄. 시트에서 Ctrl+C 하면 발급대장에 그대로 붙여넣을 수 있음." />
      <div className="awd-tabs" role="tablist" aria-label="증서 종류">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={`btn btn-sm${kind === k ? ' btn-on' : ''}`} onClick={() => pickKind(k)}>{label}</button>
        ))}
      </div>
      <div className="awd">
        <div className="card awd-sheet">
          {err ? <p className="awd-empty" role="alert">{err}</p> : <div key={kind ?? ''} ref={sheetEl} />}
        </div>

        <aside className="card awd-panel">
          <section>
            <h2 className="card-title">인쇄</h2>
            <div className="awd-actions">
              <button type="button" className="btn btn-primary" disabled={!sel.length} onClick={() => printRows(sel)}>선택한 행 인쇄 ({sel.length}장)</button>
              <button type="button" className="btn" disabled={!rows.length} onClick={() => printRows(rows)}>전체 인쇄 ({rows.length}장)</button>
            </div>
            <p className="awd-cap">인쇄 창: 배율 기본값(100%), 여백 없음</p>
            <div className="stk-nums awd-off">
              <label>가로<span><input type="number" step="0.5" inputMode="decimal" value={off[0]} onChange={(e) => setOffset(e.target.value, off[1])} /><i>mm</i></span></label>
              <label>세로<span><input type="number" step="0.5" inputMode="decimal" value={off[1]} onChange={(e) => setOffset(off[0], e.target.value)} /><i>mm</i></span></label>
            </div>
            <p className="awd-cap">프린터가 한쪽으로 치우쳐 찍으면 보정. 오른쪽으로 1mm 밀려 나오면 가로 -1, 아래로 밀리면 세로 -값</p>
            {kind === 'award' ? <p className="awd-cap awd-warn">
              원본과 똑같이 인쇄하려면 <b>한글(한컴오피스)이 설치된 PC</b>에서 인쇄 (HY궁서, HY해서, 함초롬바탕 글꼴 필요). 없으면 궁서체로 대신 나와 모양과 위치가 조금 달라짐. 글꼴을 막 설치했다면 크롬을 완전히 껐다 켜기.
            </p> : <p className="awd-cap">{kindLabel}는 윈도우 기본 궁서 글꼴로 인쇄. 서식은 창업캠프 계획(안) 서식 초안 기준</p>}
          </section>

          <section>
            <div className="awd-nav">
              <button type="button" className="btn btn-sm" disabled={cur <= 0} onClick={() => go(-1)}>◀ 이전</button>
              <span>{rows[cur] ? `${rows[cur].일련번호 || rows[cur].row + 1 + '행'}  (${cur + 1} / ${rows.length})` : ''}</span>
              <button type="button" className="btn btn-sm" disabled={cur >= rows.length - 1} onClick={() => go(1)}>다음 ▶</button>
            </div>
            {preview
              ? <div className="awd-preview" dangerouslySetInnerHTML={{ __html: preview }} />
              : <p className="awd-empty">시트가 비어 있습니다.<br />발급대장에서 행을 복사해<br />A2 칸에 붙여넣으세요.</p>}
          </section>

          {kind && kind !== 'award' ? (
          <section>
            <h2 className="card-title">{kindLabel} 문구 (행사마다 한 번)</h2>
            <div className="awd-set">
              {kind !== 'appoint' ? <>
                <label className="awd-radio"><input type="radio" name="doc-mode" checked={docCfg[kind].mode === 'team'} onChange={() => changeDoc(kind, { mode: 'team' })} /> 팀 단위 (이름 칸 = 팀명, 소속 칸 = 팀원 &quot;성명(학과)&quot;를 쉼표로)</label>
                <label className="awd-radio"><input type="radio" name="doc-mode" checked={docCfg[kind].mode === 'person'} onChange={() => changeDoc(kind, { mode: 'person' })} /> 개인 단위 (이름 칸 = 성명, 소속 칸 = 소속)</label>
              </> : <p className="awd-cap" style={{ marginTop: 0 }}>시트: 성명, 소속, 직책 칸을 채움</p>}
              <label>{DOC_META[kind].periodLabel} <input type="text" value={docCfg[kind].period} onChange={(e) => changeDoc(kind, { period: e.target.value })} /></label>
              <label>본문 <small>{'{행사명} {구분} {이름}'} 은 해당 칸 값으로 바뀜</small>
                <textarea value={docCfg[kind].body} onChange={(e) => changeDoc(kind, { body: e.target.value })} /></label>
              <label>수여자 <input type="text" value={docCfg[kind].org} onChange={(e) => changeDoc(kind, { org: e.target.value })} /></label>
            </div>
          </section>
          ) : (
          <section>
            <h2 className="card-title">상장 문구 (행사마다 한 번)</h2>
            <div className="awd-set">
              <label className="awd-radio"><input type="radio" name="awd-mode" checked={cfg.mode === 'team'} onChange={() => changeCfg({ mode: 'team' })} /> 팀 상장 (이름 칸 = 팀명, 소속 칸 = 팀원)</label>
              <label className="awd-radio"><input type="radio" name="awd-mode" checked={cfg.mode === 'person'} onChange={() => changeCfg({ mode: 'person' })} /> 개인 상장 (이름 칸 = 성명, 소속 칸 = 소속)</label>
              <label>본문 <small>{'{행사명} {구분} {이름}'} 은 해당 칸 값으로 바뀜</small>
                <textarea value={cfg.body} onChange={(e) => changeCfg({ body: e.target.value })} /></label>
              <label>본문 자간 (%) <small>한글의 자간과 같음. 줄바꿈이 원하는 대로 안 되면 -1 ~ -4 로 조정</small>
                <input type="number" step={1} min={-10} max={10} value={cfg.kern} onChange={(e) => changeCfg({ kern: e.target.value })} /></label>
              <label>수여자 직함 <input type="text" value={cfg.org} onChange={(e) => changeCfg({ org: e.target.value })} /></label>
              <label>수여자 성명 <input type="text" value={cfg.signer} onChange={(e) => changeCfg({ signer: e.target.value })} /></label>
            </div>
          </section>
          )}

          <section>
            <p className="awd-cap" style={{ marginTop: 0 }}>시트 내용은 이 브라우저에 자동 저장됨.</p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearSheet}>시트 비우기</button>
          </section>
        </aside>
      </div>

      <div className="awd-print" ref={printRef} style={{ '--ox': `${+off[0] || 0}mm`, '--oy': `${+off[1] || 0}mm` } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: printHtml }} />
      <style>{'@page { size: A4; margin: 0; }'}</style>
    </div>
  );
}
