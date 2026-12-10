import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Gift,
  MousePointerClick,
  User,
  AlertCircle,
  CheckCircle2,
  Hand,
  Shuffle,
} from 'lucide-react';
import { normalizeName } from '../utils/matcher.js';

const DESKTOP_SLOTS = [
  { x: -62, y: 34, rotate: -18, tone: '#FFFDF9', stripe: '#8B1E24' },
  { x: -22, y: 42, rotate: 11, tone: '#F8F7F4', stripe: '#1B4332' },
  { x: 20, y: 38, rotate: -8, tone: '#FFFDF9', stripe: '#8B1E24' },
  { x: 60, y: 32, rotate: 20, tone: '#F4F1EA', stripe: '#1B4332' },
  { x: -44, y: 4, rotate: 14, tone: '#FFFDF9', stripe: '#1B4332' },
  { x: 0, y: 10, rotate: -6, tone: '#F8F7F4', stripe: '#8B1E24' },
  { x: 44, y: 2, rotate: -15, tone: '#FFFDF9', stripe: '#1B4332' },
  { x: -20, y: -22, rotate: 9, tone: '#F4F1EA', stripe: '#8B1E24' },
  { x: 24, y: -24, rotate: -12, tone: '#FFFDF9', stripe: '#1B4332' },
];

// Spacious, non-overlapping slots tuned for vertical phone screens
const MOBILE_SLOTS = [
  { x: -48, y: -14, rotate: -11, tone: '#FFFDF9', stripe: '#8B1E24' },
  { x: 48, y: -12, rotate: 10, tone: '#F8F7F4', stripe: '#1B4332' },
  { x: -62, y: 36, rotate: -14, tone: '#F4F1EA', stripe: '#1B4332' },
  { x: 0, y: 40, rotate: 4, tone: '#FFFDF9', stripe: '#8B1E24' },
  { x: 62, y: 34, rotate: 13, tone: '#F8F7F4', stripe: '#1B4332' },
];

