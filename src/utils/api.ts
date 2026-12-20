import { Character, CharacterComment } from '../types';
import { auth, db } from '../firebase';
import {
  collection,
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
} from 'firebase/firestore';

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
  try {
    const docRef = await addDoc(collection(db, 'characters'), {
      ...cleaned,
      createdAt: new Date().toISOString(),
    });
    return { id: docRef.id, ...cleaned } as Character;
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
      limit(50)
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
    isOwnerAuthor?: boolean;
    content: string;
  }
): Promise<CharacterComment> => {
  const path = `characters/${characterId}/comments`;
  const trimmedContent = payload.content.trim().slice(0, 1000);
  const trimmedName = (payload.authorName || 'Khách').trim().slice(0, 80) || 'Khách';
  const newCommentData = {
    characterId,
    authorId: payload.authorId,
    authorName: trimmedName,
    isOwnerAuthor: !!payload.isOwnerAuthor,
    content: trimmedContent,
    likes: 0,
    likedBy: [] as string[],
    createdAt: new Date().toISOString(),
  };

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
    };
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
