import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildFriendRequestId,
  buildPairMeta,
  isValidFriendCodeString,
  normalizeFriendCodeInput,
  sanitizeDmText,
  sanitizeSocialDisplayName,
} from './socialPure';
import type { CharacterId } from './types';

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  email: string;
  friendCode: string;
  characterId: CharacterId;
  equippedSkinId: string;
  bestScore: number;
  highestLevel: number;
}

export interface CloudFriendRequest {
  id: string;
  fromUid: string;
  toUid: string;
  fromName: string;
  fromCode: string;
  fromCharacterId: CharacterId;
  fromSkinId: string;
  toName: string;
  toCode: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export interface PermanentFriend {
  pairId: string;
  friendUid: string;
  name: string;
  friendCode: string;
  characterId: CharacterId;
  skinId: string;
  createdAtMs: number;
}

export interface DmThreadSummary {
  pairId: string;
  lastMessageText: string;
  lastSenderUid: string;
  lastMessageAtMs: number;
}

export interface DmMessageItem {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  kind: 'text' | 'team_invite';
  teamCode: string;
  createdAtMs: number;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCandidateFriendCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `DF-${suffix}`;
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function sanitizeSkinId(raw: string | undefined): string {
  const cleaned = typeof raw === 'string' ? raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : '';
  return cleaned || 'classic-ember';
}

export async function ensureCloudUserProfile(
  user: User,
  localSeed: {
    displayName: string;
    friendCode: string;
    characterId: CharacterId;
    equippedSkinId: string;
    bestScore: number;
    highestLevel: number;
  }
): Promise<CloudUserProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data();
      const profile: CloudUserProfile = {
        uid,
        displayName: sanitizeSocialDisplayName(data.displayName as string, localSeed.displayName),
        email: typeof data.email === 'string' ? data.email : (user.email ?? '').slice(0, 120),
        friendCode:
          typeof data.friendCode === 'string' && isValidFriendCodeString(data.friendCode)
            ? data.friendCode
            : generateCandidateFriendCode(),
        characterId: data.characterId === 'boy' ? 'boy' : 'girl',
        equippedSkinId: sanitizeSkinId(data.equippedSkinId as string),
        bestScore: Math.max(Number(data.bestScore) || 0, localSeed.bestScore),
        highestLevel: Math.max(Number(data.highestLevel) || 1, localSeed.highestLevel),
      };

