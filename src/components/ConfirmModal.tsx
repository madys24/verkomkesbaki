import React from 'react';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ConfirmDialogState } from '../types';

interface ConfirmModalProps {
  state: ConfirmDialogState;
  isBusy?: boolean;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  state,
  isBusy = false,
  onClose,
}) => {
  if (!state.open) return null;

  const isDanger = state.variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isDanger ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-[#1e3a8a]'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3
                id="confirm-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {state.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {state.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {state.details && state.details.length > 0 && (
          <div className="mx-6 mb-4 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 max-h-40 overflow-y-auto">
            <ul className="space-y-1 text-xs text-slate-700">
              {state.details.map((item, idx) => (
                <li key={idx} className="leading-snug">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {state.cancelLabel || 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => void state.onConfirm()}
            disabled={isBusy}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
              isDanger
                ? 'bg-red-700 hover:bg-red-800 disabled:bg-red-400'
                : 'bg-[#059669] hover:bg-[#047857] disabled:bg-emerald-400'
            }`}
          >
            {isBusy ? 'Memproses...' : state.confirmLabel || 'Konfirmasi'}
          </button>
        </div>
      </div>
    </div>
  );
};
