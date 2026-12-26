import React, { useState } from 'react';
import { Lock, Unlock, CheckCircle2, Plus, Copy } from 'lucide-react';
import type { ConfirmDialogState, Tahap } from '../types';
import { apiRequest } from '../lib/api';

interface TahapSettingsViewProps {
  tahapList: Tahap[];
  workspaceToken: string;
  sessionToken: string;
  onRefresh: () => Promise<void>;
  onRequestConfirm: (state: Omit<ConfirmDialogState, 'open'>) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const TahapSettingsView: React.FC<TahapSettingsViewProps> = ({
  tahapList,
  workspaceToken,
  sessionToken,
  onRefresh,
  onRequestConfirm,
  onShowToast,
}) => {
  const [kodeTahap, setKodeTahap] = useState('T1-2027');
  const [namaTahap, setNamaTahap] = useState('Tahap 1 2027');
  const [tahun, setTahun] = useState(2027);
  const [nomorTahap, setNomorTahap] = useState<1 | 2 | 3 | 4>(1);
  const [bulan1, setBulan1] = useState('Jan');
  const [bulan2, setBulan2] = useState('Feb');
  const [bulan3, setBulan3] = useState('Mar');
  const [periodeLabel, setPeriodeLabel] = useState('JANUARI – MARET 2027');
  const [tanggalTtd, setTanggalTtd] = useState('Baki, Maret 2027');
  const [isBusy, setIsBusy] = useState(false);

  const laporUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?page=lapor` : '/?page=lapor';

  const handleCreateTahap = (e: React.FormEvent) => {
    e.preventDefault();
    onRequestConfirm({
      title: `Tambahkan tahap baru "${kodeTahap}"?`,
      description: `Tahap ${namaTahap} (${periodeLabel}) akan ditambahkan ke sheet Tahap dengan status awal Arsip & Terbuka. Anda dapat mengaktifkannya kapan saja.`,
      confirmLabel: 'Tambah Tahap',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/tahap', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              KodeTahap: kodeTahap,
              NamaTahap: namaTahap,
              Tahun: tahun,
              NomorTahap: nomorTahap,
              Bulan1: bulan1,
              Bulan2: bulan2,
              Bulan3: bulan3,
              PeriodeLabel: periodeLabel,
              TanggalTtdDefault: tanggalTtd,
            }),
          });
          await onRefresh();
          onShowToast(`Tahap ${kodeTahap} berhasil ditambahkan.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menambah tahap.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleSetAktif = (t: Tahap) => {
    onRequestConfirm({
      title: `Jadikan "${t.NamaTahap}" sebagai Tahap Aktif?`,
      description:
        'Hanya 1 tahap yang aktif pada satu waktu. Tahap sebelumnya akan otomatis diubah menjadi Arsip, dan portal laporan foto publik KPM akan memakai periode tahap ini.',
      confirmLabel: 'Aktifkan Tahap',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest(`/api/tahap/${encodeURIComponent(t.ID)}`, {
            method: 'PUT',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({ StatusAktif: 'Aktif' }),
          });
          await onRefresh();
          onShowToast(`${t.NamaTahap} kini menjadi Tahap Aktif.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal mengaktifkan tahap.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleToggleLock = (t: Tahap) => {
    const nextLock = t.StatusBuka === 'Terbuka' ? 'Terkunci' : 'Terbuka';
    onRequestConfirm({
      title: `${nextLock === 'Terkunci' ? 'Kunci' : 'Buka'} edit tahap "${t.NamaTahap}"?`,
      description:
        nextLock === 'Terkunci'
          ? 'Saat dikunci, Pendamping tidak dapat mengubah data anggota dan portal publik tidak menerima foto baru untuk tahap ini.'
          : 'Saat dibuka, Pendamping dapat kembali memperbarui data anggota dan menerima foto kegiatan bila tahap ini aktif.',
      confirmLabel: nextLock === 'Terkunci' ? 'Kunci Tahap' : 'Buka Tahap',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest(`/api/tahap/${encodeURIComponent(t.ID)}`, {
            method: 'PUT',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({ StatusBuka: nextLock }),
          });
          await onRefresh();
          onShowToast(`Status tahap diubah menjadi ${nextLock}.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal mengubah status kunci.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleCopyLaporLink = () => {
    void navigator.clipboard?.writeText(laporUrl);
    onShowToast('Tautan publik Lapor Foto KPM disalin.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Public Portal Share Link */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#172554]">
            Tautan Publik Lapor Foto Kegiatan KPM
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 font-mono break-all">{laporUrl}</p>
        </div>
        <button
          type="button"
          onClick={handleCopyLaporLink}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Copy className="h-3.5 w-3.5" />
          Salin Tautan
        </button>
      </div>

      {/* List of Stages */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-[#172554]">Daftar Tahap Verifikasi</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Hanya 1 tahap dapat berstatus Aktif. Tahap lama tetap tersimpan sebagai arsip.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold text-slate-600">
                <th className="px-4 py-2.5">Kode / Nama Tahap</th>
                <th className="px-3 py-2.5">Periode &amp; 3 Bulan</th>
                <th className="px-3 py-2.5">Default TTD</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Pengaturan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tahapList.map((t) => (
                <tr key={t.ID} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{t.NamaTahap}</div>
                    <div className="font-mono text-[11px] text-slate-500">{t.KodeTahap}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="text-slate-800">{t.PeriodeLabel}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.Bulan1} · {t.Bulan2} · {t.Bulan3}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{t.TanggalTtdDefault}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span
                        className={`font-semibold ${
                          t.StatusAktif === 'Aktif' ? 'text-[#059669]' : 'text-slate-500'
                        }`}
                      >
                        {t.StatusAktif}
                      </span>
                      <span
                        className={`text-[11px] ${
                          t.StatusBuka === 'Terbuka' ? 'text-slate-600' : 'text-amber-700 font-medium'
                        }`}
                      >
                        {t.StatusBuka}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {t.StatusAktif !== 'Aktif' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSetAktif(t)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#047857]"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Jadikan Aktif
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleLock(t)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {t.StatusBuka === 'Terbuka' ? (
                          <>
                            <Lock className="h-3 w-3" />
                            Kunci
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3 w-3" />
                            Buka
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New Stage Form */}
      <form
        onSubmit={handleCreateTahap}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#1e3a8a]" />
          <h3 className="text-base font-bold text-[#172554]">Tambah Tahap Baru</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kode Tahap</label>
            <input
              required
              value={kodeTahap}
              onChange={(e) => setKodeTahap(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Tahap</label>
            <input
              required
              value={namaTahap}
              onChange={(e) => setNamaTahap(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tahun</label>
            <input
              type="number"
              required
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Tahap</label>
            <select
              value={nomorTahap}
              onChange={(e) => setNomorTahap(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bulan 1</label>
            <input
              required
              value={bulan1}
              onChange={(e) => setBulan1(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bulan 2</label>
            <input
              required
              value={bulan2}
              onChange={(e) => setBulan2(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bulan 3</label>
            <input
              required
              value={bulan3}
              onChange={(e) => setBulan3(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Label Periode</label>
            <input
              required
              value={periodeLabel}
              onChange={(e) => setPeriodeLabel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tanggal TTD Default
            </label>
            <input
              required
              value={tanggalTtd}
              onChange={(e) => setTanggalTtd(e.target.value)}
              className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
        >
          <Plus className="h-4 w-4" />
          Simpan Tahap Baru
        </button>
      </form>
    </div>
  );
};
