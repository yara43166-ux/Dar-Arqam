import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const firestoreDatabaseId = (
  firebaseConfig as { firestoreDatabaseId?: string }
).firestoreDatabaseId;

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = firestoreDatabaseId
  ? getFirestore(app, firestoreDatabaseId)
  : getFirestore(app);
export const auth: Auth = getAuth(app);

let secondaryApp: FirebaseApp | null = null;

function ensureSecondaryApp(): FirebaseApp {
  if (!secondaryApp) {
    const existingSecondary = getApps().find((a) => a.name === 'SecondaryStaffCreator');
    secondaryApp = existingSecondary ?? initializeApp(firebaseConfig, 'SecondaryStaffCreator');
  }
  return secondaryApp;
}

export function getSecondaryAuth(): Auth {
  return getAuth(ensureSecondaryApp());
}

export function getSecondaryContext(): {
  secondaryAuth: Auth;
  secondaryDb: Firestore;
} {
  const secApp = ensureSecondaryApp();
  return {
    secondaryAuth: getAuth(secApp),
    secondaryDb: firestoreDatabaseId
      ? getFirestore(secApp, firestoreDatabaseId)
      : getFirestore(secApp),
  };
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
