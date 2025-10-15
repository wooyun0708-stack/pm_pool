document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('projectRegisterForm');
  const budgetInput = form?.querySelector('input[name="budget"]');
  const budgetOut = document.getElementById('budgetHangul');

  // 숫자 → 한글 금액 표시 (common.js의 numberToKorean이 있으면 그걸 쓰고,
  // 없으면 아래 보조함수로 대체합니다.)
  const toKR = (n) => (typeof numberToKorean === 'function'
    ? numberToKorean(n)
    : fallbackNumberToKorean(n));

  function fallbackNumberToKorean(numLike) {
    const raw = String(numLike ?? '').replace(/[^\d]/g, '');
    const n = Number(raw || '0');
    if (!n) return '';
    const units = ['', '만', '억', '조', '경'];
    let v = n, i = 0, parts = [];
    while (v > 0 && i < units.length) {
      const chunk = v % 10000;
      if (chunk) parts.unshift(`${chunk}${units[i]}`);
      v = Math.floor(v / 10000);
      i++;
    }
    return parts.join(' ') + ' 원';
  }

  function renderBudgetKR() {
    if (!budgetInput || !budgetOut) return;
    const raw = String(budgetInput.value || '').replace(/[^\d]/g, '');
    budgetOut.textContent = raw ? toKR(raw) : '';
  }

  budgetInput?.addEventListener('input', renderBudgetKR);
  renderBudgetKR();

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget;

    const item = {
      id: (typeof uid === 'function') ? uid() : String(Date.now()),
      projName: f.projName.value.trim(),
      projClient: f.projClient.value.trim(),
      projStartDate: f.projStartDate.value,
      projEndDate: f.projEndDate.value,
      budget: f.budget.value ? Number(f.budget.value) : null,
      memo: f.memo.value.trim()
    };

    if (!item.projName || !item.projStartDate || !item.projEndDate) {
      alert('프로젝트명/기간을 확인해 주세요.');
      return;
    }

    // 저장 (공용 유틸)
    const saved = loadPlanned();
    saved.push(item);
    savePlanned(saved);

    // 등록 후 목록의 상세로 이동
    const url = new URL('./planned.html', location.href);
    url.searchParams.set('id', item.id);
    location.href = url.toString();
  });
});
