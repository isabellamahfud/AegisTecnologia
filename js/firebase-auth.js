import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where
} from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js';
import { app } from './firebase-config.js';

export const auth = getAuth(app);
const db = getFirestore(app);

export const OWNER_UIDS = Object.freeze([
  'nXA3dDI9J3emisozEjxwwEgVvw33',
  'Cu9C6CYcd7SDigdhWlrIdVPqgWG3'
]);

const REDIRECT_DELAY = 900;

function getSiteBasePath() {
  const path = window.location.pathname;
  const pagesIndex = path.indexOf('/pages/');

  if (pagesIndex >= 0) return path.slice(0, pagesIndex) || '/';
  if (path.endsWith('/')) return path.slice(0, -1) || '/';
  return path.slice(0, path.lastIndexOf('/')) || '/';
}

export function getSiteUrl(relativePath) {
  const cleanPath = String(relativePath || '').replace(/^\/+/, '');
  const basePath = getSiteBasePath().replace(/\/$/, '');
  return new URL(`${basePath}/${cleanPath}`, window.location.origin).href;
}

function getErrorMessage(error, fallback) {
  const messages = {
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/invalid-credential': 'E-mail ou senha inválidos.',
    'auth/invalid-email': 'Informe um e-mail válido.',
    'auth/weak-password': 'A senha deve ter pelo menos 6 caracteres.'
  };

  return messages[error?.code] || fallback;
}

async function isDownloadsAuthorized(user) {
  if (!user) return false;

  try {
    const permissionDoc = await getDoc(doc(db, 'permissions', 'downloads'));
    const allowedUids = permissionDoc.exists() ? permissionDoc.data().allowedUids : [];
    return Array.isArray(allowedUids) && allowedUids.includes(user.uid);
  } catch (error) {
    console.error('Erro ao verificar permissão de downloads:', error);
    return false;
  }
}

async function hasPendingRequest(user) {
  try {
    const requestsQuery = query(
      collection(db, 'permission_requests'),
      where('uid', '==', user.uid),
      where('status', '==', 'pending')
    );
    const snapshot = await getDocs(requestsQuery);
    return !snapshot.empty;
  } catch (error) {
    console.error('Erro ao checar solicitações pendentes:', error);
    return false;
  }
}

async function createPermissionRequest(user) {
  try {
    await addDoc(collection(db, 'permission_requests'), {
      uid: user.uid,
      email: user.email || null,
      displayName: user.displayName || null,
      status: 'pending',
      createdAt: serverTimestamp()
    });
    return true;
  } catch (error) {
    console.error('Erro ao criar solicitação de permissão:', error);
    return false;
  }
}

export function getCurrentFirebaseUser() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

export async function requireDownloadAccess() {
  const user = await getCurrentFirebaseUser();

  if (!user) {
    alert('Você precisa fazer login para acessar a área de downloads.');
    window.location.assign(getSiteUrl('pages/login.html'));
    return false;
  }

  if (await isDownloadsAuthorized(user)) return true;

  try {
    if (await hasPendingRequest(user)) {
      alert('Acesso restrito. Você já possui uma solicitação pendente. Aguarde autorização do proprietário.');
    } else if (await createPermissionRequest(user)) {
      alert('Acesso restrito. Uma solicitação de permissão foi enviada ao proprietário. Aguarde autorização.');
    } else {
      alert('Acesso restrito. Não foi possível enviar a solicitação. Tente novamente mais tarde.');
    }
  } catch (error) {
    console.error('Erro ao processar solicitação de permissão:', error);
    alert('Acesso restrito. Erro ao processar solicitação de permissão.');
  }

  window.location.assign(getSiteUrl('index.html'));
  return false;
}

function createMessageElement(form) {
  let messageElement = form.querySelector('#form-message');

  if (!messageElement) {
    messageElement = document.createElement('div');
    messageElement.id = 'form-message';
    messageElement.className = 'message';
    messageElement.setAttribute('aria-live', 'polite');
    form.insertBefore(messageElement, form.firstChild);
  }

  return messageElement;
}

