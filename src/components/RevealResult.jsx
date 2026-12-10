import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Gift,
  Lock,
  Calendar,
  Wallet,
  AlertCircle,
  ArrowLeft,
  Sparkles,
  FileText,
} from 'lucide-react';
import { decryptParticipantResult } from '../utils/crypto.js';

function getStorageKey(eventTitle, participantId) {
  return `nav_ss_${encodeURIComponent(eventTitle)}_${participantId}`;
}

export function RevealResult({ eventData, playerName, participant, onReturnToJar }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [revealed, setRevealed] = useState(null);

  useEffect(() => {
    setError('');
    setRevealed(null);
    setPin('');

    if (!participant || !eventData) return;
    try {
      const saved = localStorage.getItem(getStorageKey(eventData.t, participant.id));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.receiver) {
          setRevealed(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [participant, eventData]);

  const handleRevealSubmit = async (e) => {
    e.preventDefault();
    if (!participant) {
      setError('No se encontró tu registro en el sorteo.');
      return;
    }
    if (!/^\d{4}$/.test(pin.trim())) {
      setError('Ingresa tu PIN de 4 dígitos.');
      return;
    }

    setError('');
    setIsDecrypting(true);
    try {
      const result = await decryptParticipantResult(participant, pin.trim());
      setRevealed(result);
      try {
        localStorage.setItem(
          getStorageKey(eventData.t, participant.id),
          JSON.stringify(result)
        );
      } catch {
        // Ignore storage quota errors
      }
    } catch {
      setError('PIN incorrecto');
    } finally {
      setIsDecrypting(false);
    }
  };

  // Case: No active raffle hash in URL (default root view paper pull)
  if (!eventData) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 28, scale: 0.9, rotateX: -12 }}
        animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
        exit={{ opacity: 0, y: 24, scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="mx-auto max-w-md"
        aria-label="Papel de muestra"
      >
        <div className="relative overflow-hidden rounded-2xl border border-[#141413]/15 bg-[#FFFDF9] p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#1B4332]/10 text-[#1B4332]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold tracking-wide text-[#1B4332] uppercase">
            Papel sacado por {playerName}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#141413]">
            Papel en blanco
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#141413]/75">
            Este recipiente aún no tiene un sorteo cargado. Si eres participante, abre el{' '}
            <strong className="font-semibold text-[#141413]">enlace único</strong> que te envió tu
            organizador.
          </p>
          <button
            type="button"
            onClick={onReturnToJar}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Devolver papel al recipiente
          </button>
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 32, scale: 0.9, rotateX: -14 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
      exit={{ opacity: 0, y: 24, scale: 0.92 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className="mx-auto max-w-md space-y-4"
      aria-label="Papel del sorteo"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#141413]/15 bg-[#FFFDF9] p-6 shadow-lg">
        <div className="mb-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332]/10 px-3 py-1 text-xs font-semibold text-[#1B4332]">
            <Gift className="h-3.5 w-3.5 text-[#8B1E24]" aria-hidden="true" />
            Papel de {participant?.n || playerName}
          </span>
          <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[#141413]">
            {eventData.t}
          </h2>
          {!revealed && (
            <p className="mt-1 text-sm text-[#141413]/70">
              Ingresa tu PIN de 4 dígitos para abrir el papel y ver tu intercambio.
            </p>
          )}
        </div>

        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.form
              key="pin-form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleRevealSubmit}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="participant-pin"
                  className="mb-1.5 block text-sm font-medium text-[#141413]"
                >
                  PIN personal (4 dígitos)
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#141413]/45"
                    aria-hidden="true"
                  />
                  <input
                    id="participant-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] py-3 pr-4 pl-10 font-mono text-base tracking-[0.35em] text-[#141413] placeholder:tracking-normal placeholder:text-[#141413]/35 focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#8B1E24]/25 bg-[#8B1E24]/10 px-3.5 py-2.5 text-sm font-medium text-[#8B1E24]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </motion.div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isDecrypting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-5 py-3 text-sm font-semibold text-[#F8F7F4] transition hover:bg-[#143325] disabled:opacity-50"
                >
                  {isDecrypting ? 'Descifrando...' : 'Abrir papel'}
                </button>
                <button
                  type="button"
                  onClick={onReturnToJar}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-[#141413]/70 transition hover:bg-[#141413]/5 hover:text-[#141413]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Devolver papel al recipiente
                </button>
              </div>
            </motion.form>
          ) : (
            <motion.div
              key="revealed-card"
              initial={{ opacity: 0, scale: 0.92, rotateX: -18 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 20 }}
              className="space-y-5"
            >
              <div className="relative overflow-hidden rounded-2xl border border-[#1B4332]/25 bg-[#1B4332] p-6 text-center text-[#F8F7F4] shadow-md">
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 18 }}
                  className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium tracking-wider text-[#F8F7F4]/80 uppercase"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Te tocó regalarle a
                </motion.div>
                <motion.p
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.22, duration: 0.35 }}
                  className="my-2 text-3xl font-bold tracking-tight"
                >
                  {revealed.receiver}
                </motion.p>
                <p className="text-xs text-[#F8F7F4]/75">
                  Guarda este secreto hasta el día del intercambio.
                </p>
              </div>

              {(revealed.budget || revealed.date) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {revealed.budget && (
                    <div className="flex items-center gap-3 rounded-xl border border-[#141413]/10 bg-[#F8F7F4] px-4 py-3">
                      <Wallet className="h-4 w-4 shrink-0 text-[#1B4332]" aria-hidden="true" />
                      <div>
                        <p className="text-[11px] font-semibold text-[#141413]/60 uppercase">
                          Presupuesto
                        </p>
                        <p className="text-sm font-semibold text-[#141413]">{revealed.budget}</p>
                      </div>
                    </div>
                  )}
                  {revealed.date && (
                    <div className="flex items-center gap-3 rounded-xl border border-[#141413]/10 bg-[#F8F7F4] px-4 py-3">
                      <Calendar className="h-4 w-4 shrink-0 text-[#8B1E24]" aria-hidden="true" />
                      <div>
                        <p className="text-[11px] font-semibold text-[#141413]/60 uppercase">
                          Fecha
                        </p>
                        <p className="text-sm font-semibold text-[#141413]">{revealed.date}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setRevealed(null);
                  setPin('');
                  onReturnToJar();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#141413]/20 bg-white px-4 py-2.5 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Devolver papel al recipiente
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
