// js/dashboard.js
import { loadWeights, loadSettings } from './storage.js';

export function renderDashboard() {
  const candidates = window.candidates || [];
  const total = candidates.length;
  const shortlisted = candidates.filter(c => c.status === 'shortlist').length;
  const pending = candidates.filter(c => c.status === 'screening' || c.status === 'review').length;
  const avg = total ? Math.round(candidates.reduce((a, c) => a + c.score, 0) / total * 10) / 10 : 0;

  // Статистические карточки
  const statsHtml = `
    <div class="card fade-up">
      <div class="card-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
      <div class="card-title">Total Applicants</div>
      <div class="card-value">${total}</div>
      <div class="card-trend up">Active cohort</div>
    </div>
    <div class="card fade-up">
      <div class="card-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></div>
      <div class="card-title">Shortlisted</div>
      <div class="card-value">${shortlisted}</div>
      <div class="card-trend up">${total ? Math.round(shortlisted / total * 100 * 10) / 10 : 0}% conversion</div>
    </div>
    <div class="card fade-up">
      <div class="card-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
      <div class="card-title">Pending Review</div>
      <div class="card-value">${pending}</div>
      <div class="card-trend down">Needs attention</div>
    </div>
    <div class="card fade-up">
      <div class="card-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
      <div class="card-title">Avg. AI Score</div>
      <div class="card-value">${avg}</div>
      <div class="card-trend ${avg >= 70 ? 'up' : 'down'}">${avg >= 70 ? '↑ Good cohort' : '↓ Needs review'}</div>
    </div>
  `;
  document.getElementById('dashboard-stats').innerHTML = statsHtml;

  // Воронка
  const screened = candidates.filter(c => c.status !== 'screening').length;
  const interview = shortlisted;
  const funnelHtml = `
    <div class="stage"><div class="stage-name">Applied</div><div class="stage-count">${total}</div><div class="stage-sub">All received</div></div>
    <div class="stage"><div class="stage-name">AI Screened</div><div class="stage-count">${screened}</div><div class="stage-sub">${total ? Math.round(screened / total * 100) + '%' : '0%'}</div></div>
    <div class="stage"><div class="stage-name">Review</div><div class="stage-count">${candidates.filter(c => c.status === 'review' || c.status === 'flagged').length}</div><div class="stage-sub">Human review</div></div>
    <div class="stage"><div class="stage-name">Shortlist</div><div class="stage-count">${shortlisted}</div><div class="stage-sub">${total ? Math.round(shortlisted / total * 100) + '%' : '0%'}</div></div>
  `;
  document.getElementById('pipeline-funnel').innerHTML = funnelHtml;

  // Лента активности (пример)
  const activities = generateActivityFeed(candidates);
  document.getElementById('activity-feed').innerHTML = activities;

  // Распределение баллов
  renderScoreDistribution(candidates);

  // География
  renderGeography(candidates);

  // Флаги AI
  renderFlags(candidates);
}

function generateActivityFeed(candidates) {
  const topScore = candidates.filter(c => c.score >= 90).slice(0, 1);
  const flagged = candidates.filter(c => c.flag === 'AI writing').slice(0, 1);
  const overrides = candidates.filter(c => c.flag === 'override').slice(0, 1);

  const items = [];
  if (topScore.length) items.push(`<strong>${topScore[0].name}</strong> scored ${topScore[0].score}/100 — auto-shortlisted`);
  if (flagged.length) items.push(`AI detected <strong>GPT usage</strong> in essay by ${flagged[0].name} — flagged`);
  items.push(`<strong>Batch analysis</strong> complete — ${candidates.length} candidates processed`);
  if (overrides.length) items.push(`Committee <strong>override</strong> applied to ${overrides[0].name}`);

  const colors = ['var(--green)', 'var(--orange)', 'var(--accent)', 'var(--purple)', 'var(--red)'];
  const times = ['2m ago', '18m ago', '1h ago', '2h ago', '3h ago'];

  return items.map((a, i) => `
    <div class="activity-item">
      <div class="activity-dot" style="background:${colors[i % colors.length]}"></div>
      <div><div class="activity-text">${a}</div><div class="activity-time">${times[i]}</div></div>
    </div>
  `).join('');
}

function renderScoreDistribution(candidates) {
  const bands = [
    { label: '90–100 Elite', min: 90, max: 100, col: 'var(--green)' },
    { label: '75–89 Strong', min: 75, max: 89, col: 'var(--accent)' },
    { label: '60–74 Average', min: 60, max: 74, col: 'var(--yellow)' },
    { label: '0–59 Weak', min: 0, max: 59, col: 'var(--red)' }
  ];
  const total = candidates.length;
  const html = bands.map(b => {
    const count = candidates.filter(c => c.score >= b.min && c.score <= b.max).length;
    const pct = total ? Math.round(count / total * 100) : 0;
    return `
      <div>
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
          <span style="font-size:12px;color:var(--text2)">${b.label}</span>
          <span style="font-size:12px;color:${b.col};font-weight:600">${count}</span>
        </div>
        <div class="score-bar"><div class="score-bar-fill" style="width:${pct}%;background:${b.col}"></div></div>
      </div>
    `;
  }).join('');
  document.getElementById('score-dist').innerHTML = html;
}

function renderGeography(candidates) {
  const cities = {};
  candidates.forEach(c => cities[c.city] = (cities[c.city] || 0) + 1);
  const maxCity = Math.max(...Object.values(cities), 1);
  const cityColors = ['var(--accent)', 'var(--purple)', 'var(--green)', 'var(--orange)', 'var(--text3)'];
  const html = Object.entries(cities).sort((a, b) => b[1] - a[1]).map(([city, n], i) => `
    <div class="score-bar-wrap">
      <span style="font-size:12px;color:var(--text2);min-width:90px">${city}</span>
      <div class="score-bar"><div class="score-bar-fill" style="width:${Math.round(n / maxCity * 100)}%;background:${cityColors[i % cityColors.length]}"></div></div>
      <span class="score-num">${n}</span>
    </div>
  `).join('');
  document.getElementById('geo-chart').innerHTML = html;
}

function renderFlags(candidates) {
  const flags = {};
  candidates.forEach(c => { if (c.flag) flags[c.flag] = (flags[c.flag] || 0) + 1; });
  const noFlags = candidates.filter(c => !c.flag).length;
  const flagColors = { 'AI writing': 'orange', 'override': 'purple', 'low engage': 'red' };
  const html = `
    ${Object.entries(flags).map(([f, n]) => `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:13px">${f}</span>
        <span class="badge ${flagColors[f] || 'blue'}">${n}</span>
      </div>
    `).join('')}
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:13px">No flags</span>
      <span class="badge green">${noFlags}</span>
    </div>
  `;
  document.getElementById('flags-chart').innerHTML = html;
}
