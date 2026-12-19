import { Character } from '../types';
import { db } from '../firebase';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';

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
  const docRef = await addDoc(collection(db, 'characters'), {
    ...cleaned,
    createdAt: new Date().toISOString()
  });
  return { id: docRef.id, ...cleaned } as Character;
};

export const updateCharacter = async (id: string, characterData: Partial<Character>) => {
  const cleaned = cleanData(characterData);
  const docRef = doc(db, 'characters', id);
  await updateDoc(docRef, cleaned);
};

export const deleteCharacter = async (id: string) => {
  const docRef = doc(db, 'characters', id);
  await deleteDoc(docRef);
};

export const fetchCharacters = async (): Promise<Character[]> => {
  const querySnapshot = await getDocs(collection(db, 'characters'));
  const characters: Character[] = [];
  querySnapshot.forEach((doc) => {
    characters.push({ id: doc.id, ...doc.data() } as Character);
  });
  return characters;
};

