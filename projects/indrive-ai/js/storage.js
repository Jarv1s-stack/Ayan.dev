// js/storage.js
const CANDIDATES_KEY = 'invision_candidates';
const USERS_KEY = 'invision_users';
const SESSION_KEY = 'invision_session';
const WEIGHTS_KEY = 'invision_weights';
const SETTINGS_KEY = 'invision_settings';

export function loadCandidates() {
  try {
    const saved = localStorage.getItem(CANDIDATES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch(e) {}
  return getDefaultCandidates();
}

export function saveCandidates(candidates) {
  localStorage.setItem(CANDIDATES_KEY, JSON.stringify(candidates));
}

export function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
  } catch(e) { return []; }
}

export function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getCurrentUser() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch(e) { return null; }
}

export function setCurrentUser(user) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function loadWeights() {
  try {
    const saved = localStorage.getItem(WEIGHTS_KEY);
    if (saved) return JSON.parse(saved);
  } catch(e) {}
  return { leadership: 30, motivation: 20, growth: 25, integrity: 25 };
}

export function saveWeights(weights) {
  localStorage.setItem(WEIGHTS_KEY, JSON.stringify(weights));
}

export function loadSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch(e) {}
  return { autoShortlist: true, aiDetection: true, ruralBoost: false, auditLog: true };
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function getDefaultCandidates() {
  return [
    { name: "Zarina Bekova", city: "Almaty", age: 18, school: "NIS", score: 91, leadership: 94, motivation: 90, growth: 88, integrity: 93, status: "shortlist", flag: null, initials: "ZB", color: "#00e5a0" },
    { name: "Alina Yergali", city: "Almaty", age: 17, school: "BilimLand", score: 88, leadership: 91, motivation: 86, growth: 82, integrity: 91, status: "shortlist", flag: null, initials: "AY", color: "#00e5a0" },
    { name: "Aibek Sultanov", city: "Astana", age: 17, school: "NIS Astana", score: 84, leadership: 82, motivation: 88, growth: 80, integrity: 86, status: "shortlist", flag: null, initials: "AS", color: "#00d4ff" },
    { name: "Ruslan Akhmetov", city: "Atyrau", age: 18, school: "Naz. School", score: 76, leadership: 74, motivation: 80, growth: 75, integrity: 78, status: "review", flag: null, initials: "RA", color: "#00d4ff" },
    { name: "Dana Mukhanova", city: "Shymkent", age: 18, school: "NISH", score: 79, leadership: 76, motivation: 83, growth: 81, integrity: 77, status: "review", flag: "override", initials: "DM", color: "#a78bfa" },
    { name: "Timur Seitkali", city: "Almaty", age: 17, school: "Haileybury", score: 72, leadership: 78, motivation: 65, growth: 74, integrity: 52, status: "flagged", flag: "AI writing", initials: "TS", color: "#ff8c42" },
    { name: "Beibit Saginov", city: "Karaganda", age: 18, school: "Regional #5", score: 68, leadership: 65, motivation: 72, growth: 78, integrity: 80, status: "screening", flag: null, initials: "BS", color: "#ffd166" },
    { name: "Sania Bekova", city: "Almaty", age: 17, school: "Almaty Lyceum", score: 59, leadership: 55, motivation: 62, growth: 61, integrity: 66, status: "screening", flag: "low engage", initials: "SB", color: "#ff4d6d" }
  ];
}
