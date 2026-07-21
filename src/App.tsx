import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Search, SlidersHorizontal, Heart, Sparkles, 
  Music, Volume2, VolumeX, Shield, ShieldCheck, LogOut, 
  Share2, Key, Info, HelpCircle, Check, Coffee
} from 'lucide-react';

import { Character } from './types';
import BearHeader from './components/BearHeader';
import CharacterCard from './components/CharacterCard';
import AddCharacterModal from './components/AddCharacterModal';
import { 
  playPop, playSuccess, playUnlock, playError, 
  toggleBackgroundMusic, isMusicPlayingState 
} from './utils/audio';

// Default cute characters with rich attributes
const DEFAULT_CHARACTERS: Character[] = [
  { 
    id: '1', 
    name: 'Mofurun', 
    emoji: '🧸', 
    topic: 'Gấu bông ma thuật',
    tags: ['#GấuBông', '#MaThuật', '#KẹoNgọt'],
    imageUrl: 'https://images.unsplash.com/photo-1559251606-c623743a6d76?auto=format&fit=crop&q=80&w=400',
    shortDesc: 'Biết bay, thơm lừng mùi bánh ngọt dâu tây mới nướng.',
    desc: 'Bé gấu bông sinh ra từ tinh thể kẹo ngọt mộng mơ. Có thể trò chuyện với muôn loài và giúp xua tan những giấc mơ buồn của bạn.',
    fullContent: 'Bé gấu bông sinh ra từ tinh thể kẹo ngọt mộng mơ. Có thể trò chuyện với muôn loài và giúp xua tan những giấc mơ buồn của bạn.\n\nHướng dẫn chăm sóc:\n- Ôm bé mỗi tối trước khi đi ngủ.\n- Đút cho bé ăn bánh quy mật ong tưởng tượng nhé!',
    linkUrl: 'https://vi.wikipedia.org/wiki/Pretty_Cure',
    privacy: 'public', 
    createdAt: '2026-07-20T08:00:00.000Z',
    isTrending: true,
    isRecommended: false
  },
  { 
    id: '2', 
    name: 'Thỏ Hồng Bánh Ngọt', 
    emoji: '🐰', 
    topic: 'Thỏ bông ngọt ngào',
    tags: ['#ThỏBông', '#TiệcTrà', '#QuýTộc'],
    imageUrl: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&q=80&w=400',
    shortDesc: 'Thích đầm xếp ly ren, thích uống trà chiều thảo mộc.',
    desc: 'Một tiểu thư thỏ quý tộc từ Vương quốc Kẹo Bông. Thường xuyên tổ chức các buổi tiệc trà chiều lãng mạn cho các bạn gấu hồng cùng tham gia.',
    fullContent: 'Một tiểu thư thỏ quý tộc từ Vương quốc Kẹo Bông. Thường xuyên tổ chức các buổi tiệc trà chiều lãng mạn cho các bạn gấu hồng cùng tham gia.\n\nSở thích đặc biệt:\n- Sưu tầm ấm trà gốm sứ mini.\n- May váy xếp ly cho búp bê.',
    linkUrl: 'https://shopee.vn',
    privacy: 'public', 
    createdAt: '2026-07-20T08:15:00.000Z',
    isTrending: false,
    isRecommended: true
  },
  { 
    id: '3', 
    name: 'Gấu Dâu Tây Ôm Tim', 
    emoji: '🍓', 
    topic: 'Yêu thích nhất',
    tags: ['#GấuDâu', '#YêuThích', '#ẤmÁp'],
    imageUrl: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80&w=400',
    shortDesc: 'Tỏa mùi sữa dâu ngọt ngào, thỉnh thoảng hờn dỗi nhẹ.',
    desc: 'Luôn muốn ôm chặt lấy bạn để sưởi ấm tâm hồn bạn sau những giờ học tập và làm việc căng thẳng.',
    fullContent: 'Luôn muốn ôm chặt lấy bạn để sưởi ấm tâm hồn bạn sau những giờ học tập và làm việc căng thẳng.\n\nĐiểm đáng yêu:\n- Khi bóp nhẹ vào tai, bé sẽ phát ra tiếng bíp bíp siêu vui nhộn.\n- Đôi má thêu nổi hình trái tim đỏ rực rỡ.',
    linkUrl: 'https://instagram.com',
    privacy: 'public', 
    createdAt: '2026-07-20T08:30:00.000Z',
    isTrending: true,
    isRecommended: true
  },
  { 
    id: '4', 
    name: 'Mèo Thần Bí Candy', 
    emoji: '🐱', 
    topic: 'Cố vấn phép thuật',
    tags: ['#MèoMáy', '#CổTích', '#PhépThuật'],
    imageUrl: 'https://images.unsplash.com/photo-1513360309081-36f5e878fc11?auto=format&fit=crop&q=80&w=400',
    shortDesc: 'Canh giữ rương kẹo phép thuật lấp lánh.',
    desc: 'Candy bảo mật rương báu kẹo phép thuật màu cầu vồng. Để trò chuyện với Candy, bạn cần biết mật khẩu mở khóa.',
    fullContent: 'Candy bảo mật rương báu kẹo phép thuật màu cầu vồng. Để trò chuyện với Candy, bạn cần biết mật khẩu mở khóa.\n\nPhép thuật sở hữu:\n- Tạo ra bong bóng biết bay.\n- Biến nước lọc thành nước ngọt vị dâu xí muội!',
    privacy: 'private', 
    password: '123', 
    createdAt: '2026-07-20T08:45:00.000Z',
    isTrending: false,
    isRecommended: true
  }
];

