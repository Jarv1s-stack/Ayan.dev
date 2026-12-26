// js/candidates.js
import { loadCandidates, saveCandidates, loadWeights, loadSettings } from './storage.js';
import { showToast } from './utils.js';

// Вспомогательные функции
function scoreColor(s) {
  if (s >= 90) return 'var(--green)';
  if (s >= 75) return 'var(--accent)';
  if (s >= 60) return 'var(--yellow)';
  return 'var(--red)';
}

function statusBadge(st) {
  const m = {
    shortlist: '<span class="badge green">Shortlisted</span>',
    review: '<span class="badge purple">Review</span>',
    flagged: '<span class="badge orange">Flagged</span>',
    screening: '<span class="badge blue">Screening</span>'
  };
  return m[st] || '';
}

function scoreBadge(s) {
  if (s >= 90) return '<span class="badge green">Elite</span>';
  if (s >= 75) return '<span class="badge blue">Strong</span>';
  if (s >= 60) return '<span class="badge yellow">Average</span>';
  return '<span class="badge red">Low</span>';
}

function isRural(city) {
  const ruralCities = ['Shymkent', 'Karaganda', 'Atyrau', 'Taldykorgan', 'Oral', 'Aktobe'];
  return ruralCities.includes(city);
}

export function updateBadges() {
  const total = window.candidates.length;
  const shortlisted = window.candidates.filter(c => c.status === 'shortlist').length;
  const screening = window.candidates.filter(c => c.status === 'screening').length;
  const badgeTotal = document.getElementById('badge-total');
  const badgeShortlist = document.getElementById('badge-shortlist');
  const badgePipeline = document.getElementById('badge-pipeline');
  if (badgeTotal) badgeTotal.textContent = total;
  if (badgeShortlist) badgeShortlist.textContent = shortlisted;
  if (badgePipeline) badgePipeline.textContent = screening + ' New';
}

export function recalculateAllScores() {
  const weights = loadWeights();
  const settings = loadSettings();

  window.candidates = window.candidates.map(c => {
    // Вычисляем сырой балл как взвешенную сумму
    let raw = (
      c.leadership * weights.leadership +
      c.motivation * weights.motivation +
      c.growth * weights.growth +
      c.integrity * weights.integrity
    ) / 100;
    let score = Math.round(raw);

    // Применяем буст для сельских регионов
    if (settings.ruralBoost && isRural(c.city)) score += 5;

    // AI writing detection влияет на балл
    if (c.flag === 'AI writing' && settings.aiDetection) score = Math.max(0, score - 15);

    // Автоматический шортлист для баллов >= 90
    if (settings.autoShortlist && score >= 90 && c.status !== 'shortlist') {
      c.status = 'shortlist';
    } else if (settings.autoShortlist && score < 90 && c.status === 'shortlist' && !c.manualShortlist) {
      c.status = 'review';
    }

    c.score = Math.min(100, Math.max(0, score));
    return c;
  });

  saveCandidates(window.candidates);
  window.filteredCandidates = [...window.candidates];

  // Обновляем интерфейс
  renderCandidatesTable();
  if (document.getElementById('section-dashboard')?.classList.contains('active')) {
    import('./dashboard.js').then(m => m.renderDashboard());
  }
  if (document.getElementById('section-shortlist')?.classList.contains('active')) {
    renderShortlist();
  }
  if (document.getElementById('section-pipeline')?.classList.contains('active')) {
    renderPipelineTable();
  }
  if (document.getElementById('section-analytics')?.classList.contains('active')) {
    renderAnalytics();
  }
  updateBadges();
  showToast('Scores recalculated with current weights and settings', 'success');
}

