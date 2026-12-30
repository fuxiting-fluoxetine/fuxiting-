import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Camera, Sparkles, Eye, EyeOff, Settings, MessageSquareQuote } from 'lucide-react';

import { AppNotification, Character, CharacterCategory, OwnerPost } from './types';
import {
  fetchCharacters,
  saveCharacter,
  updateCharacter,
  deleteCharacter,
  createGlobalUploadNotification,
  createGlobalLinkUpdateNotification,
  createOwnerNotification,
  fetchPublicProfile,
  savePublicProfile,
  subscribeOwnerPosts,
  createOwnerPost,
  updateOwnerPost,
  deleteOwnerPost,
  toggleOwnerPostLike,
  incrementOwnerPostViews,
} from './utils/api';
import BearHeader from './components/BearHeader';
import CharacterCard from './components/CharacterCard';
import CharacterDetailModal from './components/CharacterDetailModal';
import AddCharacterModal from './components/AddCharacterModal';
import CommentsModal from './components/CommentsModal';
import YouTubeMusicBox from './components/YouTubeMusicBox';
import NotificationBell from './components/NotificationBell';
import AccountSettingsModal from './components/AccountSettingsModal';
import NobodyAskedSection from './components/NobodyAskedSection';
import SnowfallBackground from './components/SnowfallBackground';
import PawClickEffect from './components/PawClickEffect';
import { 
  playPop, playSuccess, playUnlock, playError 
} from './utils/audio';
import { safeGetItem, safeSetItem, safeRemoveItem } from './utils/storage';
import { matchesSharedCharacterKey } from './utils/characterLink';
import { isCharacterNew, isCharacterTrending } from './utils/characterStatus';
import { getAutoAvatarUrl, compressImageFileToAvatarDataUrl } from './utils/avatar';
import {
  useFirebase,
  validateEmailFormat,
  validatePasswordFormat,
  validateUsernameFormat,
} from './FirebaseProvider';
import { db } from './firebase';
import { collection, addDoc, query, where, getDocs, Timestamp, doc, setDoc, increment } from 'firebase/firestore';

const OWNER_UID = 'owner_phuc_hi_dinh';
const OWNER_CREATOR_NAME = 'Phục Hi Đinh – Fluoxetine';
const OWNER_SESSION_KEY = 'pink_bear_owner_session';
const OWNER_PROFILE_KEY = 'pink_bear_owner_profile';

interface OwnerProfileState {
  username: string;
  avatarUrl: string;
}

function loadInitialOwnerProfile(): OwnerProfileState {
  const raw = safeGetItem(OWNER_PROFILE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.avatarUrl === 'string' && parsed.avatarUrl) {
        return {
          username: OWNER_CREATOR_NAME,
          avatarUrl: parsed.avatarUrl,
        };
      }
    } catch {
      // ignore invalid cache
    }
  }
  return {
    username: OWNER_CREATOR_NAME,
    avatarUrl: getAutoAvatarUrl(OWNER_CREATOR_NAME),
  };
}

function formatCompactName(name: string, maxChars = 5): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return '';
  const chars = Array.from(trimmed);
  if (chars.length <= maxChars) return trimmed;
  return `${chars.slice(0, maxChars).join('').trimEnd()}...`;
}

// Default cute characters with rich attributes
const DEFAULT_CHARACTERS: Character[] = [];

