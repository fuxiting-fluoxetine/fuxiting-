import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, EyeOff, KeyRound, Settings, UserPen, X } from 'lucide-react';
import {
  validatePasswordFormat,
  validateUsernameFormat,
} from '../FirebaseProvider';
import { playError, playPop, playSuccess } from '../utils/audio';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUsername: string;
  onUpdateUsername: (newUsername: string) => Promise<void>;
  onUpdatePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

export default function AccountSettingsModal({
  isOpen,
  onClose,
  currentUsername,
  onUpdateUsername,
  onUpdatePassword,
}: AccountSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'username' | 'password'>('username');

  const [newUsername, setNewUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeError, setShakeError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab('username');
      setNewUsername(currentUsername);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setErrorMessage(null);
      setShakeError(false);
      setSaving(false);
    }
  }, [isOpen, currentUsername]);

  const triggerError = (msg: string) => {
    setErrorMessage(msg);
    setShakeError(true);
    playError();
    window.setTimeout(() => setShakeError(false), 700);
  };

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMessage(null);

    const trimmed = newUsername.trim();
    if (!validateUsernameFormat(trimmed)) {
      triggerError('Username phải từ 3 đến 60 ký tự!');
      return;
    }
    if (trimmed === currentUsername.trim()) {
      triggerError('Vui lòng nhập username mới khác username hiện tại!');
      return;
    }

    setSaving(true);
    try {
      await onUpdateUsername(trimmed);
      playSuccess();
      onClose();
    } catch (error: any) {
      console.error('Failed to change username', error);
      if (error?.message === 'USERNAME_EXISTS') {
        triggerError('Username này đã có người sử dụng! Hãy chọn tên khác nhé.');
      } else if (error?.message === 'INVALID_USERNAME') {
        triggerError('Username phải từ 3 đến 60 ký tự!');
      } else {
        triggerError('Không đổi được username, vui lòng thử lại!');
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMessage(null);

    if (!currentPassword) {
      triggerError('Vui lòng nhập mật khẩu hiện tại!');
      return;
    }
    if (!validatePasswordFormat(newPassword)) {
      triggerError('Mật khẩu mới phải từ 6 ký tự trở lên, gồm cả chữ cái và số!');
      return;
    }
    if (newPassword !== confirmPassword) {
      triggerError('Mật khẩu nhập lại chưa khớp!');
      return;
    }

    setSaving(true);
    try {
      await onUpdatePassword(currentPassword, newPassword);
      playSuccess();
      onClose();
    } catch (error: any) {
      console.error('Failed to change password', error);
      if (error?.message === 'INVALID_CURRENT_PASSWORD') {
        triggerError('Mật khẩu hiện tại chưa đúng!');
      } else if (error?.message === 'SAME_PASSWORD') {
        triggerError('Mật khẩu mới phải khác mật khẩu hiện tại!');
      } else if (error?.message === 'INVALID_PASSWORD_FORMAT') {
        triggerError('Mật khẩu mới phải từ 6 ký tự trở lên, gồm cả chữ cái và số!');
      } else {
        triggerError('Không đổi được mật khẩu, vui lòng thử lại!');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-stone-900/30 backdrop-blur-xs"
            onClick={() => {
              playPop();
              onClose();
            }}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`relative bg-white w-full max-w-sm rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center ${
              shakeError ? 'animate-bounce border-red-400' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => {
                playPop();
                onClose();
              }}
              className="absolute top-4 right-4 p-1.5 rounded-full text-stone-400 hover:text-pink-dark hover:bg-pink-light/40 transition-colors cursor-pointer"
              aria-label="Đóng cài đặt"
            >
              <X size={16} />
            </button>

            <h3 className="font-display text-lg font-bold text-pink-dark flex items-center justify-center gap-1.5 mb-3">
              <Settings size={18} />
              <span>Cài Đặt Tài Khoản</span>
            </h3>

            {/* Tabs */}
            <div className="flex gap-1.5 bg-pink-light/25 p-1 rounded-2xl border border-pink-light mb-4">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setActiveTab('username');
                  setErrorMessage(null);
                  setShakeError(false);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'username'
                    ? 'bg-pink-dark text-white shadow-xs'
                    : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                <UserPen size={14} />
                <span>Đổi username</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setActiveTab('password');
                  setErrorMessage(null);
                  setShakeError(false);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'password'
                    ? 'bg-pink-dark text-white shadow-xs'
                    : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                <KeyRound size={14} />
                <span>Đổi mật khẩu</span>
              </button>
            </div>

            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-3 bg-red-50 border border-red-200 text-red-500 text-xs font-semibold rounded-xl py-2 px-3 text-center"
              >
                {errorMessage}
              </motion.div>
            )}

            {activeTab === 'username' ? (
              <form onSubmit={handleUsernameSubmit} className="space-y-3">
                <p className="text-[11px] text-stone-400 font-medium">
                  Username hiện tại:{' '}
                  <span className="font-bold text-pink-dark">{currentUsername}</span>
                </p>
                <input
                  type="text"
                  minLength={3}
                  maxLength={60}
                  placeholder="Nhập username mới (tối thiểu 3 ký tự)..."
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  required
                  autoFocus
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      onClose();
                    }}
                    className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep disabled:opacity-50 cursor-pointer transition-colors text-xs"
                  >
                    {saving ? 'Đang lưu...' : 'Lưu username'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <div className="relative">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    placeholder="Mật khẩu hiện tại..."
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-10 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                    required
                    autoFocus
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-pink-dark cursor-pointer transition-colors"
                    aria-label={showCurrentPassword ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                  >
                    {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    minLength={6}
                    placeholder="Mật khẩu mới (6+ ký tự, chữ & số)..."
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-10 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                    required
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-pink-dark cursor-pointer transition-colors"
                    aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    minLength={6}
                    placeholder="Nhập lại mật khẩu mới..."
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-10 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                    required
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-pink-dark cursor-pointer transition-colors"
                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu nhập lại' : 'Hiện mật khẩu nhập lại'}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      onClose();
                    }}
                    className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep disabled:opacity-50 cursor-pointer transition-colors text-xs"
                  >
                    {saving ? 'Đang lưu...' : 'Đổi mật khẩu'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