function showMessage(element, message, success = true) {
  element.textContent = message;
  element.className = `message ${success ? 'success' : 'error'}`;
}

function redirectToIndex() {
  window.location.assign(getSiteUrl('index.html'));
}

function setupSignupForm() {
  const form = document.getElementById('signup-form');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = document.getElementById('signup-name')?.value.trim() || '';
    const email = document.getElementById('signup-email')?.value.trim() || '';
    const password = document.getElementById('signup-password')?.value || '';
    const confirmation = document.getElementById('signup-password-confirm')?.value || '';
    const messageElement = createMessageElement(form);

    if (!name || !email || !password || !confirmation) {
      showMessage(messageElement, 'Preencha todos os campos para se cadastrar.', false);
      return;
    }

    if (password !== confirmation) {
      showMessage(messageElement, 'As senhas não conferem.', false);
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
      const credentials = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credentials.user, { displayName: name });
      showMessage(messageElement, 'Cadastro realizado com sucesso. Redirecionando...', true);
      setTimeout(redirectToIndex, REDIRECT_DELAY);
    } catch (error) {
      showMessage(messageElement, getErrorMessage(error, 'Não foi possível concluir o cadastro.'), false);
      if (submitButton) submitButton.disabled = false;
    }
  });
}

function setupLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('login-email')?.value.trim() || '';
    const password = document.getElementById('login-password')?.value || '';
    const messageElement = createMessageElement(form);

    if (!email || !password) {
      showMessage(messageElement, 'Informe e-mail e senha para continuar.', false);
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
      await signInWithEmailAndPassword(auth, email, password);
      showMessage(messageElement, 'Login efetuado. Redirecionando...', true);
      setTimeout(redirectToIndex, REDIRECT_DELAY);
    } catch (error) {
      showMessage(messageElement, getErrorMessage(error, 'Não foi possível efetuar o login.'), false);
      if (submitButton) submitButton.disabled = false;
    }
  });
}

function protectDownloadsLinks() {
  const links = document.querySelectorAll('a[href$="downloads.html"], a[href*="/downloads.html"]');

  links.forEach((link) => {
    link.addEventListener('click', async (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;

      event.preventDefault();
      try {
        if (await requireDownloadAccess()) {
          const href = link.getAttribute('href') || '';
          const target = /^(https?:)?\/\//.test(href) || href.startsWith('/')
            ? new URL(href, window.location.origin).href
            : getSiteUrl(href);
          window.location.assign(target);
        }
      } catch (error) {
        console.error('Erro ao verificar acesso a downloads:', error);
      }
    });
  });
}

function renderAuthBar(user) {
  const authBar = document.getElementById('auth-bar');
  if (!authBar) return;

  authBar.replaceChildren();

  if (!user) {
    const loginLink = document.createElement('a');
    loginLink.href = getSiteUrl('pages/login.html');
    loginLink.className = 'btn-login';
    loginLink.textContent = 'Login';

    const signupLink = document.createElement('a');
    signupLink.href = getSiteUrl('pages/cadastro.html');
    signupLink.className = 'btn-cadastro';
    signupLink.textContent = 'Cadastro';

    authBar.append(loginLink, signupLink);
    return;
  }

  const userLabel = document.createElement('span');
  userLabel.className = 'auth-user';
  userLabel.textContent = user.displayName || user.email || 'Usuário';
  authBar.append(userLabel);

  if (OWNER_UIDS.includes(user.uid)) {
    const adminLink = document.createElement('a');
    adminLink.href = getSiteUrl('pages/admin-requests.html');
    adminLink.className = 'btn-admin';
    adminLink.textContent = 'Admin';
    authBar.append(adminLink);
  }

  const logoutButton = document.createElement('button');
  logoutButton.type = 'button';
  logoutButton.id = 'logout-btn';
  logoutButton.textContent = 'Sair';
  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Erro ao sair:', error);
      logoutButton.disabled = false;
    }
  });
  authBar.append(logoutButton);
}

