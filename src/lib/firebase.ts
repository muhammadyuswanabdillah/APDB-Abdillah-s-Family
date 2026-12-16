import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-apdbabdillahsfam-bdc0f2f4-d7dd-4001-8814-5e0929eb3390';

export const db = (() => {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const sheetsGoogleProvider = new GoogleAuthProvider();
sheetsGoogleProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
sheetsGoogleProvider.setCustomParameters({ prompt: 'consent select_account' });

export const driveGoogleProvider = new GoogleAuthProvider();
driveGoogleProvider.addScope('https://www.googleapis.com/auth/drive.file');
driveGoogleProvider.setCustomParameters({ prompt: 'consent select_account' });

// Strictly in-memory OAuth access token caches (never persisted to localStorage/sessionStorage)
let cachedSheetsAccessToken: string | null = null;
let cachedDriveAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedSheetsAccessToken = null;
    cachedDriveAccessToken = null;
  }
});

export function getCachedSheetsAccessToken(): string | null {
  return cachedSheetsAccessToken;
}

export function clearCachedSheetsAccessToken(): void {
  cachedSheetsAccessToken = null;
}

export function getCachedDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearCachedDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

let isAuthPopupInFlight = false;

export function getFirebaseAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

export function isAuthPopupCancelledError(error: unknown): boolean {
  const code = getFirebaseAuthErrorCode(error);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

async function runSingleFlightPopup<T>(
  task: () => Promise<T>,
  cancelledResult: T,
): Promise<T> {
  if (isAuthPopupInFlight) {
    return cancelledResult;
  }

  isAuthPopupInFlight = true;
  try {
    return await task();
  } catch (error) {
    if (isAuthPopupCancelledError(error)) {
      return cancelledResult;
    }
    throw error;
  } finally {
    isAuthPopupInFlight = false;
  }
}

export interface OAuthPopupResult {
  user: User | null;
  accessToken: string | null;
  cancelled?: boolean;
}

export async function signInWithGoogle(): Promise<User | null> {
  return runSingleFlightPopup<User | null>(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  }, null);
}

export async function signInWithGoogleSheets(): Promise<OAuthPopupResult> {
  return runSingleFlightPopup<OAuthPopupResult>(
    async () => {
      const result = await signInWithPopup(auth, sheetsGoogleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedSheetsAccessToken = credential.accessToken;
      }
      return {
        user: result.user,
        accessToken: cachedSheetsAccessToken,
      };
    },
    {
      user: auth.currentUser,
      accessToken: null,
      cancelled: true,
    },
  );
}

export async function signInWithGoogleDrive(): Promise<OAuthPopupResult> {
  return runSingleFlightPopup<OAuthPopupResult>(
    async () => {
      const result = await signInWithPopup(auth, driveGoogleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedDriveAccessToken = credential.accessToken;
      }
      return {
        user: result.user,
        accessToken: cachedDriveAccessToken,
      };
    },
    {
      user: auth.currentUser,
      accessToken: null,
      cancelled: true,
    },
  );
}

export async function signOutFamilyAccount(): Promise<void> {
  cachedSheetsAccessToken = null;
  cachedDriveAccessToken = null;
  await signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
