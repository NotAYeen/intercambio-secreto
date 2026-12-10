import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Lock, X, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { decryptFirestoreAdminAudit } from '../utils/firestoreEvent.js';
import { verifyAssignmentsIntegrity } from '../utils/matcher.js';

export function KonamiAuditModal({ isOpen, onClose, eventData }) {
  const dialogRef = useRef(null);
  const [adminSecret, setAdminSecret] = useState('');
  const [error, setError] = useState('');
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [assignments, setAssignments] = useState(null);

  const clearSensitiveState = () => {
    setAdminSecret('');
    setError('');
    setIsDecrypting(false);
    setAssignments(null);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
      clearSensitiveState();
    }
  }, [isOpen]);

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    clearSensitiveState();
    onClose();
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!adminSecret.trim()) {
      setError('Ingresa la Clave Maestra de Administrador.');
      return;
    }

    setError('');
    setIsDecrypting(true);
    try {
      const decrypted = await decryptFirestoreAdminAudit({
        eventId: eventData.eventId,
        adminBlock: eventData.adminBlock,
        adminSecret,
      });
      setAssignments(decrypted);
    } catch {
      setError('Clave Maestra incorrecta. No se pudo descifrar el bloque de auditoría.');
    } finally {
      setIsDecrypting(false);
    }
  };

  const integrity = assignments ? verifyAssignmentsIntegrity(assignments) : null;

  return (
    <dialog
      ref={dialogRef}
      onClose={handleDialogClose}
      aria-labelledby="audit-modal-title"
      className="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-[#141413]/15 bg-[#F8F7F4] p-0 text-[#141413] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#141413]/10 bg-[#1B4332] px-6 py-4 text-[#F8F7F4]">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h1 id="audit-modal-title" className="text-base font-semibold tracking-tight">
            Auditoría de Integridad del Sorteo
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Cerrar modal de auditoría"
          className="rounded-lg p-1.5 text-[#F8F7F4]/80 transition hover:bg-white/10 hover:text-[#F8F7F4]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6">
        {!assignments ? (
          <form onSubmit={handleUnlock} className="space-y-4">
            <p className="text-sm text-[#141413]/80">
              Modo administrador para <strong className="font-semibold">{eventData?.title}</strong>.
              Ingresa la Clave Maestra para consultar las parejas y los PINs elegidos por cada
              participante.
            </p>

            <div>
              <label
                htmlFor="admin-audit-secret"
                className="mb-1.5 block text-sm font-medium text-[#141413]"
              >
                Clave Maestra de Administrador
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#141413]/50"
                  aria-hidden="true"
                />
                <input
                  id="admin-audit-secret"
                  type="password"
                  autoFocus
                  value={adminSecret}
                  onChange={(e) => setAdminSecret(e.target.value)}
                  placeholder="Ej. ABCD-1234-EFGH"
                  className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pr-4 pl-10 text-sm text-[#141413] placeholder:text-[#141413]/40 focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#8B1E24]/25 bg-[#8B1E24]/10 px-3.5 py-2.5 text-sm text-[#8B1E24]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-xl border border-[#141413]/20 bg-white px-4 py-2 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isDecrypting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#143325] disabled:opacity-60"
              >
                {isDecrypting ? 'Descifrando...' : 'Desbloquear Auditoría'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            {integrity?.valid ? (
              <div className="flex items-center gap-3 rounded-xl border border-[#1B4332]/25 bg-[#1B4332]/10 px-4 py-3 text-sm text-[#1B4332]">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    0 duplicados y 0 auto-asignaciones detectadas
                  </p>
                  <p className="text-xs text-[#1B4332]/85">
                    Permutación cerrada verificada ({integrity.total} de {integrity.total}{' '}
                    participantes únicos).
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-[#8B1E24]/30 bg-[#8B1E24]/10 px-4 py-3 text-sm text-[#8B1E24]">
                <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="font-semibold">
                  Anomalía detectada: {integrity?.duplicates} duplicados,{' '}
                  {integrity?.selfAssignments} auto-asignaciones.
                </p>
              </div>
            )}

            <div className="max-h-80 overflow-y-auto rounded-xl border border-[#141413]/15 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-[#141413]/10 bg-[#F8F7F4] text-xs font-semibold tracking-wide text-[#141413]/70 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Regalador</th>
                    <th className="px-2 py-2.5 text-center" aria-label="hacia"></th>
                    <th className="px-4 py-2.5">Destinatario</th>
                    <th className="px-4 py-2.5 text-right">PIN elegido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141413]/10">
                  {assignments.map((row) => (
                    <tr key={row.giver} className="hover:bg-[#F8F7F4]/60">
                      <td className="px-4 py-2.5 font-medium text-[#141413]">{row.giver}</td>
                      <td className="px-2 py-2.5 text-center text-[#1B4332]">
                        <ArrowRight className="inline h-4 w-4" aria-hidden="true" />
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#1B4332]">{row.receiver}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-[#141413]">
                        {row.pin}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-1">
              <p className="text-xs text-[#141413]/65">
                Al cerrar se borran los datos descifrados de la memoria.
              </p>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
              >
                Cerrar y limpiar memoria
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
