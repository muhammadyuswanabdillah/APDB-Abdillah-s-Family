import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export type HouseholdRole = 'admin' | 'member';

export interface HouseholdDoc {
  householdId: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  memberUids: string[];
  memberRoles: Record<string, HouseholdRole>;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

const HOUSEHOLD_COLLECTION = 'households';

function generateRandomCode(prefix: string, length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${result}`;
}

export async function fetchMyHouseholds(uid: string): Promise<HouseholdDoc[]> {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, HOUSEHOLD_COLLECTION),
      where('memberUids', 'array-contains', uid),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as HouseholdDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, HOUSEHOLD_COLLECTION);
    return [];
  }
}

export async function createHousehold(uid: string, name: string): Promise<HouseholdDoc> {
  const cleanName = name.trim().slice(0, 80);
  if (!uid || !cleanName) {
    throw new Error('Nama rumah tangga wajib diisi.');
  }

  const householdId = generateRandomCode('HH', 8);
  const inviteCode = householdId;
  const ref = doc(db, HOUSEHOLD_COLLECTION, householdId);

  const payload = {
    householdId,
    name: cleanName,
    ownerId: uid,
    inviteCode,
    memberUids: [uid],
    memberRoles: { [uid]: 'admin' as HouseholdRole },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return {
      householdId,
      name: cleanName,
      ownerId: uid,
      inviteCode,
      memberUids: [uid],
      memberRoles: { [uid]: 'admin' },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${HOUSEHOLD_COLLECTION}/${householdId}`);
    throw err;
  }
}

export async function joinHouseholdByCode(uid: string, rawCode: string): Promise<string> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!uid || code.length < 4 || code.length > 64) {
    throw new Error('Kode undangan household tidak valid.');
  }

  const ref = doc(db, HOUSEHOLD_COLLECTION, code);
  try {
    await updateDoc(ref, {
      memberUids: arrayUnion(uid),
      [`memberRoles.${uid}`]: 'member',
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (err) {
    const errCode = (err as { code?: string })?.code;
    if (errCode === 'not-found') {
      throw new Error(`Household dengan kode ${code} tidak ditemukan.`);
    }
    if (errCode === 'permission-denied') {
      throw new Error('Gagal bergabung: household penuh (maks. 15 akun) atau Anda sudah menjadi anggota.');
    }
    handleFirestoreError(err, OperationType.UPDATE, `${HOUSEHOLD_COLLECTION}/${code}`);
    throw err;
  }
}

export async function leaveHousehold(householdId: string, uid: string): Promise<void> {
  const ref = doc(db, HOUSEHOLD_COLLECTION, householdId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as HouseholdDoc;
    if (data.ownerId === uid) {
      throw new Error('Pemilik household tidak bisa keluar. Hapus household jika ingin menutupnya.');
    }
    if (!data.memberUids.includes(uid)) return;

    const nextRoles: Record<string, HouseholdRole> = { ...(data.memberRoles || {}) };
    delete nextRoles[uid];

    await updateDoc(ref, {
      memberUids: arrayRemove(uid),
      memberRoles: nextRoles,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Pemilik household')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `${HOUSEHOLD_COLLECTION}/${householdId}`);
    throw err;
  }
}

export async function updateHouseholdMemberRole(
  householdId: string,
  targetUid: string,
  nextRole: HouseholdRole,
): Promise<void> {
  const ref = doc(db, HOUSEHOLD_COLLECTION, householdId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Household tidak ditemukan.');
    const data = snap.data() as HouseholdDoc;
    if (!data.memberUids.includes(targetUid)) {
      throw new Error('Pengguna bukan anggota household ini.');
    }
    if (targetUid === data.ownerId) {
      throw new Error('Peran pemilik utama tetap harus admin.');
    }

    const nextRoles: Record<string, HouseholdRole> = {
      ...(data.memberRoles || {}),
      [targetUid]: nextRole,
    };

    await updateDoc(ref, {
      memberRoles: nextRoles,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('tidak ditemukan') || err.message.includes('bukan anggota') || err.message.includes('pemilik utama'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `${HOUSEHOLD_COLLECTION}/${householdId}`);
    throw err;
  }
}

export async function deleteHousehold(householdId: string): Promise<void> {
  const ref = doc(db, HOUSEHOLD_COLLECTION, householdId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${HOUSEHOLD_COLLECTION}/${householdId}`);
    throw err;
  }
}
