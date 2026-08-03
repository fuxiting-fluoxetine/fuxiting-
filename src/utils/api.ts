import { Character } from '../types';
import { db } from '../firebase';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';

export const saveCharacter = async (character: Omit<Character, 'id' | 'createdAt'>) => {
  const docRef = await addDoc(collection(db, 'characters'), {
    ...character,
    createdAt: new Date().toISOString()
  });
  return { id: docRef.id, ...character };
};

export const fetchCharacters = async (): Promise<Character[]> => {
  const querySnapshot = await getDocs(collection(db, 'characters'));
  const characters: Character[] = [];
  querySnapshot.forEach((doc) => {
    characters.push({ id: doc.id, ...doc.data() } as Character);
  });
  return characters;
};

