import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Eye,
  Heart,
  ImagePlus,
  Link as LinkIcon,
  MessageCircle,
  MessageSquareQuote,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { OwnerPost, OwnerPostComment } from '../types';
import {
  addOwnerPostComment,
  deleteOwnerPostComment,
  subscribeOwnerPostComments,
} from '../utils/api';
import {
  compressPostImageToDataUrl,
  countPostWords,
  MAX_POST_WORDS,
} from '../utils/postImage';
import { getAutoAvatarUrl } from '../utils/avatar';
import { playError, playPop, playSuccess } from '../utils/audio';

interface NobodyAskedSectionProps {
  posts: OwnerPost[];
  isLoading: boolean;
  isOwner: boolean;
  isAuthenticated: boolean;
  viewerId: string;
  viewerName: string;
  viewerAvatar: string;
  ownerAvatar: string;
  ownerName: string;
  focusedPostId?: string | null;
  openCommentsForPostId?: string | null;
  onClearFocus?: () => void;
  onRequireAuth: () => void;
  onBack: () => void;
  onCreatePost: (payload: { content: string; imageUrl?: string }) => Promise<void>;
  onUpdatePost: (postId: string, payload: { content: string; imageUrl?: string }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onToggleLike: (post: OwnerPost) => Promise<void>;
  onCommentAdded: (post: OwnerPost, content: string) => void;
}

function formatPostTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PostCommentsDrawer({
  post,
  isOwner,
  isAuthenticated,
  viewerId,
  viewerName,
  viewerAvatar,
  ownerAvatar,
  onRequireAuth,
  onCommentAdded,
}: {
  post: OwnerPost;
  isOwner: boolean;
  isAuthenticated: boolean;
  viewerId: string;
  viewerName: string;
  viewerAvatar: string;
  ownerAvatar: string;
  onRequireAuth: () => void;
  onCommentAdded: (post: OwnerPost, content: string) => void;
}) {
  const [comments, setComments] = useState<OwnerPostComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeOwnerPostComments(post.id, (next) => {
      setComments(next);
      setLoading(false);
    });
    return () => unsub();
  }, [post.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const text = draft.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    setErr(null);
    try {
      await addOwnerPostComment({
        postId: post.id,
        authorId: viewerId,
        authorName: viewerName,
        authorAvatar: viewerAvatar,
        isOwnerAuthor: isOwner,
        content: text,
      });
      setDraft('');
      playSuccess();
      onCommentAdded(post, text);
    } catch (error: any) {
      setErr(error?.message || 'Không gửi được bình luận!');
      playError();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-3 pt-3 border-t border-pink-light/70 flex flex-col gap-2.5">
        {loading ? (
          <p className="text-[11px] text-stone-400 font-semibold text-center py-2">
            Đang tải bình luận...
          </p>
        ) : comments.length === 0 ? (
          <p className="text-[11px] text-stone-400 font-medium text-center py-2">
            Chưa có bình luận nào, mở hàng nhé!
          </p>
        ) : (
          <div className="flex flex-col gap-2 max-h-64 overflow-y-auto custom-scrollbar pr-0.5">
            {comments.map((c) => {
              const canDelete = isOwner || (isAuthenticated && c.authorId === viewerId);
              return (
                <div
                  key={c.id}
                  className="flex items-start gap-2 bg-[#fff9fb] border border-pink-light/70 rounded-2xl px-3 py-2"
                >
                  <img
                    src={c.authorAvatar || (c.isOwnerAuthor ? ownerAvatar : getAutoAvatarUrl(c.authorName))}
                    alt={c.authorName}
                    className="w-7 h-7 rounded-full object-cover border border-pink-light bg-white shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className="text-[11px] font-bold text-pink-dark truncate">
                          {c.authorName}
                        </span>
                        {c.isOwnerAuthor && (
                          <span className="bg-emerald-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                            Chủ sở hữu
                          </span>
                        )}
                        <span className="text-[9.5px] text-stone-400 font-medium">
                          {formatPostTime(c.createdAt)}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={async () => {
                            playPop();
                            try {
                              await deleteOwnerPostComment(post.id, c.id);
                            } catch {
                              playError();
                            }
                          }}
                          className="text-stone-300 hover:text-red-500 cursor-pointer shrink-0 transition-colors"
                          title="Xóa bình luận"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-stone-700 whitespace-pre-wrap break-words mt-0.5 leading-relaxed">
                      {c.content}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1000}
              placeholder="Viết bình luận..."
              className="flex-1 px-3 py-1.5 rounded-full border-2 border-pink-light focus:border-pink-medium bg-white text-xs outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || submitting}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-pink-dark hover:bg-pink-deep disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
            >
              <Send size={12} />
              <span>Gửi</span>
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              playPop();
              onRequireAuth();
            }}
            className="w-full py-2 px-3 rounded-xl bg-pink-light/25 hover:bg-pink-light/55 border border-pink-light text-pink-dark text-[11px] font-bold cursor-pointer transition-colors"
          >
            Đăng nhập để bình luận bài viết này
          </button>
        )}

        {err && <p className="text-[11px] font-bold text-red-500">{err}</p>}
      </div>
    </motion.div>
  );
}

export default function NobodyAskedSection({
  posts,
  isLoading,
  isOwner,
  isAuthenticated,
  viewerId,
  viewerName,
  viewerAvatar,
  ownerAvatar,
  ownerName,
  focusedPostId,
  openCommentsForPostId,
  onClearFocus,
  onRequireAuth,
  onBack,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onToggleLike,
  onCommentAdded,
}: NobodyAskedSectionProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const postRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!focusedPostId || posts.length === 0) return;
    setHighlightedPostId(focusedPostId);
    if (openCommentsForPostId === focusedPostId) {
      setExpandedCommentsPostId(focusedPostId);
    }
    const timer = window.setTimeout(() => {
      postRefs.current[focusedPostId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    const clearHighlight = window.setTimeout(() => {
      setHighlightedPostId(null);
      onClearFocus?.();
    }, 2600);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearHighlight);
    };
  }, [focusedPostId, openCommentsForPostId, posts.length]);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const wordCount = useMemo(() => countPostWords(content), [content]);
  const isOverLimit = wordCount > MAX_POST_WORDS;
  const canSubmit =
    !isSubmitting &&
    !isCompressing &&
    !isOverLimit &&
    (content.trim().length > 0 || imageUrl.trim().length > 0);