// Фильтрация и сортировка
export function applyFilters() {
  const scoreFilter = document.getElementById('filter-score')?.value;
  const statusFilter = document.getElementById('filter-status')?.value;
  const cityFilter = document.getElementById('filter-city')?.value;
  const searchVal = (document.getElementById('candidate-search')?.value || '').toLowerCase();

  window.filteredCandidates = window.candidates.filter(c => {
    if (searchVal && !c.name.toLowerCase().includes(searchVal) &&
        !c.city.toLowerCase().includes(searchVal) &&
        !c.school.toLowerCase().includes(searchVal)) return false;
    if (statusFilter && c.status !== statusFilter) return false;
    if (cityFilter && c.city !== cityFilter) return false;
    if (scoreFilter) {
      const min = parseInt(scoreFilter);
      if (min === 90 && c.score < 90) return false;
      if (min === 75 && (c.score < 75 || c.score >= 90)) return false;
      if (min === 60 && (c.score < 60 || c.score >= 75)) return false;
      if (min === 0 && c.score >= 60) return false;
    }
    return true;
  });

  window.filteredCandidates.sort((a, b) => {
    let av = a[window.sortKey], bv = b[window.sortKey];
    if (typeof av === 'number') return window.sortDir * (av - bv);
    return window.sortDir * (av < bv ? -1 : av > bv ? 1 : 0);
  });

  renderCandidatesTable();
}

export function sortCandidates(key) {
  if (window.sortKey === key) window.sortDir *= -1;
  else {
    window.sortKey = key;
    window.sortDir = -1;
  }
  applyFilters();
}

export function renderCandidatesTable() {
  const tbody = document.getElementById('candidates-table');
  const noResults = document.getElementById('no-results');
  if (!tbody) return;

  if (window.filteredCandidates.length === 0) {
    tbody.innerHTML = '';
    if (noResults) noResults.style.display = 'block';
  } else {
    if (noResults) noResults.style.display = 'none';
    tbody.innerHTML = window.filteredCandidates.map((c, i) => {
      const realIdx = window.candidates.indexOf(c);
      return `<tr onclick="showCandidate(${realIdx})">
        <td><div class="candidate-cell">
          <div class="mini-avatar" style="background:${c.color}">${c.initials}</div>
          <div><div class="candidate-name">${c.name}</div><div class="candidate-detail">${c.city} · ${c.school}</div></div>
        </div></td>
        <td><div class="score-bar-wrap">
          <div class="score-bar"><div class="score-bar-fill" style="width:${c.score}%;background:${scoreColor(c.score)}"></div></div>
          <span class="score-num" style="color:${scoreColor(c.score)}">${c.score}</span>
        </div></td>
        <td><div class="score-bar-wrap">
          <div class="score-bar"><div class="score-bar-fill" style="width:${c.leadership}%;background:var(--accent)"></div></div>
          <span class="score-num">${c.leadership}</span>
        </div></td>
        <td><div class="score-bar-wrap">
          <div class="score-bar"><div class="score-bar-fill" style="width:${c.motivation}%;background:var(--purple)"></div></div>
          <span class="score-num">${c.motivation}</span>
        </div></td>
        <td><div class="score-bar-wrap">
          <div class="score-bar"><div class="score-bar-fill" style="width:${c.growth}%;background:var(--orange)"></div></div>
          <span class="score-num">${c.growth}</span>
        </div></td>
        <td><div class="score-bar-wrap">
          <div class="score-bar"><div class="score-bar-fill" style="width:${c.integrity}%;background:var(--green)"></div></div>
          <span class="score-num">${c.integrity}</span>
        </div></td>
        <td>${statusBadge(c.status)}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();showCandidate(${realIdx})">View</button></td>
      </tr>`;
    }).join('');
  }

  const label = document.getElementById('candidates-count-label');
  if (label) label.textContent = `${window.filteredCandidates.length} of ${window.candidates.length} candidates`;
}

export function populateCityFilter() {
  const cities = [...new Set(window.candidates.map(c => c.city))].sort();
  const sel = document.getElementById('filter-city');
  if (!sel) return;
  sel.innerHTML = '<option value="">All Cities</option>' +
    cities.map(c => `<option value="${c}">${c}</option>`).join('');
}

