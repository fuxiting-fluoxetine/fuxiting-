import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, getDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './utils/api';
import { safeGetItem, safeSetItem, safeRemoveItem } from './utils/storage';
import { AVATAR_MAX_LENGTH, getAutoAvatarUrl } from './utils/avatar';

export interface FakeUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  avatarUrl?: string | null;
}

interface StoredAccount {
  uid: string;
  email: string;
  emailLower: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface AuthPayload {
  email: string;
  username: string;
  password: string;
  avatarUrl?: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

interface FirebaseContextType {
  user: FakeUser | null;
  loading: boolean;
  registerAccount: (payload: AuthPayload) => Promise<FakeUser>;
  loginAccount: (payload: LoginPayload) => Promise<FakeUser>;
  updateUserAvatar: (avatarUrl: string) => Promise<void>;
  updateUserUsername: (newUsername: string) => Promise<FakeUser>;
  updateUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logOut: () => Promise<void>;
}

const ACCOUNTS_STORAGE_KEY = 'pinkbear_accounts_v2';
const CURRENT_USER_STORAGE_KEY = 'pinkbear_user';

export function validateEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateUsernameFormat(username: string): boolean {
  const trimmed = username.trim();
  return trimmed.length >= 3 && trimmed.length <= 60;
}

export function validatePasswordFormat(password: string): boolean {
  return password.length >= 6 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

async function hashPassword(password: string): Promise<string> {
  const hex = await sha256Hex(password);
  return `sha256:${hex}`;
}

async function buildAccountDocId(emailLower: string): Promise<string> {
  const hex = await sha256Hex(`email:${emailLower}`);
  return `e_${hex.slice(0, 32)}`;
}

async function buildUsernameDocId(usernameLower: string): Promise<string> {
  const hex = await sha256Hex(`username:${usernameLower}`);
  return `u_${hex.slice(0, 32)}`;
}

function loadLocalAccounts(): Record<string, StoredAccount> {
  const raw = safeGetItem(ACCOUNTS_STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalAccount(account: StoredAccount) {
  const accounts = loadLocalAccounts();
  accounts[account.uid] = account;
  safeSetItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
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

  const registerAccount = async ({ email, username, password, avatarUrl }: AuthPayload): Promise<FakeUser> => {
    const trimmedEmail = email.trim();
    const emailLower = trimmedEmail.toLowerCase();
    const trimmedUsername = username.trim();
    const usernameLower = trimmedUsername.toLowerCase();

    if (!validateEmailFormat(trimmedEmail)) {
      throw new Error('INVALID_EMAIL');
    }
    if (!validateUsernameFormat(trimmedUsername)) {
      throw new Error('INVALID_USERNAME');
    }
    if (!validatePasswordFormat(password)) {
      throw new Error('INVALID_PASSWORD_FORMAT');
    }

    const [accountId, usernameDocId, passwordHash] = await Promise.all([
      buildAccountDocId(emailLower),
      buildUsernameDocId(usernameLower),
      hashPassword(password),
    ]);

    // Check local cache first for immediate feedback
    const localAccounts = loadLocalAccounts();
    if (Object.values(localAccounts).some((acc) => acc.usernameLower === usernameLower)) {
      throw new Error('USERNAME_EXISTS');
    }
    if (localAccounts[accountId]) {
      throw new Error('ACCOUNT_EXISTS');
    }

    // Check Firestore for global uniqueness
    let usernameSnap;
    try {
      usernameSnap = await getDoc(doc(db, 'usernames', usernameDocId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `usernames/${usernameDocId}`);
    }

    let accountSnap;
    try {
      accountSnap = await getDoc(doc(db, 'accounts', accountId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `accounts/${accountId}`);
    }

    if (usernameSnap.exists()) {
      throw new Error('USERNAME_EXISTS');
    }
    if (accountSnap.exists()) {
      throw new Error('ACCOUNT_EXISTS');
    }

    const createdAt = new Date().toISOString();
    const resolvedAvatar =
      typeof avatarUrl === 'string' && avatarUrl.length > 0 && avatarUrl.length <= AVATAR_MAX_LENGTH
        ? avatarUrl
        : getAutoAvatarUrl(trimmedUsername);

    const newAccount: StoredAccount = {
      uid: accountId,
      email: trimmedEmail,
      emailLower,
      username: trimmedUsername,
      usernameLower,
      passwordHash,
      avatarUrl: resolvedAvatar,
      createdAt,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'usernames', usernameDocId), {
        uid: accountId,
        username: trimmedUsername,
        usernameLower,
        createdAt,
      });
      batch.set(doc(db, 'accounts', accountId), newAccount);
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `accounts/${accountId}`);
    }

    saveLocalAccount(newAccount);

    const newUser: FakeUser = {
      uid: accountId,
      displayName: trimmedUsername,
      email: trimmedEmail,
      avatarUrl: resolvedAvatar,
    };
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(newUser));
    setUser(newUser);
    return newUser;
  };

  const loginAccount = async ({ identifier, password }: LoginPayload): Promise<FakeUser> => {
    const trimmedIdentifier = identifier.trim();
    const identifierLower = trimmedIdentifier.toLowerCase();
    const isEmailInput = validateEmailFormat(trimmedIdentifier);
    const isUsernameInput = validateUsernameFormat(trimmedIdentifier);

    if (!isEmailInput && !isUsernameInput) {
      throw new Error('INVALID_IDENTIFIER');
    }
    if (!validatePasswordFormat(password)) {
      throw new Error('INVALID_PASSWORD_FORMAT');
    }

    const passwordHash = await hashPassword(password);
    const localAccounts = loadLocalAccounts();
    let matchedAccount: StoredAccount | null = null;

    if (isEmailInput) {
      const accountId = await buildAccountDocId(identifierLower);
      try {
        const accountSnap = await getDoc(doc(db, 'accounts', accountId));
        if (accountSnap.exists()) {
          matchedAccount = accountSnap.data() as StoredAccount;
        } else {
          matchedAccount = localAccounts[accountId] || null;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `accounts/${accountId}`);
      }
    } else {
      const usernameDocId = await buildUsernameDocId(identifierLower);
      let resolvedUid: string | null = null;
      try {
        const usernameSnap = await getDoc(doc(db, 'usernames', usernameDocId));
        if (usernameSnap.exists()) {
          const data = usernameSnap.data() as { uid?: string };
          if (data?.uid) {
            resolvedUid = data.uid;
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `usernames/${usernameDocId}`);
      }

      if (resolvedUid) {
        try {
          const accountSnap = await getDoc(doc(db, 'accounts', resolvedUid));
          if (accountSnap.exists()) {
            matchedAccount = accountSnap.data() as StoredAccount;
          } else {
            matchedAccount = localAccounts[resolvedUid] || null;
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `accounts/${resolvedUid}`);
        }
      } else {
        matchedAccount =
          Object.values(localAccounts).find((acc) => acc.usernameLower === identifierLower) || null;
      }
    }

    if (!matchedAccount) {
      throw new Error('ACCOUNT_NOT_FOUND');
    }

    if (matchedAccount.passwordHash !== passwordHash) {
      throw new Error('INVALID_PASSWORD');
    }

    saveLocalAccount(matchedAccount);

    const resolvedAvatar =
      matchedAccount.avatarUrl && matchedAccount.avatarUrl.length <= AVATAR_MAX_LENGTH
        ? matchedAccount.avatarUrl
        : getAutoAvatarUrl(matchedAccount.username);

    const loggedInUser: FakeUser = {
      uid: matchedAccount.uid,
      displayName: matchedAccount.username,
      email: matchedAccount.email,
      avatarUrl: resolvedAvatar,
    };
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    return loggedInUser;
  };

  const updateUserAvatar = async (avatarUrl: string) => {
    if (!user) return;
    if (!avatarUrl || avatarUrl.length > AVATAR_MAX_LENGTH) {
      throw new Error('AVATAR_TOO_LARGE');
    }

    try {
      await updateDoc(doc(db, 'accounts', user.uid), { avatarUrl });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `accounts/${user.uid}`);
    }

    const localAccounts = loadLocalAccounts();
    if (localAccounts[user.uid]) {
      localAccounts[user.uid] = { ...localAccounts[user.uid], avatarUrl };
      safeSetItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(localAccounts));
    }

    const updatedUser: FakeUser = { ...user, avatarUrl };
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  const updateUserUsername = async (newUsername: string): Promise<FakeUser> => {
    if (!user) throw new Error('NOT_AUTHENTICATED');
    const trimmed = newUsername.trim();
    const newLower = trimmed.toLowerCase();

    if (!validateUsernameFormat(trimmed)) {
      throw new Error('INVALID_USERNAME');
    }

    const accountRef = doc(db, 'accounts', user.uid);
    const localAccounts = loadLocalAccounts();
    let currentAccount: StoredAccount | null = localAccounts[user.uid] || null;

    try {
      const accountSnap = await getDoc(accountRef);
      if (accountSnap.exists()) {
        currentAccount = accountSnap.data() as StoredAccount;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `accounts/${user.uid}`);
    }

    if (!currentAccount) {
      throw new Error('ACCOUNT_NOT_FOUND');
    }

    if (currentAccount.username === trimmed) {
      return user;
    }

    const oldLower = currentAccount.usernameLower;
    const [oldUsernameDocId, newUsernameDocId] = await Promise.all([
      buildUsernameDocId(oldLower),
      buildUsernameDocId(newLower),
    ]);

    if (newLower !== oldLower) {
      if (
        Object.values(localAccounts).some(
          (acc) => acc.uid !== user.uid && acc.usernameLower === newLower
        )
      ) {
        throw new Error('USERNAME_EXISTS');
      }

      let newUsernameSnap;
      try {
        newUsernameSnap = await getDoc(doc(db, 'usernames', newUsernameDocId));
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `usernames/${newUsernameDocId}`);
      }

      if (newUsernameSnap.exists()) {
        const existingData = newUsernameSnap.data() as { uid?: string };
        if (existingData?.uid !== user.uid) {
          throw new Error('USERNAME_EXISTS');
        }
      }

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'usernames', newUsernameDocId), {
          uid: user.uid,
          username: trimmed,
          usernameLower: newLower,
          createdAt: new Date().toISOString(),
        });
        batch.delete(doc(db, 'usernames', oldUsernameDocId));
        batch.update(accountRef, {
          username: trimmed,
          usernameLower: newLower,
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `accounts/${user.uid}`);
      }
    } else {
      // Only letter casing changed
      try {
        const batch = writeBatch(db);
        const existingSnap = await getDoc(doc(db, 'usernames', oldUsernameDocId));
        if (existingSnap.exists()) {
          batch.update(doc(db, 'usernames', oldUsernameDocId), { username: trimmed });
        } else {
          batch.set(doc(db, 'usernames', oldUsernameDocId), {
            uid: user.uid,
            username: trimmed,
            usernameLower: newLower,
            createdAt: currentAccount.createdAt,
          });
        }
        batch.update(accountRef, { username: trimmed });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `accounts/${user.uid}`);
      }
    }

