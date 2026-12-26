// js/main.js
import { loadCandidates, saveCandidates, getCurrentUser, setCurrentUser, logout } from './storage.js';
import { initAuth, showAuthScreen, updateUserUI, handleLogin, handleRegister, switchAuthTab, onRoleChange } from './auth.js';
import { renderDashboard } from './dashboard.js';
import {
  recalculateAllScores,
  applyFilters,
  sortCandidates,
  populateCityFilter,
  renderPipelineTable,
  renderShortlist,
  renderAnalytics,
  showCandidate,
  closeModal,
  candidateAction,
  renderCandidatesTable,
  updateBadges
} from './candidates.js';
import { initUpload } from './upload.js';
import { initChat, sendChatMessage, toggleChat } from './chat.js';
import { initSettings, resetCandidates } from './settings.js';
import { toggleTheme, initTheme } from './theme.js';
import { showToast } from './utils.js';

document.getElementById('demo-entry')?.addEventListener('click', () => {
  setCurrentUser({ id: 'demo', name: 'Demo viewer', email: 'demo@example.invalid', role: 'viewer' });
  window.location.reload();
});

// Глобальные переменные
window.candidates = [];
window.filteredCandidates = [];
window.sortKey = 'score';
window.sortDir = -1;
window.currentUser = null;

// Экспортируем глобально функции, используемые в HTML
window.navigate = navigate;
window.showCandidate = showCandidate;
window.closeModal = closeModal;
window.candidateAction = candidateAction;
window.sortCandidates = sortCandidates;
window.applyFilters = applyFilters;
window.toggleTheme = toggleTheme;
window.toggleChat = toggleChat;
window.sendChatMessage = sendChatMessage;
window.resetCandidates = resetCandidates;
window.handleLogin = handleLogin;
window.handleRegister = handleRegister;
window.switchAuthTab = switchAuthTab;
window.onRoleChange = onRoleChange;

// Инициализация приложения
document.addEventListener('DOMContentLoaded', async () => {
  // Загружаем кандидатов из localStorage
  window.candidates = loadCandidates();
  window.filteredCandidates = [...window.candidates];

  // Инициализируем тему
  initTheme();

  // Инициализируем аутентификацию
  const user = getCurrentUser();
  if (user) {
    window.currentUser = user;
    setCurrentUser(user);
    updateUserUI(user);
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('app-wrapper').style.display = 'block';
    // После входа рендерим всё
    await fullRender();
    // Инициализируем дополнительные модули
    initUpload();
    initChat();
    initSettings();
  } else {
    showAuthScreen();
  }

  // Глобальные обработчики
  setupEventListeners();
});

async function fullRender() {
  renderDashboard();
  renderCandidatesTable();
  populateCityFilter();
  renderPipelineTable();
  renderShortlist();
  renderAnalytics();
  updateBadges();
  // Применяем фильтры для начального отображения
  applyFilters();
}

function setupEventListeners() {
  // Навигация через data-nav атрибуты
  document.querySelectorAll('.nav-item[data-nav]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const navId = btn.getAttribute('data-nav');
      if (navId) navigate(navId, btn);
    });
  });

  // Кнопка "Upload" в топбаре
  const uploadTopBtn = document.querySelector('.topbar-actions .btn-ghost.btn-sm');
  if (uploadTopBtn && uploadTopBtn.innerText.includes('Upload')) {
    uploadTopBtn.addEventListener('click', () => navigate('upload', null));
  }

  // Кнопка выхода
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

  // Глобальный поиск
  const globalSearch = document.getElementById('global-search');
  if (globalSearch) {
    globalSearch.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (val) {
        navigate('candidates', null);
        const candidateSearch = document.getElementById('candidate-search');
        if (candidateSearch) candidateSearch.value = val;
        applyFilters();
      }
    });
  }

  // Модальное окно
  const modal = document.getElementById('modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }
}

export function navigate(sectionId, activeBtn) {
  // Скрыть все секции
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`section-${sectionId}`);
  if (target) target.classList.add('active');

  // Обновить активную кнопку в сайдбаре
  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
  if (activeBtn) activeBtn.classList.add('active');

  // Обновить заголовок
  const titles = {
    dashboard: 'Dashboard',
    pipeline: 'Selection Pipeline',
    candidates: 'All Candidates',
    upload: 'Upload & Analyze',
    shortlist: 'Shortlist',
    analytics: 'Analytics',
    settings: 'Settings'
  };
  const pageTitle = document.getElementById('page-title');
  if (pageTitle) pageTitle.textContent = titles[sectionId] || sectionId;

  // Перерендерить нужные секции
  if (sectionId === 'candidates') applyFilters();
  if (sectionId === 'pipeline') renderPipelineTable();
  if (sectionId === 'shortlist') renderShortlist();
  if (sectionId === 'analytics') renderAnalytics();
  if (sectionId === 'dashboard') renderDashboard();
}

function handleLogout() {
  logout();
  window.currentUser = null;
  showAuthScreen();
}
