document.addEventListener('DOMContentLoaded', () => {
  // ===== 요소 =====
  const group       = document.getElementById('achvGroup');
  const sink        = document.getElementById('achievements');
  const avatarImg   = document.getElementById('avatar');        // (없어도 동작)
  const uploadInput = document.getElementById('avatarUpload');  // <input type="file">
  const form        = document.getElementById('pmProfileForm');

  // ====== 투입 예정 관련 요소 ======
  const noPlannedCb = document.getElementById('noPlannedProject');
  const plannedInputs = [...document.querySelectorAll('input[name="plannedProject"]')];
  const plannedNameInput     = plannedInputs[0] || document.querySelector('input[name="plannedProjectName"]');
  const plannedCustomerInput = plannedInputs[1] || document.querySelector('input[name="plannedCustomer"]');
  const plannedStartInput = document.getElementById('plannedStart');
  const plannedEndInput   = document.getElementById('plannedEnd');

  // pm이미지 사용자요청
  const avatarPreview = document.getElementById('avatarPreview'); // 없다면 null이어도 안전
  let uploadedAvatarDataUrl = '';

  // ====== 수정 모드 판단 & 저장 유틸 ======
  const params = new URL(location.href).searchParams;
  const editingId = params.get('id'); // 있으면 수정 모드

  const KEY = 'PM_PROFILES';
  const GRID_KEY = 'pmTableData';

  const loadProfiles = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  };
  const saveProfiles = (arr) => {
    try { localStorage.setItem(KEY, JSON.stringify(arr || [])); } catch {}
  };
  const loadGrid = () => {
    try { return JSON.parse(localStorage.getItem(GRID_KEY)) || []; } catch { return []; }
  };
  const saveGrid = (arr) => {
    try { localStorage.setItem(GRID_KEY, JSON.stringify(arr || [])); } catch {}
  };


  // ====== "계획된 프로젝트 없음" → 입력 비활성화 ======
  function applyNoPlannedState() {
    const off = !!(noPlannedCb && noPlannedCb.checked);
    [plannedNameInput, plannedCustomerInput, plannedStartInput, plannedEndInput]
      .filter(Boolean)
      .forEach(el => { el.disabled = off; if (off) el.value = ''; });
  }
  noPlannedCb?.addEventListener('change', applyNoPlannedState);
  applyNoPlannedState();
    // === (B) 아바타 업로드 미리보기(사용자요청)===
    // uploadInput은 네가 상단에서 이미 const로 잡아둔 그 요소입니다.
    if (uploadInput) {
      uploadInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          uploadedAvatarDataUrl = String(ev.target?.result || '');
          // 우선순위: 업로드 미리보기 → 기존 avatar <img> (둘 중 있는 쪽만 반영)
          if (avatarPreview) avatarPreview.src = uploadedAvatarDataUrl;
          if (avatarImg)     avatarImg.src     = uploadedAvatarDataUrl;
          // 업로드 시 자동으로 'uploaded' 라디오 선택(있다면)
          const uploadedRadio = document.querySelector('input[name="avatar"][value="uploaded"]');
          if (uploadedRadio) uploadedRadio.checked = true;
        };
        reader.readAsDataURL(file);
      });
    }


    // ====== 수정 모드: 기존 값 채우기 & 삭제 버튼 ======
  const delBtn = document.getElementById('pmDeleteBtn');

  if (editingId) {
    const list = loadProfiles();
    const current = list.find(p => p.id === editingId);
    if (current) {
      // 기본 정보
      form.elements['name'].value        = current.name || '';
      form.elements['affiliation'].value = current.affiliation || '';
      form.elements['email'].value       = current.email || '';
      form.elements['teams'].value       = current.teams || '';
      form.elements['skills'].value      = current.skills || '';
      form.elements['history'].value     = current.history || '';

      // 아바타
      if (avatarImg && current.avatarUrl) {
        avatarImg.src = current.avatarUrl;
        // 업로드 새로 안 하면 기존 URL을 유지하도록
        uploadedAvatarDataUrl = '';
      }
      // 라디오 선택(키가 있다면)
      if (current.avatar) {
        const r = form.querySelector(`input[name="avatar"][value="${CSS.escape(current.avatar)}"]`);
        if (r) r.checked = true;
      }

      // 뱃지들
      try {
        const selected = Array.isArray(current.achievements) ? current.achievements : [];
        group?.querySelectorAll('.badge').forEach(b => {
          const on = selected.includes(b.dataset.value);
          b.classList.toggle('selected', on);
          b.setAttribute('aria-pressed', String(on));
        });
        // hidden input 동기화
        if (sink) sink.value = JSON.stringify(selected);
      } catch {}

      // 투입 예정
      if (noPlannedCb) {
        noPlannedCb.checked = !!current.noPlanned;
      }
      applyNoPlannedState();

      if (!current.noPlanned) {
        if (plannedNameInput)     plannedNameInput.value     = current.plannedProject || '';
        if (plannedCustomerInput) plannedCustomerInput.value = current.plannedCustomer || '';
        if (plannedStartInput)    plannedStartInput.value    = (current.plannedStart || '').replace(/\./g,'-');
        if (plannedEndInput)      plannedEndInput.value      = (current.plannedEnd   || '').replace(/\./g,'-');
      }
      // ✅ 아바타: 두 이미지 모두 업데이트 (어느 쪽을 화면에서 쓰든 일관되게)
      if (current.avatarUrl) {
        if (avatarImg) {
          avatarImg.src = current.avatarUrl;
        }
        const preview = document.getElementById('avatarPreview');
        if (preview) preview.src = current.avatarUrl;
        uploadedAvatarDataUrl = '';
      }

      // ✅ 라디오 체크 상태를 현재 데이터와 동기화
      const defaultRadio  = form.querySelector('input[name="avatar"][value="profile_default"]');
      const uploadedRadio = form.querySelector('input[name="avatar"][value="uploaded"]');

      if (uploadedRadio && defaultRadio) {
        const isUploaded = current.avatar === 'uploaded'
                        || /^data:image\//.test(current.avatarUrl || '');
        if (isUploaded) {
          uploadedRadio.checked = true;
        } else {
          defaultRadio.checked = true;
        }
      }

      // 삭제 버튼 표시/동작
      delBtn?.removeAttribute('hidden');
      delBtn?.addEventListener('click', () => {
        if (!confirm('해당 PM을 삭제하시겠습니까?')) return;
        // PM_PROFILES 삭제
        const next = list.filter(p => p.id !== editingId);
        saveProfiles(next);
        // 레거시 표 삭제
        const grid = loadGrid().filter(r => r.id !== editingId);
        saveGrid(grid);
        alert('삭제되었습니다.');
        location.href = './index.html';
      });
    }
  }

  // ===== 뱃지 토글 =====
  if (group && sink) {
    const syncHidden = () => {
      const selected = [...group.querySelectorAll('.badge.selected')].map(b => b.dataset.value);
      sink.value = JSON.stringify(selected);
    };
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.badge');
      if (!btn) return;
      btn.classList.toggle('selected');
      btn.setAttribute('aria-pressed', btn.classList.contains('selected'));
      syncHidden();
    });
    syncHidden();
  }

  // ===== 아바타 업로드 미리보기 =====
  if (uploadInput && avatarImg) {
    uploadInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        uploadedAvatarDataUrl = String(ev.target?.result || '');
        avatarImg.src = uploadedAvatarDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

   // ===== 폼 제출 (등록/수정 겸용) =====
  form?.addEventListener('submit', (e) => {
   e.preventDefault();
  const frm = e.currentTarget;

  // 0) 헬퍼
  const get = (name) => frm?.elements?.[name];
  const val = (name) => (get(name)?.value ?? '').trim();

  // 1) 필수값 체크
  const nameVal = val('name');
  if (!nameVal) { alert('성함을 입력해 주세요.'); return; }

  // 2) (중요) 기존 데이터 '먼저' 로드
  const profiles = loadProfiles();
  const grid     = loadGrid();

  // 3) 아바타 결정 (여기서 profiles를 참조해도 OK)
  const avatarRadio = frm.querySelector('input[name="avatar"]:checked');
  const avatarKey   = avatarRadio?.value || 'profile_default';
  const avatarMap   = { profile_default: './imgs/profile1.png' };
  let finalAvatarUrl = uploadedAvatarDataUrl || avatarMap[avatarKey] || './imgs/profile1.png';

  if (editingId) {
    const old = profiles.find(p => p.id === editingId);
    if (old && !uploadedAvatarDataUrl && old.avatarUrl) {
      finalAvatarUrl = old.avatarUrl; // 수정모드에서 새 업로드 없으면 기존 유지
    }
  }

  // 4) 나머지 값들 수집
  const affVal = val('affiliation');
  const noPlanned = !!noPlannedCb?.checked;
  const plannedProjectName = (plannedNameInput?.value ?? val('plannedProjectName')).trim();
  const plannedCustomer    = (plannedCustomerInput?.value ?? val('plannedCustomer')).trim();
  const plannedStart = noPlanned ? '' : (plannedStartInput?.value || '');
  const plannedEnd   = noPlanned ? '' : (plannedEndInput?.value   || '');

  const { percent, text: progressText, status } = computeProgressAndStatus(plannedStart, plannedEnd);

  let achievementsArr = [];
  try {
    achievementsArr = JSON.parse(sink?.value || '[]');
    if (!Array.isArray(achievementsArr)) achievementsArr = [];
  } catch { achievementsArr = []; }

  // 5) id/createdAt
  let id = editingId || (Date.now()+''+Math.random()).slice(0,16);
  let createdAt = new Date().toISOString();
  if (editingId) {
    const old = profiles.find(p => p.id === editingId);
    if (old?.createdAt) createdAt = old.createdAt;
  }

  // 6) payload
  const payload = {
    id,
    name: nameVal,
    affiliation: affVal,
    email: val('email'),
    teams: val('teams'),
    skills: val('skills'),
    history: val('history'),
    achievements: achievementsArr,
    avatar: avatarKey,
    avatarUrl: finalAvatarUrl,
    noPlanned,
    plannedProject: plannedProjectName,
    plannedCustomer,
    plannedStart,
    plannedEnd,
    progressPercent: percent,
    progressText,
    status,
    createdAt,
    updatedAt: new Date().toISOString(),
  };

  // 7) upsert 저장
  const idx = profiles.findIndex(x => x.id === id);
  if (idx >= 0) profiles[idx] = payload; else profiles.push(payload);
  saveProfiles(profiles);

  const row = {
    id,
    name: payload.name,
    projectName: (noPlanned || !plannedProjectName) ? '(미배정)' : plannedProjectName,
    client:      (noPlanned || !plannedCustomer)    ? '(미배정)' : plannedCustomer,
    start: plannedStart,
    end:   plannedEnd,
    progress: (percent == null ? 0 : percent),
  };
  const gidx = grid.findIndex(r => r.id === id);
  if (gidx >= 0) grid[gidx] = row; else grid.push(row);
  saveGrid(grid);

  alert(editingId ? 'PM 프로필이 수정되었습니다.' : 'PM 프로필이 등록되었습니다.');
  location.href = `./pmProfile.html?id=${encodeURIComponent(id)}`;
  });
});
