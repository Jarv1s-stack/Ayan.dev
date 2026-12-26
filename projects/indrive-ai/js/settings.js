// js/settings.js
import { loadWeights, saveWeights, loadSettings, saveSettings, getCurrentUser, loadCandidates } from './storage.js';
import { recalculateAllScores } from './candidates.js';
import { showToast } from './utils.js';

export function initSettings() {
  loadWeightsIntoSliders();
  loadSettingsIntoCheckboxes();
  attachSettingsEvents();
}

function loadWeightsIntoSliders() {
  const weights = loadWeights();
  const sliders = document.querySelectorAll('.weight-slider');
  sliders.forEach(slider => {
    const name = slider.closest('.settings-row')?.querySelector('.settings-label')?.innerText.toLowerCase().includes('leadership') ? 'leadership' :
                 slider.closest('.settings-row')?.querySelector('.settings-label')?.innerText.toLowerCase().includes('motivation') ? 'motivation' :
                 slider.closest('.settings-row')?.querySelector('.settings-label')?.innerText.toLowerCase().includes('growth') ? 'growth' : 'integrity';
    if (weights[name] !== undefined) {
      slider.value = weights[name];
      const span = slider.nextElementSibling;
      if (span) span.textContent = weights[name] + '%';
    }
  });
}

function loadSettingsIntoCheckboxes() {
  const settings = loadSettings();
  document.querySelectorAll('.toggle input').forEach(toggle => {
    const label = toggle.closest('.settings-row')?.querySelector('.settings-label')?.innerText;
    let key = '';
    if (label.includes('Auto-shortlist')) key = 'autoShortlist';
    else if (label.includes('AI Writing Detection')) key = 'aiDetection';
    else if (label.includes('Rural Candidate Boost')) key = 'ruralBoost';
    else if (label.includes('Audit Log')) key = 'auditLog';
    if (key && settings[key] !== undefined) {
      toggle.checked = settings[key];
    }
  });
}

function attachSettingsEvents() {
  // Слушаем изменения весов
  document.querySelectorAll('.weight-slider').forEach(slider => {
    slider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      const span = e.target.nextElementSibling;
      if (span) span.textContent = value + '%';
    });
    slider.addEventListener('change', (e) => {
      const value = parseInt(e.target.value);
      const row = e.target.closest('.settings-row');
      const label = row.querySelector('.settings-label').innerText;
      let name = '';
      if (label.includes('Essay Authenticity')) name = 'integrity';
      else if (label.includes('Leadership Signals')) name = 'leadership';
      else if (label.includes('Growth Path')) name = 'growth';
      else if (label.includes('Motivation Clarity')) name = 'motivation';
      if (name) {
        const weights = loadWeights();
        weights[name] = value;
        saveWeights(weights);
        showToast(`Weight for ${label} updated to ${value}%`, 'info');
        // Пересчитываем баллы, если пользователь комитет
        const user = getCurrentUser();
        if (user && user.role === 'committee') {
          recalculateAllScores();
          showToast('Scores recalculated with new weights', 'success');
        }
      }
    });
  });

  // Слушаем переключатели
  document.querySelectorAll('.toggle input').forEach(toggle => {
    toggle.addEventListener('change', (e) => {
      const label = e.target.closest('.settings-row')?.querySelector('.settings-label')?.innerText;
      let key = '';
      if (label.includes('Auto-shortlist')) key = 'autoShortlist';
      else if (label.includes('AI Writing Detection')) key = 'aiDetection';
      else if (label.includes('Rural Candidate Boost')) key = 'ruralBoost';
      else if (label.includes('Audit Log')) key = 'auditLog';
      if (key) {
        const settings = loadSettings();
        settings[key] = e.target.checked;
        saveSettings(settings);
        showToast(`${label} turned ${e.target.checked ? 'ON' : 'OFF'}`, 'info');
        // Если включён автошортлист или детекция AI, пересчитать баллы
        if (key === 'autoShortlist' || key === 'aiDetection' || key === 'ruralBoost') {
          recalculateAllScores();
          showToast('Scores updated based on new settings', 'success');
        }
      }
    });
  });

  // Кнопка "Recalculate Scores"
  const recalcBtn = document.getElementById('recalc-scores');
  if (recalcBtn) {
    recalcBtn.addEventListener('click', () => {
      recalculateAllScores();
      showToast('All scores recalculated with current weights and settings', 'success');
    });
  }

  // Кнопка сброса кандидатов
  const resetBtn = document.getElementById('reset-candidates-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('Reset all candidates to default? All uploaded candidates will be removed.')) {
        resetCandidates();
      }
    });
  }
}

export function resetCandidates() {
  localStorage.removeItem('invision_candidates');
  window.candidates = loadCandidates(); // из storage.js
  window.filteredCandidates = [...window.candidates];
  recalculateAllScores();
  showToast('Candidates reset to default', 'info');
  location.reload(); // простой способ обновить интерфейс
}
