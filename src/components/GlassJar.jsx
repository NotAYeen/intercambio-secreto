import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Gift, MousePointerClick, User, AlertCircle, CheckCircle2, Hand } from 'lucide-react';
import { normalizeName } from '../utils/matcher.js';

const DESKTOP_PAPERS = [
  { id: 'p1', x: -56, y: 32, rotate: -18, delay: 0.05, tone: '#FFFDF9', stripe: '#8B1E24' },
  { id: 'p2', x: -20, y: 40, rotate: 11, delay: 0.1, tone: '#F8F7F4', stripe: '#1B4332' },
  { id: 'p3', x: 18, y: 36, rotate: -8, delay: 0.15, tone: '#FFFDF9', stripe: '#8B1E24' },
  { id: 'p4', x: 54, y: 30, rotate: 22, delay: 0.2, tone: '#F4F1EA', stripe: '#1B4332' },
  { id: 'p5', x: -40, y: 6, rotate: 14, delay: 0.25, tone: '#FFFDF9', stripe: '#1B4332' },
  { id: 'p6', x: 0, y: 12, rotate: -5, delay: 0.3, tone: '#F8F7F4', stripe: '#8B1E24' },
  { id: 'p7', x: 40, y: 4, rotate: -15, delay: 0.35, tone: '#FFFDF9', stripe: '#1B4332' },
  { id: 'p8', x: -18, y: -16, rotate: 8, delay: 0.4, tone: '#F4F1EA', stripe: '#8B1E24' },
  { id: 'p9', x: 24, y: -18, rotate: -12, delay: 0.45, tone: '#FFFDF9', stripe: '#1B4332' },
];

// Spacious, non-overlapping layout for comfortable thumb tapping on phones
const MOBILE_PAPERS = [
  { id: 'm1', x: -50, y: -16, rotate: -10, delay: 0.05, tone: '#FFFDF9', stripe: '#8B1E24' },
  { id: 'm2', x: 50, y: -14, rotate: 9, delay: 0.12, tone: '#F8F7F4', stripe: '#1B4332' },
  { id: 'm3', x: -64, y: 40, rotate: -14, delay: 0.18, tone: '#F4F1EA', stripe: '#1B4332' },
  { id: 'm4', x: 0, y: 44, rotate: 4, delay: 0.24, tone: '#FFFDF9', stripe: '#8B1E24' },
  { id: 'm5', x: 64, y: 38, rotate: 13, delay: 0.3, tone: '#F8F7F4', stripe: '#1B4332' },
];

const SPARKLES = [
  { id: 's1', cx: 88, cy: 118, r: 2.2, dur: 3.4, delay: 0 },
  { id: 's2', cx: 195, cy: 104, r: 1.8, dur: 4.1, delay: 0.8 },
  { id: 's3', cx: 145, cy: 84, r: 2.5, dur: 3.8, delay: 1.4 },
  { id: 's4', cx: 110, cy: 188, r: 1.6, dur: 4.5, delay: 0.5 },
  { id: 's5', cx: 182, cy: 175, r: 2.0, dur: 3.2, delay: 1.1 },
];

/**
 * Interactive crystal jar with folded papers animated with Motion.
 * Adapts spacing and tap targets for phones and fits in a single viewport.
 */
