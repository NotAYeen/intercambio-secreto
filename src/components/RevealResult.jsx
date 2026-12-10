import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Gift,
  Lock,
  Calendar,
  AlertCircle,
  ArrowLeft,
  Sparkles,
  FileText,
  KeyRound,
} from 'lucide-react';
import {
  claimParticipantWithChosenPin,
  unlockClaimedParticipant,
} from '../utils/firestoreEvent.js';

export function RevealResult({
  eventData,
  playerName,
  participant,
  onParticipantClaimed,
  onReturnToJar,
}) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [revealed, setRevealed] = useState(null);
  const [isClaimed, setIsClaimed] = useState(Boolean(participant?.claimed));

  useEffect(() => {
    setError('');
    setRevealed(null);
    setPin('');
    setConfirmPin('');
    setIsClaimed(Boolean(participant?.claimed));
  }, [participant]);

  const handleClaimPin = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin.trim())) {
      setError('Elige un PIN de 4 dígitos.');
      return;
    }
    if (pin.trim() !== confirmPin.trim()) {
      setError('Los dos PINs no coinciden.');
      return;
    }

    setError('');
    setIsProcessing(true);
    try {
      const result = await claimParticipantWithChosenPin({
        eventId: eventData.eventId,
        participantId: participant.id,
        participantName: participant.name,
        eventDate: eventData.date,
        adminPublicKey: eventData.adminPublicKey,
        chosenPin: pin.trim(),
      });
      setIsClaimed(true);
      setRevealed(result);
      onParticipantClaimed?.(participant.id);
    } catch (err) {
      if (err?.message === 'ALREADY_CLAIMED') {
        setIsClaimed(true);
        setPin('');
        setConfirmPin('');
        setError('Este nombre ya tiene un PIN registrado. Ingrésalo para desbloquear.');
      } else {
        setError(err?.message || 'No se pudo guardar tu PIN. Intenta de nuevo.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnlockPin = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin.trim())) {
      setError('Ingresa tu PIN de 4 dígitos.');
      return;
    }

    setError('');
    setIsProcessing(true);
    try {
      const result = await unlockClaimedParticipant({
        eventId: eventData.eventId,
        participantId: participant.id,
        participantName: participant.name,
        pin: pin.trim(),
      });
      setRevealed(result);
    } catch (err) {
      setError(err?.message || 'PIN incorrecto');
    } finally {
      setIsProcessing(false);
    }
  };

  // Case: No active raffle in URL
  if (!eventData) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 28, scale: 0.9, rotateX: -12 }}
        animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
        exit={{ opacity: 0, y: 24, scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="mx-auto w-full max-w-md"
        aria-label="Papel de muestra"
      >
        <div className="relative overflow-hidden rounded-2xl border border-[#141413]/15 bg-[#FFFDF9] p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#1B4332]/10 text-[#1B4332]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold tracking-wide text-[#1B4332] uppercase">
            Papel sacado por {playerName}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#141413]">Papel en blanco</h2>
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
      className="mx-auto w-full max-w-md"
      aria-label="Papel del sorteo"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#141413]/15 bg-[#FFFDF9] p-5 shadow-lg sm:p-6">
        <div className="mb-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332]/10 px-3 py-1 text-xs font-semibold text-[#1B4332]">
            <Gift className="h-3.5 w-3.5 text-[#8B1E24]" aria-hidden="true" />
            Papel de {participant?.name || playerName}
          </span>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-[#141413]">
            {eventData.title}
          </h2>
          {!revealed && (
            <p className="mt-1 text-xs text-[#141413]/70 sm:text-sm">
              {isClaimed
                ? 'Ingresa el PIN de 4 dígitos que elegiste para abrir tu papel.'
                : 'Elige tu PIN personal de 4 dígitos para proteger tu resultado.'}
            </p>
          )}
        </div>

        <AnimatePresence mode="wait">
          {!revealed && !isClaimed ? (
            <motion.form
              key="claim-pin-form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onSubmit={handleClaimPin}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="choose-pin"
                  className="mb-1 block text-xs font-medium text-[#141413] sm:text-sm"
                >
                  Elige tu PIN (4 dígitos)
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#141413]/45"
                    aria-hidden="true"
                  />
                  <input
                    id="choose-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] py-2.5 pr-4 pl-10 font-mono text-base tracking-[0.35em] text-[#141413] placeholder:tracking-normal placeholder:text-[#141413]/35 focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-choose-pin"
                  className="mb-1 block text-xs font-medium text-[#141413] sm:text-sm"
                >
                  Confirma tu PIN
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#141413]/45"
                    aria-hidden="true"
                  />
                  <input
                    id="confirm-choose-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="off"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] py-2.5 pr-4 pl-10 font-mono text-base tracking-[0.35em] text-[#141413] placeholder:tracking-normal placeholder:text-[#141413]/35 focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#8B1E24]/25 bg-[#8B1E24]/10 px-3 py-2 text-xs font-medium text-[#8B1E24]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-semibold text-[#F8F7F4] transition hover:bg-[#143325] disabled:opacity-50"
                >
                  {isProcessing ? 'Guardando PIN...' : 'Guardar PIN y abrir papel'}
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
          ) : !revealed ? (
            <motion.form
              key="unlock-pin-form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onSubmit={handleUnlockPin}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="participant-pin"
                  className="mb-1.5 block text-sm font-medium text-[#141413]"
                >
                  Tu PIN personal (4 dígitos)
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
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#8B1E24]/25 bg-[#8B1E24]/10 px-3 py-2 text-xs font-medium text-[#8B1E24]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-semibold text-[#F8F7F4] transition hover:bg-[#143325] disabled:opacity-50"
                >
                  {isProcessing ? 'Verificando...' : 'Abrir papel'}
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
              className="space-y-4"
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
                  className="my-1.5 text-3xl font-bold tracking-tight"
                >
                  {revealed.receiver}
                </motion.p>
                <p className="text-xs text-[#F8F7F4]/75">
                  Guarda este secreto hasta el intercambio.
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 rounded-xl border border-[#141413]/10 bg-[#F8F7F4] px-4 py-2.5 text-sm">
                <Calendar className="h-4 w-4 shrink-0 text-[#8B1E24]" aria-hidden="true" />
                <span className="font-semibold text-[#141413]">
                  Fecha: {revealed.date || eventData.date || '24 de diciembre'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRevealed(null);
                  setPin('');
                  setConfirmPin('');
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
