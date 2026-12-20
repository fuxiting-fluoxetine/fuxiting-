import { AppNotification, Character, CharacterComment } from '../types';
import { auth, db } from '../firebase';
import {
  collection,
  getDoc,
  getDocs,
  getDocFromServer,
  addDoc,
  updateDoc,
  setDoc,
  doc,
  deleteDoc,
  query,
  orderBy,
  limit,
  increment,
  onSnapshot,
} from 'firebase/firestore';
import { AVATAR_MAX_LENGTH } from './avatar';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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
  path: string | null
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

const cleanData = (data: any) => {
  const cleaned = { ...data };
  Object.keys(cleaned).forEach((key) => {
    if (cleaned[key] === undefined) {
      delete cleaned[key];
    }
  });
  return cleaned;
};

export const saveCharacter = async (character: Omit<Character, 'id' | 'createdAt'>) => {
  const cleaned = cleanData(character);
  const createdAt = new Date().toISOString();
  try {
    const docRef = await addDoc(collection(db, 'characters'), {
      ...cleaned,
      createdAt,
    });
    return { id: docRef.id, createdAt, ...cleaned } as Character;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'characters');
  }
};

export const updateCharacter = async (id: string, characterData: Partial<Character>) => {
  const cleaned = cleanData(characterData);
  const path = `characters/${id}`;
  try {
    const docRef = doc(db, 'characters', id);
    await updateDoc(docRef, cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteCharacter = async (id: string) => {
  const path = `characters/${id}`;
  try {
    const docRef = doc(db, 'characters', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const fetchCharacters = async (): Promise<Character[]> => {
  try {
    const querySnapshot = await getDocs(collection(db, 'characters'));
    const characters: Character[] = [];
    querySnapshot.forEach((docSnap) => {
      characters.push({ id: docSnap.id, ...docSnap.data() } as Character);
    });
    return characters;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'characters');
  }
};

export const fetchComments = async (characterId: string): Promise<CharacterComment[]> => {
  const path = `characters/${characterId}/comments`;
  try {
    const q = query(
      collection(db, 'characters', characterId, 'comments'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const comments: CharacterComment[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as Omit<CharacterComment, 'id'>;
      comments.push({
        id: docSnap.id,
        ...data,
        likedBy: Array.isArray(data.likedBy) ? data.likedBy : [],
        likes: typeof data.likes === 'number' ? data.likes : 0,
      });
    });
    return comments;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const addComment = async (
  characterId: string,
  payload: {
    authorId: string;
    authorName: string;
    authorAvatar?: string;
    isOwnerAuthor?: boolean;
    content: string;
    parentId?: string;
    replyToCommentId?: string;
    replyToAuthorId?: string;
    replyToAuthorName?: string;
  }
): Promise<CharacterComment> => {
  const path = `characters/${characterId}/comments`;
  const trimmedContent = payload.content.trim().slice(0, 1000);
  const trimmedName = (payload.authorName || 'Khách').trim().slice(0, 80) || 'Khách';
  const safeAvatar =
    payload.authorAvatar && payload.authorAvatar.length <= AVATAR_MAX_LENGTH
      ? payload.authorAvatar
      : undefined;
  const newCommentData = cleanData({
    characterId,
    authorId: payload.authorId,
    authorName: trimmedName,
    authorAvatar: safeAvatar,
    isOwnerAuthor: !!payload.isOwnerAuthor,
    content: trimmedContent,
    parentId: payload.parentId || undefined,
    replyToCommentId: payload.replyToCommentId || undefined,
    replyToAuthorId: payload.replyToAuthorId || undefined,
    replyToAuthorName: payload.replyToAuthorName
      ? payload.replyToAuthorName.trim().slice(0, 80)
      : undefined,
    likes: 0,
    likedBy: [] as string[],
    createdAt: new Date().toISOString(),
  });

  try {
    const docRef = await addDoc(collection(db, 'characters', characterId, 'comments'), newCommentData);
    await setDoc(
      doc(db, 'characters', characterId),
      { commentsCount: increment(1) },
      { merge: true }
    );
    return {
      id: docRef.id,
      ...newCommentData,
    } as CharacterComment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const updateCommentContent = async (
  characterId: string,
  commentId: string,
  content: string
): Promise<string> => {
  const path = `characters/${characterId}/comments/${commentId}`;
  const trimmedContent = content.trim().slice(0, 1000);
  const updatedAt = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'characters', characterId, 'comments', commentId), {
      content: trimmedContent,
      updatedAt,
    });
    return updatedAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const toggleCommentLike = async (
  characterId: string,
  comment: CharacterComment,
  viewerId: string
): Promise<{ likes: number; likedBy: string[] }> => {
  const path = `characters/${characterId}/comments/${comment.id}`;
  const currentLikedBy = Array.isArray(comment.likedBy) ? comment.likedBy : [];
  const alreadyLiked = currentLikedBy.includes(viewerId);
  const nextLikedBy = alreadyLiked
    ? currentLikedBy.filter((id) => id !== viewerId)
    : [...currentLikedBy.slice(0, 499), viewerId];
  const nextLikes = Math.max(0, alreadyLiked ? (comment.likes || 0) - 1 : (comment.likes || 0) + 1);

  try {
    await updateDoc(doc(db, 'characters', characterId, 'comments', comment.id), {
      likes: nextLikes,
      likedBy: nextLikedBy,
    });
    return { likes: nextLikes, likedBy: nextLikedBy };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteComment = async (characterId: string, commentId: string): Promise<void> => {
  const path = `characters/${characterId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'characters', characterId, 'comments', commentId));
    await setDoc(
      doc(db, 'characters', characterId),
      { commentsCount: increment(-1) },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

// --- Notifications ---

const isValidFirestoreId = (val?: string | null) =>
  typeof val === 'string' && val.length >= 1 && val.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(val);

export interface PublicProfileData {
  uid: string;
  displayName: string;
  avatarUrl: string;
  updatedAt: string;
}

export const fetchPublicProfile = async (profileId: string): Promise<PublicProfileData | null> => {
  if (!isValidFirestoreId(profileId)) return null;
  const path = `profiles/${profileId}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', profileId));
    return snap.exists() ? (snap.data() as PublicProfileData) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
};

export const savePublicProfile = async (payload: {
  uid: string;
  displayName: string;
  avatarUrl: string;
}): Promise<PublicProfileData> => {
  if (!isValidFirestoreId(payload.uid)) {
    throw new Error('INVALID_PROFILE_ID');
  }
  const path = `profiles/${payload.uid}`;
  const profile: PublicProfileData = {
    uid: payload.uid,
    displayName: payload.displayName.trim().slice(0, 80) || 'Phục Hi Đinh – Fluoxetine',
    avatarUrl: payload.avatarUrl.slice(0, AVATAR_MAX_LENGTH),
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'profiles', payload.uid), profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

export const createGlobalUploadNotification = async (payload: {
  actorId: string;
  actorAvatar?: string;
  characterId: string;
  characterName: string;
}): Promise<void> => {
  if (!isValidFirestoreId(payload.actorId) || !isValidFirestoreId(payload.characterId)) return;
  const charName = payload.characterName.trim().slice(0, 100) || 'Nhân vật mới';
  const safeAvatar =
    payload.actorAvatar && payload.actorAvatar.length <= AVATAR_MAX_LENGTH
      ? payload.actorAvatar
      : undefined;
  const path = 'notifications_global';
  try {
    await addDoc(
      collection(db, path),
      cleanData({
        type: 'new_character',
        actorId: payload.actorId,
        actorName: 'Phục Hi Đinh',
        actorAvatar: safeAvatar,
        message: `Phục Hi Đinh đã đăng tải ${charName}`.slice(0, 300),
        characterId: payload.characterId,
        characterName: charName,
        createdAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const createGlobalLinkUpdateNotification = async (payload: {
  actorId: string;
  actorAvatar?: string;
  characterId: string;
  characterName: string;
}): Promise<void> => {
  if (!isValidFirestoreId(payload.actorId) || !isValidFirestoreId(payload.characterId)) return;
  const charName = payload.characterName.trim().slice(0, 100) || 'Nhân vật';
  const safeAvatar =
    payload.actorAvatar && payload.actorAvatar.length <= AVATAR_MAX_LENGTH
      ? payload.actorAvatar
      : undefined;
  const path = 'notifications_global';
  try {
    await addDoc(
      collection(db, path),
      cleanData({
        type: 'character_link_update',
        actorId: payload.actorId,
        actorName: 'Phục Hi Đinh',
        actorAvatar: safeAvatar,
        message: 'Phục Hi Đinh đã cập nhật link nhân vật',
        characterId: payload.characterId,
        characterName: charName,
        createdAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const createOwnerNotification = async (payload: {
  type: 'character_visit' | 'character_nomination' | 'comment_like' | 'comment_reply';
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  characterId: string;
  characterName: string;
  commentId?: string;
  replyContent?: string;
}): Promise<void> => {
  if (!isValidFirestoreId(payload.actorId) || !isValidFirestoreId(payload.characterId)) {
    return;
  }
  if (payload.commentId && !isValidFirestoreId(payload.commentId)) {
    return;
  }

  const actorName = payload.actorName.trim().slice(0, 80) || 'Thành viên';
  const charName = payload.characterName.trim().slice(0, 100) || 'Nhân vật';
  const trimmedReply = payload.replyContent ? payload.replyContent.trim().slice(0, 300) : undefined;
  const safeAvatar =
    payload.actorAvatar && payload.actorAvatar.length <= AVATAR_MAX_LENGTH
      ? payload.actorAvatar
      : undefined;

  let message = '';
  if (payload.type === 'character_visit') {
    message = `${actorName} đã truy cập vào ${charName}`;
  } else if (payload.type === 'character_nomination') {
    message = `${actorName} đã đề cử ${charName}`;
  } else if (payload.type === 'comment_like') {
    message = `${actorName} đã thích bình luận của bạn`;
  } else {
    message = `${actorName} phản hồi: ${trimmedReply || ''}`.trim();
  }

  const path = 'owner_notifications';
  try {
    await addDoc(
      collection(db, path),
      cleanData({
        type: payload.type,
        actorId: payload.actorId,
        actorName,
        actorAvatar: safeAvatar,
        message: message.slice(0, 500),
        characterId: payload.characterId,
        characterName: charName,
        commentId: payload.commentId || undefined,
        replyContent: trimmedReply,
        read: false,
        createdAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const createUserCommentNotification = async (payload: {
  type: 'comment_like' | 'comment_reply';
  recipientId: string;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  isOwnerActor: boolean;
  characterId: string;
  characterName: string;
  commentId: string;
  replyContent?: string;
}): Promise<void> => {
  if (
    !isValidFirestoreId(payload.recipientId) ||
    !isValidFirestoreId(payload.actorId) ||
    !isValidFirestoreId(payload.characterId) ||
    !isValidFirestoreId(payload.commentId) ||
    payload.recipientId === payload.actorId
  ) {
    return;
  }

  const resolvedActorName = payload.isOwnerActor
    ? 'Phục Hi Đinh'
    : payload.actorName.trim().slice(0, 80) || 'Thành viên';
  const charName = payload.characterName.trim().slice(0, 100) || 'Nhân vật';
  const trimmedReply = payload.replyContent ? payload.replyContent.trim().slice(0, 300) : undefined;
  const safeAvatar =
    payload.actorAvatar && payload.actorAvatar.length <= AVATAR_MAX_LENGTH
      ? payload.actorAvatar
      : undefined;

  let message = '';
  if (payload.type === 'comment_like') {
    message = `${resolvedActorName} đã thích bình luận của bạn`;
  } else {
    message = payload.isOwnerActor
      ? `Phục Hi Đinh đã trả lời: ${trimmedReply || ''}`.trim()
      : `${resolvedActorName} phản hồi: ${trimmedReply || ''}`.trim();
  }

  const path = `user_notifications/${payload.recipientId}/items`;
  try {
    await addDoc(
      collection(db, 'user_notifications', payload.recipientId, 'items'),
      cleanData({
        type: payload.type,
        recipientId: payload.recipientId,
        actorId: payload.actorId,
        actorName: resolvedActorName,
        actorAvatar: safeAvatar,
        isOwnerActor: payload.isOwnerActor,
        message: message.slice(0, 500),
        characterId: payload.characterId,
        characterName: charName,
        commentId: payload.commentId,
        replyContent: trimmedReply,
        read: false,
        createdAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const markUserNotificationRead = async (
  recipientId: string,
  notificationId: string
): Promise<void> => {
  if (!isValidFirestoreId(recipientId) || !isValidFirestoreId(notificationId)) return;
  const path = `user_notifications/${recipientId}/items/${notificationId}`;
  try {
    await updateDoc(doc(db, 'user_notifications', recipientId, 'items', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const markOwnerNotificationRead = async (notificationId: string): Promise<void> => {
  if (!isValidFirestoreId(notificationId)) return;
  const path = `owner_notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'owner_notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

const READ_GLOBAL_STORAGE_PREFIX = 'pinkbear_read_global_notifs_';

export function getReadGlobalNotifIds(uid: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${READ_GLOBAL_STORAGE_PREFIX}${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

export function saveReadGlobalNotifIds(uid: string, ids: string[]): void {
  try {
    localStorage.setItem(`${READ_GLOBAL_STORAGE_PREFIX}${uid}`, JSON.stringify(ids.slice(-100)));
  } catch {
    // ignore
  }
}

export function subscribeToNotifications(
  uid: string,
  isOwner: boolean,
  onUpdate: (notifications: AppNotification[]) => void
): () => void {
  if (!isValidFirestoreId(uid)) {
    onUpdate([]);
    return () => {};
  }

  let globalNotifs: AppNotification[] = [];
  let userNotifs: AppNotification[] = [];
  let ownerNotifs: AppNotification[] = [];

  const emitMerged = () => {
    if (isOwner) {
      // Owner feed: visits, nominations, and comment interactions (dedupe personal comment notifs if already in owner_notifications)
      const ownerKeys = new Set(
        ownerNotifs
          .filter((n) => n.commentId)
          .map((n) => `${n.type}_${n.commentId}_${n.actorId}`)
      );
      const uniquePersonal = userNotifs.filter(
        (n) => !n.commentId || !ownerKeys.has(`${n.type}_${n.commentId}_${n.actorId}`)
      );
      const combined = [...ownerNotifs, ...uniquePersonal].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onUpdate(combined.slice(0, 40));
      return;
    }

    const readGlobals = getReadGlobalNotifIds(uid);
    const mergedGlobal = globalNotifs.map((item) => ({
      ...item,
      read: readGlobals.has(item.id),
    }));
    const combined = [...userNotifs, ...mergedGlobal].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onUpdate(combined.slice(0, 40));
  };

  let unsubGlobal: (() => void) | null = null;
  let unsubOwner: (() => void) | null = null;

  if (isOwner) {
    const ownerQ = query(
      collection(db, 'owner_notifications'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    unsubOwner = onSnapshot(
      ownerQ,
      (snapshot) => {
        ownerNotifs = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as any;
          return {
            id: docSnap.id,
            source: 'owner',
            type: d.type,
            actorId: d.actorId,
            actorName: d.actorName,
            actorAvatar: d.actorAvatar,
            message: d.message,
            characterId: d.characterId,
            characterName: d.characterName,
            commentId: d.commentId,
            replyContent: d.replyContent,
            read: !!d.read,
            createdAt: d.createdAt,
          } as AppNotification;
        });
        emitMerged();
      },
      (err) => {
        console.error('Owner notifications listener error:', err);
      }
    );
  } else {
    const globalQ = query(
      collection(db, 'notifications_global'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    unsubGlobal = onSnapshot(
      globalQ,
      (snapshot) => {
        globalNotifs = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as any;
          return {
            id: docSnap.id,
            source: 'global',
            type: d.type || 'new_character',
            actorId: d.actorId,
            actorName: d.actorName || 'Phục Hi Đinh',
            actorAvatar: d.actorAvatar,
            isOwnerActor: true,
            message: d.message,
            characterId: d.characterId,
            characterName: d.characterName,
            read: false,
            createdAt: d.createdAt,
          } as AppNotification;
        });
        emitMerged();
      },
      (err) => {
        console.error('Global notifications listener error:', err);
      }
    );
  }

  const userPath = `user_notifications/${uid}/items`;
  const userQ = query(
    collection(db, 'user_notifications', uid, 'items'),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  const unsubUser = onSnapshot(
    userQ,
    (snapshot) => {
      userNotifs = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as any;
        return {
          id: docSnap.id,
          source: 'user',
          type: d.type,
          actorId: d.actorId,
          actorName: d.actorName,
          actorAvatar: d.actorAvatar,
          isOwnerActor: !!d.isOwnerActor,
          message: d.message,
          characterId: d.characterId,
          characterName: d.characterName,
          commentId: d.commentId,
          replyContent: d.replyContent,
          read: !!d.read,
          createdAt: d.createdAt,
        } as AppNotification;
      });
      emitMerged();
    },
    (err) => {
      console.error(`User notifications listener error (${userPath}):`, err);
    }
  );

  return () => {
    unsubGlobal?.();
    unsubOwner?.();
    unsubUser();
  };
}
