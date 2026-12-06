import { auth, db } from './firebase-init.js';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { doc, collection, writeBatch, getDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const ERR = {
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
  'auth/invalid-email': 'Adresse e-mail invalide.',
  'auth/email-already-in-use': 'Cet e-mail a déjà un compte. Connectez-vous.',
  'auth/weak-password': 'Mot de passe trop court (6 caractères minimum).',
  'auth/too-many-requests': 'Trop de tentatives. Réessayez dans quelques minutes.',
  'auth/network-request-failed': 'Pas de connexion Internet.'
};
export const errMsg = e => ERR[e.code] || 'Une erreur est survenue. Réessayez.';

export async function register({ name, shop, email, password }) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  const shopRef = doc(collection(db, 'shops'));
  const b = writeBatch(db);
  b.set(shopRef, { name: shop, ownerUid: user.uid, plan: 'decouverte', status: 'actif', createdAt: serverTimestamp() });
  b.set(doc(db, 'users', user.uid), { name, email, role: 'owner', shopId: shopRef.id, createdAt: serverTimestamp() });
  await b.commit();
  return user;
}
export const login = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
export const logout = () => signOut(auth).then(() => (location.href = 'index.html'));
export const resetPassword = email => sendPasswordResetEmail(auth, email);

const isAdmin = async u => (await getDoc(doc(db, 'admins', u.uid))).exists();

export async function destination(user) {
  return (await isAdmin(user)) ? 'admin.html' : 'app.html';
}

export function guard(role) {
  return new Promise(resolve => onAuthStateChanged(auth, async user => {
    if (!user) return (location.href = 'index.html');
    const adm = await isAdmin(user);
    if (role === 'admin' && !adm) return (location.href = 'index.html');
    if (role === 'app' && adm) return (location.href = 'admin.html');
    const snap = role === 'app' ? await getDoc(doc(db, 'users', user.uid)) : null;
    resolve({ user, profile: snap?.data() || null });
  }));
    }
