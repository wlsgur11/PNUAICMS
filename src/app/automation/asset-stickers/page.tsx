'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import PageHeader from '@/components/PageHeader';

/*
 * 자산관리대장 엑셀 → 폼텍 LS-3107 스티커 인쇄.
 * 바탕화면 "자산 스티커 인쇄 v0.11.html" 을 옮긴 것. 엑셀은 브라우저 안에서만 읽고 서버로 보내지 않는다.
 * 폼텍 LS-3107: A4, 99.1 x 33.9mm, 2열 x 8행, 위 12.9mm, 왼쪽 4.65mm, 가로 간격 101.6mm
 */

type Item = {
  floor: number; room: string; num: string; price: string; date: string; reg: string;
  name: string; spec: string; life: string; bldg: string; dept: string; loc: string;
};

// 스티커 칸 : 엑셀 머리글(공백 무시, 앞부분 일치)
const COLS: Record<string, string[]> = {
  num: ['자산관리번호'], price: ['단가', '금액'], date: ['취득일자'], dept: ['운영부서'],
  name: ['분류명', '물품명'], spec: ['규격'], bldg: ['건물명'], room: ['호실정보'], reg: ['등록일자'], model: ['모델명'], life: ['내용연수'],
};
const OPTIONAL = ['reg', 'model', 'life'];
// 취득일자가 이 날짜부터면 본부의 새 양식. 확인한 실물은 2024-10-08(옛 양식)과 2025-11-27(새 양식) 둘뿐이라 정확한 경계는 아님
const NEW_FORM = '2025-01-01';
const SHEET_PX = 794; // 210mm

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const pad = (n: number) => String(n).padStart(2, '0');
const money = (x: unknown) => {
  if (x === '') return '';
  const n = typeof x === 'number' ? x : Number(String(x).replace(/[^\d.-]/g, ''));
  return isNaN(n) ? String(x) : Math.round(n).toLocaleString('ko-KR') + '원';
};
const ymd = (x: unknown) => {
  if (x instanceof Date) return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  const m = String(x).trim().match(/^(\d{4})[-./]?(\d{2})[-./]?(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : String(x).trim();
};
const ko = (a: string, b: string) => a.localeCompare(b, 'ko', { numeric: true });

async function load(buf: ArrayBuffer): Promise<Item[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buf, { cellDates: true });
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
  const norm = (v: unknown) => String(v).replace(/\s/g, '');
  const h = rows.findIndex((r) => r.some((v) => norm(v) === '자산관리번호'));
  if (h < 0) throw Error('"자산관리번호" 머리글 없음. 자산관리대장 엑셀인지 확인.');
  const head = rows[h].map(norm), idx: Record<string, number> = {}, missing: string[] = [];
  for (const [k, names] of Object.entries(COLS)) {
    idx[k] = -1;
    for (const n of names) if ((idx[k] = head.findIndex((v) => v.startsWith(n))) >= 0) break;
    if (idx[k] < 0 && !OPTIONAL.includes(k)) missing.push(names[0]);
  }
  if (missing.length) throw Error('머리글 없음: ' + missing.join(', '));
  const items = rows.slice(h + 1).filter((r) => String(r[idx.num]).trim()).map((r) => {
    const v = (k: string) => (idx[k] < 0 ? '' : r[idx[k]]);
    const t = (k: string) => String(v(k)).trim();
    const fl = t('room').match(/(지상|지하)\s*(\d+)층/), room = t('room').replace(/^(지상|지하)\s*\d+층\s*/, '');
    return {
      floor: fl ? (fl[1] === '지하' ? -fl[2] : +fl[2]) : 999, room,
      // 본부 스티커가 오기 전 임시용이라 번호 칸은 대장과 바로 대조되는 자산관리번호(본부 KKR-PA 번호의 일련번호는 대장에 없음)
      num: t('num'), price: money(v('price')), date: ymd(v('date')), reg: ymd(v('reg')),
      name: t('name'), spec: (t('spec') || t('model')).replace(/국문\s*규격서\s*참[조고]/, (m) => t('model') || m), // 규격이 비었거나 "국문규격서 참조(참고)"면 모델명
      bldg: t('bldg'), dept: t('dept'), life: t('life'),
      // 본부 형식: 학과/건물명 지상 4층 410 실이름
      loc: [t('dept'), [t('bldg'), t('room')].filter(Boolean).join(' ')].filter(Boolean).join('/'),
    };
  });
  if (!items.length) throw Error('자산관리번호가 채워진 행 없음.');
  return items;
}

const tr = (a: string, b: string, c: string, d: string) => `<tr><th>${a}</th><td>${esc(b)}</td><th>${c}</th><td>${esc(d)}</td></tr>`;
// 본부 스티커(2024년까지 양식)와 같은 칸 구성
const form24 = (it: Item) => '<table class="f24"><colgroup><col style="width:13.5mm"><col><col style="width:21.6mm"><col style="width:20mm"></colgroup>'
  + tr('관리번호', it.num, '취득(납품)단가', it.price) + tr('품 명', it.name, '취득(납품)일자', it.date)
  + `<tr><th>규 격 명</th><td colspan="3">${esc(it.spec)}</td></tr><tr><td colspan="4">${esc(it.loc)}</td></tr></table>`;
// 본부 스티커(2025년부터 양식). 품목은 규격 맨 앞이 품명과 겹치면 뺀 것이고, 층 앞의 "지상"은 안 찍음
const form25 = (it: Item) => {
  const c = it.spec.indexOf(','), item = c > 0 && it.name.startsWith(it.spec.slice(0, c)) ? it.spec.slice(c + 1).trim() : it.spec;
  const row = (a: string, b: string, c: string, d: string) => `<tr><th>${a}</th><td>${esc(b)}</td><th>${c}</th><td colspan="2">${esc(d)}</td></tr>`;
  return '<table><colgroup><col style="width:12.3mm"><col><col style="width:12.6mm"><col style="width:12.6mm"><col style="width:7.4mm"></colgroup>'
    + row('번 호', it.num, '취득단가', it.price) + row('품 명', it.name, '취득일자', it.date)
    + `<tr><th>품 목</th><td colspan="2">${esc(item)}</td><th>내용연수</th><td>${esc(it.life && it.life + '년')}</td></tr>`
    + `<tr><td colspan="5">${esc(it.loc.replace(/지상 (?=\d+층)/, ''))}</td></tr></table>`;
};
const label = (it: Item) => (it.date >= NEW_FORM ? form25(it) : form24(it));

type Split = 'row' | 'page' | 'none';

/** 스티커를 칸에 배치해 장(sheet) HTML 을 만든다. 새 줄: 학과마다 다음 줄에서 시작, 한 장(16칸)에 들어가는 학과는 두 장에 걸쳐 쪼개지 않음 */
function layout(list: Item[], start: number, mode: Split, ox: number, oy: number) {
  const slots: (Item | null)[] = Array(start - 1).fill(null);
  const fill = (n: number) => { while (slots.length % n) slots.push(null); };
  for (let i = 0, j: number; i < list.length; i = j) {
    for (j = i; j < list.length && list[j].dept === list[i].dept; j++);
    if (i && mode === 'page') fill(16);
    if (i && mode === 'row') { fill(2); if (j - i <= 16 && j - i > 16 - (slots.length % 16)) fill(16); }
    slots.push(...list.slice(i, j));
  }
  const pages = Math.ceil(slots.length / 16);
  let html = '';
  for (let p = 0; p < slots.length; p += 16) {
    // 이 장의 학과 묶음(runs): 위 여백에 "1~2줄 행정학과" 식으로 찍고, 미리보기는 묶음마다 색을 번갈아 칠함
    const page = slots.slice(p, p + 16), runs: { dept: string; r1: number; r2: number; k: number }[] = [], runOf: number[] = [];
    page.forEach((it, k) => {
      if (!it) return;
      const r = (k >> 1) + 1, last = runs[runs.length - 1];
      if (last && last.dept === it.dept) last.r2 = r; else runs.push({ dept: it.dept, r1: r, r2: r, k });
      runOf[k] = runs.length - 1;
    });
    const name = (d: string) => d || '학과 없음';
    const legend = runs.length === 1 ? name(runs[0].dept)
      : runs.map((x) => `${x.r1 === x.r2 ? x.r1 : x.r1 + '~' + x.r2}줄 ${name(x.dept)}`).join('  /  ');
    // 시작 칸이 1이 아니면 첫 장은 쓰던 용지라 위 여백에 이미 글씨가 있음: 첫 장만 안 찍음
    const head = p === 0 && start > 1 ? '' : `<div class="stk-head" style="left:${(4.65 + ox).toFixed(2)}mm;top:${(4.8 + oy).toFixed(2)}mm"><span>${esc(legend)}</span><span>${p / 16 + 1} / ${pages}</span></div>`;
    // 학과가 바뀌는 줄 경계의 자르는 표시: 양옆 여백과 가운데 2.5mm 틈에만 찍힘
    const cuts = runs.slice(1).filter((x) => x.k % 2 === 0).map((x) => {
      const y = (12.9 + (x.r1 - 1) * 33.9 - 0.25 + oy).toFixed(2);
      return [[0.6, 3.4], [103.75, 2.5], [205.35, 3.4]].map(([x0, w]) => `<div class="stk-cut" style="left:${(x0 + ox).toFixed(2)}mm;top:${y}mm;width:${w}mm"></div>`).join('');
    }).join('');
    html += `<p class="stk-pg">${p / 16 + 1} / ${pages}, ${esc(legend)}</p><div class="stk-sheet">${head}${cuts}`;
    page.forEach((it, i) => {
      const left = (4.65 + (i % 2) * 101.6 + ox).toFixed(2), top = (12.9 + (i >> 1) * 33.9 + oy).toFixed(2);
      html += `<div class="stk-label${it ? (runOf[i] % 2 ? ' alt' : '') : ' empty'}" style="left:${left}mm;top:${top}mm">${it ? label(it) : ''}</div>`;
    });
    html += '</div>';
  }
  return { html, pages };
}

export default function AssetStickersPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [fname, setFname] = useState('');
  const [fmeta, setFmeta] = useState('.xlsx, 화면에 끌어다 놓기 가능');
  const [err, setErr] = useState('');
  const [basis, setBasis] = useState<'date' | 'reg'>('date');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [chosen, setChosen] = useState<Set<string>>(new Set()); // 고른 건물, 비면 전체
  const [split, setSplit] = useState<Split>('row');
  const [place, setPlace] = useState(false);
  const [start, setStart] = useState(1);
  const [ox, setOx] = useState('0');
  const [oy, setOy] = useState('0');
  const [outline, setOutline] = useState(false);
  const [drag, setDrag] = useState(false);
  const [fit, setFit] = useState(1);
  const [scale, setScale] = useState(0); // 미리보기 배율, 0이면 폭에 맞춤
  const previewRef = useRef<HTMLDivElement>(null);

  // 위치 보정값은 이 브라우저에 저장
  useEffect(() => {
    try { const o = JSON.parse(localStorage.getItem('sticker-offset') ?? 'null'); if (o) { setOx(o[0]); setOy(o[1]); } } catch { }
  }, []);
  const setOffset = (x: string, y: string) => {
    setOx(x); setOy(y);
    try { localStorage.setItem('sticker-offset', JSON.stringify([x, y])); } catch { }
  };

  // 미리보기 맞춤 배율: 미리보기 칸 폭에 A4 폭을 맞춤(인쇄에는 영향 없음)
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setFit(Math.min(1, Math.max(0.3, (e.contentRect.width - 8) / SHEET_PX))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const openFile = async (f?: File) => {
    if (!f) return;
    setFname(f.name); setErr('');
    const fail = (m: string) => { setItems([]); setFmeta('다른 파일 선택'); setErr(m); };
    if (!/\.xlsx?$/i.test(f.name)) return fail('엑셀 파일(.xlsx)이 아님. 자산관리대장 엑셀 선택.');
    setFmeta('읽는 중');
    try {
      const next = await load(await f.arrayBuffer());
      setItems(next); setChosen(new Set());
      setFmeta(`${next.length.toLocaleString('ko-KR')}행 읽음, 다시 선택하려면 클릭`);
    } catch (e) { fail((e as Error).message); }
  };

  // 화면 어디에 끌어다 놓아도 열림
  useEffect(() => {
    const over = (e: DragEvent) => { e.preventDefault(); setDrag(true); };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDrag(false); };
    const drop = (e: DragEvent) => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer?.files[0]); };
    addEventListener('dragover', over); addEventListener('dragleave', leave); addEventListener('drop', drop);
    return () => { removeEventListener('dragover', over); removeEventListener('dragleave', leave); removeEventListener('drop', drop); };
  }, []);

  // 기간: 날짜 문자열(YYYY-MM-DD) 비교. 날짜가 비었거나 이상한 행은 기간을 정하면 빠짐
  const inPeriod = useMemo(() => (from || to
    ? items.filter((it) => /^\d{4}-\d\d-\d\d$/.test(it[basis]) && (!from || it[basis] >= from) && (!to || it[basis] <= to))
    : items), [items, basis, from, to]);
  const bldgs = useMemo(() => [...new Set(items.map((it) => it.bldg))].sort((a, b) => a.localeCompare(b, 'ko')), [items]);
  const cnt = useMemo(() => {
    const c: Record<string, number> = {};
    for (const it of inPeriod) c[it.bldg] = (c[it.bldg] || 0) + 1;
    return c;
  }, [inPeriod]);
  const bldgText = chosen.size ? bldgs.filter((n) => chosen.has(n)).map((n) => n || '건물명 없음').join(', ') : '전체';
  const picked = chosen.size ? inPeriod.filter((it) => chosen.has(it.bldg)) : inPeriod;
  // 학과 가나다순. 같은 학과 안에서는 층, 호실 체크면 건물, 층, 호실순, 그다음 취득일자, 자산관리번호순
  const list = useMemo(() => [...picked].sort((a, b) => ko(a.dept, b.dept)
    || (place && (ko(a.bldg, b.bldg) || a.floor - b.floor || ko(a.room, b.room)))
    || ko(a.date, b.date) || ko(a.num, b.num)), [picked, place]);
  const sheets = useMemo(() => (list.length ? layout(list, start, split, +ox || 0, +oy || 0) : null), [list, start, split, ox, oy]);
  // 한 줄에 안 들어가는 칸만 작은 글씨 두 줄로
  useLayoutEffect(() => {
    for (const td of previewRef.current?.querySelectorAll<HTMLElement>('.stk-label td') ?? [])
      if (td.scrollWidth > td.clientWidth) td.innerHTML = `<div class="two">${td.innerHTML}</div>`;
  }, [sheets]);

  const toggleBldg = (v: string, on: boolean) => setChosen((cur) => {
    if (v === '*') return new Set();
    const next = new Set(cur);
    if (on) next.add(v); else next.delete(v);
    return next;
  });

  const n = (x: number) => x.toLocaleString('ko-KR');

  return (
    <>
      <PageHeader title="자산 스티커 인쇄" sub="자산관리대장 엑셀을 올리면 학과별로 나눠 폼텍 LS-3107(A4 16칸) 스티커로 배치. 엑셀은 이 브라우저 안에서만 읽음." />
      <div className={`stk${drag ? ' drag' : ''}`}>
        <aside className="card stk-panel">
          <section>
            <h2 className="card-title">엑셀</h2>
            <input type="file" id="stk-file" className="stk-sr" accept=".xlsx,.xls"
              onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
            <label className="stk-file" htmlFor="stk-file">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4" /><path d="M9 12h6M9 15.5h6M9 19h4" /></svg>
              <div><b>{fname || '자산관리대장 선택'}</b><small>{fmeta}</small></div>
            </label>
            {err && <p className="stk-err" role="alert">{err}</p>}
          </section>

          <section>
            <h2 className="card-title">인쇄 범위</h2>
            <div className="stk-rows">
              <label>기준<select value={basis} onChange={(e) => setBasis(e.target.value as 'date' | 'reg')}><option value="date">취득일자</option><option value="reg">등록일자</option></select></label>
              <label>부터<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
              <label>까지<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
              <div className="stk-bl">
                <span>건물</span>
                <details>
                  <summary>{chosen.size ? bldgText : `전체 (${n(inPeriod.length)})`}</summary>
                  <div className="stk-bldgs">
                    <label><input type="checkbox" checked={!chosen.size} onChange={(e) => toggleBldg('*', e.target.checked)} />전체<i>{n(inPeriod.length)}</i></label>
                    {bldgs.map((b) => (
                      <label key={b}><input type="checkbox" checked={chosen.has(b)} onChange={(e) => toggleBldg(b, e.target.checked)} />{b || '건물명 없음'}<i>{cnt[b] || 0}</i></label>
                    ))}
                  </div>
                </details>
              </div>
              <label>나눔<select value={split} onChange={(e) => setSplit(e.target.value as Split)}><option value="row">학과마다 새 줄</option><option value="page">학과마다 새 장</option><option value="none">안 나눔</option></select></label>
            </div>
            <label className="stk-check"><input type="checkbox" checked={place} onChange={(e) => setPlace(e.target.checked)} /> 학과 안에서 층, 호실순 정렬</label>
            <p className="stk-cap">기간, 건물 비우면 전체. 같은 학과 안에서는 취득일자순. 새 줄은 작은 학과끼리 한 장을 나눠 씀: 위 여백의 줄 번호와 양옆 자르는 표시대로 잘라서 전달.</p>
          </section>

          <section>
            <h2 className="card-title">시작 칸</h2>
            <div className="stk-start">
              <div className="stk-mini" role="group" aria-label="시작 칸 선택">
                {Array.from({ length: 16 }, (_, i) => i + 1).map((k) => (
                  <button key={k} type="button" aria-label={`${k}번 칸부터`} aria-pressed={k === start}
                    className={k < start ? 'used' : undefined} onClick={() => setStart(k)}>{k}</button>
                ))}
              </div>
              <output><b>{start}번</b>칸부터</output>
            </div>
            <p className="stk-cap">쓰다 남은 용지면 첫 빈칸 선택. 빗금 칸은 건너뜀.</p>
          </section>

          <section>
            <h2 className="card-title">위치 보정</h2>
            <div className="stk-nums">
              <label>가로<span><input type="number" step="0.5" inputMode="decimal" value={ox} onChange={(e) => setOffset(e.target.value, oy)} /><i>mm</i></span></label>
              <label>세로<span><input type="number" step="0.5" inputMode="decimal" value={oy} onChange={(e) => setOffset(ox, e.target.value)} /><i>mm</i></span></label>
            </div>
            <p className="stk-cap">오른쪽, 아래로 밀려 나오면 음수 입력. 값은 이 브라우저에 저장됨.</p>
            <label className="stk-check"><input type="checkbox" checked={outline} onChange={(e) => setOutline(e.target.checked)} /> 테두리 인쇄 (일반 용지 시험용)</label>
          </section>

          <section className="stk-go">
            <p className="stk-sum">
              {!items.length ? '엑셀 선택 후 장수 표시'
                : !sheets ? `전체 ${n(items.length)}개 중 인쇄할 스티커 없음`
                  : <>{picked === items ? '' : `전체 ${n(items.length)}개 중 `}스티커 <b>{n(list.length)}</b>개, 학과 <b>{new Set(list.map((it) => it.dept)).size}</b>곳, A4 <b>{sheets.pages}</b>장</>}
            </p>
            <button type="button" className="btn btn-primary stk-print" disabled={!sheets} onClick={() => window.print()}>인쇄</button>
            <p className="stk-cap">인쇄 창: 배율 기본값(100%), 여백 없음</p>
          </section>
        </aside>

        <div className="stk-preview" ref={previewRef} style={{ ['--z' as string]: scale || fit }}>
          {!items.length ? (
            <label className="stk-drop" htmlFor="stk-file">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4" /><path d="M12 10v7M9 14l3 3 3-3" /></svg>
              <strong>자산관리대장 엑셀을 여기에 끌어다 놓기</strong>
              <p>또는 눌러서 파일 선택</p>
              <p className="muted">필요한 머리글: 자산관리번호, 단가, 취득일자, 운영부서(학과), 분류명, 규격, 건물명, 호실정보</p>
            </label>
          ) : !sheets ? (
            <div className="stk-drop">
              <strong>이 범위에 해당하는 자산 없음</strong>
              <p>{basis === 'date' ? '취득일자' : '등록일자'} 기준 {from || '처음'}부터 {to || '끝'}까지, 건물 {bldgText}. 기간이나 건물 확인.</p>
            </div>
          ) : (
            <>
              <div className="stk-zoom" role="group" aria-label="미리보기 배율">
                {[0, 1, 1.5, 2].map((z) => (
                  <button key={z} type="button" className={`btn btn-sm${scale === z ? ' btn-on' : ''}`} aria-pressed={scale === z}
                    onClick={() => setScale(z)}>{z ? `${z * 100}%` : '폭 맞춤'}</button>
                ))}
              </div>
              <div className="stk-scroll">
                {/* 스티커 내용은 esc 로 이스케이프한 문자열 */}
                <div className={`stk-pages${outline ? ' outline' : ''}`} dangerouslySetInnerHTML={{ __html: sheets.html }} />
              </div>
            </>
          )}
        </div>
      </div>
      <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
    </>
  );
}