// Pipeline table
export function renderPipelineTable() {
  const tbody = document.getElementById('pipeline-table');
  if (!tbody) return;
  const actions = {
    shortlist: 'Schedule Interview',
    review: 'Committee Review',
    flagged: 'Flag Review',
    screening: 'View Report'
  };
  const times = ['2m ago', '18m ago', '1h ago', '2h ago', '3h ago', '5h ago', '6h ago', '8h ago'];

  tbody.innerHTML = window.candidates.map((c, i) => `
    <tr onclick="showCandidate(${i})">
      <td><div class="candidate-cell">
        <div class="mini-avatar" style="background:${c.color}">${c.initials}</div>
        <div><div class="candidate-name">${c.name}</div><div class="candidate-detail">${c.city} · Age ${c.age}</div></div>
      </div></td>
      <td><span style="font-family:'JetBrains Mono',monospace;font-weight:600;color:${scoreColor(c.score)}">${c.score}</span></td>
      <td>${statusBadge(c.status)}</td>
      <td>${c.flag ? `<span class="badge orange">${c.flag}</span>` : '<span style="color:var(--text3)">—</span>'}</td>
      <td><button class="btn btn-ghost btn-sm">${actions[c.status]}</button></td>
      <td style="color:var(--text3);font-size:12px">${times[i % times.length]}</td>
    </tr>
  `).join('');

  // Stage cards
  const stages = { screening: 0, review: 0, flagged: 0, shortlist: 0 };
  window.candidates.forEach(c => { if (stages[c.status] !== undefined) stages[c.status]++; });
  const stageCards = document.getElementById('pipeline-stage-cards');
  if (stageCards) {
    stageCards.innerHTML = `
      <div class="card" style="border-top:3px solid var(--accent)">
        <div class="card-title">AI Screening</div>
        <div class="card-value">${stages.screening}</div>
        <div class="card-sub">Awaiting analysis</div>
      </div>
      <div class="card" style="border-top:3px solid var(--yellow)">
        <div class="card-title">Committee Review</div>
        <div class="card-value">${stages.review}</div>
        <div class="card-sub">Flagged for human review</div>
      </div>
      <div class="card" style="border-top:3px solid var(--orange)">
        <div class="card-title">Flagged</div>
        <div class="card-value">${stages.flagged}</div>
        <div class="card-sub">Need attention</div>
      </div>
      <div class="card" style="border-top:3px solid var(--green)">
        <div class="card-title">Shortlisted</div>
        <div class="card-value">${stages.shortlist}</div>
        <div class="card-sub">Ready for decision</div>
      </div>`;
  }
}

// Shortlist
export function renderShortlist() {
  const el = document.getElementById('shortlist-cards');
  if (!el) return;
  const sl = window.candidates.filter(c => c.status === 'shortlist');

  if (sl.length === 0) {
    el.innerHTML = '<div class="card" style="text-align:center;padding:32px;color:var(--text3)">No candidates shortlisted yet</div>';
    document.getElementById('shortlist-stats').innerHTML = '<div class="card" style="text-align:center;color:var(--text3)">No data</div>';
    return;
  }

  el.innerHTML = sl.map(c => {
    const realIdx = window.candidates.indexOf(c);
    return `<div class="card" onclick="showCandidate(${realIdx})" style="cursor:pointer;margin-bottom:12px;border-left:3px solid ${scoreColor(c.score)}">
      <div style="display:flex;align-items:center;gap:16px">
        <div style="width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,${c.color},var(--accent));display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:800;color:#fff;flex-shrink:0">${c.initials}</div>
        <div style="flex:1"><div style="font-weight:700;font-size:15px">${c.name}</div><div style="font-size:12px;color:var(--text2)">${c.city} · Age ${c.age} · ${c.school}</div></div>
        <div style="text-align:right"><div style="font-family:'Syne',sans-serif;font-size:24px;font-weight:800;color:${scoreColor(c.score)}">${c.score}</div><div style="font-size:11px;color:var(--text2)">AI Score</div></div>
        ${scoreBadge(c.score)}
      </div>
    </div>`;
  }).join('');

  const avg = Math.round(sl.reduce((a, c) => a + c.score, 0) / sl.length * 10) / 10;
  const cities = [...new Set(sl.map(c => c.city))].length;
  const statsDiv = document.getElementById('shortlist-stats');
  if (statsDiv) {
    statsDiv.innerHTML = `
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Avg. Shortlist Score</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace;color:var(--green)">${avg}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Candidates</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace">${sl.length}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Regional Coverage</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace">${cities} cities</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Min Score</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace">${Math.min(...sl.map(c => c.score))}</span></div>`;
  }
}

