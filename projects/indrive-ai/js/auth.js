// js/auth.js
import { getUsers, saveUsers, setCurrentUser, getCurrentUser } from './storage.js';

const COMMITTEE_CODE = 'INDRIVE2026';

export function initAuth() {
  const user = getCurrentUser();
  if (user) {
    setCurrentUser(user);
    updateUserUI(user);
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('app-wrapper').style.display = 'block';
    return true;
  } else {
    showAuthScreen();
    return false;
  }
}

export function showAuthScreen() {
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('app-wrapper').style.display = 'none';
  clearAuthMessages();
  switchAuthTab('login');
}

function clearAuthMessages() {
  const errorDiv = document.getElementById('auth-error-msg');
  const successDiv = document.getElementById('auth-success-msg');
  if (errorDiv) errorDiv.classList.remove('visible');
  if (successDiv) successDiv.classList.remove('visible');
}

export function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.getElementById(`auth-tab-${tab}`).classList.add('active');
  document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
  clearAuthMessages();
}

export function handleLogin() {
  clearAuthMessages();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showAuthError('Please fill in all fields.');
    return;
  }

  const users = getUsers();
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) {
    showAuthError('Invalid email or password.');
    return;
  }

  const session = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
  setCurrentUser(session);
  updateUserUI(session);
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-wrapper').style.display = 'block';
  // Перезагружаем приложение, чтобы подхватились данные
  window.location.reload(); // простой способ, можно вызвать fullRender из main.js, но для простоты reload
}

export function handleRegister() {
  clearAuthMessages();
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const password = document.getElementById('reg-password').value;
  const role = document.getElementById('reg-role').value;
  const code = document.getElementById('reg-code').value.trim();

  if (!name || !email || !password) {
    showAuthError('Please fill in all fields.');
    return;
  }

  if (role === 'committee' && code !== COMMITTEE_CODE) {
    showAuthError('Invalid committee authorization code.');
    return;
  }

  const users = getUsers();
  if (users.find(u => u.email === email)) {
    showAuthError('This email is already registered.');
    return;
  }

  const newUser = {
    id: Date.now().toString(),
    name,
    email,
    password,
    role,
    createdAt: new Date().toISOString()
  };
  users.push(newUser);
  saveUsers(users);

  showAuthSuccess('Account created! You can now sign in.');
  setTimeout(() => {
    switchAuthTab('login');
    document.getElementById('login-email').value = email;
  }, 1500);
}

function showAuthError(msg) {
  const errorDiv = document.getElementById('auth-error-msg');
  errorDiv.textContent = msg;
  errorDiv.classList.add('visible');
}

function showAuthSuccess(msg) {
  const successDiv = document.getElementById('auth-success-msg');
  successDiv.textContent = msg;
  successDiv.classList.add('visible');
}

export function updateUserUI(user) {
  if (!user) return;
  document.getElementById('sidebar-user-name').textContent = user.name;
  document.getElementById('sidebar-user-role').textContent = user.role === 'committee' ? 'Admissions Committee' : 'Viewer';
  const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  document.getElementById('sidebar-avatar').textContent = initials;

  // Скрыть кнопки для комитета, если не комитет
  const committeeOnly = document.querySelectorAll('.committee-only');
  if (user.role !== 'committee') {
    committeeOnly.forEach(el => el.style.display = 'none');
  } else {
    committeeOnly.forEach(el => el.style.display = 'inline-flex');
  }
}

export function onRoleChange() {
  const role = document.getElementById('reg-role').value;
  const codeBlock = document.getElementById('committee-code-block');
  const codeField = document.getElementById('code-field');
  if (role === 'committee') {
    codeBlock.classList.add('visible');
    codeField.style.display = 'block';
  } else {
    codeBlock.classList.remove('visible');
    codeField.style.display = 'none';
  }
}