function initializeAuth() {
  setupSignupForm();
  setupLoginForm();
  protectDownloadsLinks();
  onAuthStateChanged(auth, renderAuthBar);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeAuth, { once: true });
} else {
  initializeAuth();
}
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where
} from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js';
import { app } from './firebase-config.js';

export const auth = getAuth(app);
const db = getFirestore(app);

export const OWNER_UIDS = Object.freeze([
  'nXA3dDI9J3emisozEjxwwEgVvw33',
  'Cu9C6CYcd7SDigdhWlrIdVPqgWG3'
]);

const REDIRECT_DELAY = 900;

function getSiteBasePath() {
  const path = window.location.pathname;
  const pagesIndex = path.indexOf('/pages/');
  if (pagesIndex >= 0) return path.slice(0, pagesIndex) || '/';
  if (path.endsWith('/')) return path.slice(0, -1) || '/';
  return path.slice(0, path.lastIndexOf('/')) || '/';
}

export function getSiteUrl(relativePath) {
  const cleanPath = String(relativePath || '').replace(/^\/+/, '');
  const basePath = getSiteBasePath().replace(/\/$/, '');
  return new URL(`${basePath}/${cleanPath}`, window.location.origin).href;
}

function getErrorMessage(error, fallback) {
  const messages = {
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/invalid-credential': 'E-mail ou senha inválidos.',
    'auth/invalid-email': 'Informe um e-mail válido.',
    'auth/weak-password': 'A senha deve ter pelo menos 6 caracteres.'
  };
  return messages[error?.code] || fallback;
}

async function isDownloadsAuthorized(user) {
  if (!user) return false;
  try {
    const permissionDoc = await getDoc(doc(db, 'permissions', 'downloads'));
    if (!permissionDoc.exists()) return false;
    const data = permissionDoc.data();
    return Array.isArray(data.allowedUids) && data.allowedUids.includes(user.uid);
export function getCurrentFirebaseUser() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}
async function hasPendingRequest(user) {
export async function requireDownloadAccess() {
    const q = query(collection(db, 'permission_requests'), where('uid', '==', user.uid), where('status', '==', 'pending'));
    const snap = await getDocs(q);
    return !snap.empty;
    window.location.assign(getSiteUrl('pages/login.html'));
    console.error('Erro ao checar solicitações pendentes:', err);
    return false;
  }
}

async function createPermissionRequest(user) {
  try {
    const req = {
      uid: user.uid,
      email: user.email || null,
      displayName: user.displayName || null,
      status: 'pending',
      createdAt: serverTimestamp()
    };
    await addDoc(collection(db, 'permission_requests'), req);
    return true;
  } catch (err) {
    console.error('Erro ao criar solicitação de permissão:', err);
    return false;
  }
}

    window.location.assign(getSiteUrl('index.html'));
  const path = window.location.pathname;
  // Remove anything after /pages/ or anything after the last .html file
  let base = path.replace(/\/pages\/.*$/, '').replace(/\/[^/]*\.html.*$/, '');
  return base === '' ? '/' : base;
}

function getSiteUrl(relativePath) {
  const base = getSiteBasePath().replace(/\/$/, '');
  // Ensure relativePath doesn't start with /
  const cleanPath = relativePath.replace(/^\//, '');
  return window.location.origin + base + '/' + cleanPath;
}

async function getCurrentFirebaseUser() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}
  el.className = `message ${success ? 'success' : 'error'}`;