// Analytics
export function renderAnalytics() {
  const grid = document.getElementById('analytics-grid');
  if (!grid) return;
  const avgScore = window.candidates.length ? Math.round(window.candidates.reduce((a, c) => a + c.score, 0) / window.candidates.length) : 0;
  const topSchools = {};
  window.candidates.forEach(c => topSchools[c.school] = (topSchools[c.school] || 0) + 1);
  const topSchool = Object.entries(topSchools).sort((a, b) => b[1] - a[1])[0];

  grid.innerHTML = `
    <div class="card"><div class="card-title">Average Score by City</div><div style="margin-top:14px;display:flex;flex-direction:column;gap:8px">
      ${[...new Set(window.candidates.map(c => c.city))].map(city => {
        const cc = window.candidates.filter(c => c.city === city);
        const avg = Math.round(cc.reduce((a, c) => a + c.score, 0) / cc.length);
        return `<div class="score-bar-wrap"><span style="font-size:12px;color:var(--text2);min-width:90px">${city}</span><div class="score-bar"><div class="score-bar-fill" style="width:${avg}%;background:var(--accent)"></div></div><span class="score-num">${avg}</span></div>`;
      }).join('')}
    </div></div>
    <div class="card"><div class="card-title">Status Breakdown</div><div style="margin-top:14px;display:flex;flex-direction:column;gap:10px">
      ${['shortlist', 'review', 'flagged', 'screening'].map(st => {
        const n = window.candidates.filter(c => c.status === st).length;
        const colors = { shortlist: 'var(--green)', review: 'var(--purple)', flagged: 'var(--orange)', screening: 'var(--accent)' };
        return `<div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:13px;text-transform:capitalize">${st}</span><span class="badge" style="background:transparent;border:1px solid ${colors[st]};color:${colors[st]}">${n}</span></div>`;
      }).join('')}
    </div></div>
    <div class="card"><div class="card-title">Key Stats</div><div style="margin-top:14px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Avg Score</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace;color:var(--accent)">${avgScore}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Top School</span><span style="font-weight:700;font-size:12px">${topSchool ? topSchool[0] : '—'}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Flagged</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace;color:var(--orange)">${window.candidates.filter(c => c.flag).length}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:var(--text2)">Conversion</span><span style="font-weight:700;font-family:'JetBrains Mono',monospace;color:var(--green)">${window.candidates.length ? Math.round(window.candidates.filter(c => c.status === 'shortlist').length / window.candidates.length * 100) + '%' : '0%'}</span></div>
    </div></div>`;
}

// Modal & actions
export function showCandidate(idx) {
  const c = window.candidates[idx];
  if (!c) return;
  const modalTitle = document.getElementById('modal-title');
  if (modalTitle) modalTitle.textContent = c.name;

  const rec = c.score >= 85 ? 'Strong candidate with genuine leadership and authentic writing. Recommend for interview.' :
              c.flag === 'AI writing' ? '⚠ High probability of AI-generated essay. Requires manual review of original submission.' :
              c.score >= 70 ? 'Solid candidate with growth potential. Committee review recommended.' :
              'Needs further evaluation. Low engagement signals detected.';

  const isCommittee = window.currentUser && window.currentUser.role === 'committee';

  const modalBody = document.getElementById('modal-body');
  if (modalBody) {
    modalBody.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px">
        <div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,${c.color},var(--accent));display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#fff;flex-shrink:0">${c.initials}</div>
        <div><div style="font-size:18px;font-weight:800;font-family:'Syne',sans-serif">${c.name}</div><div style="font-size:13px;color:var(--text2)">${c.city} · Age ${c.age} · ${c.school}</div><div style="margin-top:6px;display:flex;gap:6px">${statusBadge(c.status)}${c.flag ? `<span class="badge orange">${c.flag}</span>` : ''}</div></div>
        <div style="margin-left:auto;text-align:center"><div style="font-family:'Syne',sans-serif;font-size:40px;font-weight:800;color:${scoreColor(c.score)}">${c.score}</div><div style="font-size:11px;color:var(--text2)">Overall Score</div></div>
      </div>
      <div class="divider"></div>
      <div style="font-weight:700;margin-bottom:12px;font-size:14px">Dimension Breakdown</div>
      <div class="criteria-list">
        <div class="criteria-item"><div class="criteria-header"><span class="criteria-label">Leadership</span><span class="criteria-score">${c.leadership}/100</span></div><div class="criteria-bar"><div class="criteria-fill" style="width:${c.leadership}%;background:var(--accent)"></div></div></div>
        <div class="criteria-item"><div class="criteria-header"><span class="criteria-label">Motivation & Values</span><span class="criteria-score">${c.motivation}/100</span></div><div class="criteria-bar"><div class="criteria-fill" style="width:${c.motivation}%;background:var(--green)"></div></div></div>
        <div class="criteria-item"><div class="criteria-header"><span class="criteria-label">Growth Trajectory</span><span class="criteria-score">${c.growth}/100</span></div><div class="criteria-bar"><div class="criteria-fill" style="width:${c.growth}%;background:var(--purple)"></div></div></div>
        <div class="criteria-item"><div class="criteria-header"><span class="criteria-label">Essay Authenticity</span><span class="criteria-score">${c.integrity}/100</span></div><div class="criteria-bar"><div class="criteria-fill" style="width:${c.integrity}%;background:var(--orange)"></div></div></div>
      </div>
      <div class="divider"></div>
      <div style="font-weight:700;margin-bottom:8px;font-size:14px">AI Recommendation</div>
      <div style="font-size:13px;color:var(--text2);line-height:1.6;padding:12px;background:var(--bg3);border-radius:8px;margin-bottom:16px">${rec}</div>
      ${isCommittee ? `
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-success" style="flex:1;justify-content:center;min-width:120px" onclick="candidateAction(${idx},'shortlist')">✓ Add to Shortlist</button>
        <button class="btn btn-ghost" style="flex:1;justify-content:center;min-width:120px" onclick="candidateAction(${idx},'info')">📋 Request Info</button>
        <button class="btn btn-danger" style="justify-content:center;min-width:100px" onclick="candidateAction(${idx},'reject')">✕ Reject</button>
      </div>` : `<div style="padding:10px;background:var(--bg3);border-radius:8px;font-size:12px;color:var(--text3);text-align:center">👁 Viewer mode — Committee role required for actions</div>`}`;
  }

  const modal = document.getElementById('modal');
  if (modal) modal.classList.add('open');
}

