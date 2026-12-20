import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Pencil, Trash2, Send } from 'lucide-react';
import { Character, CharacterComment } from '../types';
import {
  fetchComments,
  addComment,
  updateCommentContent,
  toggleCommentLike,
  deleteComment,
} from '../utils/api';
import { playPop, playSuccess, playError } from '../utils/audio';

interface CommentsModalProps {
  character: Character | null;
  onClose: () => void;
  viewerId: string;
  viewerName: string;
  isOwner: boolean;
  onCountChange: (characterId: string, nextCount: number) => void;
}

export default function CommentsModal({
  character,
  onClose,
  viewerId,
  viewerName,
  isOwner,
  onCountChange,
}: CommentsModalProps) {
  const [comments, setComments] = useState<CharacterComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!character) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setEditingId(null);
    setNewContent('');

    fetchComments(character.id)
      .then((list) => {
        if (!active) return;
        setComments(list);
        onCountChange(character.id, list.length);
      })
      .catch((err) => {
        console.error('Failed to load comments', err);
        if (active) setErrorMsg('Không tải được bình luận, vui lòng thử lại!');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [character?.id]);

  if (!character) return null;

  const handleCreateComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewerId || !viewerName.trim()) {
      setErrorMsg('Vui lòng đăng nhập tài khoản để bình luận!');
      return;
    }
    const trimmed = newContent.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const resolvedName = viewerName.trim();

      const created = await addComment(character.id, {
        authorId: viewerId,
        authorName: resolvedName,
        isOwnerAuthor: isOwner,
        content: trimmed,
      });

      const nextList = [created, ...comments];
      setComments(nextList);
      setNewContent('');
      onCountChange(character.id, nextList.length);
      playSuccess();
    } catch (err) {
      console.error('Failed to add comment', err);
      playError();
      setErrorMsg('Không gửi được bình luận, vui lòng thử lại!');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const trimmed = editingContent.trim();
    if (!trimmed) return;
    try {
      const updatedAt = await updateCommentContent(character.id, commentId, trimmed);
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, content: trimmed, updatedAt } : c))
      );
      setEditingId(null);
      setEditingContent('');
      playSuccess();
    } catch (err) {
      console.error('Failed to edit comment', err);
      playError();
      setErrorMsg('Không sửa được bình luận!');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    playPop();
    try {
      await deleteComment(character.id, commentId);
      const nextList = comments.filter((c) => c.id !== commentId);
      setComments(nextList);
      onCountChange(character.id, nextList.length);
    } catch (err) {
      console.error('Failed to delete comment', err);
      playError();
      setErrorMsg('Không xóa được bình luận!');
    }
  };

  const handleToggleLike = async (comment: CharacterComment) => {
    playPop();
    const prevComments = comments;
    const alreadyLiked = comment.likedBy.includes(viewerId);
    const optimisticLikedBy = alreadyLiked
      ? comment.likedBy.filter((id) => id !== viewerId)
      : [...comment.likedBy, viewerId];
    const optimisticLikes = Math.max(
      0,
      alreadyLiked ? (comment.likes || 0) - 1 : (comment.likes || 0) + 1
    );

    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? { ...c, likes: optimisticLikes, likedBy: optimisticLikedBy }
          : c
      )
    );

    try {
      const updated = await toggleCommentLike(character.id, comment, viewerId);
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? { ...c, likes: updated.likes, likedBy: updated.likedBy }
            : c
        )
      );
    } catch (err) {
      console.error('Failed to toggle comment like', err);
      setComments(prevComments);
      playError();
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            playPop();
            onClose();
          }}
          className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          className="relative bg-white w-full max-w-lg rounded-[28px] border-3 border-pink-medium p-5 sm:p-6 shadow-2xl z-10 max-h-[85vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-pink-light">
            <div>
              <h3 className="font-display text-lg font-bold text-pink-dark">
                Bình luận: {character.name}
              </h3>
              <p className="text-[11px] text-stone-400 font-medium">
                {comments.length} bình luận
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playPop();
                onClose();
              }}
              className="p-2 rounded-full bg-pink-light hover:bg-pink-medium text-pink-dark hover:text-white transition-colors cursor-pointer"
              aria-label="Đóng bình luận"
            >
              <X size={16} />
            </button>
          </div>

          {/* Add comment form */}
          <form onSubmit={handleCreateComment} className="mt-3 space-y-2 pb-3 border-b border-pink-light/60">
            <div className="flex gap-2 items-end">
              <textarea
                rows={2}
                maxLength={1000}
                required
                placeholder="Viết bình luận về nhân vật này..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="flex-1 px-3.5 py-2 border-2 border-pink-light rounded-xl text-xs font-medium text-stone-700 bg-pink-light/10 outline-none focus:border-pink-medium resize-none"
              />
              <button
                type="submit"
                disabled={submitting || !newContent.trim()}
                className="px-3.5 py-2.5 bg-pink-dark hover:bg-pink-deep disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Send size={13} />
                <span>Gửi</span>
              </button>
            </div>
            {errorMsg && (
              <p className="text-[11px] text-red-500 font-semibold">{errorMsg}</p>
            )}
          </form>

          {/* Comments list */}
          <div className="mt-3 flex-1 overflow-y-auto custom-scrollbar space-y-2.5 pr-1">
            {loading ? (
              <p className="text-center text-xs text-stone-400 py-8 font-medium">
                Đang tải bình luận...
              </p>
            ) : comments.length === 0 ? (
              <p className="text-center text-xs text-stone-400 py-8 font-medium">
                Chưa có bình luận nào. Hãy là người đầu tiên bình luận nhé!
              </p>
            ) : (
              comments.map((comment) => {
                const isAuthor = comment.authorId === viewerId;
                const canDelete = isAuthor || isOwner;
                const isLiked = comment.likedBy.includes(viewerId);
                const isEditing = editingId === comment.id;

                return (
                  <div
                    key={comment.id}
                    className="bg-pink-light/15 border border-pink-light rounded-2xl p-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-pink-dark">
                          {comment.authorName}
                        </span>
                        {comment.isOwnerAuthor && (
                          <span className="text-[9px] font-bold bg-pink-medium text-white px-1.5 py-0.5 rounded-full">
                            Chủ sở hữu
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-stone-400 font-medium">
                        {new Date(comment.createdAt).toLocaleDateString('vi-VN')}
                        {comment.updatedAt ? ' (đã sửa)' : ''}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2 mt-1.5">
                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={editingContent}
                          onChange={(e) => setEditingContent(e.target.value)}
                          className="w-full px-3 py-1.5 border-2 border-pink-medium rounded-xl text-xs font-medium text-stone-700 bg-white outline-none resize-none"
                          autoFocus
                        />
                        <div className="flex gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              playPop();
                              setEditingId(null);
                              setEditingContent('');
                            }}
                            className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(comment.id)}
                            className="px-2.5 py-1 bg-pink-dark hover:bg-pink-deep text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Lưu
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-stone-700 whitespace-pre-wrap leading-relaxed break-words">
                        {comment.content}
                      </p>
                    )}

                    {/* Action buttons: Heart, Edit, Delete */}
                    <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-pink-light/60">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(comment)}
                        className={`inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors ${
                          isLiked
                            ? 'text-pink-deep'
                            : 'text-stone-400 hover:text-pink-accent'
                        }`}
                        title="Thả tim bình luận"
                      >
                        <Heart
                          size={13}
                          className={isLiked ? 'fill-pink-deep text-pink-deep' : ''}
                        />
                        <span>{comment.likes || 0}</span>
                      </button>

                      {(isAuthor || canDelete) && !isEditing && (
                        <div className="flex items-center gap-2">
                          {isAuthor && (
                            <button
                              type="button"
                              onClick={() => {
                                playPop();
                                setEditingId(comment.id);
                                setEditingContent(comment.content);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 hover:text-amber-700 cursor-pointer"
                              title="Chỉnh sửa bình luận"
                            >
                              <Pencil size={12} />
                              <span>Sửa</span>
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-red-500 hover:text-red-600 cursor-pointer"
                              title="Xóa bình luận"
                            >
                              <Trash2 size={12} />
                              <span>Xóa</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