export async function requireDownloadAccess() {
  const user = await getCurrentFirebaseUser();
  if (!user) {
  window.location.assign(getSiteUrl('index.html'));
    window.location.href = getSiteUrl('pages/login.html');
    return false;
  }

  const granted = await isDownloadsAuthorized(user);
  if (!granted) {
    // If not authorized, create a permission request in Firestore (if none pending)
    try {
      const pending = await hasPendingRequest(user);
      if (!pending) {
        const created = await createPermissionRequest(user);
        if (created) {
          alert('Acesso restrito. Uma solicitação de permissão foi enviada ao proprietário. Aguarde autorização.');
        } else {
          alert('Acesso restrito. Não foi possível enviar a solicitação. Tente novamente mais tarde.');
        }
      } else {
        alert('Acesso restrito. Você já possui uma solicitação pendente. Aguarde autorização do proprietário.');
      }
    } catch (err) {
      console.error('Erro ao criar/verificar solicitação de permissão:', err);
      alert('Acesso restrito. Erro ao processar solicitação de permissão.');
    }
    window.location.href = getSiteUrl('index.html');
    return false;
  }
      setTimeout(redirectToIndex, REDIRECT_DELAY);
  return true;
      showMessage(msgEl, getErrorMessage(err, 'Não foi possível concluir o cadastro.'), false);
      if (submitButton) submitButton.disabled = false;

function createMessageElement(form) {
  let msgEl = form.querySelector('#form-message');
  if (!msgEl) {
    msgEl = document.createElement('div');
    msgEl.className = 'message';
    msgEl.id = 'form-message';
    msgEl.setAttribute('aria-live', 'polite');
    form.insertBefore(msgEl, form.firstChild);
  }
  return msgEl;
}

function showMessage(el, msg, success = true) {
  if (!el) return;
  el.textContent = msg;
  el.style.color = success ? 'green' : 'red';
}

function redirectToIndex() {
  window.location.href = getSiteUrl('index.html');
}

      setTimeout(redirectToIndex, REDIRECT_DELAY);
const signupForm = document.getElementById('signup-form');
      showMessage(msgEl, getErrorMessage(err, 'Não foi possível efetuar o login.'), false);
      if (submitButton) submitButton.disabled = false;
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-password-confirm').value;
    const msgEl = createMessageElement(signupForm);

    if (password !== confirm) {
      showMessage(msgEl, 'As senhas não conferem.', false);
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      if (name) {
        await updateProfile(userCredential.user, { displayName: name });
      }
      showMessage(msgEl, 'Cadastro realizado com sucesso. Redirecionando...', true);
      setTimeout(() => { redirectToIndex(); }, 1200);
    } catch (err) {
      showMessage(msgEl, err.message || 'Erro no cadastro', false);
          const target = /^(https?:)?\/\//.test(href) || href.startsWith('/')
            ? new URL(href, window.location.origin).href
            : getSiteUrl(href);
          window.location.assign(target);
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const msgEl = createMessageElement(loginForm);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      showMessage(msgEl, 'Login efetuado. Redirecionando...', true);
      setTimeout(() => { redirectToIndex(); }, 800);
    } catch (err) {
      showMessage(msgEl, err.message || 'Erro no login', false);
    }
  });
}

// Auth state observer to update header
const authBar = document.getElementById('auth-bar');
let currentUser = null;

function protectDownloadsLink() {
  const selector = 'a[href$="downloads.html"], a[href*="/downloads.html"]';
  const links = Array.from(document.querySelectorAll(selector));
  if (!links.length) return;

  links.forEach((link) => {
    link.addEventListener('click', async (e) => {
      // allow opening in new tab/window
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      try {
        const allowed = await requireDownloadAccess();
        if (allowed) {
          const href = link.getAttribute('href') || '';
          if (/^(https?:)?\/\//.test(href) || href.startsWith('/')) {
            const target = href.startsWith('http') ? href : window.location.origin + href;
            window.location.href = target;
          } else {
            window.location.href = getSiteUrl(href);
          }
        }
      } catch (err) {
        console.error('Erro ao verificar acesso a downloads:', err);
      }
    });
  });
}

protectDownloadsLink();

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (!authBar) return;
  if (user) {
    authBar.innerHTML = `
      <span class="auth-user">${user.displayName || user.email}</span>
      ${OWNER_UIDS.includes(user.uid) ? '<a href="pages/admin-requests.html" class="btn-admin">Admin</a>' : ''}
      <button id="logout-btn">Sair</button>
    `;
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => signOut(auth));
  } else {
    authBar.innerHTML = `
      <a href="pages/login.html" class="btn-login">Login</a>
      <a href="pages/cadastro.html" class="btn-cadastro">Cadastro</a>
    `;
  }
});