export function closeModal() {
  const modal = document.getElementById('modal');
  if (modal) modal.classList.remove('open');
}

export function candidateAction(idx, action) {
  const c = window.candidates[idx];
  if (!c) return;

  if (action === 'shortlist') {
    if (c.status === 'shortlist') {
      showToast(`${c.name} is already shortlisted`, 'warning');
    } else {
      window.candidates[idx].status = 'shortlist';
      window.candidates[idx].manualShortlist = true;
      saveCandidates(window.candidates);
      showToast(`✓ ${c.name} added to shortlist!`, 'success');
      updateBadges();
      import('./dashboard.js').then(m => m.renderDashboard());
      if (document.getElementById('section-shortlist')?.classList.contains('active')) renderShortlist();
      if (document.getElementById('section-candidates')?.classList.contains('active')) applyFilters();
    }
  } else if (action === 'info') {
    showToast(`📧 Info request sent for ${c.name}`, 'info');
  } else if (action === 'reject') {
    if (confirm(`Reject ${c.name}? This cannot be undone.`)) {
      window.candidates[idx].status = 'screening';
      window.candidates[idx].flag = 'rejected';
      saveCandidates(window.candidates);
      showToast(`${c.name} has been rejected`, 'warning');
      updateBadges();
      import('./dashboard.js').then(m => m.renderDashboard());
      if (document.getElementById('section-candidates')?.classList.contains('active')) applyFilters();
    }
  }
  closeModal();
}