const SPARKLES = [
  { id: 's1', cx: 88, cy: 132, r: 2.0, dur: 3.4, delay: 0 },
  { id: 's2', cx: 212, cy: 120, r: 1.8, dur: 4.1, delay: 0.8 },
  { id: 's3', cx: 150, cy: 96, r: 2.3, dur: 3.8, delay: 1.4 },
  { id: 's4', cx: 105, cy: 196, r: 1.6, dur: 4.5, delay: 0.5 },
  { id: 's5', cx: 195, cy: 185, r: 2.0, dur: 3.2, delay: 1.1 },
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Interactive crystal apothecary bowl with folded papers animated with Motion.
 * Supports drag/swipe-to-stir, shuffle button, and tap/click to draw.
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
  const [stirCount, setStirCount] = useState(0);
  const [isStirring, setIsStirring] = useState(false);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );

  const inputRef = useRef(null);
  const dragStateRef = useRef({ active: false, startX: 0, startY: 0, moved: false, lastStirAt: 0 });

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

  const baseSlots = isMobile ? MOBILE_SLOTS : DESKTOP_SLOTS;
  const slotCount = hasEvent
    ? Math.min(Math.max(participants.length, 3), baseSlots.length)
    : baseSlots.length;

  const [slotOrder, setSlotOrder] = useState(() =>
    Array.from({ length: baseSlots.length }, (_, i) => i)
  );

  // Keep slotOrder synced if viewport switches between mobile & desktop
  useEffect(() => {
    setSlotOrder(Array.from({ length: baseSlots.length }, (_, i) => i));
  }, [baseSlots.length]);

  const papers = Array.from({ length: slotCount }, (_, idx) => {
    const slotIdx = slotOrder[idx % slotOrder.length] ?? idx;
    const slot = baseSlots[slotIdx] || baseSlots[idx];
    const jitterRot = stirCount === 0 ? 0 : ((idx + stirCount) % 2 === 0 ? 1 : -1) * 7;
    return {
      id: `${isMobile ? 'm' : 'd'}-${idx}`,
      x: slot.x,
      y: slot.y,
      rotate: slot.rotate + jitterRot,
      tone: baseSlots[idx].tone,
      stripe: baseSlots[idx].stripe,
      delay: 0.04 * idx,
    };
  });

  const triggerStir = () => {
    if (pullingId || isPulling) return;
    setSlotOrder((prev) => shuffleArray(prev));
    setStirCount((c) => c + 1);
    setIsStirring(true);
    setTimeout(() => setIsStirring(false), 360);
  };

  const handlePointerDown = (e) => {
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      lastStirAt: Date.now(),
    };
  };

  const handlePointerMove = (e) => {
    const state = dragStateRef.current;
    if (!state.active) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const dist = Math.hypot(dx, dy);

    if (dist > 16) {
      state.moved = true;
      const now = Date.now();
      if (now - state.lastStirAt > 280) {
        state.lastStirAt = now;
        state.startX = e.clientX;
        state.startY = e.clientY;
        triggerStir();
      }
    }
  };

  const handlePointerUpOrCancel = () => {
    setTimeout(() => {
      dragStateRef.current.active = false;
      dragStateRef.current.moved = false;
    }, 50);
  };

  const handleNameChange = (e) => {
    setPlayerName(e.target.value);
    if (nameError) setNameError('');
  };

  const handleSelectPaper = (paperId) => {
    // Prevent accidental draw if user was dragging to stir
    if (dragStateRef.current.moved) return;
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
    <div className="flex flex-col items-center justify-center gap-2 sm:gap-2.5">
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
        <h2 className="mt-1 text-[clamp(1.25rem,4vw,1.8rem)] font-bold leading-tight tracking-tight text-[#141413]">
          Saca un papel del recipiente
        </h2>
        <p className="mt-0.5 text-xs text-[#141413]/70 sm:text-sm">
          Escribe tu nombre, revuelve con el dedo y elige un papel.
        </p>
      </motion.div>

      {/* Mandatory Name Input */}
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

      {/* Redesigned Crystal Bowl Stage (proportional on vertical phones, supports drag-to-stir) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{
          opacity: 1,
          scale: 1,
          rotate: isStirring ? [-1.8, 1.8, -1.2, 0] : 0,
        }}
        transition={
          isStirring
            ? { duration: 0.32, ease: 'easeInOut' }
            : { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        className="relative flex aspect-square h-[min(37dvh,250px)] w-auto max-w-[84vw] touch-none items-center justify-center select-none sm:h-[min(43dvh,300px)]"
      >
        {/* Grounded bowl shadow */}
        <motion.div
          animate={{ scale: pullingId ? 0.95 : [0.98, 1.02, 0.98] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute bottom-2 h-4 w-36 rounded-full bg-[#141413]/14 blur-md"
        />

        {/* Back crystal bowl layer (proportional SVG, never stretched) */}
        <svg
          viewBox="0 0 300 300"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="bowlInterior" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="65%" stopColor="#EAF0EC" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#D3E0D7" stopOpacity="0.78" />
            </radialGradient>
            <linearGradient id="rimMetallic" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#B8C8BE" stopOpacity="0.85" />
              <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.98" />
              <stop offset="70%" stopColor="#E5EDE8" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#B8C8BE" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* Rounded apothecary / crystal fishbowl silhouette */}
          <path
            d="M 88 54 L 212 54 C 216 64, 212 72, 206 76 C 254 98, 274 148, 260 202 C 248 248, 214 270, 150 270 C 86 270, 52 248, 40 202 C 26 148, 46 98, 94 76 C 88 72, 84 64, 88 54 Z"
            fill="url(#bowlInterior)"
            stroke="#1B4332"
            strokeOpacity="0.24"
            strokeWidth="2"
          />

          {/* Thick crystal glass foot/base */}
          <path
            d="M 98 265 C 115 276, 185 276, 202 265 C 192 272, 108 272, 98 265 Z"
            fill="#C7D6CD"
            fillOpacity="0.65"
          />

          {/* Back ellipse of jar mouth */}
          <ellipse
            cx="150"
            cy="54"
            rx="62"
            ry="13"
            fill="#F8F7F4"
            fillOpacity="0.82"
            stroke="url(#rimMetallic)"
            strokeWidth="3.2"
          />

          {/* Subtle inner rim shadow */}
          <ellipse
            cx="150"
            cy="56"
            rx="54"
            ry="9"
            fill="none"
            stroke="#1B4332"
            strokeOpacity="0.12"
            strokeWidth="1.5"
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
                opacity: [0.15, 0.5, 0.15],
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

        {/* Interactive Folded Papers inside the bowl */}
        <div
          className="relative z-10 mt-10 flex h-36 w-52 items-center justify-center"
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
                          y: -148,
                          rotate: 0,
                          scale: 1.2,
                          zIndex: 40,
                        }
                      : {
                          opacity: isReadyToPull ? 1 : 0.84,
                          x: paper.x,
                          y: isStirring
                            ? paper.y - 14 - (idx % 3) * 6
                            : isHovered
                              ? paper.y - 10
                              : [paper.y, paper.y - 2.5, paper.y],
                          rotate: isStirring
                            ? paper.rotate + (idx % 2 === 0 ? 18 : -18)
                            : isHovered
                              ? paper.rotate * 0.4
                              : paper.rotate,
                          scale: isHovered ? 1.08 : 1,
                          zIndex: isHovered ? 30 : 10 + idx,
                        }
                  }
                  transition={
                    isSelected
                      ? { type: 'spring', stiffness: 260, damping: 20 }
                      : isStirring
                        ? { type: 'spring', stiffness: 340, damping: 16 }
                        : isHovered
                          ? { type: 'spring', stiffness: 400, damping: 22 }
                          : {
                              x: { type: 'spring', stiffness: 260, damping: 22 },
                              rotate: { type: 'spring', stiffness: 260, damping: 22 },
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
                  className="absolute flex min-h-[44px] min-w-[74px] cursor-pointer flex-col items-center justify-center rounded-md border border-[#141413]/20 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]"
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
          viewBox="0 0 300 300"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="glassShineArc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Outer crystal contour */}
          <path
            d="M 88 54 L 212 54 C 216 64, 212 72, 206 76 C 254 98, 274 148, 260 202 C 248 248, 214 270, 150 270 C 86 270, 52 248, 40 202 C 26 148, 46 98, 94 76 C 88 72, 84 64, 88 54 Z"
            fill="none"
            stroke="#1B4332"
            strokeOpacity="0.28"
            strokeWidth="2.2"
          />

          {/* Left curved crystal reflection */}
          <path
            d="M 66 118 C 48 152, 50 198, 68 230 C 74 238, 82 234, 78 222 C 64 194, 62 154, 76 124 C 80 115, 70 111, 66 118 Z"
            fill="url(#glassShineArc)"
          />

          {/* Right subtle rim specular */}
          <path
            d="M 240 132 C 250 160, 248 196, 236 222"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.6"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Front lip of mouth */}
          <path
            d="M 88 54 C 88 67, 212 67, 212 54"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.92"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 88 54 C 88 67, 212 67, 212 54"
            fill="none"
            stroke="#1B4332"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </motion.div>

      {/* Action buttons: Shuffle + Draw (mobile) / Shuffle + Hint (desktop) */}
      <div className="flex w-full max-w-xs items-center gap-2 sm:max-w-sm sm:justify-center">
        <button
          type="button"
          onClick={triggerStir}
          disabled={Boolean(pullingId)}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#141413]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] shadow-2xs transition active:scale-[0.97] hover:bg-[#141413]/5 disabled:opacity-60 sm:flex-none sm:text-sm"
        >
          <Shuffle className="h-4 w-4 text-[#8B1E24]" aria-hidden="true" />
          Revolver papeles
        </button>

        <button
          type="button"
          onClick={handleQuickPull}
          disabled={Boolean(pullingId)}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#F8F7F4] shadow-xs transition active:scale-[0.97] hover:bg-[#143325] disabled:opacity-60 sm:hidden"
        >
          <Hand className="h-4 w-4" aria-hidden="true" />
          Sacar al azar
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.4 }}
        className="hidden items-center gap-2 rounded-full border border-[#141413]/10 bg-white px-3.5 py-1 text-[11px] font-medium text-[#141413]/65 sm:flex"
      >
        <MousePointerClick className="h-3.5 w-3.5 text-[#1B4332]" aria-hidden="true" />
        <span>
          {isReadyToPull
            ? `Listo, ${matchedParticipant ? matchedParticipant.n : trimmedName} · Arrastra para revolver o haz clic en un papel`
            : hasEvent
              ? `${participants.length} participantes · Escribe tu nombre y saca un papel`
              : 'Arrastra sobre el frasco para revolver o haz clic en un papel'}
        </span>
      </motion.div>
    </div>
  );
}
