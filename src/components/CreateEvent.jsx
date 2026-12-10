import { useState } from 'react';
import {
  Gift,
  Plus,
  Trash2,
  KeyRound,
  RefreshCw,
  Copy,
  Check,
  Send,
  ShieldAlert,
  Ban,
  Sparkles,
  RotateCcw,
  Calendar,
} from 'lucide-react';
import { generateDerangement, normalizeName } from '../utils/matcher.js';
import { generateAdminSecret } from '../utils/crypto.js';
import { createFirestoreEvent } from '../utils/firestoreEvent.js';

const FIXED_EVENT_DATE = '24 de diciembre';

const DEFAULT_PARTICIPANTS = [
  'Geña',
  'Zoe',
  'Mia',
  'Nancy',
  'Vale',
  'Coca',
  'Jorge',
];

function createInitialParticipants() {
  return DEFAULT_PARTICIPANTS.map((name) => ({
    id: crypto.randomUUID(),
    name,
  }));
}

export function CreateEvent() {
  const [title, setTitle] = useState('Intercambio Navideño');
  const [adminSecret, setAdminSecret] = useState(() => generateAdminSecret());
  const [participants, setParticipants] = useState(() => createInitialParticipants());
  const [exclusions, setExclusions] = useState([]);
  const [exclGiver, setExclGiver] = useState('');
  const [exclReceiver, setExclReceiver] = useState('');

  const [error, setError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const [shareData, setShareData] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  const namedParticipants = participants.filter((p) => p.name.trim().length > 0);

  const handleAddParticipant = () => {
    setParticipants((prev) => [...prev, { id: crypto.randomUUID(), name: '' }]);
  };

  const handleRemoveParticipant = (id) => {
    if (participants.length <= 3) return;
    const removed = participants.find((p) => p.id === id);
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    if (removed?.name) {
      const removedNorm = normalizeName(removed.name);
      setExclusions((prev) =>
        prev.filter(
          (ex) =>
            normalizeName(ex.giver) !== removedNorm &&
            normalizeName(ex.receiver) !== removedNorm
        )
      );
    }
  };

  const handleParticipantChange = (id, value) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name: value } : p))
    );
  };

  const handleAddExclusion = () => {
    if (!exclGiver || !exclReceiver) return;
    if (normalizeName(exclGiver) === normalizeName(exclReceiver)) {
      setError('Una persona ya tiene prohibido regalarse a sí misma automáticamente.');
      return;
    }
    const exists = exclusions.some(
      (ex) =>
        normalizeName(ex.giver) === normalizeName(exclGiver) &&
        normalizeName(ex.receiver) === normalizeName(exclReceiver)
    );
    if (exists) return;

    setError('');
    setExclusions((prev) => [...prev, { giver: exclGiver, receiver: exclReceiver }]);
    setExclGiver('');
    setExclReceiver('');
  };

  const handleRemoveExclusion = (index) => {
    setExclusions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanParticipants = participants
      .map((p) => ({ ...p, name: p.name.trim(), pin: '' }))
      .filter((p) => p.name.length > 0);

    if (cleanParticipants.length < 3) {
      setError('Debes ingresar al menos 3 participantes con nombre.');
      return;
    }

    if (!adminSecret.trim()) {
      setError('La Clave Maestra de Administrador es obligatoria.');
      return;
    }

    setIsGenerating(true);
    try {
      const assignments = generateDerangement(cleanParticipants, exclusions);
      const eventId = await createFirestoreEvent({
        title,
        date: FIXED_EVENT_DATE,
        adminSecret,
        assignments,
      });

      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const shareUrl = `${baseUrl}#e=${eventId}`;

      setShareData({
        eventId,
        title: title.trim() || 'Intercambio Navideño',
        shareUrl,
        adminSecret: adminSecret.trim(),
        participantCount: cleanParticipants.length,
      });
    } catch (err) {
      setError(
        err?.message ||
          'Ocurrió un error al guardar el sorteo en Firestore. Verifica la conexión.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const copyText = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    }
  };

  const handleReset = () => {
    setShareData(null);
    setError('');
    setTitle('Intercambio Navideño');
    setAdminSecret(generateAdminSecret());
    setParticipants(createInitialParticipants());
    setExclusions([]);
  };

  if (shareData) {
    const groupMsg =
      `🎄 *${shareData.title}* (${FIXED_EVENT_DATE})\n` +
      `¡Ya está listo el frasco del intercambio! Entra al enlace, escribe tu nombre, saca un papel y elige tu propio PIN secreto de 4 dígitos:\n` +
      `${shareData.shareUrl}`;
    const waHref = `https://wa.me/?text=${encodeURIComponent(groupMsg)}`;

    return (
      <section className="space-y-5 animate-unfold" aria-label="Enlace del sorteo">
        <div className="rounded-2xl border border-[#1B4332]/20 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#F8F7F4]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#141413]">
                ¡Sorteo creado y sincronizado!
              </h2>
              <p className="text-sm text-[#141413]/70">
                Comparte este único enlace con los {shareData.participantCount} participantes. Cada
                quien elegirá su propio PIN al entrar.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label
              htmlFor="group-share-url"
              className="block text-xs font-semibold tracking-wide text-[#141413]/70 uppercase"
            >
              Enlace único del grupo
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="group-share-url"
                type="text"
                readOnly
                value={shareData.shareUrl}
                onClick={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 rounded-xl border border-[#141413]/15 bg-[#F8F7F4] px-3.5 py-2.5 font-mono text-xs text-[#141413] focus:border-[#1B4332] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => copyText(shareData.shareUrl, 'group-url')}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
              >
                {copiedKey === 'group-url' ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copiar enlace
                  </>
                )}
              </button>
            </div>

            <div className="pt-1">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#1B4332]/25 bg-[#1B4332]/5 px-4 py-2.5 text-sm font-medium text-[#1B4332] transition hover:bg-[#1B4332]/10"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Compartir en grupo de WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#8B1E24]/25 bg-[#8B1E24]/5 p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#8B1E24]" aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="text-sm font-semibold text-[#8B1E24]">
                Guarda tu Clave Maestra de Administrador
              </h3>
              <p className="text-xs leading-relaxed text-[#141413]/80">
                Abre el enlace del sorteo y teclea el Código Konami (<kbd className="font-mono">↑↑↓↓←→←→BA</kbd>)
                con esta clave para ver las parejas y el PIN que eligió cada persona:
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <code className="rounded-lg border border-[#8B1E24]/25 bg-white px-3 py-1.5 font-mono text-sm font-semibold text-[#141413]">
                  {shareData.adminSecret}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(shareData.adminSecret, 'admin-secret')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B1E24]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#8B1E24] transition hover:bg-[#8B1E24]/10"
                >
                  {copiedKey === 'admin-secret' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiada
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar clave
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-3">
          <a
            href={`#e=${shareData.eventId}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
          >
            Abrir recipiente del sorteo
          </a>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-xl border border-[#141413]/20 bg-white px-4 py-2.5 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Crear otro
          </button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* Event details (no budget, fixed Dec 24) */}
      <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-[#141413]">
          <Gift className="h-4 w-4 text-[#8B1E24]" aria-hidden="true" />
          Detalles del intercambio
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-title" className="mb-1.5 block text-sm font-medium">
              Nombre del intercambio
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Intercambio Navideño"
              className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium">Fecha del intercambio</span>
            <div className="flex items-center gap-2 rounded-xl border border-[#141413]/15 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-[#1B4332]">
              <Calendar className="h-4 w-4 shrink-0 text-[#8B1E24]" aria-hidden="true" />
              <span>{FIXED_EVENT_DATE}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Admin Master Key */}
      <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#141413]">
            <KeyRound className="h-4 w-4 text-[#1B4332]" aria-hidden="true" />
            Clave Maestra de Administrador
          </h2>
          <button
            type="button"
            onClick={() => setAdminSecret(generateAdminSecret())}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#1B4332] transition hover:bg-[#1B4332]/10"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Regenerar
          </button>
        </div>
        <p className="mb-3 text-xs text-[#141413]/70">
          Para abrir el modo auditoría (Código Konami) y consultar parejas y PINs elegidos.
        </p>
        <input
          id="admin-secret-input"
          type="text"
          aria-label="Clave Maestra de Administrador"
          value={adminSecret}
          onChange={(e) => setAdminSecret(e.target.value)}
          className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2.5 font-mono text-sm focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
        />
      </section>

      {/* Participants (no pre-assigned PINs!) */}
      <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#141413]">
              Participantes ({participants.length})
            </h2>
            <p className="text-xs text-[#141413]/70">
              Cada participante elegirá su propio PIN secreto al entrar por primera vez.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddParticipant}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Agregar
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {participants.map((p, index) => (
            <div key={p.id} className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label={`Nombre del participante ${index + 1}`}
                value={p.name}
                onChange={(e) => handleParticipantChange(p.id, e.target.value)}
                placeholder={`Participante ${index + 1}`}
                className="min-w-0 flex-1 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2 text-sm font-medium focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
              />
              <button
                type="button"
                disabled={participants.length <= 3}
                onClick={() => handleRemoveParticipant(p.id)}
                aria-label={`Eliminar participante ${index + 1}`}
                className="rounded-xl p-2 text-[#141413]/50 transition hover:bg-[#8B1E24]/10 hover:text-[#8B1E24] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Exclusions (Optional) */}
      {namedParticipants.length >= 3 && (
        <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-[#141413]">
            <Ban className="h-4 w-4 text-[#8B1E24]" aria-hidden="true" />
            Reglas de exclusión (opcional)
          </h2>
          <p className="mb-3 text-xs text-[#141413]/70">
            Evita que parejas o personas específicas se regalen entre sí.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Quien regala (exclusión)"
              value={exclGiver}
              onChange={(e) => setExclGiver(e.target.value)}
              className="flex-1 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
            >
              <option value="">Quien regala...</option>
              {namedParticipants.map((p) => (
                <option key={p.id} value={p.name.trim()}>
                  {p.name.trim()}
                </option>
              ))}
            </select>

            <span className="text-center text-xs font-medium text-[#141413]/60">
              no regala a
            </span>

            <select
              aria-label="Destinatario excluido"
              value={exclReceiver}
              onChange={(e) => setExclReceiver(e.target.value)}
              className="flex-1 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
            >
              <option value="">Destinatario...</option>
              {namedParticipants.map((p) => (
                <option key={p.id} value={p.name.trim()}>
                  {p.name.trim()}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleAddExclusion}
              disabled={!exclGiver || !exclReceiver}
              className="rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-4 py-2 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5 disabled:opacity-40"
            >
              Añadir
            </button>
          </div>

          {exclusions.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {exclusions.map((ex, idx) => (
                <li
                  key={`${ex.giver}-${ex.receiver}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#8B1E24]/25 bg-[#8B1E24]/5 px-3 py-1 text-xs font-medium text-[#8B1E24]"
                >
                  <span>
                    {ex.giver} ↛ {ex.receiver}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExclusion(idx)}
                    aria-label={`Eliminar regla ${ex.giver} no regala a ${ex.receiver}`}
                    className="rounded-full p-0.5 hover:bg-[#8B1E24]/15"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#8B1E24]/30 bg-[#8B1E24]/10 px-4 py-3 text-sm font-medium text-[#8B1E24]"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isGenerating}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 py-3.5 text-base font-semibold text-[#F8F7F4] shadow-sm transition hover:bg-[#143325] disabled:opacity-60"
      >
        <Sparkles className="h-5 w-5" aria-hidden="true" />
        {isGenerating ? 'Creando sorteo...' : 'Generar enlace único del sorteo'}
      </button>
    </form>
  );
}
