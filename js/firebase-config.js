import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js';

export const firebaseConfig = Object.freeze({
  apiKey: 'AIzaSyC4xWHLntD3337DqGeIpS8BWXfFMXEiqCU',
  authDomain: 'aegistecnologia-3c880.firebaseapp.com',
  projectId: 'aegistecnologia-3c880',
  storageBucket: 'aegistecnologia-3c880.appspot.com',
  messagingSenderId: '269496190895',
  appId: '1:269496190895:web:0ae5c45739c23fb71bd15a'
});

const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'appId'];
const missingKeys = requiredKeys.filter((key) => !firebaseConfig[key]);

if (missingKeys.length > 0) {
  throw new Error(`Configuração do Firebase incompleta: ${missingKeys.join(', ')}`);
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js';

export const firebaseConfig = Object.freeze({
  apiKey: 'AIzaSyC4xWHLntD3337DqGeIpS8BWXfFMXEiqCU',
  authDomain: 'aegistecnologia-3c880.firebaseapp.com',
  projectId: 'aegistecnologia-3c880',
  storageBucket: 'aegistecnologia-3c880.appspot.com',
  messagingSenderId: '269496190895',
  appId: '1:269496190895:web:0ae5c45739c23fb71bd15a'
});

const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'appId'];
const missingKeys = requiredKeys.filter((key) => !firebaseConfig[key]);

if (missingKeys.length) {
  throw new Error(`Configuração do Firebase incompleta: ${missingKeys.join(', ')}`);
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js';

const firebaseConfig = {
  apiKey: "AIzaSyC4xWHLntD3337DqGeIpS8BWXfFMXEiqCU",
  authDomain: "aegistecnologia-3c880.firebaseapp.com",
  projectId: "aegistecnologia-3c880",
  storageBucket: "aegistecnologia-3c880.appspot.com",
  messagingSenderId: "269496190895",
  appId: "1:269496190895:web:0ae5c45739c23fb71bd15a"
};

export const app = initializeApp(firebaseConfig);
 