export function GlassJar({
  eventTitle,
  participants = [],
  initialName = '',
  onPullPaper,
  isPulling,
}) {
  const [playerName, setPlayerName] = useState(initialName);
  const [nameError, setNameError] = useState('');
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [hoveredId, setHoveredId] = useState(null);
  const [pullingId, setPullingId] = useState(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );
  const inputRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const hasEvent = participants.length > 0;
  const trimmedName = playerName.trim();

  const matchedParticipant = hasEvent
    ? participants.find((p) => normalizeName(p.n) === normalizeName(trimmedName)) || null
    : null;

  const isReadyToPull = hasEvent ? Boolean(matchedParticipant) : trimmedName.length > 0;

  const basePapers = isMobile ? MOBILE_PAPERS : DESKTOP_PAPERS;
  const papers = hasEvent
    ? basePapers.slice(0, Math.min(Math.max(participants.length, 3), basePapers.length))
    : basePapers;

  const handleNameChange = (e) => {
    setPlayerName(e.target.value);
    if (nameError) setNameError('');
  };

  const handleSelectPaper = (paperId) => {
    if (isPulling || pullingId) return;

    if (!trimmedName) {
      setNameError('Escribe tu nombre primero para poder sacar un papel.');
      setShakeTrigger((n) => n + 1);
      inputRef.current?.focus();
      return;
    }

    if (hasEvent && !matchedParticipant) {
      setNameError(
        `No encontramos a "${trimmedName}" en este sorteo. Verifica que coincida con tu nombre.`
      );
      setShakeTrigger((n) => n + 1);
      inputRef.current?.focus();
      return;
    }

    setNameError('');
    setPullingId(paperId);
    setTimeout(() => {
      setPullingId(null);
      onPullPaper({
        paperId,
        playerName: matchedParticipant ? matchedParticipant.n : trimmedName,
        participant: matchedParticipant,
      });
    }, 440);
  };

  const handleQuickPull = () => {
    const randomPaper = papers[Math.floor(Math.random() * papers.length)];
    if (randomPaper) {
      handleSelectPaper(randomPaper.id);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-2 sm:gap-3">
      {/* Header & Instructions */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="text-center"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B4332]/20 bg-white px-3 py-0.5 text-[11px] font-semibold text-[#1B4332]">
          <Gift className="h-3 w-3 text-[#8B1E24]" aria-hidden="true" />
          {eventTitle ? eventTitle : 'Recipiente del Intercambio'}
        </span>
        <h2 className="mt-1.5 text-[clamp(1.3rem,4vw,1.85rem)] font-bold leading-tight tracking-tight text-[#141413]">
          Saca un papel del recipiente
        </h2>
        <p className="mt-0.5 text-xs text-[#141413]/70 sm:text-sm">
          Escribe tu nombre y elige un papel del frasco.
        </p>
      </motion.div>

      {/* Mandatory Name Input before pulling */}
      <motion.div
        key={shakeTrigger}
        animate={shakeTrigger > 0 ? { x: [-7, 7, -5, 5, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-xs sm:max-w-sm"
      >
        <label htmlFor="jar-player-name" className="sr-only">
          Escribe tu nombre
        </label>
        <div className="relative">
          <User
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#141413]/45"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="jar-player-name"
            type="text"
            list={hasEvent ? 'jar-participants-list' : undefined}
            value={playerName}
            onChange={handleNameChange}
            placeholder="Escribe tu nombre aquí..."
            autoComplete="name"
            className={`w-full rounded-xl border bg-white py-2.5 pr-10 pl-10 text-sm font-medium text-[#141413] transition placeholder:font-normal placeholder:text-[#141413]/40 focus:outline-none ${
              nameError
                ? 'border-[#8B1E24] ring-2 ring-[#8B1E24]/20'
                : isReadyToPull
                  ? 'border-[#1B4332] ring-2 ring-[#1B4332]/15'
                  : 'border-[#141413]/20 focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/15'
            }`}
          />
          {isReadyToPull && (
            <CheckCircle2
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#1B4332]"
              aria-hidden="true"
            />
          )}
        </div>

        {hasEvent && (
          <datalist id="jar-participants-list">
            {participants.map((p) => (
              <option key={p.id} value={p.n} />
            ))}
          </datalist>
        )}

        <AnimatePresence>
          {nameError && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="mt-1 flex items-center justify-center gap-1 text-xs font-medium text-[#8B1E24]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{nameError}</span>
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Crystal Jar Stage */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex h-[min(39dvh,255px)] w-[min(88vw,320px)] items-center justify-center select-none sm:h-[min(46dvh,320px)] sm:w-[340px]"
      >
        {/* Ambient floor shadow */}
        <motion.div
          animate={{ scale: pullingId ? 0.96 : [0.98, 1.02, 0.98] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute bottom-3 h-5 w-48 rounded-full bg-[#141413]/12 blur-md"
        />

        {/* Back glass layer (SVG) */}
        <svg
          viewBox="0 0 280 300"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="jarBackGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#E9EFEA" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#DCE6DF" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="jarRimGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C9D6CE" stopOpacity="0.7" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#C9D6CE" stopOpacity="0.7" />
            </linearGradient>
          </defs>

          <path
            d="M 76 66 C 76 56, 204 56, 204 66 L 214 84 C 246 100, 256 136, 252 198 C 248 248, 220 274, 140 274 C 60 274, 32 248, 28 198 C 24 136, 34 100, 66 84 Z"
            fill="url(#jarBackGrad)"
            stroke="#1B4332"
            strokeOpacity="0.22"
            strokeWidth="2"
          />

          <ellipse
            cx="140"
            cy="64"
            rx="64"
            ry="13"
            fill="#F8F7F4"
            fillOpacity="0.75"
            stroke="url(#jarRimGrad)"
            strokeWidth="3"
          />

          {SPARKLES.map((sp) => (
            <motion.circle
              key={sp.id}
              cx={sp.cx}
              cy={sp.cy}
              r={sp.r}
              fill="#1B4332"
              initial={{ opacity: 0.15, y: 0 }}
              animate={{
                opacity: [0.15, 0.55, 0.15],
                y: [-4, 4, -4],
              }}
              transition={{
                duration: sp.dur,
                delay: sp.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
        </svg>

        {/* Interactive Folded Papers inside the jar */}
        <div
          className="relative z-10 mt-10 flex h-36 w-56 items-center justify-center sm:mt-14 sm:w-48"
          role="group"
          aria-label="Papeles dentro del recipiente de cristal"
        >
          <AnimatePresence>
            {papers.map((paper, idx) => {
              const isSelected = pullingId === paper.id;
              const isHovered = hoveredId === paper.id;

              return (
                <motion.button
                  key={paper.id}
                  type="button"
                  onClick={() => handleSelectPaper(paper.id)}
                  onHoverStart={() => setHoveredId(paper.id)}
                  onHoverEnd={() => setHoveredId(null)}
                  aria-label={`Sacar papel ${idx + 1} del recipiente`}
                  initial={{
                    opacity: 0,
                    x: paper.x,
                    y: paper.y - 24,
                    rotate: paper.rotate,
                    scale: 0.8,
                  }}
                  animate={
                    isSelected
                      ? {
                          opacity: 1,
                          x: 0,
                          y: -150,
                          rotate: 0,
                          scale: 1.22,
                          zIndex: 40,
                        }
                      : {
                          opacity: isReadyToPull ? 1 : 0.82,
                          x: paper.x,
                          y: isHovered ? paper.y - 10 : [paper.y, paper.y - 3, paper.y],
                          rotate: isHovered ? paper.rotate * 0.4 : paper.rotate,
                          scale: isHovered ? 1.08 : 1,
                          zIndex: isHovered ? 30 : 10 + idx,
                        }
                  }
                  transition={
                    isSelected
                      ? { type: 'spring', stiffness: 260, damping: 20 }
                      : isHovered
                        ? { type: 'spring', stiffness: 400, damping: 22 }
                        : {
                            opacity: { duration: 0.35, delay: paper.delay },
                            y: {
                              duration: 3 + (idx % 3) * 0.6,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: paper.delay,
                            },
                          }
                  }
                  whileTap={{ scale: 0.92 }}
                  style={{ backgroundColor: paper.tone }}
                  className="absolute flex min-h-[46px] min-w-[78px] cursor-pointer flex-col items-center justify-center rounded-md border border-[#141413]/20 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] sm:min-h-[44px] sm:min-w-[76px]"
                >
                  <span className="pointer-events-none absolute inset-x-1.5 top-1/2 h-px -translate-y-1/2 bg-[#141413]/12" />
                  <span
                    style={{ backgroundColor: paper.stripe }}
                    className="pointer-events-none h-2.5 w-2.5 rounded-full"
                  />
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Front glass reflection overlay */}
        <svg
          viewBox="0 0 280 300"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="glassShineLeft" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          <path
            d="M 76 66 C 76 74, 204 74, 204 66 L 214 84 C 246 100, 256 136, 252 198 C 248 248, 220 274, 140 274 C 60 274, 32 248, 28 198 C 24 136, 34 100, 66 84 Z"
            fill="none"
            stroke="#1B4332"
            strokeOpacity="0.28"
            strokeWidth="2.2"
          />

          <path
            d="M 52 115 C 40 148, 40 198, 52 232 C 58 242, 66 240, 64 226 C 54 195, 54 150, 64 120 C 66 110, 56 106, 52 115 Z"
            fill="url(#glassShineLeft)"
          />

          <path
            d="M 228 122 C 238 152, 238 192, 228 222"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.55"
            strokeWidth="3"
            strokeLinecap="round"
          />

          <path
            d="M 76 64 C 76 76, 204 76, 204 64"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.9"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 76 64 C 76 76, 204 76, 204 64"
            fill="none"
            stroke="#1B4332"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </motion.div>

      {/* Comfortable one-tap button for mobile phones + desktop hint */}
      <button
        type="button"
        onClick={handleQuickPull}
        disabled={Boolean(pullingId)}
        className="flex w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-[#F8F7F4] shadow-xs transition active:scale-[0.98] hover:bg-[#143325] disabled:opacity-60 sm:hidden"
      >
        <Hand className="h-4 w-4" aria-hidden="true" />
        Sacar un papel al azar
      </button>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.4 }}
        className="hidden items-center gap-2 rounded-full border border-[#141413]/10 bg-white px-3.5 py-1 text-[11px] font-medium text-[#141413]/65 sm:flex"
      >
        <MousePointerClick className="h-3.5 w-3.5 text-[#1B4332]" aria-hidden="true" />
        <span>
          {isReadyToPull
            ? `Listo, ${matchedParticipant ? matchedParticipant.n : trimmedName} · Haz clic en un papel`
            : hasEvent
              ? `${participants.length} participantes · Escribe tu nombre y saca un papel`
              : 'Escribe tu nombre arriba y luego saca un papel'}
        </span>
      </motion.div>
    </div>
  );
}
