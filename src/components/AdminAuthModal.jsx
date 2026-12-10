import { useEffect, useRef, useState } from 'react';
import { Lock, X, AlertTriangle, ShieldCheck } from 'lucide-react';

const DEFAULT_ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'NAVIDAD2026';

export function AdminAuthModal({ isOpen, onClose, onAuthenticated }) {
  const dialogRef = useRef(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
      setPassword('');
      setError('');
    }
  }, [isOpen]);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    setPassword('');
    setError('');
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Ingresa la contraseña de administrador.');
      return;
    }

    if (password.trim() === DEFAULT_ADMIN_PASSWORD) {
      setPassword('');
      setError('');
      onAuthenticated();
    } else {
      setError('Contraseña incorrecta.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      aria-labelledby="admin-auth-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#141413]/15 bg-[#F8F7F4] p-0 text-[#141413] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#141413]/10 bg-[#1B4332] px-5 py-4 text-[#F8F7F4]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h1 id="admin-auth-title" className="text-base font-semibold">
            Acceso al Panel de Administrador
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Cerrar ventana de acceso"
          className="rounded-lg p-1.5 text-[#F8F7F4]/80 transition hover:bg-white/10 hover:text-[#F8F7F4]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <p className="text-sm text-[#141413]/75">
          Introduce tu contraseña para crear o administrar sorteos.
        </p>

        <div>
          <label
            htmlFor="admin-panel-password"
            className="mb-1.5 block text-sm font-medium text-[#141413]"
          >
            Contraseña
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#141413]/45"
              aria-hidden="true"
            />
            <input
              id="admin-panel-password"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pr-4 pl-10 text-sm text-[#141413] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[#8B1E24]/25 bg-[#8B1E24]/10 px-3.5 py-2.5 text-sm text-[#8B1E24]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-xl border border-[#141413]/20 bg-white px-4 py-2 text-sm font-medium text-[#141413] transition hover:bg-[#141413]/5"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#143325]"
          >
            Entrar
          </button>
        </div>
      </form>
    </dialog>
  );
}
