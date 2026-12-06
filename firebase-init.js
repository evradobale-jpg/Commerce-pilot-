import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCoLzltk0bjR8fDsLWOKM5tVffnJ2r89og',
  authDomain: 'commerce-pilot-c8875.firebaseapp.com',
  projectId: 'commerce-pilot-c8875',
  appId: '1:804960337665:web:6474c49a91bad5cb78e500'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
