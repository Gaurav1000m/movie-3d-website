import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, X } from 'lucide-react';

const TELEGRAM_URL = 'https://t.me/studywithgaurav0';

export default function TelegramPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (!sessionStorage.getItem('cineverse_tg_popup_dismissed')) {
          setOpen(true);
        }
      } catch {
        setOpen(true);
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  const dismiss = () => {
    setOpen(false);
    try {
      sessionStorage.setItem('cineverse_tg_popup_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Always-visible compact floating Telegram button */}
      <a
        href={TELEGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact Developer on Telegram"
        title="Telegram: @studywithgaurav0"
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[110] w-12 h-12 rounded-full bg-[#229ED9] hover:bg-[#1e8cc2] text-white flex items-center justify-center shadow-[0_8px_24px_rgba(34,158,217,0.45)] hover:scale-105 active:scale-95 transition-all"
      >
        <Send size={20} className="-ml-0.5" />
      </a>

      {/* Clean Join Telegram Popup Modal */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismiss}
            className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm bg-[#16181f] border border-white/10 rounded-2xl p-6 text-center shadow-2xl"
            >
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close popup"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>

              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#229ED9]/15 border border-[#229ED9]/30 text-[#229ED9] flex items-center justify-center mb-4">
                <Send size={26} className="-ml-0.5" />
              </div>

              <h3 className="text-lg font-bold text-white mb-1.5">
                Join Us on Telegram
              </h3>
              <p className="text-xs sm:text-sm text-gray-400 leading-relaxed mb-5">
                Get latest updates, report broken links, request movies &amp; anime, or contact the developer directly.
              </p>

              <div className="flex flex-col gap-2.5">
                <a
                  href={TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={dismiss}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#229ED9] hover:bg-[#1e8cc2] text-white font-bold py-2.5 rounded-lg text-sm transition-colors"
                >
                  <Send size={15} />
                  Join @studywithgaurav0
                </a>
                <button
                  type="button"
                  onClick={dismiss}
                  className="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white text-xs font-semibold transition-colors"
                >
                  Maybe Later
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
