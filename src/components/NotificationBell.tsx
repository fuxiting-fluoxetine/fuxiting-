import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, Heart, MessageCircle, Sparkles, CheckCheck, Link2, Eye, Award } from 'lucide-react';
import { AppNotification } from '../types';
import {
  getReadGlobalNotifIds,
  markOwnerNotificationRead,
  markUserNotificationRead,
  saveReadGlobalNotifIds,
  subscribeToNotifications,
} from '../utils/api';
import { playPop } from '../utils/audio';
import { getAutoAvatarUrl } from '../utils/avatar';

interface NotificationBellProps {
  userId: string | null;
  isOwner: boolean;
  ownerAvatar?: string;
  onRequireAuth: () => void;
  onSelectNotification: (notification: AppNotification) => void;
}

function formatTimeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Vừa xong';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(isoDate).toLocaleDateString('vi-VN');
}

export default function NotificationBell({
  userId,
  isOwner,
  ownerAvatar,
  onRequireAuth,
  onSelectNotification,
}: NotificationBellProps) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setIsOpen(false);
      return;
    }
    const unsub = subscribeToNotifications(userId, isOwner, setNotifications);
    return () => unsub();
  }, [userId, isOwner]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markSingleRead = async (notif: AppNotification) => {
    if (!userId || notif.read) return;
    setNotifications((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
    );
    if (notif.source === 'global') {
      const readSet = getReadGlobalNotifIds(userId);
      readSet.add(notif.id);
      saveReadGlobalNotifIds(userId, Array.from(readSet));
    } else if (notif.source === 'owner') {
      try {
        await markOwnerNotificationRead(notif.id);
      } catch (err) {
        console.error('Failed to mark owner notification read', err);
      }
    } else {
      try {
        await markUserNotificationRead(userId, notif.id);
      } catch (err) {
        console.error('Failed to mark notification read', err);
      }
    }
  };

  const handleMarkAllRead = async () => {
    playPop();
    if (!userId || unreadCount === 0) return;

    const unreadItems = notifications.filter((n) => !n.read);
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));

    const unreadGlobals = unreadItems.filter((n) => n.source === 'global').map((n) => n.id);
    if (unreadGlobals.length > 0) {
      const readSet = getReadGlobalNotifIds(userId);
      unreadGlobals.forEach((id) => readSet.add(id));
      saveReadGlobalNotifIds(userId, Array.from(readSet));
    }

    const unreadOwners = unreadItems.filter((n) => n.source === 'owner');
    const unreadUsers = unreadItems.filter((n) => n.source === 'user');
    await Promise.all([
      ...unreadOwners.map((n) =>
        markOwnerNotificationRead(n.id).catch((err) =>
          console.error('Failed to mark owner notification read', err)
        )
      ),
      ...unreadUsers.map((n) =>
        markUserNotificationRead(userId, n.id).catch((err) =>
          console.error('Failed to mark notification read', err)
        )
      ),
    ]);
  };

  const renderIcon = (notif: AppNotification) => {
    switch (notif.type) {
      case 'new_character':
        return { bg: 'bg-purple-100 text-purple-600', icon: <Sparkles size={10} /> };
      case 'character_link_update':
        return { bg: 'bg-amber-100 text-amber-600', icon: <Link2 size={10} /> };
      case 'character_visit':
      case 'post_visit':
        return { bg: 'bg-emerald-100 text-emerald-600', icon: <Eye size={10} /> };
      case 'character_nomination':
        return { bg: 'bg-pink-100 text-pink-dark', icon: <Award size={10} /> };
      case 'comment_like':
      case 'post_like':
        return {
          bg: 'bg-rose-100 text-pink-deep',
          icon: <Heart size={10} className="fill-pink-deep" />,
        };
      default:
        return { bg: 'bg-sky-100 text-sky-600', icon: <MessageCircle size={10} /> };
    }
  };

  const resolveActorAvatar = (notif: AppNotification) => {
    if (notif.actorAvatar) return notif.actorAvatar;
    if (
      notif.isOwnerActor ||
      notif.type === 'new_character' ||
      notif.type === 'character_link_update'
    ) {
      if (ownerAvatar) return ownerAvatar;
    }
    return getAutoAvatarUrl(notif.actorName || 'PinkBear');
  };

  return (
    <div ref={wrapperRef} className="relative">
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        type="button"
        onClick={() => {
          playPop();
          if (!userId) {
            onRequireAuth();
            return;
          }
          setIsOpen((prev) => !prev);
        }}
        className={`relative p-2 rounded-full border-2 transition-all cursor-pointer shadow-xs flex items-center justify-center ${
          isOpen
            ? 'bg-pink-light border-pink-medium text-pink-dark'
            : 'bg-white border-pink-light text-pink-dark hover:border-pink-medium hover:bg-pink-light/30'
        }`}
        title="Thông báo"
        aria-label="Thông báo"
      >
        <Bell size={16} />
        {userId && unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className="absolute top-full left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border-2 border-pink-medium shadow-2xl z-50 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-pink-light bg-pink-light/15">
              <div className="flex items-center gap-1.5">
                <Bell size={14} className="text-pink-dark" />
                <span className="text-xs font-bold text-pink-dark">
                  Thông báo {unreadCount > 0 ? `(${unreadCount})` : ''}
                </span>
                {isOwner && (
                  <span className="text-[9px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                    Chủ sở hữu
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-pink-dark hover:underline cursor-pointer"
                >
                  <CheckCheck size={12} />
                  <span>Đọc tất cả</span>
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto custom-scrollbar divide-y divide-pink-light/50">
              {notifications.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-stone-400 font-medium">
                  Chưa có thông báo nào.
                </div>
              ) : (
                notifications.map((notif) => {
                  const iconInfo = renderIcon(notif);
                  return (
                    <button
                      key={`${notif.source}_${notif.id}`}
                      type="button"
                      onClick={async () => {
                        playPop();
                        await markSingleRead(notif);
                        setIsOpen(false);
                        onSelectNotification(notif);
                      }}
                      className={`w-full text-left px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer ${
                        notif.read
                          ? 'bg-white hover:bg-pink-light/10'
                          : 'bg-pink-light/25 hover:bg-pink-light/35'
                      }`}
                    >
                      <div className="relative shrink-0 mt-0.5">
                        <img
                          src={resolveActorAvatar(notif)}
                          alt={notif.actorName}
                          className="w-9 h-9 rounded-full object-cover border border-pink-light bg-white"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-white shadow-xs ${iconInfo.bg}`}
                        >
                          {iconInfo.icon}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-stone-700 leading-snug break-words">
                          {notif.message}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-stone-400 font-medium">
                          <span className="truncate">Nhân vật: {notif.characterName}</span>
                          <span className="shrink-0">{formatTimeAgo(notif.createdAt)}</span>
                        </div>
                      </div>

                      {!notif.read && (
                        <span className="mt-1.5 w-2 h-2 rounded-full bg-pink-dark shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