  const resetComposer = () => {
    setEditingPostId(null);
    setContent('');
    setImageUrl('');
    setUrlDraft('');
    setShowUrlInput(false);
    setErrorMsg(null);
    setComposerOpen(false);
  };

  const openEditComposer = (post: OwnerPost) => {
    playPop();
    setEditingPostId(post.id);
    setContent(post.content || '');
    setImageUrl(post.imageUrl || '');
    setUrlDraft(post.imageUrl && !post.imageUrl.startsWith('data:') ? post.imageUrl : '');
    setShowUrlInput(false);
    setErrorMsg(null);
    setComposerOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setIsCompressing(true);
    try {
      const compressed = await compressPostImageToDataUrl(file);
      setImageUrl(compressed);
      setShowUrlInput(false);
      setUrlDraft('');
      playPop();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể xử lý ảnh này!');
      playError();
    } finally {
      setIsCompressing(false);
    }
  };

  const handleApplyImageUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setShowUrlInput(false);
      return;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      setErrorMsg('Link ảnh cần bắt đầu bằng http:// hoặc https://');
      playError();
      return;
    }
    setErrorMsg(null);
    setImageUrl(trimmed);
    setShowUrlInput(false);
    playPop();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      if (editingPostId) {
        await onUpdatePost(editingPostId, {
          content: content.trim(),
          imageUrl: imageUrl.trim(),
        });
      } else {
        await onCreatePost({
          content: content.trim(),
          imageUrl: imageUrl.trim(),
        });
      }
      playSuccess();
      resetComposer();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể lưu bài viết, vui lòng thử lại!');
      playError();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="w-full max-w-2xl mx-auto px-4 z-10 relative">
      {/* Top Bar */}
      <div className="mb-4 flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            playPop();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border-2 border-pink-light hover:border-pink-medium text-pink-dark text-xs font-bold shadow-xs cursor-pointer transition-all"
        >
          <ArrowLeft size={14} />
          <span>Quay lại nhân vật</span>
        </button>

        {isOwner && !composerOpen && (
          <button
            type="button"
            onClick={() => {
              playPop();
              setEditingPostId(null);
              setContent('');
              setImageUrl('');
              setErrorMsg(null);
              setComposerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-pink-dark hover:bg-pink-deep text-white text-xs font-bold shadow-sm cursor-pointer transition-all"
          >
            <Plus size={14} />
            <span>Đăng bài mới</span>
          </button>
        )}
      </div>

      {/* Section Header */}
      <div className="bg-white/95 backdrop-blur-xs rounded-[28px] border-2 border-pink-light p-5 mb-5 shadow-md text-center">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-pink-light/60 text-pink-dark mb-2 border border-pink-medium/30">
          <MessageSquareQuote size={22} />
        </div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-pink-dark">
          Không ai hỏi, nhưng...
        </h2>
        <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto leading-relaxed">
          Góc nhỏ để chủ sở hữu chia sẻ đôi điều bất chợt kèm hình ảnh — khách ghé thăm không cần đăng nhập vẫn đọc thoải mái nhé!
        </p>
      </div>

      {/* Owner Composer */}
      <AnimatePresence>
        {isOwner && composerOpen && (
          <motion.form
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            onSubmit={handleSubmit}
            className="bg-white rounded-[26px] border-2 border-pink-medium p-4 sm:p-5 mb-5 shadow-md flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img
                  src={ownerAvatar}
                  alt={ownerName}
                  className="w-8 h-8 rounded-full object-cover border border-pink-medium/40 bg-white"
                />
                <span className="text-xs sm:text-sm font-bold text-pink-dark">
                  {editingPostId ? 'Chỉnh sửa bài viết' : 'Viết bài mới'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  resetComposer();
                }}
                className="p-1.5 rounded-full text-stone-400 hover:text-pink-dark hover:bg-pink-light/40 cursor-pointer transition-colors"
                title="Đóng khung soạn bài"
              >
                <X size={16} />
              </button>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="Hôm nay chủ sở hữu muốn nói điều gì..."
              className={`w-full p-3.5 rounded-2xl border-2 text-xs sm:text-sm text-stone-700 leading-relaxed outline-none transition-colors resize-y bg-[#fffafb] ${
                isOverLimit
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-pink-light focus:border-pink-medium'
              }`}
            />

            {/* Word counter & Image controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={() => {
                    playPop();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pink-light/45 hover:bg-pink-light/80 text-pink-dark text-xs font-bold border border-pink-medium/30 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <ImagePlus size={14} />
                  <span>{isCompressing ? 'Đang xử lý...' : 'Tải ảnh lên'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setShowUrlInput((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-pink-light/30 text-stone-600 text-xs font-bold border border-pink-light cursor-pointer transition-colors"
                >
                  <LinkIcon size={13} />
                  <span>Link ảnh</span>
                </button>
              </div>

              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                  isOverLimit
                    ? 'bg-red-50 text-red-600 border-red-200'
                    : wordCount >= 900
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-pink-light/25 text-pink-dark/80 border-pink-light'
                }`}
              >
                {wordCount} / {MAX_POST_WORDS} từ
              </span>
            </div>

            {showUrlInput && (
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="Dán đường dẫn ảnh (https://...)"
                  className="flex-1 px-3 py-1.5 rounded-xl border-2 border-pink-light text-xs outline-none focus:border-pink-medium bg-white"
                />
                <button
                  type="button"
                  onClick={handleApplyImageUrl}
                  className="px-3 py-1.5 rounded-xl bg-pink-dark hover:bg-pink-deep text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Chèn
                </button>
              </div>
            )}

            {imageUrl && (
              <div className="relative rounded-2xl overflow-hidden border-2 border-pink-light bg-stone-50">
                <img
                  src={imageUrl}
                  alt="Ảnh đính kèm"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-72 object-contain bg-stone-50"
                />
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setImageUrl('');
                    setUrlDraft('');
                  }}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-stone-900/65 hover:bg-stone-900/85 text-white cursor-pointer transition-colors"
                  title="Gỡ ảnh"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-bold text-red-500 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {errorMsg}
              </p>
            )}

            {isOverLimit && !errorMsg && (
              <p className="text-xs font-bold text-red-500 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                Bài viết đã vượt quá giới hạn {MAX_POST_WORDS} từ, vui lòng rút gọn bớt nhé!
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  resetComposer();
                }}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 text-xs font-bold cursor-pointer transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-pink-dark hover:bg-pink-deep disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm cursor-pointer transition-all"
              >
                <Send size={13} />
                <span>{isSubmitting ? 'Đang lưu...' : editingPostId ? 'Cập nhật' : 'Đăng bài'}</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Public Posts Feed */}
      {isLoading ? (
        <div className="bg-white/85 rounded-[28px] border-2 border-pink-light p-10 text-center text-xs font-bold text-stone-400">
          Đang tải bài viết...
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white/85 backdrop-blur-xs rounded-[28px] border-2 border-dashed border-pink-medium p-10 text-center">
          <p className="font-display text-base font-bold text-pink-dark">
            Chưa có bài viết nào ở đây!
          </p>
          <p className="text-xs text-stone-400 mt-1">
            {isOwner
              ? 'Nhấn “Đăng bài mới” ở góc trên để chia sẻ điều đầu tiên nhé!'
              : 'Chủ sở hữu chưa đăng bài mới, hẹn bạn quay lại sau nhé!'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <AnimatePresence mode="popLayout">
            {posts.map((post) => {
              const isLiked = isAuthenticated && Array.isArray(post.likedBy) && post.likedBy.includes(viewerId);
              const likesCount = Math.max(0, post.likes ?? (post.likedBy?.length || 0));
              const commentsCount = Math.max(0, post.commentsCount || 0);
              const viewsCount = Math.max(0, post.viewsCount || 0);
              const isCommentsOpen = expandedCommentsPostId === post.id;

              return (
              <motion.article
                key={post.id}
                ref={(el) => {
                  postRefs.current[post.id] = el;
                }}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className={`bg-white/95 backdrop-blur-xs rounded-[26px] border-2 p-4 sm:p-5 shadow-sm transition-all ${
                  highlightedPostId === post.id
                    ? 'border-pink-dark ring-4 ring-pink-light/70'
                    : 'border-pink-light'
                }`}
              >
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={post.authorAvatar || ownerAvatar}
                      alt={post.authorName}
                      className="w-9 h-9 rounded-full object-cover border-2 border-pink-light bg-white shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-pink-dark truncate">
                          {post.authorName}
                        </span>
                        <span className="bg-emerald-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap">
                          Chủ sở hữu
                        </span>
                      </div>
                      <p className="text-[10.5px] text-stone-400 font-semibold">
                        {formatPostTime(post.createdAt)}
                        {post.updatedAt ? ' · đã chỉnh sửa' : ''}
                      </p>
                    </div>
                  </div>

                  {isOwner && (
                    <div className="flex items-center gap-1 shrink-0">
                      {confirmDeleteId === post.id ? (
                        <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-xl px-2 py-1">
                          <span className="text-[10px] font-bold text-red-600">Xóa?</span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onDeletePost(post.id);
                                playSuccess();
                              } catch {
                                playError();
                              } finally {
                                setConfirmDeleteId(null);
                              }
                            }}
                            className="bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg cursor-pointer"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playPop();
                              setConfirmDeleteId(null);
                            }}
                            className="bg-stone-100 hover:bg-stone-200 text-stone-600 text-[10px] font-bold px-2 py-0.5 rounded-lg cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditComposer(post)}
                            className="p-1.5 rounded-xl text-stone-400 hover:text-pink-dark hover:bg-pink-light/40 cursor-pointer transition-colors"
                            title="Sửa bài viết"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playPop();
                              setConfirmDeleteId(post.id);
                            }}
                            className="p-1.5 rounded-xl text-stone-400 hover:text-red-500 hover:bg-red-50 cursor-pointer transition-colors"
                            title="Xóa bài viết"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Post Content */}
                {post.content && (
                  <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed break-words">
                    {post.content}
                  </p>
                )}

                {/* Post Image */}
                {post.imageUrl && (
                  <div className={post.content ? 'mt-3' : ''}>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setZoomImageUrl(post.imageUrl || null);
                      }}
                      className="w-full block rounded-2xl overflow-hidden border border-pink-light bg-stone-50 cursor-zoom-in"
                      title="Nhấn để xem ảnh lớn"
                    >
                      <img
                        src={post.imageUrl}
                        alt="Hình ảnh bài viết"
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[460px] object-contain bg-stone-50"
                      />
                    </button>
                  </div>
                )}

                {/* Post Reactions & Views Row */}
                <div className="mt-3 pt-2.5 border-t border-dashed border-pink-light/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        playPop();
                        if (!isAuthenticated) {
                          onRequireAuth();
                          return;
                        }
                        try {
                          await onToggleLike(post);
                        } catch {
                          playError();
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                        isLiked
                          ? 'bg-pink-light/70 border-pink-medium text-pink-deep'
                          : 'bg-pink-light/20 hover:bg-pink-light/50 border-pink-light text-pink-dark'
                      }`}
                      title={isLiked ? 'Bỏ thích bài viết' : 'Thích bài viết'}
                    >
                      <Heart size={13} className={isLiked ? 'fill-pink-deep text-pink-deep' : ''} />
                      <span>Thích: {likesCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setExpandedCommentsPostId((prev) => (prev === post.id ? null : post.id));
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                        isCommentsOpen
                          ? 'bg-sky-50 border-sky-300 text-sky-700'
                          : 'bg-pink-light/20 hover:bg-pink-light/50 border-pink-light text-pink-dark'
                      }`}
                      title="Xem và bình luận"
                    >
                      <MessageCircle size={13} />
                      <span>Bình luận: {commentsCount}</span>
                    </button>
                  </div>

                  <span
                    className="inline-flex items-center gap-1 text-[11px] text-stone-400 font-bold"
                    title="Lượt xem bài viết"
                  >
                    <Eye size={13} />
                    <span>{viewsCount}</span>
                  </span>
                </div>

                {/* Expandable Comments Drawer (guests can read freely) */}
                <AnimatePresence>
                  {isCommentsOpen && (
                    <PostCommentsDrawer
                      post={post}
                      isOwner={isOwner}
                      isAuthenticated={isAuthenticated}
                      viewerId={viewerId}
                      viewerName={viewerName}
                      viewerAvatar={viewerAvatar}
                      ownerAvatar={ownerAvatar}
                      onRequireAuth={onRequireAuth}
                      onCommentAdded={onCommentAdded}
                    />
                  )}
                </AnimatePresence>
              </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      <AnimatePresence>
        {zoomImageUrl && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-900/75 backdrop-blur-xs"
            onClick={() => setZoomImageUrl(null)}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/90 hover:bg-white text-stone-700 cursor-pointer shadow-md"
              aria-label="Đóng ảnh"
            >
              <X size={20} />
            </button>
            <motion.img
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              src={zoomImageUrl}
              alt="Xem ảnh lớn"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[90vh] rounded-2xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
