import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Search, Home, Tv, Film, MonitorPlay, Sparkles, Flame } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Navbar() {
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);

  const navLinks = [
    { name: 'Search', path: '/search', icon: Search },
    { name: 'Home', path: '/', icon: Home },
    { name: 'TV', path: '/tvshows', icon: Tv },
    { name: 'Movies', path: '/movies', icon: Film },
    { name: 'Live TV', path: '/livetv', icon: MonitorPlay },
    { name: 'Sparks', path: '/trending', icon: Flame },
    { name: 'Anime', path: '/anime', icon: Sparkles },
  ];

  const mobileLinks = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Search', path: '/search', icon: Search },
    { name: 'Series', path: '/tvshows', icon: Tv },
    { name: 'Anime', path: '/anime', icon: Sparkles },
    { name: 'Live TV', path: '/livetv', icon: MonitorPlay },
  ];

  return (
    <>
      {/* Hotstar-Style Floating Left Rail Sidebar with Blurry Transparent Right Edge */}
      <motion.aside
        className="fixed left-0 top-0 bottom-0 z-[100] hidden md:flex flex-col justify-center transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          width: isHovered ? '270px' : '104px',
          background: isHovered
            ? 'linear-gradient(90deg, rgba(15,16,20,0.92) 0%, rgba(15,16,20,0.72) 65%, rgba(15,16,20,0) 100%)'
            : 'linear-gradient(90deg, rgba(15,16,20,0.75) 0%, rgba(15,16,20,0.35) 60%, rgba(15,16,20,0) 100%)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          maskImage: 'linear-gradient(to right, black 68%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to right, black 68%, transparent 100%)',
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Vertically Centered Icon Rail */}
        <nav className="flex flex-col justify-center w-full gap-1.5 px-4 pr-8">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = router.pathname === link.path;

            return (
              <Link key={link.name} href={link.path} className="w-full">
                <div
                  className={`relative group flex items-center w-full py-3 px-4 rounded-xl cursor-pointer transition-all duration-300 ${
                    isActive ? 'text-white' : 'text-[#8f98b0] hover:text-white'
                  }`}
                >
                  <div
                    className={`shrink-0 transition-all duration-300 ${
                      isActive
                        ? 'text-white scale-115 drop-shadow-[0_0_10px_rgba(255,255,255,0.6)]'
                        : 'group-hover:scale-115 group-hover:text-white'
                    }`}
                  >
                    <Icon size={22} strokeWidth={isActive ? 2.5 : 1.9} />
                  </div>

                  <AnimatePresence>
                    {isHovered && (
                      <motion.span
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className={`ml-5 text-[15px] whitespace-nowrap tracking-wide transition-colors ${
                          isActive ? 'font-extrabold text-white' : 'font-semibold text-[#b3bac9] group-hover:text-white'
                        }`}
                      >
                        {link.name}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {isActive && (
                    <motion.div
                      layoutId="activeSideBarNav"
                      className="absolute left-0 w-1 h-5 bg-white rounded-r-full shadow-[0_0_12px_rgba(255,255,255,0.85)]"
                    />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>
      </motion.aside>

      {/* Dim Overlay - Appears when sidebar expanded */}
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent z-[90] pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation - Hotstar App Style */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 h-[64px] bg-[#0f1014]/95 backdrop-blur-2xl border-t border-white/10 z-[120] flex items-center justify-around px-2">
        {mobileLinks.map((link) => {
          const Icon = link.icon;
          const isActive = router.pathname === link.path;
          return (
            <Link
              key={link.name}
              href={link.path}
              className={`flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors ${
                isActive ? 'text-white' : 'text-[#8f98b0] hover:text-white'
              }`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.5 : 1.9} />
              <span className={`text-[10px] font-semibold tracking-tight ${isActive ? 'text-white' : 'text-[#8f98b0]'}`}>
                {link.name}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
