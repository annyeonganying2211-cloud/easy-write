import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
}

export interface GoogleSignInResult {
  user: User;
}

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  const provider = createGoogleProvider();
  const result = await signInWithPopup(auth, provider);
  return { user: result.user };
}

export async function signOutUser(): Promise<void> {
  return firebaseSignOut(auth);
}
