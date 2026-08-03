const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(
  "const { user, signIn, logOut } = useFirebase();",
  "const { user, registerWithNickname, logOut } = useFirebase();"
);

code = code.replace(
  "const [showAdminLogin, setShowAdminLogin] = useState(false);",
  "const [showRegisterModal, setShowRegisterModal] = useState(false);\n  const [registerNickname, setRegisterNickname] = useState('');\n  const [registerPassword, setRegisterPassword] = useState('');\n  const [registerError, setRegisterError] = useState(false);\n  const [showAdminLogin, setShowAdminLogin] = useState(false);"
);

code = code.replace(
  /showToast\('💕 Hãy đăng nhập bằng Google để đề cử!'\);\s+try \{\s+await signIn\(\);\s+\} catch \(e: any\) \{\s+if \(e\.code === 'auth\/popup-closed-by-user'\) \{\s+console\.log\('User cancelled sign-in'\);\s+\} else \{\s+showToast\('❌ Đăng nhập thất bại!'\);\s+\}\s+\}/,
  "showToast('💕 Hãy đăng ký nick name để đề cử!');\n      setShowRegisterModal(true);"
);

code = code.replace(
  /onClick=\{signIn\}\s+className="px-3 py-1.5 rounded-full border-2 border-pink-light text-xs font-bold text-pink-dark hover:bg-pink-light cursor-pointer shadow-xs"\s+>\s+Đăng nhập/,
  "onClick={() => setShowRegisterModal(true)}\n              className=\"px-3 py-1.5 rounded-full border-2 border-pink-light text-xs font-bold text-pink-dark hover:bg-pink-light cursor-pointer shadow-xs\"\n            >\n              Đăng ký"
);

const registerModal = `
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
              className={\`relative bg-white w-full max-w-sm rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center \${
                registerError ? 'animate-bounce border-red-400' : ''
              }\`}
            >
              <h3 className="font-display text-lg font-bold text-pink-dark flex items-center justify-center gap-1.5 mb-2">
                <UserIcon size={18} /> Đăng Ký Tài Khoản
              </h3>
              <p className="text-xs text-stone-400 font-medium mb-4">
                Nhập nick name và mật khẩu để tham gia vương quốc nhé!<br/>
              </p>

              <form onSubmit={async (e) => {
                e.preventDefault();
                if (!registerNickname.trim() || !registerPassword.trim()) {
                  setRegisterError(true);
                  setTimeout(() => setRegisterError(false), 800);
                  return;
                }
                try {
                  await registerWithNickname(registerNickname, registerPassword);
                  setShowRegisterModal(false);
                  setRegisterNickname('');
                  setRegisterPassword('');
                  showToast(\`🎉 Chào mừng \${registerNickname}!\`);
                  playSuccess();
                } catch (error) {
                  console.error(error);
                  setRegisterError(true);
                  setTimeout(() => setRegisterError(false), 800);
                  showToast('❌ Đăng ký thất bại, thử lại nhé!');
                  playError();
                }
              }} className="space-y-3">
                <input
                  type="text"
                  placeholder="Nick name của bạn..."
                  value={registerNickname}
                  onChange={(e) => setRegisterNickname(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  autoFocus
                  required
                />
                <input
                  type="password"
                  placeholder="Mật khẩu bí mật..."
                  value={registerPassword}
                  onChange={(e) => setRegisterPassword(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  required
                />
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
                    Đăng ký
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Login Dialog Overlay */}
`;

code = code.replace("{/* Admin Login Dialog Overlay */}", registerModal);

fs.writeFileSync('src/App.tsx', code);