function getHashCharacterKey(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#/')) return null;
  const raw = hash.slice(2).trim();
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default function App() {
  const {
    user,
    registerAccount,
    loginAccount,
    updateUserAvatar,
    updateUserUsername,
    updateUserPassword,
    logOut,
  } = useFirebase();
  // --- Character State ---
  const [characters, setCharacters] = useState<Character[]>(DEFAULT_CHARACTERS);

  // Fetch characters from API
  useEffect(() => {
    const loadChars = async () => {
      try {
        const fetchedChars = await fetchCharacters();
        // Delete Flynn, Tiêu Diễm Hành, Hoắc Diệc Sâm from DB if they were saved there, to completely clear them as requested
        for (const char of fetchedChars) {
          if (
            char.id === '5' || char.id === '6' || char.id === '7' ||
            char.name === 'Flynn' || char.name === 'Tiêu Diễm Hành' || char.name === 'Hoắc Diệc Sâm'
          ) {
            try {
              await deleteCharacter(char.id);
            } catch (err) {
              console.error('Failed to clean up old character document from Firestore', err);
            }
          }
        }

        // Re-fetch or filter out
        const cleanedChars = fetchedChars.filter(char => 
          char.id !== '5' && char.id !== '6' && char.id !== '7' && 
          char.name !== 'Flynn' && char.name !== 'Tiêu Diễm Hành' && char.name !== 'Hoắc Diệc Sâm'
        );

        const charMap = new Map<string, Character>();
        
        // Add default characters first (empty)
        DEFAULT_CHARACTERS.forEach(char => charMap.set(char.id, char));
        
        // Add fetched characters
        cleanedChars.forEach(char => {
          charMap.set(char.id, char);
        });
        
        setCharacters(Array.from(charMap.values()));
      } catch (error) {
        console.error('Failed to fetch characters', error);
        setCharacters(DEFAULT_CHARACTERS);
      }
    };
    loadChars();
  }, []);

  // --- Filtering & Sorting State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPrivacy, setFilterPrivacy] = useState<'all' | 'public' | 'private'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'alphabetical'>('newest');
  const [activeTab, setActiveTab] = useState<'all' | 'trending' | 'recommended' | 'new' | CharacterCategory>('all');
  const [activeSection, setActiveSection] = useState<'characters' | 'nobody_asked'>('characters');
  const [ownerPosts, setOwnerPosts] = useState<OwnerPost[]>([]);
  const [ownerPostsLoading, setOwnerPostsLoading] = useState(true);
  const [focusedPostId, setFocusedPostId] = useState<string | null>(null);
  const [openCommentsForPostId, setOpenCommentsForPostId] = useState<string | null>(null);
  const lastPostVisitAtRef = React.useRef<number>(0);

  const getPostSnippet = (post: OwnerPost) => {
    const trimmed = (post.content || '').trim();
    if (!trimmed) return 'Bài viết có ảnh';
    const words = trimmed.split(/\s+/).filter(Boolean);
    return words.length > 7 ? `${words.slice(0, 7).join(' ')}...` : trimmed;
  };

  useEffect(() => {
    const unsubscribe = subscribeOwnerPosts((posts) => {
      setOwnerPosts(posts);
      setOwnerPostsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Owner (Admin) Session State ---
  const [isOwner, setIsOwner] = useState(() => {
    return safeGetItem(OWNER_SESSION_KEY) === 'true';
  });
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfileState>(() => loadInitialOwnerProfile());
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerUsername, setRegisterUsername] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [registerAutoAvatarVariant, setRegisterAutoAvatarVariant] = useState(0);
  const [registerCustomAvatar, setRegisterCustomAvatar] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState(false);
  const [registerErrorMessage, setRegisterErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!showRegisterModal) {
      setRegisterErrorMessage(null);
      setRegisterError(false);
      setAuthMode('register');
      setLoginIdentifier('');
      setShowRegisterPassword(false);
      setRegisterAutoAvatarVariant(0);
      setRegisterCustomAvatar(null);
    }
  }, [showRegisterModal]);

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminCreatorNameInput, setAdminCreatorNameInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState(false);
  const [adminLoginErrorMessage, setAdminLoginErrorMessage] = useState<string | null>(null);
  const [ownerAvatarDraft, setOwnerAvatarDraft] = useState<string>(() => loadInitialOwnerProfile().avatarUrl);
  const [ownerAvatarVariant, setOwnerAvatarVariant] = useState(0);
  const [ownerAvatarPickedInModal, setOwnerAvatarPickedInModal] = useState(false);

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [avatarModalDraft, setAvatarModalDraft] = useState('');
  const [avatarModalVariant, setAvatarModalVariant] = useState(0);
  const [avatarModalError, setAvatarModalError] = useState<string | null>(null);
  const [avatarModalSaving, setAvatarModalSaving] = useState(false);

  useEffect(() => {
    if (!showAdminLogin) {
      setAdminCreatorNameInput('');
      setAdminPasswordInput('');
      setShowAdminPassword(false);
      setAdminLoginError(false);
      setAdminLoginErrorMessage(null);
      setOwnerAvatarPickedInModal(false);
    } else {
      setOwnerAvatarDraft(ownerProfile.avatarUrl);
      fetchPublicProfile(OWNER_UID)
        .then((remoteProfile) => {
          if (remoteProfile?.avatarUrl) {
            setOwnerAvatarDraft((prev) => (ownerAvatarPickedInModal ? prev : remoteProfile.avatarUrl));
          }
        })
        .catch(() => {});
    }
  }, [showAdminLogin]);

  useEffect(() => {
    fetchPublicProfile(OWNER_UID)
      .then((remoteProfile) => {
        if (remoteProfile?.avatarUrl) {
          const synced: OwnerProfileState = {
            username: OWNER_CREATOR_NAME,
            avatarUrl: remoteProfile.avatarUrl,
          };
          setOwnerProfile(synced);
          safeSetItem(OWNER_PROFILE_KEY, JSON.stringify(synced));
        }
      })
      .catch(() => {});
  }, [isOwner]);

  // --- Modal & Editing States ---
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);
  const [activeDetailChar, setActiveDetailChar] = useState<Character | null>(null);
  const [activeCommentChar, setActiveCommentChar] = useState<Character | null>(null);
  const [underlinedCharId, setUnderlinedCharId] = useState<string | null>(null);
  const underlineTimeoutRef = React.useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (underlineTimeoutRef.current) window.clearTimeout(underlineTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    setActiveDetailChar((prev) => {
      if (!prev) return null;
      return characters.find((c) => c.id === prev.id) || null;
    });
  }, [characters]);
  const effectiveIsOwner = isOwner;
  const isAuthenticated = !!user || effectiveIsOwner;
  const activeViewerId = effectiveIsOwner ? OWNER_UID : (user?.uid || '');

  const flashNameUnderline = (charId: string) => {
    if (!charId) return;
    setUnderlinedCharId(charId);
    if (underlineTimeoutRef.current) {
      window.clearTimeout(underlineTimeoutRef.current);
    }
    underlineTimeoutRef.current = window.setTimeout(() => {
      setUnderlinedCharId((prev) => (prev === charId ? null : prev));
    }, 1500);
  };
  const activeViewerName = effectiveIsOwner ? ownerProfile.username : (user?.displayName || '');
  const activeViewerAvatar = effectiveIsOwner
    ? ownerProfile.avatarUrl
    : (user?.avatarUrl || getAutoAvatarUrl(user?.displayName || 'User'));

  // --- Shared Character Hash Routing (#/character-key) ---
  const [sharedCharKey, setSharedCharKey] = useState<string | null>(() => getHashCharacterKey());
  const [highlightedCharId, setHighlightedCharId] = useState<string | null>(null);
  const toolbarRef = React.useRef<HTMLDivElement>(null);
  const characterGridRef = React.useRef<HTMLElement>(null);
  const cardRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const scrollTimeoutRef = React.useRef<number | null>(null);
  const highlightTimeoutRef = React.useRef<number | null>(null);
  const visitThrottleRef = React.useRef<Map<string, number>>(new Map());
  const sharedVisitNotifiedRef = React.useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) window.clearTimeout(scrollTimeoutRef.current);
      if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current);
    };
  }, []);

  const scheduleScrollToElement = (
    getTarget: () => HTMLElement | null,
    block: ScrollLogicalPosition = 'start'
  ) => {
    if (scrollTimeoutRef.current) {
      window.clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = window.setTimeout(() => {
      window.requestAnimationFrame(() => {
        const el = getTarget();
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block });
        }
      });
    }, 80);
  };

  const resetSharedCharRouting = () => {
    if (sharedCharKey) {
      setSharedCharKey(null);
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
      }
    }
  };

  useEffect(() => {
    const handleHashChange = () => {
      setSharedCharKey(getHashCharacterKey());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (sharedCharKey && characters.length > 0 && characterGridRef.current) {
      characterGridRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [sharedCharKey, characters.length]);

  const handleCharacterVisit = (char: Character) => {
    if (!user || effectiveIsOwner) return;
    const now = Date.now();
    const lastVisited = visitThrottleRef.current.get(char.id) || 0;
    if (now - lastVisited < 20000) return;
    visitThrottleRef.current.set(char.id, now);

    // Increment persistent view count (visible via eye icon to both owner & guests)
    setCharacters((prev) =>
      prev.map((c) =>
        c.id === char.id ? { ...c, viewsCount: (c.viewsCount || 0) + 1 } : c
      )
    );
    setDoc(
      doc(db, 'characters', char.id),
      { viewsCount: increment(1) },
      { merge: true }
    ).catch((err) => {
      console.error('Failed to increment character viewsCount', err);
    });

    createOwnerNotification({
      type: 'character_visit',
      actorId: user.uid,
      actorName: user.displayName || 'Người dùng',
      actorAvatar: user.avatarUrl || getAutoAvatarUrl(user.displayName || 'User'),
      characterId: char.id,
      characterName: char.name,
    }).catch((err) => {
      console.error('Failed to send character visit notification', err);
    });
  };

  const openCharacterDetail = (char: Character) => {
    if (!isAuthenticated) {
      requireAuth();
      return;
    }
    flashNameUnderline(char.id);
    setActiveDetailChar(char);
    handleCharacterVisit(char);
  };

  useEffect(() => {
    if (!isAuthenticated || !sharedCharKey || characters.length === 0) return;
    const matchedChar = characters.find((c) => matchesSharedCharacterKey(c, sharedCharKey));
    if (!matchedChar) return;
    const visitKey = `${activeViewerId}:${sharedCharKey}:${matchedChar.id}`;
    if (sharedVisitNotifiedRef.current === visitKey) return;
    sharedVisitNotifiedRef.current = visitKey;
    flashNameUnderline(matchedChar.id);
    setActiveDetailChar(matchedChar);
    handleCharacterVisit(matchedChar);
  }, [isAuthenticated, activeViewerId, effectiveIsOwner, sharedCharKey, characters]);

  const clearSharedCharKey = () => {
    playPop();
    if (!isAuthenticated) {
      requireAuth();
      return;
    }
    setSharedCharKey(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
    }
  };

  // --- Sync Guest Nominations from localStorage to Firestore ---
  const syncNominations = async (userId: string) => {
    try {
      const guestNominationsStr = localStorage.getItem('guest_nominations');
      if (guestNominationsStr) {
        const guestNominations = JSON.parse(guestNominationsStr);
        if (Array.isArray(guestNominations) && guestNominations.length > 0) {
          console.log(`Syncing ${guestNominations.length} guest nominations to Firestore for user ${userId}`);
          
          for (const nom of guestNominations) {
            await addDoc(collection(db, 'nominations'), {
              userId: userId,
              characterId: nom.characterId,
              timestamp: Timestamp.fromDate(new Date(nom.timestamp))
            });
            // Also save to user's cached nominations in localStorage for double security and persistence
            const userNomsStr = localStorage.getItem(`nominations_${userId}`);
            let userNoms = userNomsStr ? JSON.parse(userNomsStr) : [];
            if (!Array.isArray(userNoms)) userNoms = [];
            userNoms.push({
              characterId: nom.characterId,
              timestamp: nom.timestamp
            });
            localStorage.setItem(`nominations_${userId}`, JSON.stringify(userNoms));
          }
          
          localStorage.removeItem('guest_nominations');
          showToast('Đã đồng bộ lượt đề cử của bạn vào tài khoản!');
        }
      }
    } catch (error) {
      console.error('Failed to sync guest nominations to Firestore', error);
    }
  };

  useEffect(() => {
    if (user) {
      syncNominations(user.uid);
    }
  }, [user]);

  // --- Toast Feedback ---
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const requireAuth = (msg = 'Vui lòng đăng ký hoặc đăng nhập tài khoản để sử dụng!') => {
    setAuthMode('register');
    setShowRegisterModal(true);
    showToast(msg);
  };

  const handleUserLogout = async () => {
    playPop();
    await logOut();
    setActiveDetailChar(null);
    setActiveCommentChar(null);
    setShowAddModal(false);
    setShowAdminLogin(false);
    setShowAccountSettings(false);
    showToast('Đã đăng xuất tài khoản.');
  };

  // --- Admin Login/Logout ---
  const normalizeCreatorName = (value: string) =>
    value
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/\s*[–—-]\s*/g, ' – ');

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginErrorMessage(null);

    if (normalizeCreatorName(adminCreatorNameInput) !== OWNER_CREATOR_NAME) {
      setAdminLoginErrorMessage('Tên creator sở hữu web chưa đúng!');
      setAdminLoginError(true);
      playError();
      setTimeout(() => setAdminLoginError(false), 800);
      return;
    }

    if (adminPasswordInput === 'ly03072007') {
      const resolvedAvatar = ownerAvatarDraft || ownerProfile.avatarUrl || getAutoAvatarUrl(OWNER_CREATOR_NAME);
      const nextOwnerProfile: OwnerProfileState = {
        username: OWNER_CREATOR_NAME,
        avatarUrl: resolvedAvatar,
      };
      setOwnerProfile(nextOwnerProfile);
      safeSetItem(OWNER_PROFILE_KEY, JSON.stringify(nextOwnerProfile));

      savePublicProfile({
        uid: OWNER_UID,
        displayName: OWNER_CREATOR_NAME,
        avatarUrl: resolvedAvatar,
      }).catch((err) => {
        console.error('Failed to sync owner profile', err);
      });

      setIsOwner(true);
      safeSetItem(OWNER_SESSION_KEY, 'true');
      setShowAdminLogin(false);
      setAdminCreatorNameInput('');
      setAdminPasswordInput('');
      setAdminLoginError(false);
      setAdminLoginErrorMessage(null);
      setOwnerAvatarPickedInModal(false);
      playUnlock();
      showToast('Chào mừng Chủ sở hữu quay trở lại!');
    } else {
      setAdminLoginErrorMessage('Mật khẩu chủ sở hữu chưa đúng!');
      setAdminLoginError(true);
      playError();
      setTimeout(() => setAdminLoginError(false), 800);
    }
  };

  const handleAdminLogout = () => {
    playPop();
    setIsOwner(false);
    safeRemoveItem(OWNER_SESSION_KEY);
    setShowAddModal(false);
    setActiveDetailChar(null);
    setActiveCommentChar(null);
    showToast('Đã thoát chế độ Chủ sở hữu.');
  };

  // --- "+" Button click (Owner only) ---
  const handlePlusBtnClick = () => {
    playPop();
    if (!effectiveIsOwner) {
      setShowAdminLogin(true);
      showToast('Hãy xác nhận Chủ sở hữu để đăng tải!');
      return;
    }
    setEditingCharacter(null);
    setShowAddModal(true);
  };

  // --- Form Submit: Create or Update Character ---
  const handleFormSubmit = async (characterData: Omit<Character, 'id' | 'createdAt'>) => {
    if (!effectiveIsOwner) {
      setShowAdminLogin(true);
      return;
    }
    try {
      if (editingCharacter) {
        // Edit mode
        await updateCharacter(editingCharacter.id, characterData);

        const serializeExtraLinks = (links?: { label?: string; url: string }[]) =>
          JSON.stringify(
            (links || []).map((l) => ({
              label: (l.label || '').trim(),
              url: (l.url || '').trim(),
            }))
          );
        const linksChanged =
          (editingCharacter.linkUrl || '').trim() !== (characterData.linkUrl || '').trim() ||
          (editingCharacter.creatorUrl || '').trim() !== (characterData.creatorUrl || '').trim() ||
          (editingCharacter.customLink || '').trim() !== (characterData.customLink || '').trim() ||
          serializeExtraLinks(editingCharacter.extraLinks) !== serializeExtraLinks(characterData.extraLinks);

        if (linksChanged) {
          createGlobalLinkUpdateNotification({
            actorId: activeViewerId,
            actorAvatar: ownerProfile.avatarUrl,
            characterId: editingCharacter.id,
            characterName: characterData.name,
          }).catch((err) => {
            console.error('Failed to send character link update notification', err);
          });
        }

        // Refresh characters
        const fetchedChars = await fetchCharacters();
        // Filter out deleted/hidden special characters
        const cleanedChars = fetchedChars.filter(char => 
          char.id !== '5' && char.id !== '6' && char.id !== '7' && 
          char.name !== 'Flynn' && char.name !== 'Tiêu Diễm Hành' && char.name !== 'Hoắc Diệc Sâm'
        );
        // Create a Map to ensure unique characters by ID
        const charMap = new Map<string, Character>();
        DEFAULT_CHARACTERS.forEach(char => charMap.set(char.id, char));
        cleanedChars.forEach(char => charMap.set(char.id, char));
        setCharacters(Array.from(charMap.values()));
        showToast('Cập nhật thông tin bé thành công!');
      } else {
        // Create mode
        const createdCharacter = await saveCharacter(characterData);
        if (createdCharacter?.id) {
          createGlobalUploadNotification({
            actorId: activeViewerId,
            actorAvatar: ownerProfile.avatarUrl,
            characterId: createdCharacter.id,
            characterName: characterData.name,
          }).catch((err) => {
            console.error('Failed to send character upload notification', err);
          });
        }
        // Refresh characters
        const fetchedChars = await fetchCharacters();
        // Filter out deleted/hidden special characters
        const cleanedChars = fetchedChars.filter(char => 
          char.id !== '5' && char.id !== '6' && char.id !== '7' && 
          char.name !== 'Flynn' && char.name !== 'Tiêu Diễm Hành' && char.name !== 'Hoắc Diệc Sâm'
        );
        // Create a Map to ensure unique characters by ID, prioritizing fetched characters if any overlap
        const charMap = new Map<string, Character>();
        DEFAULT_CHARACTERS.forEach(char => charMap.set(char.id, char));
        cleanedChars.forEach(char => charMap.set(char.id, char));
        setCharacters(Array.from(charMap.values()));
        showToast('Đã đón bé mới về vương quốc!');
      }
    } catch (error) {
      console.error('Failed to save character', error);
      showToast('Lỗi khi lưu bé!');
    }
    setEditingCharacter(null);
  };

  // --- Edit Card Request ---
  const handleEditRequest = (char: Character) => {
    if (!effectiveIsOwner) {
      setShowAdminLogin(true);
      return;
    }
    setEditingCharacter(char);
    setShowAddModal(true);
  };

  // --- Delete Card Request ---
  const handleDeleteRequest = async (id: string) => {
    if (!effectiveIsOwner) {
      setShowAdminLogin(true);
      return;
    }
    try {
      await deleteCharacter(id);
      setCharacters(prev => prev.filter(c => c.id !== id));
      showToast('Đã tiễn bé về đảo mây hồng.');
    } catch (error) {
      console.error('Failed to delete character', error);
      showToast('Lỗi khi xóa bé!');
    }
  };

  // --- Handle Nomination ---
  const handleNominate = async (id: string) => {
    if (!isAuthenticated) {
      requireAuth();
      return;
    }

    const nominatorUid = activeViewerId;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Registered user nomination logic
    const q = query(
      collection(db, 'nominations'),
      where('userId', '==', nominatorUid),
      where('characterId', '==', id),
      where('timestamp', '>=', Timestamp.fromDate(startOfToday))
    );

    try {
      const snapshot = await getDocs(q);
      
      const userNomsStr = localStorage.getItem(`nominations_${nominatorUid}`);
      let userNoms = userNomsStr ? JSON.parse(userNomsStr) : [];
      if (!Array.isArray(userNoms)) {
        userNoms = [];
      }
      const todayUserNomsForChar = userNoms.filter((nom: any) => {
        return nom.characterId === id && new Date(nom.timestamp) >= startOfToday;
      });

      const totalTodayCount = Math.max(snapshot.size, todayUserNomsForChar.length);

      if (totalTodayCount >= 2) {
        showToast('Bạn đã hết lượt đề cử cho bé này trong hôm nay (Tối đa 2 lần)!');
        return;
      }

      await addDoc(collection(db, 'nominations'), {
        userId: nominatorUid,
        characterId: id,
        timestamp: Timestamp.fromDate(now)
      });

      userNoms.push({
        characterId: id,
        timestamp: now.toISOString()
      });
      localStorage.setItem(`nominations_${nominatorUid}`, JSON.stringify(userNoms));

      try {
        await setDoc(doc(db, 'characters', id), {
          nominations: increment(1)
        }, { merge: true });
      } catch (err) {
        console.error('Failed to update character nomination in Firestore', err);
      }

      setCharacters(prev =>
        prev.map(c =>
          c.id === id ? { ...c, nominations: (c.nominations || 0) + 1 } : c
        )
      );

      if (!effectiveIsOwner) {
        const targetChar = characters.find((c) => c.id === id);
        createOwnerNotification({
          type: 'character_nomination',
          actorId: nominatorUid,
          actorName: activeViewerName || 'Người dùng',
          actorAvatar: activeViewerAvatar,
          characterId: id,
          characterName: targetChar?.name || 'Nhân vật',
        }).catch((err) => {
          console.error('Failed to send character nomination notification', err);
        });
      }

      showToast('Cảm ơn bạn đã đề cử!');
    } catch (error) {
      console.error('Error nominating', error);
      showToast('Lỗi khi đề cử!');
    }
  };

  const hasCategory = (char: Character, cat: CharacterCategory) => {
    if (Array.isArray(char.categories) && char.categories.includes(cat)) return true;
    const normalizedCat = cat.toLowerCase().replace(/[^a-z0-9]/g, '');
    const tags = Array.isArray(char.tags) ? char.tags : [];
    return tags.some((t) => {
      const normalizedTag = String(t).toLowerCase().replace(/^#/, '').replace(/[^a-z0-9]/g, '');
      return normalizedTag === normalizedCat;
    });
  };

  const normalizeSearchText = (value: string) =>
    (value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[#_\-.,/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // --- Filtered and Sorted Characters ---
  const filteredCharacters = characters.filter(char => {
    if (sharedCharKey) {
      return matchesSharedCharacterKey(char, sharedCharKey);
    }

    // Flexible search match across character info and tags (e.g. "#toxic_relationship" matches "toxic relationship")
    const normalizedQuery = normalizeSearchText(searchQuery);
    let matchesSearch = true;
    if (normalizedQuery) {
      const tagsString = Array.isArray(char.tags) ? char.tags.join(' ') : '';
      const categoriesString = Array.isArray(char.categories) ? char.categories.join(' ') : '';
      const rawHaystack = [
        char.name || '',
        char.shortDesc || '',
        char.desc || '',
        char.topic || '',
        char.fullContent || '',
        char.customLink || '',
        tagsString,
        categoriesString,
      ].join(' ');
      const normalizedHaystack = normalizeSearchText(rawHaystack);
      const compactHaystack = normalizedHaystack.replace(/\s+/g, '');
      const compactQuery = normalizedQuery.replace(/\s+/g, '');
      const queryTokens = normalizedQuery.split(' ').filter(Boolean);

      matchesSearch =
        normalizedHaystack.includes(normalizedQuery) ||
        compactHaystack.includes(compactQuery) ||
        queryTokens.every((token) => normalizedHaystack.includes(token));
    }

    // Privacy match
    const matchesPrivacy = 
      filterPrivacy === 'all' || 
      (filterPrivacy === 'public' && char.privacy === 'public') ||
      (filterPrivacy === 'private' && char.privacy === 'private');

    // Tab match
    let matchesTab = true;
    const nominations = char.nominations || 0;
    if (activeTab === 'trending') {
      matchesTab = isCharacterTrending(char);
    } else if (activeTab === 'recommended') {
      matchesTab = nominations >= 20;
    } else if (activeTab === 'new') {
      // Auto-remove after 3 full weeks (21 days)
      matchesTab = isCharacterNew(char);
    } else if (activeTab === 'BG' || activeTab === 'BL' || activeTab === 'GL' || activeTab === 'Any-gender') {
      matchesTab = hasCategory(char, activeTab);
    }

    return matchesSearch && matchesPrivacy && matchesTab;
  });

  const sortedCharacters = [...filteredCharacters].sort((a, b) => {
    const activeSort = activeTab === 'new' ? 'newest' : sortBy;
    if (activeSort === 'newest') {
      return (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    } else if (activeSort === 'oldest') {
      return (a.createdAt ? new Date(a.createdAt).getTime() : 0) - (b.createdAt ? new Date(b.createdAt).getTime() : 0);
    } else {
      return (a.name || '').localeCompare(b.name || '', 'vi');
    }
  });

  // Calculate live counts
  const total = characters.length;
  const publicCount = characters.filter(c => c.privacy === 'public').length;
  const privateCount = characters.filter(c => c.privacy === 'private').length;

  return (
    <div className="min-h-screen pb-24 font-sans text-stone-700 relative selection:bg-pink-medium selection:text-white">
      
      {/* Decorative Cloud SVGs (Soft Background Layer) */}
      <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none opacity-40">
        <svg width="100%" height="100%">
          <circle cx="10%" cy="15%" r="70" fill="#fff" opacity="0.6"/>
          <circle cx="16%" cy="17%" r="55" fill="#fff" opacity="0.6"/>
          <circle cx="85%" cy="20%" r="80" fill="#fff" opacity="0.6"/>
          <circle cx="91%" cy="23%" r="65" fill="#fff" opacity="0.6"/>
          <circle cx="50%" cy="75%" r="90" fill="#fff" opacity="0.4"/>
          <circle cx="56%" cy="77%" r="70" fill="#fff" opacity="0.4"/>
        </svg>
      </div>

      {/* Falling White Snow Background */}
      <SnowfallBackground />

      {/* Tap / Click Bear Paw Print Effect */}
      <PawClickEffect />

      {/* Sweet Custom Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-white/95 border-3 border-pink-medium text-pink-dark px-6 py-3 rounded-full shadow-xl font-bold text-xs flex items-center gap-2"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upper Utility Navbar (Notification Bell & Music / Owner login) */}
      <nav className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-3.5 flex flex-wrap justify-between items-center z-20 relative gap-2">
        {/* Left: Notification Bell & Audio-only YouTube Music Box */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBell
            userId={activeViewerId || null}
            isOwner={effectiveIsOwner}
            ownerAvatar={ownerProfile.avatarUrl}
            onRequireAuth={() => requireAuth()}
            onSelectNotification={(notif: AppNotification) => {
              if (!isAuthenticated) {
                requireAuth();
                return;
              }
              if (
                notif.type === 'post_visit' ||
                notif.type === 'post_like' ||
                notif.type === 'post_comment'
              ) {
                resetSharedCharRouting();
                setActiveSection('nobody_asked');
                const targetPostId =
                  notif.characterId && notif.characterId !== 'nobody_asked_feed'
                    ? notif.characterId
                    : ownerPosts[0]?.id || null;
                setFocusedPostId(targetPostId);
                setOpenCommentsForPostId(notif.type === 'post_comment' ? targetPostId : null);
                scheduleScrollToElement(() => toolbarRef.current || characterGridRef.current, 'start');
                return;
              }
              setActiveSection('characters');
              const targetChar = characters.find((c) => c.id === notif.characterId);
              resetSharedCharRouting();
              setActiveTab('all');
              setFilterPrivacy('all');
              setSearchQuery(targetChar ? targetChar.name : notif.characterName);
              setHighlightedCharId(notif.characterId);
              if (highlightTimeoutRef.current) {
                window.clearTimeout(highlightTimeoutRef.current);
              }
              highlightTimeoutRef.current = window.setTimeout(() => {
                setHighlightedCharId(null);
              }, 2400);
              scheduleScrollToElement(
                () => cardRefs.current[notif.characterId] || characterGridRef.current,
                'center'
              );
              if (
                (notif.type === 'comment_like' || notif.type === 'comment_reply') &&
                targetChar
              ) {
                setActiveCommentChar(targetChar);
              }
            }}
          />
          <YouTubeMusicBox isAuthenticated={isAuthenticated} onRequireAuth={() => requireAuth()} />
        </div>

        {/* Right: Account & Owner controls */}
        <div className="flex items-center gap-2 flex-wrap justify-end min-w-0 ml-auto">
          {/* Account Auth Button (Hidden for verified Owner so they don't need a regular account) */}
          {!effectiveIsOwner && (
            user ? (
              <div className="flex items-center gap-1.5 bg-pink-light/30 pl-1.5 pr-2.5 py-1 rounded-full text-xs font-bold text-pink-dark border border-pink-light shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setAvatarModalDraft(activeViewerAvatar);
                    setAvatarModalVariant(0);
                    setAvatarModalError(null);
                    setShowAvatarModal(true);
                  }}
                  className="relative group cursor-pointer shrink-0"
                  title="Đổi ảnh đại diện"
                >
                  <img
                    src={activeViewerAvatar}
                    alt={user.displayName || 'User'}
                    className="w-6 h-6 rounded-full object-cover border border-pink-medium bg-white"
                  />
                </button>
                <span className="whitespace-nowrap" title={user.displayName || 'User'}>
                  {formatCompactName(user.displayName || 'User', 5)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setShowAccountSettings(true);
                  }}
                  className="p-1 rounded-full hover:bg-pink-light text-pink-dark transition-colors cursor-pointer shrink-0"
                  title="Cài đặt tài khoản"
                  aria-label="Cài đặt tài khoản"
                >
                  <Settings size={14} />
                </button>
                <button onClick={handleUserLogout} className="hover:text-red-500 cursor-pointer underline whitespace-nowrap" title="Đăng xuất">
                  Thoát
                </button>
              </div>
            ) : (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  playPop();
                  setAuthMode('register');
                  setShowRegisterModal(true);
                }}
                className="px-3 py-1.5 rounded-full border-2 border-pink-light text-xs font-bold text-pink-dark hover:bg-pink-light cursor-pointer shadow-xs whitespace-nowrap"
              >
                Đăng ký
              </motion.button>
            )
          )}

          {/* Owner Session status indicator */}
          <AnimatePresence mode="wait">
            {effectiveIsOwner ? (
              <motion.div
                key="owner-active"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-1.5 bg-emerald-50 border-2 border-emerald-300 text-emerald-700 pl-1.5 pr-2.5 py-1 rounded-full text-xs font-bold shadow-xs shrink-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setAvatarModalDraft(activeViewerAvatar);
                    setAvatarModalVariant(0);
                    setAvatarModalError(null);
                    setShowAvatarModal(true);
                  }}
                  className="relative cursor-pointer shrink-0"
                  title="Đổi ảnh đại diện chủ sở hữu"
                >
                  <img
                    src={activeViewerAvatar}
                    alt={ownerProfile.username}
                    className="w-6 h-6 rounded-full object-cover border border-emerald-400 bg-white"
                  />
                </button>
                <span className="whitespace-nowrap" title={ownerProfile.username}>
                  {formatCompactName(ownerProfile.username, 5)}
                </span>
                <span className="bg-emerald-500 text-white text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap">
                  Chủ sở hữu
                </span>
                <button
                  onClick={handleAdminLogout}
                  className="px-1 py-0.5 hover:bg-emerald-100 rounded text-emerald-700 cursor-pointer underline whitespace-nowrap"
                  title="Thoát chế độ Chủ sở hữu"
                >
                  Thoát
                </button>
              </motion.div>
            ) : (
              <motion.button
                key="guest-active"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileHover={{ scale: 1.05 }}
                onClick={() => {
                  playPop();
                  setShowAdminLogin(true);
                }}
                className="flex items-center gap-1.5 bg-white border-2 border-pink-light hover:border-pink-medium text-stone-500 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all shadow-xs whitespace-nowrap"
              >
                <span>Xác nhận Chủ sở hữu</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </nav>

      
      {/* Register Modal Overlay */}
      <AnimatePresence>
        {showRegisterModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/30 backdrop-blur-xs"
              onClick={() => setShowRegisterModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative bg-white w-full max-w-sm rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center ${
                registerError ? 'animate-bounce border-red-400' : ''
              }`}
            >
              <h3 className="font-display text-lg font-bold text-pink-dark flex items-center justify-center gap-1.5 mb-2">
                {authMode === 'register' ? 'Đăng Ký Tài Khoản' : 'Đăng Nhập Tài Khoản'}
              </h3>
              <p className="text-xs text-stone-400 font-medium mb-4">
                {authMode === 'register'
                  ? 'Nhập email, username (tối thiểu 3 ký tự) và mật khẩu (tối thiểu 6 ký tự gồm chữ cái và số).'
                  : 'Nhập username hoặc email và mật khẩu tài khoản của bạn để đăng nhập nhé!'}
              </p>

              <form onSubmit={async (e) => {
                e.preventDefault();
                setRegisterErrorMessage(null);

                if (authMode === 'register') {
                  if (!validateEmailFormat(registerEmail)) {
                    setRegisterErrorMessage('Vui lòng nhập địa chỉ email hợp lệ!');
                    setRegisterError(true);
                    setTimeout(() => setRegisterError(false), 800);
                    return;
                  }

                  if (!validateUsernameFormat(registerUsername)) {
                    setRegisterErrorMessage('Username phải có tối thiểu 3 ký tự!');
                    setRegisterError(true);
                    setTimeout(() => setRegisterError(false), 800);
                    return;
                  }
                } else {
                  if (!validateEmailFormat(loginIdentifier) && !validateUsernameFormat(loginIdentifier)) {
                    setRegisterErrorMessage('Vui lòng nhập username (tối thiểu 3 ký tự) hoặc email hợp lệ!');
                    setRegisterError(true);
                    setTimeout(() => setRegisterError(false), 800);
                    return;
                  }
                }

                if (!validatePasswordFormat(registerPassword)) {
                  setRegisterErrorMessage('Mật khẩu phải từ 6 ký tự trở lên, gồm cả chữ cái và số!');
                  setRegisterError(true);
                  setTimeout(() => setRegisterError(false), 800);
                  return;
                }

                try {
                  if (authMode === 'register') {
                    const resolvedAvatar =
                      registerCustomAvatar ||
                      getAutoAvatarUrl(registerUsername.trim() || 'PinkBear', registerAutoAvatarVariant);
                    const newUser = await registerAccount({
                      email: registerEmail,
                      username: registerUsername,
                      password: registerPassword,
                      avatarUrl: resolvedAvatar,
                    });
                    showToast(`Chào mừng ${formatCompactName(newUser.displayName || '', 5)}!`);
                  } else {
                    const loggedInUser = await loginAccount({
                      identifier: loginIdentifier,
                      password: registerPassword,
                    });
                    showToast(`Chào mừng ${formatCompactName(loggedInUser.displayName || loginIdentifier.trim(), 5)} quay lại!`);
                  }
                  setShowRegisterModal(false);
                  setRegisterEmail('');
                  setRegisterUsername('');
                  setLoginIdentifier('');
                  setRegisterPassword('');
                  setRegisterCustomAvatar(null);
                  setRegisterAutoAvatarVariant(0);
                  playSuccess();
                } catch (error: any) {
                  console.error(error);
                  setRegisterError(true);
                  setTimeout(() => setRegisterError(false), 800);
                  if (error?.message === 'USERNAME_EXISTS') {
                    setRegisterErrorMessage('Username này đã có người sử dụng! Vui lòng chọn username khác nhé.');
                  } else if (error?.message === 'ACCOUNT_EXISTS') {
                    setRegisterErrorMessage('Email này đã được đăng ký tài khoản rồi! Hãy chọn Đăng nhập nhé.');
                  } else if (error?.message === 'ACCOUNT_NOT_FOUND') {
                    setRegisterErrorMessage('Không tìm thấy tài khoản với username hoặc email này!');
                  } else if (error?.message === 'INVALID_IDENTIFIER') {
                    setRegisterErrorMessage('Vui lòng nhập username hoặc email hợp lệ!');
                  } else if (error?.message === 'INVALID_PASSWORD') {
                    setRegisterErrorMessage('Sai mật khẩu rồi! Vui lòng kiểm tra lại nhé.');
                  } else if (error?.message === 'INVALID_EMAIL') {
                    setRegisterErrorMessage('Vui lòng nhập địa chỉ email hợp lệ!');
                  } else if (error?.message === 'INVALID_USERNAME') {
                    setRegisterErrorMessage('Username phải có tối thiểu 3 ký tự!');
                  } else if (error?.message === 'INVALID_PASSWORD_FORMAT') {
                    setRegisterErrorMessage('Mật khẩu phải từ 6 ký tự trở lên, gồm cả chữ cái và số!');
                  } else {
                    setRegisterErrorMessage(
                      authMode === 'register'
                        ? 'Đăng ký thất bại, vui lòng thử lại nhé!'
                        : 'Đăng nhập thất bại, vui lòng thử lại nhé!'
                    );
                  }
                  playError();
                }
              }} className="space-y-3">
                {registerErrorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-50 border border-red-200 text-red-500 text-xs font-semibold rounded-xl py-2 px-3 text-center"
                  >
                    {registerErrorMessage}
                  </motion.div>
                )}

                {authMode === 'register' ? (
                  <>
                    <div className="flex flex-col items-center gap-2 bg-pink-light/15 border border-pink-light rounded-2xl p-3">
                      <div className="relative">
                        <img
                          src={
                            registerCustomAvatar ||
                            getAutoAvatarUrl(registerUsername.trim() || 'PinkBear', registerAutoAvatarVariant)
                          }
                          alt="Ảnh đại diện"
                          className="w-16 h-16 rounded-full object-cover border-2 border-pink-medium shadow-xs bg-white"
                        />
                        <span className="absolute -bottom-1 -right-1 bg-pink-dark text-white p-1 rounded-full shadow-xs">
                          <Camera size={11} />
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-center">
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-pink-medium/60 hover:bg-pink-light text-pink-dark rounded-full text-[11px] font-bold cursor-pointer transition-colors">
                          <Camera size={12} />
                          <span>Chọn từ thiết bị</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              try {
                                const compressed = await compressImageFileToAvatarDataUrl(file);
                                setRegisterCustomAvatar(compressed);
                                setRegisterErrorMessage(null);
                                playPop();
                              } catch (err: any) {
                                setRegisterErrorMessage(err?.message || 'Không thể tải ảnh lên!');
                                playError();
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            playPop();
                            setRegisterCustomAvatar(null);
                            setRegisterAutoAvatarVariant((v) => v + 1);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-pink-light/60 hover:bg-pink-light text-pink-dark rounded-full text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <Sparkles size={12} />
                          <span>{registerCustomAvatar ? 'Dùng ảnh tự động' : 'Đổi ảnh tự động'}</span>
                        </button>
                      </div>
                    </div>

                    <input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="Email của bạn..."
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                      autoFocus
                      required
                      autoComplete="email"
                    />
                    <input
                      id="username"
                      name="username"
                      type="text"
                      minLength={3}
                      maxLength={60}
                      placeholder="Username (tối thiểu 3 ký tự)..."
                      value={registerUsername}
                      onChange={(e) => setRegisterUsername(e.target.value)}
                      className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                      required
                      autoComplete="username"
                    />
                  </>
                ) : (
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    placeholder="Nhập username hoặc email..."
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                    autoFocus
                    required
                    autoComplete="username"
                  />
                )}

                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showRegisterPassword ? 'text' : 'password'}
                    minLength={6}
                    placeholder="Mật khẩu (6+ ký tự, gồm chữ & số)..."
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    className="w-full px-10 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                    required
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegisterPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-pink-dark cursor-pointer transition-colors"
                    aria-label={showRegisterPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    title={showRegisterPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showRegisterPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(false)}
                    className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep cursor-pointer transition-colors text-xs"
                  >
                    {authMode === 'register' ? 'Đăng ký' : 'Đăng nhập'}
                  </button>
                </div>
              </form>

              <p className="mt-4 text-xs text-stone-500 font-medium">
                {authMode === 'register' ? (
                  <>
                    Đã có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setAuthMode('login');
                        setRegisterErrorMessage(null);
                        setRegisterError(false);
                      }}
                      className="text-pink-dark font-bold hover:underline cursor-pointer"
                    >
                      Đăng nhập
                    </button>
                  </>
                ) : (
                  <>
                    Chưa có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setAuthMode('register');
                        setRegisterErrorMessage(null);
                        setRegisterError(false);
                      }}
                      className="text-pink-dark font-bold hover:underline cursor-pointer"
                    >
                      Đăng ký
                    </button>
                  </>
                )}
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Login Dialog Overlay */}

      <AnimatePresence>
        {showAdminLogin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/30 backdrop-blur-xs"
              onClick={() => {
                playPop();
                setShowAdminLogin(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative bg-white w-full max-w-sm rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center ${
                adminLoginError ? 'animate-bounce border-red-400' : ''
              }`}
            >
              <h3 className="font-display text-lg font-bold text-pink-dark flex items-center justify-center gap-1.5 mb-2">
                Xác Minh Chủ Sở Hữu
              </h3>
              <p className="text-xs text-stone-400 font-medium mb-4">
                Nhập tên creator sở hữu web, mật khẩu Admin và ảnh đại diện (không cần tạo tài khoản thường).
              </p>

              <form onSubmit={handleAdminLoginSubmit} className="space-y-3">
                {adminLoginErrorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-50 border border-red-200 text-red-500 text-xs font-semibold rounded-xl py-2 px-3 text-center"
                  >
                    {adminLoginErrorMessage}
                  </motion.div>
                )}

                <div className="flex flex-col items-center gap-2 bg-pink-light/15 border border-pink-light rounded-2xl p-3">
                  <div className="relative">
                    <img
                      src={ownerAvatarDraft}
                      alt="Ảnh đại diện chủ sở hữu"
                      className="w-16 h-16 rounded-full object-cover border-2 border-pink-medium shadow-xs bg-white"
                    />
                    <span className="absolute -bottom-1 -right-1 bg-pink-dark text-white p-1 rounded-full shadow-xs">
                      <Camera size={11} />
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-pink-medium/60 hover:bg-pink-light text-pink-dark rounded-full text-[11px] font-bold cursor-pointer transition-colors">
                      <Camera size={12} />
                      <span>Up ảnh đại diện</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const compressed = await compressImageFileToAvatarDataUrl(file);
                            setOwnerAvatarPickedInModal(true);
                            setOwnerAvatarDraft(compressed);
                            setAdminLoginErrorMessage(null);
                            playPop();
                          } catch (err: any) {
                            setAdminLoginErrorMessage(err?.message || 'Không thể tải ảnh lên!');
                            playError();
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        const nextVar = ownerAvatarVariant + 1;
                        setOwnerAvatarVariant(nextVar);
                        setOwnerAvatarPickedInModal(true);
                        setOwnerAvatarDraft(getAutoAvatarUrl(OWNER_CREATOR_NAME, nextVar));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-pink-light/60 hover:bg-pink-light text-pink-dark rounded-full text-[11px] font-bold cursor-pointer transition-colors"
                    >
                      <Sparkles size={12} />
                      <span>Ảnh tự động</span>
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Tên creator sở hữu web..."
                  value={adminCreatorNameInput}
                  onChange={(e) => setAdminCreatorNameInput(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  autoFocus
                  required
                />
                <div className="relative">
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    placeholder="Mật khẩu chủ sở hữu..."
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    className="w-full px-10 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-pink-dark cursor-pointer transition-colors"
                    aria-label={showAdminPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    title={showAdminPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      setShowAdminLogin(false);
                    }}
                    className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep cursor-pointer transition-colors text-xs"
                  >
                    Xác nhận
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Update Avatar Modal (for logged-in user or verified owner) */}
      <AnimatePresence>
        {showAvatarModal && isAuthenticated && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/30 backdrop-blur-xs"
              onClick={() => {
                playPop();
                setShowAvatarModal(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white w-full max-w-xs rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center space-y-4"
            >
              <h3 className="font-display text-base font-bold text-pink-dark">
                Cập Nhật Ảnh Đại Diện
              </h3>

              <div className="flex flex-col items-center gap-3">
                <img
                  src={avatarModalDraft || activeViewerAvatar}
                  alt={activeViewerName}
                  className="w-20 h-20 rounded-full object-cover border-3 border-pink-medium shadow-sm bg-white"
                />
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <label className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border-2 border-pink-light hover:border-pink-medium text-pink-dark rounded-full text-xs font-bold cursor-pointer transition-colors">
                    <Camera size={13} />
                    <span>Chọn từ thiết bị</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const compressed = await compressImageFileToAvatarDataUrl(file);
                          setAvatarModalDraft(compressed);
                          setAvatarModalError(null);
                          playPop();
                        } catch (err: any) {
                          setAvatarModalError(err?.message || 'Không thể tải ảnh lên!');
                          playError();
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      const nextVar = avatarModalVariant + 1;
                      setAvatarModalVariant(nextVar);
                      setAvatarModalDraft(getAutoAvatarUrl(activeViewerName || 'PinkBear', nextVar));
                      setAvatarModalError(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-pink-light/60 hover:bg-pink-light text-pink-dark rounded-full text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Sparkles size={13} />
                    <span>Ảnh tự động</span>
                  </button>
                </div>
                {avatarModalError && (
                  <p className="text-[11px] font-semibold text-red-500">{avatarModalError}</p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setShowAvatarModal(false);
                  }}
                  className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={avatarModalSaving}
                  onClick={async () => {
                    const nextAvatar = avatarModalDraft || activeViewerAvatar;
                    setAvatarModalSaving(true);
                    setAvatarModalError(null);
                    try {
                      if (effectiveIsOwner) {
                        const updated: OwnerProfileState = {
                          username: OWNER_CREATOR_NAME,
                          avatarUrl: nextAvatar,
                        };
                        setOwnerProfile(updated);
                        safeSetItem(OWNER_PROFILE_KEY, JSON.stringify(updated));
                        await savePublicProfile({
                          uid: OWNER_UID,
                          displayName: OWNER_CREATOR_NAME,
                          avatarUrl: nextAvatar,
                        });
                      } else {
                        await updateUserAvatar(nextAvatar);
                      }
                      playSuccess();
                      setShowAvatarModal(false);
                      showToast('Đã cập nhật ảnh đại diện!');
                    } catch (err) {
                      console.error('Failed to update avatar', err);
                      setAvatarModalError('Không lưu được ảnh đại diện, vui lòng thử lại!');
                      playError();
                    } finally {
                      setAvatarModalSaving(false);
                    }
                  }}
                  className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep disabled:opacity-50 cursor-pointer transition-colors text-xs"
                >
                  {avatarModalSaving ? 'Đang lưu...' : 'Lưu ảnh'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Beautiful Header with animated floating bear */}
      <BearHeader
        characters={characters}
        onSelectCharacter={(selectedChar) => {
          if (!isAuthenticated) {
            requireAuth();
            return;
          }
          resetSharedCharRouting();
          setActiveSection('characters');
          setActiveTab('all');
          setFilterPrivacy('all');
          setSearchQuery(selectedChar.name);
          setHighlightedCharId(selectedChar.id);
          if (highlightTimeoutRef.current) {
            window.clearTimeout(highlightTimeoutRef.current);
          }
          highlightTimeoutRef.current = window.setTimeout(() => {
            setHighlightedCharId(null);
          }, 2400);
          showToast(`Đã chuyển đến nhân vật: ${selectedChar.name}`);
          scheduleScrollToElement(
            () => cardRefs.current[selectedChar.id] || characterGridRef.current,
            'center'
          );
        }}
        user={isAuthenticated ? { uid: activeViewerId, displayName: activeViewerName } : null}
        onRequireAuth={() => requireAuth()}
      />

      {activeSection === 'characters' ? (
        <>
      {/* Content Toolbar (Search bar + Filters + Public 'Không ai hỏi, nhưng...' button) */}
      <div ref={toolbarRef} className="w-full max-w-4xl mx-auto px-4 mb-8 z-10 relative scroll-mt-4">
        <div className="bg-white/95 backdrop-blur-xs p-5 rounded-[28px] border-2 border-pink-light shadow-md flex flex-col gap-4">
          
          {/* Top Row: Search, Privacy Dropdown, and Public 'Không ai hỏi, nhưng...' button */}
          <div className="flex flex-col lg:flex-row gap-3 justify-between items-center">
            {/* Search bar */}
            <div className="relative w-full lg:max-w-md">
              <input
                type="text"
                placeholder="Tìm kiếm nhân vật, tag"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-4 pr-9 py-2.5 border-2 border-pink-light rounded-full text-xs font-semibold text-stone-600 bg-pink-light/5 outline-none focus:border-pink-medium focus:bg-white transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setSearchQuery('');
                    setHighlightedCharId(null);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-stone-400 hover:text-pink-dark hover:bg-pink-light/40 transition-colors cursor-pointer"
                  title="Xóa từ khóa tìm kiếm"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Secondary Controls: Public 'Không ai hỏi, nhưng...' + Privacy Dropdown */}
            <div className="flex flex-wrap gap-2 items-center w-full lg:w-auto justify-between sm:justify-end">
              {/* Public 'Không ai hỏi, nhưng...' button (accessible to unauthenticated guests) */}
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setActiveSection('nobody_asked');
                  scheduleScrollToElement(() => toolbarRef.current || characterGridRef.current, 'start');

                  if (!effectiveIsOwner) {
                    const now = Date.now();
                    if (now - lastPostVisitAtRef.current >= 30_000) {
                      lastPostVisitAtRef.current = now;
                      const actorId = isAuthenticated && activeViewerId ? activeViewerId : 'guest_visitor';
                      const actorName = isAuthenticated && activeViewerName ? activeViewerName : 'Khách ghé thăm';
                      const targetPost = ownerPosts[0];
                      createOwnerNotification({
                        type: 'post_visit',
                        actorId,
                        actorName,
                        actorAvatar: isAuthenticated ? activeViewerAvatar : undefined,
                        characterId: targetPost ? targetPost.id : 'nobody_asked_feed',
                        characterName: 'Không ai hỏi, nhưng...',
                      }).catch((err) => console.error('Failed to notify post visit:', err));
                    }

                    ownerPosts.forEach((post) => {
                      const sessionKey = `pinkbear_viewed_post_${post.id}`;
                      try {
                        if (!sessionStorage.getItem(sessionKey)) {
                          sessionStorage.setItem(sessionKey, '1');
                          incrementOwnerPostViews(post.id);
                        }
                      } catch {
                        // ignore sessionStorage restrictions
                      }
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 bg-gradient-to-r from-pink-light/75 to-rose-100/80 hover:from-pink-light hover:to-rose-200/80 border-2 border-pink-medium/50 text-pink-dark px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs cursor-pointer transition-all whitespace-nowrap active:scale-95"
                title="Mở mục Không ai hỏi, nhưng... (khách không đăng nhập vẫn xem được)"
              >
                <MessageSquareQuote size={14} className="shrink-0" />
                <span>Không ai hỏi, nhưng...</span>
                {ownerPosts.length > 0 && (
                  <span className="bg-pink-dark text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full leading-tight">
                    {ownerPosts.length}
                  </span>
                )}
              </button>

              {/* Privacy Dropdown */}
              <div className="relative flex items-center bg-white border border-pink-light rounded-full px-3 py-1.5">
                <span className="text-[10px] font-bold text-pink-dark/60 mr-1.5 uppercase tracking-wide">Quyền:</span>
                <select
                  value={filterPrivacy}
                  onMouseDown={(e) => {
                    if (!isAuthenticated) {
                      e.preventDefault();
                      playPop();
                      requireAuth();
                    }
                  }}
                  onChange={(e) => {
                    if (!isAuthenticated) {
                      requireAuth();
                      return;
                    }
                    playPop();
                    setFilterPrivacy(e.target.value as any);
                  }}
                  className="text-xs font-bold text-stone-600 outline-none bg-transparent cursor-pointer pr-1"
                >
                  <option value="all">Tất cả</option>
                  <option value="public">Công khai</option>
                  <option value="private">Cần mật khẩu</option>
                </select>
              </div>
            </div>
          </div>

          {/* Bottom Row: Category Tabs */}
          <div className="flex items-center justify-start overflow-x-auto py-1 scrollbar-none border-t border-pink-light/30 pt-3">
            <div className="flex gap-1.5 bg-pink-light/10 p-1 rounded-full border border-pink-light/45">
              <button
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) { requireAuth(); return; }
                  setActiveTab('all');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'all' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Tất cả ({characters.length})
              </button>
              <button
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) { requireAuth(); return; }
                  setActiveTab('trending');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'trending' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Đang xu hướng ({characters.filter((c) => isCharacterTrending(c)).length})
              </button>
              <button
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) { requireAuth(); return; }
                  setActiveTab('recommended');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'recommended' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Mục đề cử ({characters.filter(c => (c.nominations || 0) >= 20).length})
              </button>
              <button
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) { requireAuth(); return; }
                  setActiveTab('new');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'new' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Mới đăng tải ({characters.filter((char) => isCharacterNew(char)).length})
              </button>
              {(['BG', 'BL', 'GL', 'Any-gender'] as CharacterCategory[]).map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    playPop();
                    if (!isAuthenticated) { requireAuth(); return; }
                    setActiveTab(cat);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                    activeTab === cat ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                  }`}
                >
                  {cat} ({characters.filter(char => hasCategory(char, cat)).length})
                </button>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* Grid of Characters */}
      <main ref={characterGridRef} className="w-full max-w-4xl mx-auto px-4 z-10 relative">
        {sharedCharKey && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 bg-white/95 border-2 border-pink-medium rounded-2xl px-4 py-2.5 shadow-xs">
            <span className="text-xs font-bold text-pink-dark">
              Đang hiển thị nhân vật từ liên kết được chia sẻ
            </span>
            <button
              type="button"
              onClick={clearSharedCharKey}
              className="px-3 py-1 bg-pink-light hover:bg-pink-medium text-pink-dark hover:text-white rounded-full text-xs font-bold transition-colors cursor-pointer"
            >
              Xem tất cả nhân vật
            </button>
          </div>
        )}
        <AnimatePresence mode="popLayout">
          {sortedCharacters.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white/80 backdrop-blur-xs rounded-[32px] border-3 border-dashed border-pink-medium p-12 text-center"
            >
              <h3 className="font-display text-lg font-bold text-pink-dark">Chưa có nhân vật nào phù hợp!</h3>
              <p className="text-xs text-stone-400 mt-1 max-w-xs mx-auto">
                {effectiveIsOwner
                  ? 'Hãy thử đổi từ khóa tìm kiếm hoặc nhấn vào nút dấu cộng phía dưới để đăng tải thêm nhé!'
                  : 'Hãy thử đổi từ khóa tìm kiếm hoặc chuyển sang mục khác nhé!'}
              </p>
            </motion.div>
          ) : (
            <motion.div 
              className="grid grid-cols-2 gap-3 sm:gap-4"
            >
              {sortedCharacters.map((char) => (
                <CharacterCard
                  key={char.id}
                  character={char}
                  isOwner={effectiveIsOwner}
                  isAuthenticated={isAuthenticated}
                  isHighlighted={highlightedCharId === char.id}
                  isNameUnderlined={underlinedCharId === char.id}
                  cardRef={(el) => {
                    if (el) {
                      cardRefs.current[char.id] = el;
                    } else {
                      delete cardRefs.current[char.id];
                    }
                  }}
                  onRequireAuth={() => requireAuth()}
                  onOpenDetail={openCharacterDetail}
                  onNominate={handleNominate}
                  onOpenComments={(selectedChar) => {
                    if (!isAuthenticated) {
                      requireAuth();
                      return;
                    }
                    setActiveCommentChar(selectedChar);
                  }}
                  onCopyLink={(charName) => showToast(`Đã sao chép liên kết nhân vật ${charName}!`)}
                  onTagClick={(tag) => {
                    if (!isAuthenticated) {
                      requireAuth();
                      return;
                    }
                    resetSharedCharRouting();
                    setActiveTab('all');
                    setFilterPrivacy('all');
                    setHighlightedCharId(null);
                    setSearchQuery(tag);
                    showToast(`Đang lọc theo hashtag: ${tag}`);
                    scheduleScrollToElement(
                      () => toolbarRef.current || characterGridRef.current,
                      'start'
                    );
                  }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
        </>
      ) : (
        <NobodyAskedSection
          posts={ownerPosts}
          isLoading={ownerPostsLoading}
          isOwner={effectiveIsOwner}
          isAuthenticated={isAuthenticated}
          viewerId={activeViewerId}
          viewerName={activeViewerName}
          viewerAvatar={activeViewerAvatar}
          ownerAvatar={ownerProfile.avatarUrl}
          ownerName={OWNER_CREATOR_NAME}
          focusedPostId={focusedPostId}
          openCommentsForPostId={openCommentsForPostId}
          onClearFocus={() => {
            setFocusedPostId(null);
            setOpenCommentsForPostId(null);
          }}
          onRequireAuth={() => requireAuth()}
          onBack={() => setActiveSection('characters')}
          onCreatePost={async ({ content, imageUrl }) => {
            await createOwnerPost({
              authorId: OWNER_UID,
              authorName: OWNER_CREATOR_NAME,
              authorAvatar: ownerProfile.avatarUrl,
              content,
              imageUrl,
            });
            showToast('Đã đăng bài vào mục Không ai hỏi, nhưng...!');
          }}
          onUpdatePost={async (postId, { content, imageUrl }) => {
            await updateOwnerPost(postId, {
              content,
              imageUrl,
              authorName: OWNER_CREATOR_NAME,
              authorAvatar: ownerProfile.avatarUrl,
            });
            showToast('Đã cập nhật bài viết!');
          }}
          onDeletePost={async (postId) => {
            await deleteOwnerPost(postId);
            showToast('Đã xóa bài viết!');
          }}
          onToggleLike={async (post) => {
            const result = await toggleOwnerPostLike({
              post,
              userId: activeViewerId,
            });
            if (result.liked && !effectiveIsOwner) {
              createOwnerNotification({
                type: 'post_like',
                actorId: activeViewerId,
                actorName: activeViewerName,
                actorAvatar: activeViewerAvatar,
                characterId: post.id,
                characterName: getPostSnippet(post),
              }).catch((err) => console.error('Failed to notify post like:', err));
            }
          }}
          onCommentAdded={(post, commentContent) => {
            if (!effectiveIsOwner) {
              createOwnerNotification({
                type: 'post_comment',
                actorId: activeViewerId,
                actorName: activeViewerName,
                actorAvatar: activeViewerAvatar,
                characterId: post.id,
                characterName: getPostSnippet(post),
                replyContent: commentContent.slice(0, 300),
              }).catch((err) => console.error('Failed to notify post comment:', err));
            }
          }}
        />
      )}

      {/* Footer disclaimer and credit */}
      <footer className="w-full max-w-4xl mx-auto px-4 text-center mt-16 text-stone-500 text-xs font-semibold leading-relaxed">
        <p>
          Chúc các bạn có trải nghiệm vui vẻ khi ở nhà mình. Nếu muốn phản hồi, vui lòng liên hệ qua fanpage &ldquo;
          <a
            href="https://www.facebook.com/share/1AGhvo4WtK/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!isAuthenticated) {
                e.preventDefault();
                playPop();
                requireAuth();
              }
            }}
            className="text-blue-600 hover:text-blue-700 underline font-bold transition-colors"
          >
            Phục Hi Đinh – Fluoxetine
          </a>
          &rdquo;
        </p>
      </footer>

      {/* Add / Edit Character Modal */}
      <AddCharacterModal
        isOpen={effectiveIsOwner && showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingCharacter(null);
        }}
        onSubmit={handleFormSubmit}
        editingCharacter={editingCharacter}
      />

      {/* Character Full Detail Modal (opening counts as a character visit) */}
      <CharacterDetailModal
        character={
          isAuthenticated && activeDetailChar
            ? characters.find((c) => c.id === activeDetailChar.id) || activeDetailChar
            : null
        }
        isOwner={effectiveIsOwner}
        isAuthenticated={isAuthenticated}
        onClose={() => setActiveDetailChar(null)}
        onRequireAuth={() => requireAuth()}
        onDelete={handleDeleteRequest}
        onEdit={handleEditRequest}
        onNominate={handleNominate}
        onOpenComments={(selectedChar) => {
          if (!isAuthenticated) {
            requireAuth();
            return;
          }
          setActiveCommentChar(selectedChar);
        }}
        onTagClick={(tag) => {
          if (!isAuthenticated) {
            requireAuth();
            return;
          }
          resetSharedCharRouting();
          setActiveTab('all');
          setFilterPrivacy('all');
          setHighlightedCharId(null);
          setSearchQuery(tag);
          showToast(`Đang lọc theo hashtag: ${tag}`);
          scheduleScrollToElement(
            () => toolbarRef.current || characterGridRef.current,
            'start'
          );
        }}
        onCopyLink={(charName) => showToast(`Đã sao chép liên kết nhân vật ${charName}!`)}
      />

      {/* Comments Modal */}
      <CommentsModal
        character={isAuthenticated ? activeCommentChar : null}
        onClose={() => setActiveCommentChar(null)}
        viewerId={activeViewerId}
        viewerName={activeViewerName}
        viewerAvatar={activeViewerAvatar}
        isOwner={effectiveIsOwner}
        onCountChange={(characterId, nextCount) => {
          setCharacters((prev) =>
            prev.map((c) => (c.id === characterId ? { ...c, commentsCount: nextCount } : c))
          );
          setActiveCommentChar((prev) =>
            prev && prev.id === characterId ? { ...prev, commentsCount: nextCount } : prev
          );
        }}
      />

      {/* Account Settings Modal (only for registered regular accounts) */}
      <AccountSettingsModal
        isOpen={!effectiveIsOwner && !!user && showAccountSettings}
        onClose={() => setShowAccountSettings(false)}
        currentUsername={user?.displayName || ''}
        onUpdateUsername={async (nextUsername) => {
          const updated = await updateUserUsername(nextUsername);
          showToast(`Đã đổi username thành ${formatCompactName(updated.displayName || nextUsername, 5)}!`);
        }}
        onUpdatePassword={async (currPass, nextPass) => {
          await updateUserPassword(currPass, nextPass);
          showToast('Đã đổi mật khẩu thành công!');
        }}
      />

      {/* Floating Add Button (+) - Owner Only */}
      {effectiveIsOwner && (
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={handlePlusBtnClick}
          className="fixed bottom-8 right-8 w-14 h-14 bg-pink-dark hover:bg-pink-deep text-white rounded-full flex items-center justify-center cursor-pointer shadow-lg shadow-pink-dark/30 z-40 transition-all border-3 border-pink-light"
          title="Đăng tải nhân vật mới"
        >
          <span className="text-2xl font-bold leading-none">+</span>
        </motion.button>
      )}
    </div>
  );
}