      // Ensure friendCode index & publicProfile exist cleanly
      const pubRef = doc(db, 'publicProfiles', uid);
      const codeRef = doc(db, 'friendCodes', profile.friendCode);
      const [pubSnap, codeSnap] = await Promise.all([getDoc(pubRef), getDoc(codeRef)]);
      if (!pubSnap.exists() || !codeSnap.exists()) {
        const batch = writeBatch(db);
        if (!pubSnap.exists()) {
          batch.set(pubRef, {
            uid,
            displayName: profile.displayName,
            friendCode: profile.friendCode,
            characterId: profile.characterId,
            equippedSkinId: profile.equippedSkinId,
            bestScore: profile.bestScore,
            highestLevel: profile.highestLevel,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!codeSnap.exists()) {
          batch.set(codeRef, {
            uid,
            displayName: profile.displayName,
            friendCode: profile.friendCode,
            characterId: profile.characterId,
            equippedSkinId: profile.equippedSkinId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      return profile;
    }

    // First-time sign-in: reserve a unique permanent DF-XXXX Friend Code
    const fallbackName = sanitizeSocialDisplayName(
      localSeed.displayName !== 'You' ? localSeed.displayName : user.displayName,
      'Dragon'
    );
    const email = (user.email ?? '').slice(0, 120);
    const skinId = sanitizeSkinId(localSeed.equippedSkinId);
    const charId: CharacterId = localSeed.characterId === 'boy' ? 'boy' : 'girl';

    let chosenCode = isValidFriendCodeString(localSeed.friendCode)
      ? localSeed.friendCode
      : generateCandidateFriendCode();

    for (let attempt = 0; attempt < 8; attempt++) {
      const codeRef = doc(db, 'friendCodes', chosenCode);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        break;
      }
      chosenCode = generateCandidateFriendCode();
    }

    const batch = writeBatch(db);
    batch.set(userRef, {
      uid,
      displayName: fallbackName,
      email,
      friendCode: chosenCode,
      characterId: charId,
      equippedSkinId: skinId,
      bestScore: Math.max(0, Math.floor(localSeed.bestScore)),
      highestLevel: Math.max(1, Math.floor(localSeed.highestLevel)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'publicProfiles', uid), {
      uid,
      displayName: fallbackName,
      friendCode: chosenCode,
      characterId: charId,
      equippedSkinId: skinId,
      bestScore: Math.max(0, Math.floor(localSeed.bestScore)),
      highestLevel: Math.max(1, Math.floor(localSeed.highestLevel)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'friendCodes', chosenCode), {
      uid,
      displayName: fallbackName,
      friendCode: chosenCode,
      characterId: charId,
      equippedSkinId: skinId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid,
      displayName: fallbackName,
      email,
      friendCode: chosenCode,
      characterId: charId,
      equippedSkinId: skinId,
      bestScore: Math.max(0, Math.floor(localSeed.bestScore)),
      highestLevel: Math.max(1, Math.floor(localSeed.highestLevel)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncCloudProfileDetails(
  profile: CloudUserProfile,
  patch: {
    displayName?: string;
    characterId?: CharacterId;
    equippedSkinId?: string;
    bestScore?: number;
    highestLevel?: number;
  }
): Promise<void> {
  const nextName = sanitizeSocialDisplayName(patch.displayName ?? profile.displayName);
  const nextChar: CharacterId = (patch.characterId ?? profile.characterId) === 'boy' ? 'boy' : 'girl';
  const nextSkin = sanitizeSkinId(patch.equippedSkinId ?? profile.equippedSkinId);
  const nextBest = Math.max(0, Math.floor(patch.bestScore ?? profile.bestScore));
  const nextLevel = Math.max(1, Math.floor(patch.highestLevel ?? profile.highestLevel));

  const path = `users/${profile.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', profile.uid), {
      displayName: nextName,
      characterId: nextChar,
      equippedSkinId: nextSkin,
      bestScore: nextBest,
      highestLevel: nextLevel,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', profile.uid), {
      displayName: nextName,
      characterId: nextChar,
      equippedSkinId: nextSkin,
      bestScore: nextBest,
      highestLevel: nextLevel,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'friendCodes', profile.friendCode), {
      displayName: nextName,
      characterId: nextChar,
      equippedSkinId: nextSkin,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendFriendRequestByCode(
  me: CloudUserProfile,
  rawTargetCode: string
): Promise<{ status: 'sent' | 'auto_accepted'; targetName: string } | { error: string }> {
  const targetCode = normalizeFriendCodeInput(rawTargetCode);
  if (!isValidFriendCodeString(targetCode)) {
    return { error: 'Enter a valid Friend Code like DF-4K9P.' };
  }
  if (targetCode === me.friendCode) {
    return { error: 'That is your own Friend Code! Share it with your friend instead.' };
  }

  const codePath = `friendCodes/${targetCode}`;
  let targetData: {
    uid: string;
    displayName: string;
    friendCode: string;
    characterId: CharacterId;
    equippedSkinId: string;
  } | null = null;

  try {
    const codeSnap = await getDoc(doc(db, 'friendCodes', targetCode));
    if (!codeSnap.exists()) {
      return {
        error: `No player found with code "${targetCode}". Make sure your friend has signed in at least once!`,
      };
    }
    const d = codeSnap.data();
    targetData = {
      uid: String(d.uid),
      displayName: sanitizeSocialDisplayName(d.displayName as string),
      friendCode: String(d.friendCode),
      characterId: d.characterId === 'boy' ? 'boy' : 'girl',
      equippedSkinId: sanitizeSkinId(d.equippedSkinId as string),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, codePath);
  }

  if (!targetData || targetData.uid === me.uid) {
    return { error: 'Cannot send a friend request to yourself.' };
  }

  // Check if already permanent friends
  const { pairId } = buildPairMeta(me.uid, targetData.uid);
  try {
    const existingFriendship = await getDoc(doc(db, 'friendships', pairId));
    if (existingFriendship.exists()) {
      return { error: `${targetData.displayName} is already your permanent friend!` };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `friendships/${pairId}`);
  }

  // Check if the other player already sent us a pending request -> auto-accept mutually!
  const reverseReqId = buildFriendRequestId(targetData.uid, me.uid);
  try {
    const reverseSnap = await getDoc(doc(db, 'friendRequests', reverseReqId));
    if (reverseSnap.exists() && reverseSnap.data().status === 'pending') {
      const rd = reverseSnap.data();
      await acceptFriendRequest(me, {
        id: reverseReqId,
        fromUid: String(rd.fromUid),
        toUid: String(rd.toUid),
        fromName: sanitizeSocialDisplayName(rd.fromName as string),
        fromCode: String(rd.fromCode),
        fromCharacterId: rd.fromCharacterId === 'boy' ? 'boy' : 'girl',
        fromSkinId: sanitizeSkinId(rd.fromSkinId as string),
        toName: me.displayName,
        toCode: me.friendCode,
        status: 'pending',
        createdAtMs: timestampToMs(rd.createdAt),
      });
      return { status: 'auto_accepted', targetName: targetData.displayName };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `friendRequests/${reverseReqId}`);
  }

  // Check outgoing request
  const reqId = buildFriendRequestId(me.uid, targetData.uid);
  const reqRef = doc(db, 'friendRequests', reqId);
  try {
    const existingReq = await getDoc(reqRef);
    if (existingReq.exists()) {
      const status = existingReq.data().status;
      if (status === 'pending') {
        return { error: `Friend request already pending for ${targetData.displayName}.` };
      }
      // Clean up old declined/stale request before sending a fresh request
      await deleteDoc(reqRef);
    }

    const batch = writeBatch(db);
    batch.set(reqRef, {
      fromUid: me.uid,
      toUid: targetData.uid,
      fromName: sanitizeSocialDisplayName(me.displayName),
      fromCode: me.friendCode,
      fromCharacterId: me.characterId,
      fromSkinId: sanitizeSkinId(me.equippedSkinId),
      toName: targetData.displayName,
      toCode: targetData.friendCode,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { status: 'sent', targetName: targetData.displayName };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `friendRequests/${reqId}`);
  }
}

export async function acceptFriendRequest(
  me: CloudUserProfile,
  req: CloudFriendRequest
): Promise<void> {
  const { pairId, uidA, uidB, members } = buildPairMeta(req.fromUid, me.uid);
  const isMeA = me.uid === uidA;

  const friendPayload = {
    pairId,
    uidA,
    uidB,
    members,
    nameA: isMeA ? sanitizeSocialDisplayName(me.displayName) : sanitizeSocialDisplayName(req.fromName),
    codeA: isMeA ? me.friendCode : req.fromCode,
    characterA: isMeA ? me.characterId : req.fromCharacterId,
    skinA: isMeA ? sanitizeSkinId(me.equippedSkinId) : sanitizeSkinId(req.fromSkinId),
    nameB: isMeA ? sanitizeSocialDisplayName(req.fromName) : sanitizeSocialDisplayName(me.displayName),
    codeB: isMeA ? req.fromCode : me.friendCode,
    characterB: isMeA ? req.fromCharacterId : me.characterId,
    skinB: isMeA ? sanitizeSkinId(req.fromSkinId) : sanitizeSkinId(me.equippedSkinId),
    requestId: req.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'friendships', pairId), friendPayload);
    batch.update(doc(db, 'friendRequests', req.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `friendships/${pairId}`);
  }
}

export async function declineFriendRequest(requestId: string): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'friendRequests', requestId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelFriendRequest(requestId: string): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removePermanentFriend(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePermanentFriends(
  uid: string,
  onChange: (friends: PermanentFriend[]) => void
): () => void {
  const q = query(
    collection(db, 'friendships'),
    where('members', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PermanentFriend[] = [];
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        const isA = d.uidA === uid;
        items.push({
          pairId: docSnap.id,
          friendUid: String(isA ? d.uidB : d.uidA),
          name: sanitizeSocialDisplayName((isA ? d.nameB : d.nameA) as string),
          friendCode: String(isA ? d.codeB : d.codeA),
          characterId: (isA ? d.characterB : d.characterA) === 'boy' ? 'boy' : 'girl',
          skinId: sanitizeSkinId((isA ? d.skinB : d.skinA) as string),
          createdAtMs: timestampToMs(d.createdAt),
        });
      }
      items.sort((a, b) => a.name.localeCompare(b.name));
      onChange(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'friendships');
    }
  );
}

export function subscribeIncomingFriendRequests(
  uid: string,
  onChange: (requests: CloudFriendRequest[]) => void
): () => void {
  const q = query(collection(db, 'friendRequests'), where('toUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudFriendRequest[] = [];
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        if (d.status !== 'pending') continue;
        items.push({
          id: docSnap.id,
          fromUid: String(d.fromUid),
          toUid: String(d.toUid),
          fromName: sanitizeSocialDisplayName(d.fromName as string),
          fromCode: String(d.fromCode),
          fromCharacterId: d.fromCharacterId === 'boy' ? 'boy' : 'girl',
          fromSkinId: sanitizeSkinId(d.fromSkinId as string),
          toName: sanitizeSocialDisplayName(d.toName as string),
          toCode: String(d.toCode),
          status: 'pending',
          createdAtMs: timestampToMs(d.createdAt),
        });
      }
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'friendRequests');
    }
  );
}

export function subscribeOutgoingFriendRequests(
  uid: string,
  onChange: (requests: CloudFriendRequest[]) => void
): () => void {
  const q = query(collection(db, 'friendRequests'), where('fromUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudFriendRequest[] = [];
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        if (d.status !== 'pending') continue;
        items.push({
          id: docSnap.id,
          fromUid: String(d.fromUid),
          toUid: String(d.toUid),
          fromName: sanitizeSocialDisplayName(d.fromName as string),
          fromCode: String(d.fromCode),
          fromCharacterId: d.fromCharacterId === 'boy' ? 'boy' : 'girl',
          fromSkinId: sanitizeSkinId(d.fromSkinId as string),
          toName: sanitizeSocialDisplayName(d.toName as string),
          toCode: String(d.toCode),
          status: 'pending',
          createdAtMs: timestampToMs(d.createdAt),
        });
      }
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'friendRequests');
    }
  );
}

export function subscribeDmThreads(
  uid: string,
  onChange: (threads: Record<string, DmThreadSummary>) => void
): () => void {
  const q = query(collection(db, 'dms'), where('members', 'array-contains', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, DmThreadSummary> = {};
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        map[docSnap.id] = {
          pairId: docSnap.id,
          lastMessageText: String(d.lastMessageText ?? ''),
          lastSenderUid: String(d.lastSenderUid ?? ''),
          lastMessageAtMs: timestampToMs(d.lastMessageAt),
        };
      }
      onChange(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'dms');
    }
  );
}

export function subscribeDmMessages(
  pairId: string,
  onChange: (messages: DmMessageItem[]) => void
): () => void {
  const path = `dms/${pairId}/messages`;
  const q = query(collection(db, 'dms', pairId, 'messages'), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DmMessageItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          senderUid: String(d.senderUid),
          senderName: sanitizeSocialDisplayName(d.senderName as string),
          text: String(d.text ?? ''),
          kind: d.kind === 'team_invite' ? 'team_invite' : 'text',
          teamCode: typeof d.teamCode === 'string' ? d.teamCode : '',
          createdAtMs: timestampToMs(d.createdAt),
        };
      });
      onChange(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function sendPersonalDm(
  me: CloudUserProfile,
  friendUid: string,
  rawText: string,
  options?: { kind?: 'text' | 'team_invite'; teamCode?: string }
): Promise<void> {
  const text = sanitizeDmText(rawText);
  if (!text) return;

  const kind = options?.kind === 'team_invite' ? 'team_invite' : 'text';
  const teamCode =
    kind === 'team_invite' && options?.teamCode
      ? options.teamCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
      : '';

  const { pairId, uidA, uidB, members } = buildPairMeta(me.uid, friendUid);
  const dmRef = doc(db, 'dms', pairId);
  const msgRef = doc(collection(db, 'dms', pairId, 'messages'));

  try {
    const existingDm = await getDoc(dmRef);
    const batch = writeBatch(db);
    if (!existingDm.exists()) {
      batch.set(dmRef, {
        pairId,
        uidA,
        uidB,
        members,
        lastMessageText: text,
        lastSenderUid: me.uid,
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(dmRef, {
        lastMessageText: text,
        lastSenderUid: me.uid,
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(msgRef, {
      senderUid: me.uid,
      senderName: sanitizeSocialDisplayName(me.displayName),
      text,
      kind,
      teamCode,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `dms/${pairId}/messages`);
  }
}