    const updatedAccount: StoredAccount = {
      ...currentAccount,
      username: trimmed,
      usernameLower: newLower,
    };
    saveLocalAccount(updatedAccount);

    const updatedUser: FakeUser = { ...user, displayName: trimmed };
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
    return updatedUser;
  };

  const updateUserPassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    if (!user) throw new Error('NOT_AUTHENTICATED');
    if (!validatePasswordFormat(newPassword)) {
      throw new Error('INVALID_PASSWORD_FORMAT');
    }

    const accountRef = doc(db, 'accounts', user.uid);
    const localAccounts = loadLocalAccounts();
    let currentAccount: StoredAccount | null = localAccounts[user.uid] || null;

    try {
      const accountSnap = await getDoc(accountRef);
      if (accountSnap.exists()) {
        currentAccount = accountSnap.data() as StoredAccount;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `accounts/${user.uid}`);
    }

    if (!currentAccount) {
      throw new Error('ACCOUNT_NOT_FOUND');
    }

    const [currentHash, newHash] = await Promise.all([
      hashPassword(currentPassword),
      hashPassword(newPassword),
    ]);

    if (currentAccount.passwordHash !== currentHash) {
      throw new Error('INVALID_CURRENT_PASSWORD');
    }
    if (currentAccount.passwordHash === newHash) {
      throw new Error('SAME_PASSWORD');
    }

    try {
      await updateDoc(accountRef, { passwordHash: newHash });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `accounts/${user.uid}`);
    }

    saveLocalAccount({
      ...currentAccount,
      passwordHash: newHash,
    });
  };

  const logOut = async () => {
    safeRemoveItem(CURRENT_USER_STORAGE_KEY);
    setUser(null);
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        loading,
        registerAccount,
        loginAccount,
        updateUserAvatar,
        updateUserUsername,
        updateUserPassword,
        logOut,
      }}
    >
      {!loading && children}
    </FirebaseContext.Provider>
  );
};

export const useFirebase = () => useContext(FirebaseContext);
