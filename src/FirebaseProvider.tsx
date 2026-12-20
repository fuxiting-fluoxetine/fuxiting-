import React, { createContext, useContext, useEffect, useState } from 'react';
import { safeGetItem, safeSetItem, safeRemoveItem } from './utils/storage';

// We'll create a fake User interface to match what the app expects
export interface FakeUser {
  uid: string;
  displayName: string | null;
  email: string | null;
}

interface StoredAccount {
  uid: string;
  displayName: string;
  passwordHash: string;
}

interface FirebaseContextType {
  user: FakeUser | null;
  loading: boolean;
  registerWithNickname: (nickname: string, password: string) => Promise<void>;
  loginWithNickname: (nickname: string, password: string) => Promise<FakeUser>;
  logOut: () => Promise<void>;
}

const ACCOUNTS_STORAGE_KEY = 'pinkbear_accounts';
const CURRENT_USER_STORAGE_KEY = 'pinkbear_user';

function buildNicknameUid(nickname: string): string {
  const normalized = nickname
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return `user_${normalized || 'member'}`;
}

async function hashPassword(password: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256:${hex}`;
  }

  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `fb:${hash}`;
}

function loadStoredAccounts(): Record<string, StoredAccount> {
  const raw = safeGetItem(ACCOUNTS_STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const FirebaseContext = createContext<FirebaseContextType>({} as FirebaseContextType);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FakeUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = safeGetItem(CURRENT_USER_STORAGE_KEY);
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error(e);
      }
    }
    setLoading(false);
  }, []);

  const registerWithNickname = async (nickname: string, password: string) => {
    const uid = buildNicknameUid(nickname);
    const accounts = loadStoredAccounts();
    if (accounts[uid]) {
      throw new Error('ACCOUNT_EXISTS');
    }

    const passwordHash = await hashPassword(password);
    accounts[uid] = {
      uid,
      displayName: nickname,
      passwordHash,
    };
    safeSetItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));

    const newUser: FakeUser = {
      uid,
      displayName: nickname,
      email: null,
    };
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(newUser));
    setUser(newUser);
  };

  const loginWithNickname = async (nickname: string, password: string): Promise<FakeUser> => {
    const trimmed = nickname.trim();
    const uid = buildNicknameUid(trimmed);
    const accounts = loadStoredAccounts();

    const matchedAccount =
      accounts[uid] ||
      Object.values(accounts).find(
        (acc) => acc.displayName.toLowerCase() === trimmed.toLowerCase()
      );

    if (!matchedAccount) {
      throw new Error('ACCOUNT_NOT_FOUND');
    }

    const passwordHash = await hashPassword(password);
    if (matchedAccount.passwordHash !== passwordHash) {
      throw new Error('INVALID_PASSWORD');
    }

    const loggedInUser: FakeUser = {
      uid: matchedAccount.uid,
      displayName: matchedAccount.displayName,
      email: null,
    };
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    return loggedInUser;
  };

  const logOut = async () => {
    safeRemoveItem(CURRENT_USER_STORAGE_KEY);
    setUser(null);
  };

  return (
    <FirebaseContext.Provider value={{ user, loading, registerWithNickname, loginWithNickname, logOut }}>
      {!loading && children}
    </FirebaseContext.Provider>
  );
};

export const useFirebase = () => useContext(FirebaseContext);
