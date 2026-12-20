import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Copy, Check, Plus, Trash2 } from 'lucide-react';
import { Character, CharacterCategory, CharacterExtraLink } from '../types';
import { playPop, playSuccess } from '../utils/audio';
import { getGoogleDriveDirectLink } from '../utils/drive';
import { slugifyCharacterName, buildCharacterShareUrl } from '../utils/characterLink';
import { normalizePasswordAnswer } from '../utils/passwordAnswer';

const MIN_ANY_GENDER_LINKS = 4;
const createEmptyExtraLinks = (): CharacterExtraLink[] =>
  Array.from({ length: MIN_ANY_GENDER_LINKS }, () => ({ label: '', url: '' }));

interface AddCharacterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (characterData: Omit<Character, 'id' | 'createdAt'>) => void;
  editingCharacter: Character | null;
}

const QUICK_TAG_SUGGESTIONS = [
  '#GấuBông', '#ThỏHồng', '#MèoMáy', '#YêuThích', '#PhépThuật', '#QuàKỷNiệm', '#BôngMềm', '#ĐángYêu'
];

export default function AddCharacterModal({ isOpen, onClose, onSubmit, editingCharacter }: AddCharacterModalProps) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(''); // default hidden representation
  const [tagInput, setTagInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [fullContent, setFullContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [creatorUrl, setCreatorUrl] = useState('');
  const [customLink, setCustomLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [passwordQuestion, setPasswordQuestion] = useState('');
  const [password, setPassword] = useState('');
  const [isTrending, setIsTrending] = useState(false);
  const [isRecommended, setIsRecommended] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [categories, setCategories] = useState<CharacterCategory[]>([]);
  const [extraLinks, setExtraLinks] = useState<CharacterExtraLink[]>(createEmptyExtraLinks);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize when editing character changes
  useEffect(() => {
    if (editingCharacter) {
      setName(editingCharacter.name);
      setEmoji(editingCharacter.emoji || '');
      
      // Load tags
      if (editingCharacter.tags && editingCharacter.tags.length > 0) {
        setTagInput(editingCharacter.tags.join(' '));
      } else if (editingCharacter.topic) {
        const legacyTag = editingCharacter.topic.startsWith('#') 
          ? editingCharacter.topic 
          : `#${editingCharacter.topic}`;
        setTagInput(legacyTag);
      } else {
        setTagInput('');
      }
      
      setImageUrl(editingCharacter.imageUrl || '');
      setShortDesc(editingCharacter.shortDesc || '');
      setFullContent(editingCharacter.fullContent || editingCharacter.desc || '');
      setLinkUrl(editingCharacter.linkUrl || '');
      setCreatorUrl(editingCharacter.creatorUrl || '');
      setCustomLink(editingCharacter.customLink || '');
      setCopiedLink(false);
      setPrivacy(editingCharacter.privacy);
      setPasswordQuestion(editingCharacter.passwordQuestion || '');
      setPassword(editingCharacter.password || '');
      setIsTrending(editingCharacter.isTrending || false);
      setIsRecommended(editingCharacter.isRecommended || false);
      setIsNew(editingCharacter.isNew || false);
      setCategories(editingCharacter.categories || []);
      const existingExtra = Array.isArray(editingCharacter.extraLinks)
        ? editingCharacter.extraLinks.map((item) => ({
            label: item.label || '',
            url: item.url || '',
          }))
        : [];
      while (existingExtra.length < MIN_ANY_GENDER_LINKS) {
        existingExtra.push({ label: '', url: '' });
      }
      setExtraLinks(existingExtra);
    } else {
      // Reset form
      setName('');
      setEmoji('');
      setTagInput('');
      setImageUrl('');
      setShortDesc('');
      setFullContent('');
      setLinkUrl('');
      setCreatorUrl('');
      setCustomLink('');
      setCopiedLink(false);
      setPrivacy('public');
      setPasswordQuestion('');
      setPassword('');
      setIsTrending(false);
      setIsRecommended(false);
      setIsNew(true); // Default to new for newly added
      setCategories([]);
      setExtraLinks(createEmptyExtraLinks());
    }
  }, [editingCharacter, isOpen]);

  // Click suggestion to add tag
  const handleAddSuggestedTag = (suggested: string) => {
    playPop();
    setTagInput((prev) => {
      const currentTags = prev.split(/\s+/).filter(Boolean);
      if (!currentTags.includes(suggested)) {
        return [...currentTags, suggested].join(' ');
      }
      return prev;
    });
  };

  // Handle phone & desktop file upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Soft alert if file > 2MB (prevents localstorage quota limits)
    if (file.size > 5 * 1024 * 1024) {
      alert('Kích thước ảnh lớn quá (tối đa 5MB thôi bạn nhé để lưu trữ mượt mà)!');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        setImageUrl(dataUrl);
        playSuccess();
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const triggerFileSelect = () => {
    playPop();
    fileInputRef.current?.click();
  };

  const handleRemoveUploadedImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    playPop();
    setImageUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const hasAnyGender =
    categories.includes('Any-gender') ||
    tagInput
      .split(/\s+/)
      .filter(Boolean)
      .some((t) => t.toLowerCase().replace(/^#/, '').replace(/[^a-z0-9]/g, '') === 'anygender');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedTags = tagInput
      .split(/\s+/)
      .filter(Boolean)
      .map(t => t.startsWith('#') ? t : `#${t}`);

    const cleanedExtraLinks = hasAnyGender
      ? extraLinks
          .map((item, idx) => ({
            label: item.label?.trim() || `Liên kết ${idx + 1}`,
            url: item.url.trim(),
          }))
          .filter((item) => item.url.length > 0)
      : [];

    const normalizedAnswer = privacy === 'private' ? normalizePasswordAnswer(password) : '';
    if (privacy === 'private' && (!passwordQuestion.trim() || !normalizedAnswer)) {
      return;
    }

    onSubmit({
      name,
      emoji,
      tags: parsedTags,
      shortDesc: shortDesc.trim() || undefined,
      desc: fullContent.trim(), // fallback
      fullContent: fullContent.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      linkUrl: linkUrl.trim() || undefined,
      creatorUrl: creatorUrl.trim() || undefined,
      extraLinks: cleanedExtraLinks.length > 0 ? cleanedExtraLinks : editingCharacter ? [] : undefined,
      customLink: customLink.trim() || undefined,
      privacy,
      passwordQuestion: privacy === 'private' ? passwordQuestion.trim() : '',
      password: normalizedAnswer,
      isTrending,
      isRecommended,
      isNew,
      categories: categories.length > 0 ? categories : undefined,
    });
    
    playSuccess();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        {/* Backdrop filter blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            playPop();
            onClose();
          }}
          className="absolute inset-0 bg-stone-900/40 backdrop-blur-md"
        />

        {/* Modal content body */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative bg-white w-full max-w-lg rounded-[32px] border-4 border-pink-medium p-6 md:p-8 shadow-2xl z-10 max-h-[90vh] overflow-y-auto custom-scrollbar"
        >
          {/* Close button */}
          <button
            onClick={() => {
              playPop();
              onClose();
            }}
            className="absolute top-5 right-5 px-3 py-1.5 rounded-full bg-pink-light hover:bg-pink-medium text-pink-dark text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
          >
            Đóng
          </button>

          {/* Modal Header */}
          <div className="text-center mb-6">
            <span className="inline-block bg-pink-light text-pink-dark text-xs font-bold px-3 py-1 rounded-full mb-2">
              {editingCharacter ? 'Chỉnh sửa' : 'Thêm mới'}
            </span>
            <h2 className="font-display text-2xl font-bold text-pink-dark flex items-center justify-center gap-2">
              {editingCharacter ? 'Sửa Nhân Vật' : 'Đăng Tải Nhân Vật'}
            </h2>
            <p className="text-xs text-stone-400 font-medium mt-1">
              {editingCharacter ? 'Cập nhật lại thông tin người bạn gấu hồng' : 'Tạo thêm một người bạn gấu hồng dễ thương mới'}
            </p>
          </div>

          {/* Modal Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Character Name */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Tên nhân vật *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                placeholder="Ví dụ: Mofurun, Bunny Pink, v.v..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-sm font-medium text-stone-700 bg-pink-light/10"
              />
            </div>

            {/* Tags Input (Each space is a new tag) */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Tags (Cách nhau bởi khoảng trắng)
              </label>
              <input
                type="text"
                placeholder="Ví dụ: #gau_bong #thohong"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-sm font-medium text-stone-700 bg-pink-light/10"
              />
              
              {/* Suggestions */}
              <div className="mt-2 flex flex-wrap gap-1 items-center">
                <span className="text-[10px] text-stone-400 font-bold block">Gợi ý tag sẵn:</span>
                {QUICK_TAG_SUGGESTIONS.map((sTag) => {
                  const currentTags = tagInput.split(/\s+/).filter(Boolean);
                  const isIncluded = currentTags.includes(sTag);
                  return (
                    <button
                      key={sTag}
                      type="button"
                      onClick={() => handleAddSuggestedTag(sTag)}
                      disabled={isIncluded}
                      className={`text-[9px] px-2 py-0.5 rounded-full font-bold border transition-colors ${
                        isIncluded
                          ? 'bg-stone-100 text-stone-300 border-stone-200 cursor-not-allowed'
                          : 'bg-pink-light/30 text-pink-dark hover:bg-pink-light border-pink-medium/10'
                      }`}
                    >
                      {sTag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Portrait Image File Upload & URL */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Ảnh đại diện (Kết nối Google Drive / Tải lên / Dán URL)
              </label>
              
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Dán liên kết Google Drive hoặc URL ảnh tại đây..."
                  value={imageUrl}
                  onChange={(e) => {
                    const parsedUrl = getGoogleDriveDirectLink(e.target.value);
                    setImageUrl(parsedUrl);
                  }}
                  className="w-full px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-sm font-medium text-stone-700 bg-pink-light/10"
                />

                {imageUrl.includes('googleusercontent.com') && (
                  <div className="text-[10px] text-emerald-600 font-bold bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                    <span>Đã kết nối với Google Drive thành công! Ảnh hiển thị ở độ phân giải gốc cao nhất (không giới hạn).</span>
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />

                <div
                  onClick={triggerFileSelect}
                  className="border-2 border-dashed border-pink-medium/40 hover:border-pink-medium bg-pink-light/5 hover:bg-pink-light/10 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all min-h-[120px] text-center"
                >
                  {imageUrl ? (
                    <div className="relative w-full max-w-[150px] h-28 rounded-xl overflow-hidden border-2 border-pink-light group">
                      <img
                        src={imageUrl}
                        alt="Xem trước chân dung"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22150%22%20height%3D%22112%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22150%22%20height%3D%22112%22%20fill%3D%22%23ddd%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20font-family%3D%22Arial%22%20font-size%3D%2212%22%20text-anchor%3D%22middle%22%20dominant-baseline%3D%22middle%22%20fill%3D%22%23555%22%3EẢnh lỗi%3C%2Ftext%3E%3C%2Fsvg%3E';
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleRemoveUploadedImage}
                        className="absolute top-1 right-1 px-2 py-0.5 bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center transition-colors shadow-md cursor-pointer"
                        title="Xoá ảnh này"
                      >
                        Xóa
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-bold text-pink-dark">Nhấp để tải ảnh lên</p>
                      <p className="text-[10px] text-stone-400 mt-0.5">Hoặc dùng liên kết Google Drive ở trên để giữ nguyên độ phân giải cực cao</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Short Description (500 chars limit) */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Mô tả ngắn (Hiển thị ngay dưới tên - Tối đa 500 chữ)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                placeholder="Ví dụ: Thích sô-cô-la, uống trà chiều ngọt ngào và cực kỳ ấm áp..."
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-sm font-medium text-stone-700 bg-pink-light/10 resize-none"
              />
              <span className="text-[9px] text-stone-400 float-right mt-1">
                {shortDesc.length}/500 ký tự
              </span>
            </div>

            {/* Detailed Content - Cuộc đời của họ (10000 từ limit) */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Cuộc đời của họ (Tối đa 10,000 từ) *
              </label>
              <textarea
                rows={4}
                required
                placeholder="Nhập câu chuyện cuộc đời nhân vật tại đây..."
                value={fullContent}
                onChange={(e) => {
                  const text = e.target.value;
                  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
                  if (words > 10000) {
                    const wordsArray = text.trim().split(/\s+/).slice(0, 10000);
                    setFullContent(wordsArray.join(' '));
                  } else {
                    setFullContent(text);
                  }
                }}
                className="w-full px-4 py-3 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-sm font-medium text-stone-700 bg-pink-light/10 resize-y min-h-[300px] leading-relaxed custom-scrollbar"
              />
              <div className="text-[11px] font-semibold text-stone-500 text-right mt-1.5">
                {fullContent.trim() ? fullContent.trim().split(/\s+/).length : 0} từ / 10,000 từ tối đa
              </div>
            </div>

            {/* Create Character Shareable Link */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Tạo liên kết nhân vật
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://fuxiting-/chieu-ninh-cong-chua_GL.com"
                  value={customLink}
                  onChange={(e) => setCustomLink(e.target.value)}
                  className="flex-1 px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-xs font-medium text-stone-700 bg-pink-light/10"
                />
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    const slug = slugifyCharacterName(name) || `nhan-vat-${Date.now().toString(36).slice(-4)}`;
                    setCustomLink(`https://fuxiting-/${slug}.com`);
                  }}
                  className="px-3 py-2 bg-pink-light hover:bg-pink-medium text-pink-dark hover:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Tạo tự động
                </button>
              </div>
              {(customLink.trim() || editingCharacter?.id) && (
                <div className="mt-2 flex items-center justify-between gap-2 bg-pink-light/15 border border-pink-light rounded-xl px-3 py-2">
                  <span className="text-[11px] text-stone-600 font-medium truncate">
                    {buildCharacterShareUrl(customLink, editingCharacter?.id, name)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      const url = buildCharacterShareUrl(customLink, editingCharacter?.id, name);
                      navigator.clipboard?.writeText(url);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="p-1.5 bg-white hover:bg-pink-light text-pink-dark border border-pink-light rounded-lg cursor-pointer transition-colors shrink-0"
                    title="Sao chép liên kết nhân vật"
                    aria-label="Sao chép liên kết nhân vật"
                  >
                    {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  </button>
                </div>
              )}
            </div>

            {/* Resource / External reference Link URL */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Đường dẫn liên kết ngoài (Tùy chọn Shopee, Instagram...)
              </label>
              <input
                type="text"
                placeholder="shopee.vn/san-pham-gau-bong..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-xs font-medium text-stone-700 bg-pink-light/10"
              />
            </div>

            {/* Facebook Creator Link */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Facebook creator (Khung dẫn link Facebook người tạo)
              </label>
              <input
                type="text"
                placeholder="https://www.facebook.com/trang-ca-nhan-cua-ban..."
                value={creatorUrl}
                onChange={(e) => setCreatorUrl(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium transition-colors text-xs font-medium text-stone-700 bg-pink-light/10"
              />
            </div>

            {/* Highlight Flags */}
            <div className="bg-pink-light/5 p-3 rounded-2xl border-2 border-dashed border-pink-light/60">
              <span className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-wide">
                Đặc điểm nổi bật
              </span>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-stone-600 hover:text-pink-dark transition-colors">
                  <input
                    type="checkbox"
                    checked={isTrending}
                    onChange={(e) => { playPop(); setIsTrending(e.target.checked); }}
                    className="w-4 h-4 rounded text-pink-dark border-pink-medium focus:ring-pink-medium cursor-pointer"
                  />
                  <span>Đang xu hướng</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-stone-600 hover:text-pink-dark transition-colors">
                  <input
                    type="checkbox"
                    checked={isRecommended}
                    onChange={(e) => { playPop(); setIsRecommended(e.target.checked); }}
                    className="w-4 h-4 rounded text-pink-dark border-pink-medium focus:ring-pink-medium cursor-pointer"
                  />
                  <span>Mọi người đề cử</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-stone-600 hover:text-pink-dark transition-colors">
                  <input
                    type="checkbox"
                    checked={isNew}
                    onChange={(e) => { playPop(); setIsNew(e.target.checked); }}
                    className="w-4 h-4 rounded text-pink-dark border-pink-medium focus:ring-pink-medium cursor-pointer"
                  />
                  <span>Mới đăng tải</span>
                </label>
              </div>
            </div>

            {/* Category Select (BG / BL / GL / Any-gender) */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Phân loại (Thể loại)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['BG', 'BL', 'GL', 'Any-gender'] as CharacterCategory[]).map((cat) => {
                  const selected = categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        playPop();
                        setCategories((prev) =>
                          prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                        );
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border-2 transition-all cursor-pointer ${
                        selected
                          ? 'bg-pink-dark border-pink-dark text-white shadow-xs'
                          : 'bg-white border-pink-light text-stone-500 hover:border-pink-medium hover:text-pink-dark'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minimum 4 Extra Link Fields for Any-gender */}
            <AnimatePresence>
              {hasAnyGender && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-pink-light/10 border-2 border-pink-medium/40 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-pink-dark uppercase tracking-wide">
                        Khung dẫn link Any-gender (tối thiểu 4 khung)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          setExtraLinks((prev) => [...prev, { label: '', url: '' }]);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-pink-light text-pink-dark border border-pink-medium/50 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        <Plus size={12} />
                        <span>Thêm khung</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      {extraLinks.map((item, idx) => (
                        <div key={idx} className="flex flex-col sm:flex-row gap-1.5 items-stretch sm:items-center">
                          <input
                            type="text"
                            maxLength={40}
                            placeholder={`Tên link ${idx + 1} (tùy chọn)`}
                            value={item.label || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtraLinks((prev) =>
                                prev.map((entry, i) => (i === idx ? { ...entry, label: val } : entry))
                              );
                            }}
                            className="sm:w-36 px-3 py-2 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium text-xs font-medium text-stone-700 bg-white"
                          />
                          <div className="flex-1 flex gap-1.5 items-center">
                            <input
                              type="text"
                              placeholder={`Đường dẫn link ${idx + 1}...`}
                              value={item.url}
                              onChange={(e) => {
                                const val = e.target.value;
                                setExtraLinks((prev) =>
                                  prev.map((entry, i) => (i === idx ? { ...entry, url: val } : entry))
                                );
                              }}
                              className="flex-1 px-3 py-2 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium text-xs font-medium text-stone-700 bg-white min-w-0"
                            />
                            {extraLinks.length > MIN_ANY_GENDER_LINKS && (
                              <button
                                type="button"
                                onClick={() => {
                                  playPop();
                                  setExtraLinks((prev) => prev.filter((_, i) => i !== idx));
                                }}
                                className="p-2 bg-white hover:bg-red-50 text-stone-400 hover:text-red-500 border border-pink-light rounded-xl cursor-pointer transition-colors shrink-0"
                                title="Xóa khung link này"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Privacy Select */}
            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5 uppercase tracking-wide">
                Quyền riêng tư
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setPrivacy('public');
                  }}
                  className={`py-2 px-4 rounded-xl text-xs font-bold border-2 transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    privacy === 'public'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                      : 'bg-white border-stone-100 text-stone-400 hover:bg-stone-50'
                  }`}
                >
                  Công khai (Tất cả)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setPrivacy('private');
                  }}
                  className={`py-2 px-4 rounded-xl text-xs font-bold border-2 transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    privacy === 'private'
                      ? 'bg-amber-50 border-amber-300 text-amber-600'
                      : 'bg-white border-stone-100 text-stone-400 hover:bg-stone-50'
                  }`}
                >
                  Khóa mật khẩu
                </button>
              </div>
            </div>

            {/* Password Question & Answer when Private */}
            <AnimatePresence>
              {privacy === 'private' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pt-2 space-y-3 bg-amber-50/40 border-2 border-amber-200 rounded-2xl p-3.5">
                    <div>
                      <label className="block text-xs font-bold text-amber-700 mb-1 uppercase tracking-wide">
                        Câu hỏi mở khóa nhân vật *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={300}
                        placeholder="Nhập câu hỏi gợi ý cho người xem..."
                        value={passwordQuestion}
                        onChange={(e) => setPasswordQuestion(e.target.value)}
                        className="w-full px-4 py-2 border-2 border-amber-200 rounded-xl outline-none focus:border-amber-400 transition-colors text-sm font-medium text-stone-700 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-amber-700 mb-1 uppercase tracking-wide">
                        Đáp án (viết thường, không dấu, không cách) *
                      </label>
                      <input
                        type="text"
                        required
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="vidu: chieuninh123"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onBlur={() => setPassword((prev) => normalizePasswordAnswer(prev))}
                        className="w-full px-4 py-2 border-2 border-amber-200 rounded-xl outline-none focus:border-amber-400 transition-colors text-sm font-medium text-stone-700 bg-white"
                      />
                      <p className="mt-1 text-[10px] font-semibold text-amber-700/80">
                        Đáp án lưu tự động (viết thường, không dấu, không cách):{' '}
                        <span className="font-bold text-amber-900">
                          {normalizePasswordAnswer(password) || '...'}
                        </span>
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action buttons */}
            <div className="flex gap-3 pt-4 sticky bottom-0 bg-white pb-1">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  onClose();
                }}
                className="flex-1 py-2.5 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep cursor-pointer shadow-lg shadow-pink-accent/25 transition-colors text-xs"
              >
                {editingCharacter ? 'Lưu thay đổi' : 'Đăng tải bé'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
