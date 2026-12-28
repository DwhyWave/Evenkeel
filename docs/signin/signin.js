// Google sign-in for the Android app. Google does not allow sign-in inside a WebView, so the app opens this page
// in the browser. The app passes a one-time key in the URL fragment, which is never sent to a server. The session
// goes back encrypted with that key, in an intent that only the Evenkeel package can receive.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, inMemoryPersistence, setPersistence, signInWithPopup } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';

// A Firebase web config is public by design. Access is controlled by the database rules.
const auth = getAuth(initializeApp({
  apiKey: 'AIzaSyA9pECh7uArtgC3RfNDbYDIiQ09-g6Fh9M',
  authDomain: 'evenkeel-2d50f.firebaseapp.com',
  projectId: 'evenkeel-2d50f',
  appId: '1:592263822044:web:0bfdd81c620f742e509219',
}));

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const key = params.get('k') || '';
const state = params.get('s') || '';
history.replaceState(null, '', location.pathname);

const toBase64Url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function encrypt(value) {
  const cryptoKey = await crypto.subtle.importKey('raw', fromBase64Url(key), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(value));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(state) }, cryptoKey, data));
  return toBase64Url(new Uint8Array([...iv, ...sealed]));
}

const errors = {
  'auth/popup-closed-by-user': 'The Google window was closed. Tap the button to try again.',
  'auth/cancelled-popup-request': 'The Google window was closed. Tap the button to try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page, then try again.',
  'auth/network-request-failed': 'No connection to Google. Check your internet, then try again.',
};

async function signIn() {
  $('google').disabled = true;
  try {
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
    const sealed = await encrypt({ uid: user.uid, token: user.refreshToken, name: user.displayName || '', photo: user.photoURL || '' });
    const link = `intent://signin?s=${encodeURIComponent(state)}&d=${sealed}#Intent;scheme=evenkeel;package=id.bedahpair.app;end`;
    $('title').textContent = 'You are signed in';
    $('message').textContent = 'Return to the app to finish. You can close this tab afterwards.';
    $('google').hidden = true;
    $('open').href = link;
    $('open').hidden = false;
    location.href = link; // browsers that need a tap first leave the button on screen
  } catch (error) {
    $('message').textContent = errors[error.code] || `Sign-in failed (${error.code || error.message}). Try again.`;
    $('google').disabled = false;
  }
}

if (/^[\w-]{43}$/.test(key) && /^[\w-]{16,64}$/.test(state)) {
  await setPersistence(auth, inMemoryPersistence);
  $('google').addEventListener('click', signIn);
  $('google').disabled = false;
} else {
  $('message').textContent = 'Open this page from the Evenkeel app: Community, then Sign in.';
  $('google').hidden = true;
}
