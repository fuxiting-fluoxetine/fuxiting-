import React, { createContext, useContext, useEffect, useState } from 'react';
import { safeGetItem, safeSetItem, safeRemoveItem } from './utils/storage';

// We'll create a fake User interface to match what the app expects
export interface FakeUser {
  uid: string;
  displayName: string | null;
  email: string | null;
}

interface FirebaseContextType {
  user: FakeUser | null;
  loading: boolean;
  registerWithNickname: (nickname: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType>({} as FirebaseContextType);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FakeUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = safeGetItem('pinkbear_user');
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
    // Fake local registration / login
    // In a real app we'd check the password against a DB, but here we just store it locally for the session
    const fakeUid = `user_${nickname.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
    const newUser: FakeUser = {
      uid: fakeUid,
      displayName: nickname,
      email: null
    };
    safeSetItem('pinkbear_user', JSON.stringify(newUser));
    setUser(newUser);
  };

  const logOut = async () => {
    safeRemoveItem('pinkbear_user');
    setUser(null);
  };

  return (
    <FirebaseContext.Provider value={{ user, loading, registerWithNickname, logOut }}>
      {!loading && children}
    </FirebaseContext.Provider>
  );
};

export const useFirebase = () => useContext(FirebaseContext);
