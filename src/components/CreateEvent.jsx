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
} from 'lucide-react';
import { generateDerangement, normalizeName } from '../utils/matcher.js';
import {
  createEncryptedEventHash,
  generateAdminSecret,
  generatePin,
} from '../utils/crypto.js';

function createInitialParticipants() {
  return [
    { id: crypto.randomUUID(), name: '', pin: generatePin() },
    { id: crypto.randomUUID(), name: '', pin: generatePin() },
    { id: crypto.randomUUID(), name: '', pin: generatePin() },
  ];
}

export function CreateEvent() {
  const [title, setTitle] = useState('Intercambio Navideño');
  const [budget, setBudget] = useState('$500 MXN');
  const [date, setDate] = useState('');
  const [adminSecret, setAdminSecret] = useState(() => generateAdminSecret());
  const [participants, setParticipants] = useState(() => createInitialParticipants());
  const [exclusions, setExclusions] = useState([]);
  const [exclGiver, setExclGiver] = useState('');
  const [exclReceiver, setExclReceiver] = useState('');

  const [error, setError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Result state ONLY holds the shareable URL and participant PINs (never receivers)
  const [shareData, setShareData] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  const namedParticipants = participants.filter((p) => p.name.trim().length > 0);

  const handleAddParticipant = () => {
    setParticipants((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name: '', pin: generatePin() },
    ]);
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

  const handleParticipantChange = (id, field, value) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        if (field === 'pin') {
          const digitsOnly = value.replace(/\D/g, '').slice(0, 4);
          return { ...p, pin: digitsOnly };
        }
        return { ...p, [field]: value };
      })
    );
  };

  const handleRegeneratePin = (id) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, pin: generatePin() } : p))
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
      .map((p) => ({ ...p, name: p.name.trim() }))
      .filter((p) => p.name.length > 0);

    if (cleanParticipants.length < 3) {
      setError('Debes ingresar al menos 3 participantes con nombre.');
      return;
    }

    const invalidPin = cleanParticipants.find((p) => !/^\d{4}$/.test(p.pin));
    if (invalidPin) {
      setError(`El PIN de "${invalidPin.name}" debe tener exactamente 4 dígitos.`);
      return;
    }

    if (!adminSecret.trim()) {
      setError('La Clave Maestra de Administrador es obligatoria.');
      return;
    }

    setIsGenerating(true);
    try {
      const assignments = generateDerangement(cleanParticipants, exclusions);
      const hash = await createEncryptedEventHash({
        title,
        budget,
        date,
        adminSecret,
        assignments,
      });

      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const shareUrl = `${baseUrl}#${hash}`;

      setShareData({
        title: title.trim() || 'Intercambio Navideño',
        shareUrl,
        adminSecret: adminSecret.trim(),
        participants: cleanParticipants.map((p) => ({
          name: p.name,
          pin: p.pin,
        })),
      });
    } catch (err) {
      setError(err.message || 'Ocurrió un error al generar el sorteo.');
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
      // Fallback for restricted clipboards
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

  const buildParticipantMessage = (participant) => {
    return (
      `🎄 *${shareData.title}*\n` +
      `Hola ${participant.name}, aquí tienes el enlace único para descubrir a quién te tocó regalar:\n` +
      `${shareData.shareUrl}\n\n` +
      `🔐 Tu PIN personal es: *${participant.pin}*\n` +
      `(No compartas tu PIN con nadie)`
    );
  };

  const handleReset = () => {
    setShareData(null);
    setError('');
    setTitle('Intercambio Navideño');
    setBudget('$500 MXN');
    setDate('');
    setAdminSecret(generateAdminSecret());
    setParticipants(createInitialParticipants());
    setExclusions([]);
  };

  if (shareData) {
    return (
      <section className="space-y-6 animate-unfold" aria-label="Reparto de enlaces y PINs">
        <div className="rounded-2xl border border-[#1B4332]/20 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#F8F7F4]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#141413]">
                ¡Sorteo cifrado y listo!
              </h2>
              <p className="text-sm text-[#141413]/70">
                Nadie —ni siquiera tú— puede ver las parejas generadas.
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
                Si alguien pierde su PIN o quieres auditar que no hubo duplicados, abre el enlace
                del sorteo y teclea el Código Konami (<kbd className="font-mono">↑↑↓↓←→←→BA</kbd>)
                con esta clave:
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

        <div className="rounded-2xl border border-[#141413]/15 bg-white p-6 shadow-sm">
          <h3 className="mb-1 text-base font-semibold text-[#141413]">
            Enviar PIN privado a cada participante
          </h3>
          <p className="mb-4 text-xs text-[#141413]/70">
            Envía a cada persona su PIN de 4 dígitos junto con el enlace único.
          </p>

          <ul className="divide-y divide-[#141413]/10">
            {shareData.participants.map((p) => {
              const msg = buildParticipantMessage(p);
              const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
              return (
                <li
                  key={p.name}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-[#141413]">{p.name}</p>
                    <p className="text-xs text-[#141413]/65">
                      PIN privado:{' '}
                      <span className="font-mono font-semibold text-[#1B4332]">{p.pin}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(msg, `msg-${p.name}`)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3 py-2 text-xs font-medium text-[#141413] transition hover:bg-[#141413]/5"
                    >
                      {copiedKey === `msg-${p.name}` ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#1B4332]" aria-hidden="true" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copiar mensaje
                        </>
                      )}
                    </button>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Enviar por WhatsApp
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-xl border border-[#141413]/20 bg-white px-4 py-2.5 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Crear otro sorteo
          </button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Event details */}
      <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-[#141413]">
          <Gift className="h-4 w-4 text-[#8B1E24]" aria-hidden="true" />
          Detalles del intercambio
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="event-title" className="mb-1.5 block text-sm font-medium">
              Nombre del intercambio
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Intercambio Familia Pérez"
              className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="event-budget" className="mb-1.5 block text-sm font-medium">
              Presupuesto sugerido
            </label>
            <input
              id="event-budget"
              type="text"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Ej. $500 MXN"
              className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="event-date" className="mb-1.5 block text-sm font-medium">
              Fecha del intercambio
            </label>
            <input
              id="event-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Admin Master Key */}
      <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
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
          Requerida para abrir el modo auditoría oculto (Código Konami) y recuperar PINs si alguien
          lo olvida.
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

      {/* Participants */}
      <section className="rounded-2xl border border-[#141413]/15 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#141413]">
              Participantes ({participants.length})
            </h2>
            <p className="text-xs text-[#141413]/70">
              Mínimo 3 personas. Cada participante tiene un PIN de 4 dígitos.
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

        <div className="space-y-2.5">
          {participants.map((p, index) => (
            <div key={p.id} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`Nombre del participante ${index + 1}`}
                value={p.name}
                onChange={(e) => handleParticipantChange(p.id, 'name', e.target.value)}
                placeholder={`Participante ${index + 1}`}
                className="min-w-0 flex-1 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
              />
              <div className="flex shrink-0 items-center rounded-xl border border-[#141413]/20 bg-[#F8F7F4] pr-1">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  aria-label={`PIN de ${p.name || `participante ${index + 1}`}`}
                  value={p.pin}
                  onChange={(e) => handleParticipantChange(p.id, 'pin', e.target.value)}
                  className="w-16 bg-transparent py-2.5 pl-3 text-center font-mono text-sm font-semibold text-[#1B4332] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRegeneratePin(p.id)}
                  title="Generar nuevo PIN"
                  aria-label={`Regenerar PIN de ${p.name || `participante ${index + 1}`}`}
                  className="rounded-lg p-1.5 text-[#141413]/55 transition hover:bg-[#141413]/10 hover:text-[#141413]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                disabled={participants.length <= 3}
                onClick={() => handleRemoveParticipant(p.id)}
                aria-label={`Eliminar participante ${index + 1}`}
                className="rounded-xl p-2.5 text-[#141413]/50 transition hover:bg-[#8B1E24]/10 hover:text-[#8B1E24] disabled:cursor-not-allowed disabled:opacity-30"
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
          <p className="mb-4 text-xs text-[#141413]/70">
            Evita que parejas o personas específicas se regalen entre sí.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Quien regala (exclusión)"
              value={exclGiver}
              onChange={(e) => setExclGiver(e.target.value)}
              className="flex-1 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3 py-2.5 text-sm focus:border-[#1B4332] focus:outline-none"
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
              className="flex-1 rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-3 py-2.5 text-sm focus:border-[#1B4332] focus:outline-none"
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
              className="rounded-xl border border-[#141413]/20 bg-[#F8F7F4] px-4 py-2.5 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5 disabled:opacity-40"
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
        {isGenerating ? 'Cifrando sorteo...' : 'Generar enlace único del sorteo'}
      </button>
    </form>
  );
}
