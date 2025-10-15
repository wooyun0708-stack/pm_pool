document.addEventListener('DOMContentLoaded', () => {
  const tbody    = document.getElementById('planned-tbody');
  const searchEl = document.getElementById('search-planned');
  const detailEl = document.getElementById('planned-detail');
  if (!tbody) return;

  // 등록 버튼은 이제 register.html로 이동 (이벤트 핸들러 불필요)
  // document.getElementById('openProjectRegisterBtn')?.addEventListener('click', openCreate);

  // 데이터
  let all = Array.isArray(loadPlanned?.()) ? loadPlanned() : [];

  // 유틸
  const getParam = (name) => new URL(location.href).searchParams.get(name);
  const targetId = getParam('id');
  const isEdit   = getParam('edit') === '1';
  // const isCreate = getParam('create') === '1'; // 분리 후 불필요

  // 숫자 → 한글 금액 (만/억/조/경)
  function numberToKorean(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    if (n === 0) return '영 원';
    const small = ['', '십', '백', '천'];
    const big   = ['', '만', '억', '조', '경'];
    const digit = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    const parts = [];
    let pos = 0;
    while (n > 0 && pos < big.length) {
      const block = n % 10000;
      if (block > 0) {
        let s = '';
        const d0 = block % 10;
        const d1 = Math.floor(block/10) % 10;
        const d2 = Math.floor(block/100) % 10;
        const d3 = Math.floor(block/1000);
        if (d3) s += (d3 === 1 ? '' : digit[d3]) + small[3];
        if (d2) s += (d2 === 1 ? '' : digit[d2]) + small[2];
        if (d1) s += (d1 === 1 ? '' : digit[d1]) + small[1];
        if (d0) s += digit[d0];
        s += big[pos];
        parts.unshift(s);
      }
      n = Math.floor(n / 10000);
      pos++;
    }
    return parts.join(' ') + ' 원';
  }

  // === 프로젝트 통계 ===
  function parseDateFlexible(input) {
    if (!input) return null;
    if (input instanceof Date) return isNaN(input.getTime()) ? null : input;
    let s = String(input).trim();

    // '20250101' 또는 '250101'
    if (/^\d{6,8}$/.test(s)) {
      if (s.length === 8) {
        const y = +s.slice(0,4), m = +s.slice(4,6)-1, d = +s.slice(6,8);
        const dt = new Date(y,m,d);
        return isNaN(dt.getTime()) ? null : dt;
      } else {
        const y = 2000 + +s.slice(0,2), m = +s.slice(2,4)-1, d = +s.slice(4,6);
        const dt = new Date(y,m,d);
        return isNaN(dt.getTime()) ? null : dt;
      }
    }
    // 구분자 통일
    s = s.replace(/[.\s/]+/g, "-");
    const parts = s.split("-");
    if (parts.length >= 2) {
      let y = parts[0], m = parts[1], d = parts[2] || "1";
      if (y.length === 2) y = String(2000 + +y);
      const dt = new Date(+y, +m - 1, +d);
      return isNaN(dt.getTime()) ? null : dt;
    }
    const dt = new Date(s);
    return isNaN(dt.getTime()) ? null : dt;
  }

  function todayStart() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  // 실제 키 우선(projStartDate/projEndDate)
  function getStartEnd(p) {
    const startRaw = p.projStartDate ?? p.startDate ?? p.start_date ?? p.beginDate ?? p.begin_date ?? p.start ?? p['data-start'];
    const endRaw   = p.projEndDate   ?? p.endDate   ?? p.end_date   ?? p.finishDate ?? p.finish_date ?? p.end   ?? p['data-end'];
    return { start: parseDateFlexible(startRaw), end: parseDateFlexible(endRaw) };
  }

  // 상태판정
  function getPlannedStatus(p) {
    const { start, end } = getStartEnd(p);
    const t0 = todayStart();
    if (start && t0 < start) return "진행예정";
    if (end && end < t0)     return "종료";
    return "진행중";
  }

  function computePlannedStats(projects) {
    const stats = { total: 0, planned: 0, doing: 0, done: 0 };
    if (!Array.isArray(projects)) return stats;
    for (const p of projects) {
      const st = getPlannedStatus(p);
      stats.total++;
      if (st === "진행예정") stats.planned++;
      else if (st === "종료") stats.done++;
      else stats.doing++;
    }
    return stats;
  }

  // 기존 아이디와 호환: 진행예정→stat-upcoming, 진행중→stat-active, 종료→stat-finished
  function renderPlannedStatsBase(projects) {
    const wrap = document.getElementById("stats-summary");
    const elT        = document.getElementById("stat-total");
    const elPlanned  = document.getElementById("stat-upcoming") || document.getElementById("stat-planned");
    const elDoing    = document.getElementById("stat-active")   || document.getElementById("stat-ongoing");
    const elDone     = document.getElementById("stat-finished") || document.getElementById("stat-past");
    if (!wrap || !elT || !elPlanned || !elDoing) return;

    const stats = computePlannedStats(projects);
    elT.textContent       = String(stats.total);
    elPlanned.textContent = String(stats.planned);
    elDoing.textContent   = String(stats.doing);
    if (elDone) elDone.textContent = String(stats.done);
  }

  function setStatsVisible(show) {
    const wrap = document.getElementById('stats-summary');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !show);
    wrap.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  // 예산 입력 옆 한글표기(수정 화면에서만 필요)
  function setupBudgetHangulLive(container) {
    const input = container.querySelector('input[name="budget"]');
    if (!input) return;
    let out = container.querySelector('#budgetHangul');
    if (!out) {
      out = document.createElement('span');
      out.id = 'budgetHangul';
      out.className = 'inline-hint';
      input.insertAdjacentElement('afterend', out);
    }
    const render = () => {
      const raw = String(input.value || '').replace(/[^\d]/g, '');
      if (raw === '') { out.textContent = ''; return; }
      const trimmed = raw.length > 20 ? raw.slice(0, 20) : raw;
      out.textContent = numberToKorean(Number(trimmed));
    };
    input.addEventListener('input', render);
    render();
  }

  function ensureViewAllLink() {
    const params = new URL(location.href).searchParams;
    const hasId = !!params.get('id');
    if (!hasId) return;
    if (document.querySelector('.planned-view-all')) return;

    const a = document.createElement('a');
    a.href = './planned.html';
    a.textContent = '전체 보기';
    a.className = 'link--primary planned-view-all';
    a.setAttribute('aria-label', '진행 예정 프로젝트 전체 보기');

    const right = document.querySelector('.search-filter .filter-right');
    const host  = right || document.querySelector('.search-filter') || document.body;
    if (right && right.firstChild) right.insertBefore(a, right.firstChild);
    else host.insertBefore(a, host.firstChild);
  }

  // 리스트 렌더
  function renderList(rows) {
    tbody.innerHTML = '';
    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.style.textAlign = 'center';
      td.textContent = '표시할 데이터가 없습니다.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    rows.forEach(r => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      const a = document.createElement('a');
      a.className = 'link--primary';
      a.href = `./planned.html?id=${encodeURIComponent(r.id)}`;
      a.textContent = (r.projName || '').trim() || '(제목 없음)';
      tdName.appendChild(a);

      const tdClient = document.createElement('td');
      tdClient.textContent = r.projClient || '';

      const tdPeriod = document.createElement('td');
      tdPeriod.textContent = [fmtDateDot?.(r.projStartDate), fmtDateDot?.(r.projEndDate)]
        .filter(Boolean).join(' ~ ');

      const tdBudget = document.createElement('td');
      tdBudget.textContent = fmtBudgetKR?.(r.budget) || '';

      const tdMemo = document.createElement('td');
      tdMemo.textContent = r.memo || '';

      const tdActions = document.createElement('td');
      tdActions.innerHTML = `
        <div class="actions-group">
          <button type="button" class="btn-outline btn-outline--edit"  data-action="edit"   data-id="${r.id}">수정</button>
          <button type="button" class="btn-outline btn-outline--delete" data-action="delete" data-id="${r.id}">삭제</button>
        </div>
      `;
      tr.append(tdName, tdClient, tdPeriod, tdBudget, tdMemo, tdActions);
      tbody.appendChild(tr);
    });
  }

  // 상세 렌더
  function renderDetail(item) {
    if (!detailEl) return;
    detailEl.hidden = false;
    tbody.closest('section')?.setAttribute('hidden', 'true');
    setStatsVisible(false);
    ensureViewAllLink();

    const period = [fmtDateDot?.(item.projStartDate), fmtDateDot?.(item.projEndDate)]
      .filter(Boolean).join(' ~ ');
    const budget = fmtBudgetKR?.(item.budget) || '';

    detailEl.innerHTML = `
      <article class="detail-card" aria-labelledby="proj-title">
        <header class="detail-head">
          <h2 id="proj-title">${item.projName || ''}</h2>
          <nav class="detail-actions actions-group">
            <button type="button" class="btn-outline btn-outline--edit"  data-action="edit"   data-id="${item.id}">수정</button>
            <button type="button" class="btn-outline btn-outline--delete" data-action="delete" data-id="${item.id}">삭제</button>
          </nav>
        </header>
        <dl class="detail-grid">
          <div><dt>고객사</dt><dd>${item.projClient || ''}</dd></div>
          <div><dt>기간</dt><dd>${period}</dd></div>
          <div><dt>예산</dt><dd>${budget}</dd></div>
          <div><dt>비고</dt><dd>${item.memo || ''}</dd></div>
        </dl>
      </article>
    `;
  }

  // 수정 렌더
  function renderEdit(item) {
    if (!detailEl) return;
    detailEl.hidden = false;
    tbody.closest('section')?.setAttribute('hidden', 'true');
    setStatsVisible(false);
    ensureViewAllLink();

    detailEl.innerHTML = `
      <article class="detail-card" aria-labelledby="edit-title">
        <h2 id="edit-title">프로젝트 수정</h2>
        <form id="editForm" class="detail-form" novalidate>
          <label>프로젝트명 <input type="text" name="projName" required value="${item.projName || ''}" /></label>
          <label>고객사 <input type="text" name="projClient" value="${item.projClient || ''}" /></label>
          <div class="form-two-col">
            <label>시작일 <input type="date" name="projStartDate" required value="${item.projStartDate || ''}" /></label>
            <label>종료일 <input type="date" name="projEndDate" required value="${item.projEndDate || ''}" /></label>
          </div>
          <label>예산(원) <input type="number" name="budget" min="0" step="1" value="${item.budget ?? ''}" /></label>
          <label>비고 <input type="text" name="memo" value="${item.memo || ''}" /></label>
          <div class="detail-actions actions-group">
            <button type="submit" class="btn-submit">저장</button>
            <a class="btn-outline btn-outline--edit" href="./planned.html?id=${item.id}" role="button">취소</a>
            <button type="button" class="btn-outline btn-outline--delete" data-action="delete" data-id="${item.id}">삭제</button>
          </div>
        </form>
      </article>
    `;
    // 예산 한글표기
    setupBudgetHangulLive(detailEl);

    // 저장 동작
    const form = document.getElementById('editForm');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const payload = {
        id: item.id,
        projName: f.projName.value.trim(),
        projClient: f.projClient.value.trim(),
        projStartDate: f.projStartDate.value,
        projEndDate: f.projEndDate.value,
        budget: f.budget.value ? Number(f.budget.value) : null,
        memo: f.memo.value.trim()
      };
      if (!payload.projName || !payload.projStartDate || !payload.projEndDate) {
        alert('프로젝트명/기간을 확인해 주세요.');
        return;
      }
      const saved = loadPlanned();
      const idx = saved.findIndex(x => x.id === item.id);
      if (idx >= 0) saved[idx] = payload;
      savePlanned(saved);
      all = saved;

      location.href = `./planned.html?id=${encodeURIComponent(item.id)}`;
    });
  }

  // 삭제(공통)
  function handleDelete(id) {
    if (!confirm('해당 프로젝트를 삭제하시겠습니까?')) return;
    const saved = loadPlanned();
    const next = saved.filter(x => x.id !== id);
    savePlanned(next);
    all = next;

    if (targetId) {
      location.href = './planned.html';
    } else {
      const q = String(searchEl?.value || '').trim().toLowerCase();
      const rows = (q
        ? all.filter(p =>
            (p.projName || '').toLowerCase().includes(q) ||
            (p.projClient || '').toLowerCase().includes(q)
          )
        : all.slice());
      renderList(rows);
    }
  }

  // 리스트에서 edit/delete 처리
  tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id  = btn.dataset.id;
    const act = btn.dataset.action;
    if (act === 'edit') {
      location.href = `./planned.html?id=${encodeURIComponent(id)}&edit=1`;
    } else if (act === 'delete') {
      handleDelete(id);
    }
  });

  // 상세/수정 화면에서도 edit/delete 처리
  detailEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id  = btn.dataset.id;
    const act = btn.dataset.action;
    if (act === 'edit') {
      location.href = `./planned.html?id=${encodeURIComponent(id)}&edit=1`;
    } else if (act === 'delete') {
      handleDelete(id);
    }
  });

  // === 라우팅 분기: 상세/수정/리스트 (등록 분기 제거) ===
  if (targetId) {
    const found = all.find(p => p.id === targetId);
    if (!found) {
      detailEl?.setAttribute('hidden', 'true');
      tbody.closest('section')?.removeAttribute('hidden');
      renderList(all);
      setStatsVisible(true);
      renderPlannedStatsBase(all);
      if (searchEl) {
        searchEl.disabled = false;
        searchEl.placeholder = '프로젝트명/고객사 검색';
      }
    } else {
      isEdit ? renderEdit(found) : renderDetail(found);
    }
  } else {
    detailEl?.setAttribute('hidden', 'true');
    tbody.closest('section')?.removeAttribute('hidden');
    renderList(all);
    setStatsVisible(true);
    renderPlannedStatsBase(all);

    // 검색(리스트 전용)
    searchEl?.addEventListener('input', (e) => {
      const q = String(e.target.value || '').trim().toLowerCase();
      const rows = all.filter(p =>
        (p.projName  || '').toLowerCase().includes(q) ||
        (p.projClient|| '').toLowerCase().includes(q)
      );
      renderList(rows);
      setStatsVisible(true);
      renderPlannedStatsBase(all);
    });
  }
});
