import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gift, Lock, ShieldCheck, AlertTriangle, LogOut, ArrowLeft } from 'lucide-react';
import { loadFirestoreEvent } from './utils/firestoreEvent.js';
import { useKonamiCode } from './hooks/useKonamiCode.js';
import { GlassJar } from './components/GlassJar.jsx';
import { CreateEvent } from './components/CreateEvent.jsx';
import { RevealResult } from './components/RevealResult.jsx';
import { KonamiAuditModal } from './components/KonamiAuditModal.jsx';
import { AdminAuthModal } from './components/AdminAuthModal.jsx';

function extractEventId(hash) {
  if (!hash || hash === '#') return '';
  if (hash.startsWith('#e=')) return hash.slice(3).trim();
  return '';
}

export function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const [eventData, setEventData] = useState(null);
  const [parseError, setParseError] = useState('');
  const [isLoadingHash, setIsLoadingHash] = useState(() => Boolean(extractEventId(window.location.hash)));

  // Jar interaction state (always the default view)
  const [pulledContext, setPulledContext] = useState(null);

  // Admin gating state
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  // Konami audit modal state
  const [isAuditOpen, setIsAuditOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash);
      setPulledContext(null);
      setIsAuditOpen(false);
      setShowAdminPanel(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadEvent() {
      const eventId = extractEventId(hash);
      if (!eventId) {
        setEventData(null);
        setParseError('');
        setIsLoadingHash(false);
        return;
      }

      setIsLoadingHash(true);
      setParseError('');
      try {
        const loaded = await loadFirestoreEvent(eventId);
        if (!cancelled) {
          setEventData(loaded);
        }
      } catch (err) {
        if (!cancelled) {
          setEventData(null);
          setParseError(err?.message || 'No se pudo cargar el sorteo.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingHash(false);
        }
      }
    }

    loadEvent();
    return () => {
      cancelled = true;
    };
  }, [hash]);

  useKonamiCode(() => {
    if (eventData) {
      setIsAuditOpen(true);
    } else if (!isAdminAuthenticated) {
      setIsAdminAuthOpen(true);
    } else {
      setShowAdminPanel(true);
    }
  }, true);

  const handleOpenAdmin = () => {
    if (isAdminAuthenticated) {
      setShowAdminPanel((prev) => !prev);
    } else {
      setIsAdminAuthOpen(true);
    }
  };

  const handleAdminAuthenticated = () => {
    setIsAdminAuthenticated(true);
    setIsAdminAuthOpen(false);
    setShowAdminPanel(true);
  };

  const handleAdminLogout = () => {
    setIsAdminAuthenticated(false);
    setShowAdminPanel(false);
  };

  const handleParticipantClaimed = (participantId) => {
    setEventData((prev) => {
      if (!prev) return prev;
      const currentDoc = prev.participantDocs?.[participantId];
      if (!currentDoc) return prev;
      return {
        ...prev,
        participantDocs: {
          ...prev.participantDocs,
          [participantId]: {
            ...currentDoc,
            claimed: true,
          },
        },
      };
    });
  };

  const isSingleScreenView = !(isAdminAuthenticated && showAdminPanel);

  // Build participant list compatible with GlassJar ({ id, n, ... })
  const jarParticipants = eventData
    ? Object.values(eventData.participantDocs || {}).map((doc) => ({
        id: doc.id,
        n: doc.name,
        claimed: doc.claimed,
      }))
    : [];

  return (
    <div
      className={`flex flex-col bg-[#F8F7F4] text-[#141413] ${
        isSingleScreenView ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      }`}
    >
      <header className="shrink-0 border-b border-[#141413]/10 bg-[#F8F7F4]">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
          <a
            href="./"
            onClick={(e) => {
              e.preventDefault();
              setPulledContext(null);
              setShowAdminPanel(false);
            }}
            className="flex items-center gap-2.5 text-[#141413] no-underline"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-[#F8F7F4]">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight">
                Intercambio Secreto
              </h1>
              <p className="text-[11px] font-medium text-[#141413]/60">
                24 de diciembre · PIN personal
              </p>
            </div>
          </a>

          <div className="flex items-center gap-2">
            {isAdminAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenAdmin}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#1B4332]/25 bg-[#1B4332] px-3 py-1.5 text-xs font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
                >
                  {showAdminPanel ? (
                    <>
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Ver recipiente
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Panel Admin
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  title="Bloquear panel de administrador"
                  aria-label="Cerrar sesión de administrador"
                  className="rounded-full border border-[#141413]/15 bg-white p-1.5 text-[#141413]/65 transition hover:bg-[#8B1E24]/10 hover:text-[#8B1E24]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleOpenAdmin}
                aria-label="Acceso administrador"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#141413]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#141413]/70 transition hover:border-[#1B4332]/30 hover:text-[#1B4332]"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Admin
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col justify-center px-4 py-2 sm:py-4">
        {isLoadingHash ? (
          <div className="rounded-2xl border border-[#141413]/15 bg-white p-8 text-center text-sm text-[#141413]/70">
            Cargando sorteo...
          </div>
        ) : parseError ? (
          <div className="space-y-4 rounded-2xl border border-[#8B1E24]/25 bg-white p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-[#8B1E24]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#141413]">Enlace inválido</h2>
            <p className="text-sm text-[#141413]/75">{parseError}</p>
            <button
              type="button"
              onClick={() => {
                window.history.pushState(null, '', window.location.pathname);
                setHash('');
                setParseError('');
              }}
              className="inline-block rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-medium text-[#F8F7F4]"
            >
              Volver al recipiente
            </button>
          </div>
        ) : isAdminAuthenticated && showAdminPanel ? (
          <motion.div
            key="admin-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <CreateEvent />
          </motion.div>
        ) : (
          <AnimatePresence mode="wait">
            {!pulledContext ? (
              <motion.div
                key="glass-jar-stage"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.25 }}
              >
                <GlassJar
                  eventTitle={eventData?.title}
                  participants={jarParticipants}
                  onPullPaper={(ctx) => setPulledContext(ctx)}
                />
              </motion.div>
            ) : (
              <RevealResult
                key="pulled-paper"
                eventData={eventData}
                playerName={pulledContext.playerName}
                participant={
                  pulledContext.participant
                    ? eventData?.participantDocs?.[pulledContext.participant.id]
                    : null
                }
                onParticipantClaimed={handleParticipantClaimed}
                onReturnToJar={() => setPulledContext(null)}
              />
            )}
          </AnimatePresence>
        )}
      </main>

      <footer className="mx-auto w-full max-w-2xl shrink-0 px-4 py-2 text-center text-[11px] text-[#141413]/55">
        Cada participante elige su propio PIN secreto · Resultados cifrados.
      </footer>

      <AdminAuthModal
        isOpen={isAdminAuthOpen}
        onClose={() => setIsAdminAuthOpen(false)}
        onAuthenticated={handleAdminAuthenticated}
      />

      {eventData && (
        <KonamiAuditModal
          isOpen={isAuditOpen}
          onClose={() => setIsAuditOpen(false)}
          eventData={eventData}
        />
      )}
    </div>
  );
}

export default App;
