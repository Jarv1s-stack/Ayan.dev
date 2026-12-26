import { loadWeights, saveCandidates } from './storage.js';
import { recalculateAllScores } from './candidates.js';
import { showToast } from './utils.js';

export function initUpload() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const analyzeBtn = document.getElementById('analyze-btn');
  const csvDownload = document.getElementById('csv-download');

  if (dropZone) {
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', onDragOver);
    dropZone.addEventListener('dragleave', onDragLeave);
    dropZone.addEventListener('drop', onDrop);
  }
  if (fileInput) fileInput.addEventListener('change', (e) => handleFileUpload(e.target.files[0]));
  if (analyzeBtn) analyzeBtn.addEventListener('click', () => runAnalysisOnStored());
  if (csvDownload) csvDownload.addEventListener('click', downloadTestCSV);
}

let pendingCSVData = null;

function onDragOver(e) {
  e.preventDefault();
  document.getElementById('drop-zone').classList.add('drag-over');
}
function onDragLeave(e) {
  document.getElementById('drop-zone').classList.remove('drag-over');
}
function onDrop(e) {
  e.preventDefault();
  document.getElementById('drop-zone').classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) handleFileUpload(file);
}

function handleFileUpload(file) {
  if (!file) return;
  if (!file.name.endsWith('.csv')) {
    showToast('Only CSV files are supported', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    const text = e.target.result;
    pendingCSVData = parseCSV(text);
    if (pendingCSVData.length === 0) {
      showToast('No valid candidates found in CSV', 'error');
      return;
    }
    const statusEl = document.getElementById('upload-status');
    statusEl.style.display = 'block';
    statusEl.innerHTML = `<div style="background:var(--green2);border:1px solid var(--green);border-radius:8px;padding:12px;font-size:13px;color:var(--green)">
      ✓ <strong>${file.name}</strong> uploaded — ${pendingCSVData.length} candidates found. Ready for analysis.
    </div>`;
    document.getElementById('analyze-btn').disabled = false;
    showToast(`CSV uploaded: ${pendingCSVData.length} candidates`, 'success');
  };
  reader.readAsText(file);
}

function parseCSV(text) {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.replace(/["']/g, '').trim());
  return lines.slice(1).map(line => {
    const vals = line.split(',').map(v => v.replace(/["']/g, '').trim());
    const obj = {};
    headers.forEach((h, i) => obj[h] = vals[i] || '');
    return obj;
  }).filter(r => r.name);
}

function runAnalysisOnStored() {
  if (!pendingCSVData || !pendingCSVData.length) {
    showToast('Upload a CSV first', 'warning');
    return;
  }
  runAnalysis(pendingCSVData);
}

function runAnalysis(parsedData) {
  const weights = loadWeights();
  const newCandidates = parsedData.map(row => {
    const leadership = estimateLeadership(row);
    const motivation = estimateMotivation(row);
    const growth = estimateGrowth(row);
    const integrity = detectAI(row.essay_text) ? 45 : 85;
    const score = Math.round(
      (leadership * weights.leadership +
       motivation * weights.motivation +
       growth * weights.growth +
       integrity * weights.integrity) / 100
    );
    return {
      name: row.name,
      city: row.city,
      age: parseInt(row.age) || 17,
      school: row.school,
      leadership,
      motivation,
      growth,
      integrity,
      score: Math.min(100, Math.max(0, score)),
      status: score >= 90 ? 'shortlist' : 'screening',
      flag: detectAI(row.essay_text) ? 'AI writing' : null,
      initials: getInitials(row.name || 'UK'),
      color: getRandomColor(),
    };
  });

  window.candidates.push(...newCandidates);
  saveCandidates(window.candidates);
  recalculateAllScores();  // пересчитывает баллы для всех

  // Обновляем интерфейс
  if (window.renderDashboard) window.renderDashboard();
  if (window.applyFilters) window.applyFilters();
  if (window.renderShortlist) window.renderShortlist();
  if (window.renderPipelineTable) window.renderPipelineTable();

  const output = document.getElementById('analysis-output');
  const avgScore = Math.round(newCandidates.reduce((a, c) => a + c.score, 0) / newCandidates.length);
  output.innerHTML = `
    <div style="background:var(--green2);border:1px solid var(--green);border-radius:8px;padding:12px;margin-bottom:10px;font-size:13px;color:var(--green)">
      ✓ ${newCandidates.length} candidates analyzed and added to the system
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;justify-content:space-between;padding:8px;background:var(--bg3);border-radius:6px"><span>Average AI Score</span><strong style="color:var(--accent)">${avgScore}</strong></div>
      <div style="display:flex;justify-content:space-between;padding:8px;background:var(--bg3);border-radius:6px"><span>Auto-shortlisted</span><strong style="color:var(--green)">${newCandidates.filter(c => c.status === 'shortlist').length}</strong></div>
      <div style="display:flex;justify-content:space-between;padding:8px;background:var(--bg3);border-radius:6px"><span>Flagged for review</span><strong style="color:var(--orange)">${newCandidates.filter(c => c.flag).length}</strong></div>
    </div>
    <button class="btn btn-ghost" style="width:100%;justify-content:center;margin-top:12px" onclick="navigate('candidates',document.querySelectorAll('.nav-item')[3])">View All Candidates →</button>`;
  document.getElementById('analysis-placeholder').style.display = 'none';
  document.getElementById('analysis-result').style.display = 'block';

  showToast(`Analysis complete! ${newCandidates.length} candidates added`, 'success');
}

function estimateLeadership(row) {
  let score = 60;
  if (row.leadership_examples && row.leadership_examples.length > 50) score += 20;
  if (row.leadership_examples && /leader|president|captain|founder/i.test(row.leadership_examples)) score += 15;
  return Math.min(99, score);
}

function estimateMotivation(row) {
  let score = 60;
  if (row.motivation_statement && row.motivation_statement.length > 100) score += 20;
  if (row.motivation_statement && /passion|goal|dream|future/i.test(row.motivation_statement)) score += 15;
  return Math.min(99, score);
}

function estimateGrowth(row) {
  let score = 60;
  if (row.gpa) {
    const gpa = parseFloat(row.gpa);
    if (gpa >= 4.5) score += 25;
    else if (gpa >= 4.0) score += 15;
    else if (gpa >= 3.5) score += 5;
  }
  if (row.extracurricular && row.extracurricular.length > 20) score += 10;
  return Math.min(99, score);
}

function detectAI(text) {
  if (!text) return false;
  const commonAIPhrases = ['furthermore', 'moreover', 'in conclusion', 'firstly', 'secondly', 'delve', 'tapestry'];
  let matches = commonAIPhrases.filter(phrase => text.toLowerCase().includes(phrase)).length;
  return matches >= 3 && text.length > 500;
}

function getInitials(name) {
  return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
}

function getRandomColor() {
  const colors = ['#00e5a0', '#00d4ff', '#a78bfa', '#ff8c42', '#ffd166'];
  return colors[Math.floor(Math.random() * colors.length)];
}

function downloadTestCSV() {
  const csv = `name,city,age,school,essay_text,leadership_examples,motivation_statement,gpa,extracurricular
"Aigerim Nurlanova","Almaty",17,"NIS Almaty","I grew up in a small village near Almaty...","Founder of school coding club","I want to build accessible technology...","4.8/5.0","Robotics club"`;
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'test_candidates.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Test CSV downloaded!', 'success');
}