export default function App() {
  // --- Character State ---
  const [characters, setCharacters] = useState<Character[]>(() => {
    const saved = localStorage.getItem('my_characters');
    return saved ? JSON.parse(saved) : DEFAULT_CHARACTERS;
  });

  // Save to LocalStorage
  useEffect(() => {
    localStorage.setItem('my_characters', JSON.stringify(characters));
  }, [characters]);

  // --- Filtering & Sorting State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPrivacy, setFilterPrivacy] = useState<'all' | 'public' | 'private'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'alphabetical'>('newest');
  const [activeTab, setActiveTab] = useState<'all' | 'trending' | 'recommended' | 'new'>('all');

  // --- Owner (Admin) Session State ---
  const [isOwner, setIsOwner] = useState(() => {
    return localStorage.getItem('pink_bear_owner_session') === 'true';
  });
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminLoginError, setAdminLoginError] = useState(false);

  // --- Modal & Editing States ---
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);

  // --- Audio State ---
  const [isMusicOn, setIsMusicOn] = useState(true);

  useEffect(() => {
    toggleBackgroundMusic(true);
  }, []);

  // --- Toast Feedback ---
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // --- Audio Toggle ---
  const handleMusicToggle = () => {
    playPop();
    const newState = !isMusicOn;
    setIsMusicOn(newState);
    toggleBackgroundMusic(newState);
    // Removed showToast notification here
  };

  // --- Admin Login/Logout ---
  const handleAdminLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasswordInput === 'iamtotumac') {
      setIsOwner(true);
      localStorage.setItem('pink_bear_owner_session', 'true');
      setShowAdminLogin(false);
      setAdminPasswordInput('');
      setAdminLoginError(false);
      playUnlock();
      showToast('🔑 Chào mừng Chủ sở hữu quay trở lại!');
    } else {
      setAdminLoginError(true);
      playError();
      setTimeout(() => setAdminLoginError(false), 800);
    }
  };

  const handleAdminLogout = () => {
    playPop();
    setIsOwner(false);
    localStorage.removeItem('pink_bear_owner_session');
    showToast('🔒 Đã thoát chế độ Chủ sở hữu.');
  };

  // --- "+" Button click (Prompts for owner password if not logged in) ---
  const handlePlusBtnClick = () => {
    playPop();
    if (isOwner) {
      setEditingCharacter(null);
      setShowAddModal(true);
    } else {
      setShowAdminLogin(true);
      showToast('🔒 Hãy xác nhận Chủ sở hữu để đăng tải!');
    }
  };

  // --- Form Submit: Create or Update Character ---
  const handleFormSubmit = (characterData: Omit<Character, 'id' | 'createdAt'>) => {
    if (editingCharacter) {
      // Edit mode
      setCharacters(prev =>
        prev.map(c =>
          c.id === editingCharacter.id
            ? { ...c, ...characterData }
            : c
        )
      );
      showToast('✏️ Cập nhật thông tin bé thành công!');
    } else {
      // Create mode
      const newChar: Character = {
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
        ...characterData,
      };
      setCharacters(prev => [newChar, ...prev]);
      showToast('✨ Đã đón bé mới về vương quốc!');
    }
    setEditingCharacter(null);
  };

  // --- Edit Card Request ---
  const handleEditRequest = (char: Character) => {
    setEditingCharacter(char);
    setShowAddModal(true);
  };

  // --- Delete Card Request ---
  const handleDeleteRequest = (id: string) => {
    setCharacters(prev => prev.filter(c => c.id !== id));
    showToast('🗑️ Đã tiễn bé về đảo mây hồng.');
  };

  // --- Handle Nomination ---
  const handleNominate = (id: string) => {
    // Check if the user has already nominated this character (stored in localStorage)
    const userVotesStr = localStorage.getItem('my_user_votes');
    const userVotes: Record<string, number> = userVotesStr ? JSON.parse(userVotesStr) : {};
    
    const currentVotes = userVotes[id] || 0;
    if (currentVotes >= 2) {
      showToast('💕 Bạn đã hết lượt đề cử cho bé này rồi (Tối đa 2 lần)!');
      return;
    }

    setCharacters(prev =>
      prev.map(c =>
        c.id === id ? { ...c, nominations: (c.nominations || 0) + 1 } : c
      )
    );
    
    // Update user votes
    userVotes[id] = currentVotes + 1;
    localStorage.setItem('my_user_votes', JSON.stringify(userVotes));
    
    showToast('💕 Cảm ơn bạn đã đề cử!');
  };

  // --- Copy invitation link ---
  const handleCopyLink = () => {
    playPop();
    navigator.clipboard.writeText(window.location.href);
    showToast('🔗 Đã sao chép liên kết thế giới gấu hồng!');
  };

  // --- Filtered and Sorted Characters ---
  const filteredCharacters = characters.filter(char => {
    // Search match across multiple fields
    const tagsString = char.tags ? char.tags.join(' ') : '';
    const text = (
      char.name + ' ' + 
      (char.desc || '') + ' ' + 
      (char.shortDesc || '') + ' ' + 
      (char.topic || '') + ' ' + 
      (char.fullContent || '') + ' ' +
      tagsString
    ).toLowerCase();
    const matchesSearch = text.includes(searchQuery.toLowerCase());

    // Privacy match
    const matchesPrivacy = 
      filterPrivacy === 'all' || 
      (filterPrivacy === 'public' && char.privacy === 'public') ||
      (filterPrivacy === 'private' && char.privacy === 'private');

    // Tab match
    let matchesTab = true;
    const nominations = char.nominations || 0;
    if (activeTab === 'trending') {
      matchesTab = nominations >= 5 && nominations < 20;
    } else if (activeTab === 'recommended') {
      matchesTab = nominations >= 20;
    } else if (activeTab === 'new') {
      // Show newest items. We show items created in the last 30 days
      // or explicitly marked as new.
      const ageInMs = Date.now() - new Date(char.createdAt).getTime();
      const ageInDays = ageInMs / (1000 * 60 * 60 * 24);
      matchesTab = !!char.isNew || (ageInDays >= 0 && ageInDays <= 30);
    }

    return matchesSearch && matchesPrivacy && matchesTab;
  });

  const sortedCharacters = [...filteredCharacters].sort((a, b) => {
    const activeSort = activeTab === 'new' ? 'newest' : sortBy;
    if (activeSort === 'newest') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    } else if (activeSort === 'oldest') {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    } else {
      return a.name.localeCompare(b.name, 'vi');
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

      {/* Sweet Custom Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-white/95 border-3 border-pink-medium text-pink-dark px-6 py-3 rounded-full shadow-xl font-bold text-xs flex items-center gap-2"
          >
            <Sparkles size={14} className="text-pink-accent animate-spin" />
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upper Utility Navbar (Audio / Owner login) */}
      <nav className="w-full max-w-5xl mx-auto px-4 py-4 flex justify-between items-center z-20 relative">
        {/* Left: Interactive Custom Music Box Radio */}
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleMusicToggle}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              isMusicOn
                ? 'bg-pink-accent border-pink-dark text-white'
                : 'bg-white border-pink-light text-pink-accent hover:border-pink-medium'
            }`}
          >
            {isMusicOn ? (
              <>
                <Volume2 size={14} className="animate-bounce" />
                <span>Hộp Nhạc: Bật</span>
                <span className="flex gap-0.5 ml-1">
                  <span className="w-1 h-2 bg-white animate-pulse"></span>
                  <span className="w-1 h-3 bg-white animate-pulse delay-75"></span>
                  <span className="w-1 h-1.5 bg-white animate-pulse delay-150"></span>
                </span>
              </>
            ) : (
              <>
                <VolumeX size={14} />
                <span>Hộp Nhạc: Tắt</span>
              </>
            )}
          </motion.button>
        </div>

        {/* Right: Owner/Admin controls & Sharing */}
        <div className="flex items-center gap-2">
          {/* Share button */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCopyLink}
            className="p-2 bg-white hover:bg-pink-light text-pink-dark border-2 border-pink-light hover:border-pink-medium rounded-full cursor-pointer transition-colors shadow-xs"
            title="Chia sẻ liên kết thế giới gấu"
          >
            <Share2 size={16} />
          </motion.button>

          {/* Owner Session status indicator */}
          <AnimatePresence mode="wait">
            {isOwner ? (
              <motion.div
                key="owner-active"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-1.5 bg-emerald-50 border-2 border-emerald-300 text-emerald-600 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs"
              >
                <ShieldCheck size={14} />
                <span className="hidden sm:inline">Chủ sở hữu</span>
                <button
                  onClick={handleAdminLogout}
                  className="ml-1 p-0.5 hover:bg-emerald-100 rounded text-emerald-700 cursor-pointer"
                  title="Thoát chế độ Chủ sở hữu"
                >
                  <LogOut size={12} />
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
                className="flex items-center gap-1.5 bg-white border-2 border-pink-light hover:border-pink-medium text-stone-500 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all shadow-xs"
              >
                <Key size={14} className="text-stone-400" />
                <span>Xác nhận Chủ sở hữu</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </nav>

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
                <Key size={18} /> Xác Minh Chủ Sở Hữu
              </h3>
              <p className="text-xs text-stone-400 font-medium mb-4">
                Nhập mật khẩu Admin để truy cập quyền thêm, sửa, xóa nhân vật.<br/>
              </p>

              <form onSubmit={handleAdminLoginSubmit} className="space-y-3">
                <input
                  type="password"
                  placeholder="Mật khẩu chủ sở hữu..."
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  autoFocus
                />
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

      {/* Main Beautiful Header with animated floating bear */}
      <BearHeader characters={characters} onSelectCharacter={(name) => setSearchQuery(name)} />

      {/* Content Toolbar (Search bar + Filters + Add button) */}
      <div className="w-full max-w-4xl mx-auto px-4 mb-8 z-10 relative">
        <div className="bg-white/95 backdrop-blur-xs p-5 rounded-[28px] border-2 border-pink-light shadow-md flex flex-col gap-4">
          
          {/* Top Row: Search and Privacy/Sort controls */}
          <div className="flex flex-col lg:flex-row gap-4 justify-between items-center">
            {/* Search bar */}
            <div className="relative w-full lg:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-pink-accent" size={16} />
              <input
                type="text"
                placeholder="Tìm kiếm gấu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border-2 border-pink-light rounded-full text-xs font-semibold text-stone-600 bg-pink-light/5 outline-none focus:border-pink-medium focus:bg-white transition-all"
              />
            </div>

            {/* Secondary Controls: Privacy Dropdown */}
            <div className="flex flex-wrap gap-2 items-center w-full lg:w-auto justify-end">
              {/* Privacy Dropdown */}
              <div className="relative flex items-center bg-white border border-pink-light rounded-full px-3 py-1.5">
                <span className="text-[10px] font-bold text-pink-dark/60 mr-1.5 uppercase tracking-wide">Quyền:</span>
                <select
                  value={filterPrivacy}
                  onChange={(e) => {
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
                onClick={() => { playPop(); setActiveTab('all'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'all' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Tất cả ({characters.length})
              </button>
              <button
                onClick={() => { playPop(); setActiveTab('trending'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'trending' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Đang xu hướng ({characters.filter(c => (c.nominations || 0) >= 5 && (c.nominations || 0) < 20).length})
              </button>
              <button
                onClick={() => { playPop(); setActiveTab('recommended'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'recommended' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Mục đề cử ({characters.filter(c => (c.nominations || 0) >= 20).length})
              </button>
              <button
                onClick={() => { playPop(); setActiveTab('new'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'new' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Mới đăng tải ({characters.filter(char => {
                  const ageInMs = Date.now() - new Date(char.createdAt).getTime();
                  const ageInDays = ageInMs / (1000 * 60 * 60 * 24);
                  return !!char.isNew || (ageInDays >= 0 && ageInDays <= 30);
                }).length})
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Grid of Characters */}
      <main className="w-full max-w-4xl mx-auto px-4 z-10 relative">
        <AnimatePresence mode="popLayout">
          {sortedCharacters.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white/80 backdrop-blur-xs rounded-[32px] border-3 border-dashed border-pink-medium p-12 text-center"
            >
              <span className="text-5xl select-none block mb-3">🧸</span>
              <h3 className="font-display text-lg font-bold text-pink-dark">Chưa có chú gấu hồng nào phù hợp!</h3>
              <p className="text-xs text-stone-400 mt-1 max-w-xs mx-auto">
                Hãy thử đổi từ khóa tìm kiếm hoặc nhấn vào nút dấu cộng phía dưới để đăng tải thêm nhé!
              </p>
            </motion.div>
          ) : (
            <motion.div 
              layout
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6"
            >
              {sortedCharacters.map((char) => (
                <CharacterCard
                  key={char.id}
                  character={char}
                  isOwner={isOwner}
                  onDelete={handleDeleteRequest}
                  onEdit={handleEditRequest}
                  onNominate={handleNominate}
                  onTagClick={(tag) => setSearchQuery(tag)}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer disclaimer and credit */}
      <footer className="w-full max-w-4xl mx-auto px-4 text-center mt-16 text-stone-400 text-xs font-semibold">
        <div className="flex justify-center items-center gap-2 mb-2">
          <Heart size={12} className="text-pink-accent fill-current animate-pulse" />
          <span>Thế Giới Gấu Hồng Pastel &copy; {new Date().getFullYear()}</span>
        </div>
        <p className="text-[10px] opacity-80 flex items-center justify-center gap-1">
          <Coffee size={10} /> Được thiết kế dành cho những tâm hồn mơ mộng và đáng yêu.
        </p>
      </footer>

      {/* Add / Edit Character Modal */}
      <AddCharacterModal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingCharacter(null);
        }}
        onSubmit={handleFormSubmit}
        editingCharacter={editingCharacter}
      />

      {/* Floating Add Button (+) */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={handlePlusBtnClick}
        className="fixed bottom-8 right-8 w-14 h-14 bg-pink-dark hover:bg-pink-deep text-white rounded-full flex items-center justify-center cursor-pointer shadow-lg shadow-pink-dark/30 z-40 transition-all border-3 border-pink-light"
        title="Chỉ dành cho Chủ sở hữu để đăng tải"
      >
        <Plus size={28} />
      </motion.button>
    </div>
  );
}
