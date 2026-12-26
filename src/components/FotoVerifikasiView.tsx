import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Grid2x2,
  List,
  Trash2,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  ConfirmDialogState,
  FotoKegiatan,
  PenggunaPublic,
  StatusVerifikasiFoto,
  Tahap,
} from '../types';
import { apiRequest, extractDriveIdFromFoto } from '../lib/api';

interface FotoVerifikasiViewProps {
  currentUser: PenggunaPublic;
  selectedTahap: Tahap | null;
  fotoList: FotoKegiatan[];
  workspaceToken: string;
  sessionToken: string;
  onRefresh: () => Promise<void>;
  onRequestConfirm: (state: Omit<ConfirmDialogState, 'open'>) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const AuthDriveImage: React.FC<{
  fotoRef: string;
  alt: string;
  workspaceToken: string;
  sessionToken: string;
  className?: string;
}> = ({ fotoRef, alt, workspaceToken, sessionToken, className = '' }) => {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const fileId = extractDriveIdFromFoto(fotoRef);
    if (!fileId) {
      setFailed(true);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;

    fetch(`/api/drive/image/${encodeURIComponent(fileId)}`, {
      headers: {
        Authorization: `Bearer ${sessionToken}`,
        'X-Workspace-Token': workspaceToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat foto');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fotoRef, workspaceToken, sessionToken]);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 ${className}`}
      >
        <ImageIcon className="h-6 w-6" />
        <span className="mt-1 text-[11px]">
          {failed ? 'Foto tidak tersedia' : 'Memuat foto...'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
};

export const FotoVerifikasiView: React.FC<FotoVerifikasiViewProps> = ({
  currentUser,
  selectedTahap,
  fotoList,
  workspaceToken,
  sessionToken,
  onRefresh,
  onRequestConfirm,
  onShowToast,
}) => {
  const isAdmin = currentUser.Role === 'Admin';
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [filterDesa, setFilterDesa] = useState('ALL');
  const [filterBulan, setFilterBulan] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | StatusVerifikasiFoto>('ALL');
  const [activePhoto, setActivePhoto] = useState<FotoKegiatan | null>(null);
  const [catatanPetugas, setCatatanPetugas] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const desaOptions = useMemo(() => {
    const s = new Set<string>();
    fotoList.forEach((f) => f.Desa && s.add(f.Desa));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [fotoList]);

  const bulanOptions = useMemo(() => {
    const s = new Set<string>();
    if (selectedTahap?.Bulan1) s.add(selectedTahap.Bulan1);
    if (selectedTahap?.Bulan2) s.add(selectedTahap.Bulan2);
    if (selectedTahap?.Bulan3) s.add(selectedTahap.Bulan3);
    fotoList.forEach((f) => f.BulanVerifikasi && s.add(f.BulanVerifikasi));
    return Array.from(s);
  }, [selectedTahap, fotoList]);

  const filtered = useMemo(() => {
    return fotoList.filter((f) => {
      if (filterDesa !== 'ALL' && f.Desa !== filterDesa) return false;
      if (filterBulan !== 'ALL' && f.BulanVerifikasi !== filterBulan) return false;
      if (filterStatus !== 'ALL' && f.StatusVerifikasi !== filterStatus) return false;
      return true;
    });
  }, [fotoList, filterDesa, filterBulan, filterStatus]);

  const openModal = (item: FotoKegiatan) => {
    setActivePhoto(item);
    setCatatanPetugas(item.CatatanPetugas || '');
  };

  const handleVerify = (item: FotoKegiatan, status: StatusVerifikasiFoto) => {
    setActivePhoto(null);
    onRequestConfirm({
      title: `${status === 'Diterima' ? 'Setujui' : 'Tolak'} foto kegiatan ini?`,
      description: `Status verifikasi kiriman ${item.NamaPengurus || item.NoKK} (${item.Desa}, ${item.BulanVerifikasi}) akan diubah menjadi "${status}" pada sheet FotoKegiatan.`,
      confirmLabel: status === 'Diterima' ? 'Setujui Foto' : 'Tolak Foto',
      variant: status === 'Ditolak' ? 'danger' : 'primary',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/foto/verify', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              id: item.ID,
              statusVerifikasi: status,
              catatanPetugas,
            }),
          });
          await onRefresh();
          onShowToast(`Foto berhasil ditandai sebagai ${status}.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal memverifikasi foto.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleDelete = (item: FotoKegiatan) => {
    setActivePhoto(null);
    onRequestConfirm({
      title: 'Hapus data foto ini?',
      description: `Baris laporan foto ${item.ID} (${item.Desa}) akan dihapus permanen dari tab FotoKegiatan.`,
      confirmLabel: 'Hapus Data',
      variant: 'danger',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest(`/api/foto/${encodeURIComponent(item.ID)}`, {
            method: 'DELETE',
            workspaceToken,
            sessionToken,
          });
          await onRefresh();
          onShowToast('Data foto berhasil dihapus.', 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menghapus foto.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const statusTextClass = (s: StatusVerifikasiFoto) =>
    s === 'Diterima'
      ? 'text-[#059669]'
      : s === 'Ditolak'
        ? 'text-red-700'
        : 'text-amber-700';

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filterDesa}
            onChange={(e) => setFilterDesa(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Desa</option>
            {desaOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={filterBulan}
            onChange={(e) => setFilterBulan(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Bulan</option>
            {bulanOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="Menunggu">Menunggu</option>
            <option value="Diterima">Diterima</option>
            <option value="Ditolak">Ditolak</option>
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === 'grid' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            Galeri
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === 'table' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Tabel
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada kiriman foto kegiatan KPM pada filter tahap ini.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <button
              key={item.ID}
              type="button"
              onClick={() => openModal(item)}
              className="text-left rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-[#1d4ed8] transition-colors flex flex-col"
            >
              <div className="h-44 w-full bg-slate-100 overflow-hidden">
                <AuthDriveImage
                  fotoRef={item.Foto}
                  alt={`Foto ${item.JenisKegiatan} - ${item.Desa}`}
                  workspaceToken={workspaceToken}
                  sessionToken={sessionToken}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold ${statusTextClass(item.StatusVerifikasi)}`}>
                      {item.StatusVerifikasi}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {item.BulanVerifikasi} · {item.Tanggal}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
                    {item.NamaPengurus || item.NoKK}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {item.Desa} · {item.JenisKegiatan} · {item.Kategori}
                  </p>
                </div>
                {item.Catatan && (
                  <p className="text-xs text-slate-500 line-clamp-2">{item.Catatan}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Tanggal / Bulan</th>
                  <th className="px-3 py-2.5">Pengurus / No. KK</th>
                  <th className="px-3 py-2.5">Desa</th>
                  <th className="px-3 py-2.5">Kegiatan / Kategori</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.ID} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">
                      <div className="font-medium text-slate-800">{item.BulanVerifikasi}</div>
                      <div className="text-[11px] text-slate-500">{item.Tanggal}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {item.NamaPengurus || '-'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.NoKK}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{item.Desa}</td>
                    <td className="px-3 py-2.5">
                      <div className="text-slate-800">{item.JenisKegiatan}</div>
                      <div className="text-[11px] text-slate-500">{item.Kategori}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`font-semibold ${statusTextClass(item.StatusVerifikasi)}`}>
                        {item.StatusVerifikasi}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openModal(item)}
                        className="font-semibold text-[#1d4ed8] hover:underline"
                      >
                        Tinjau
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full-size Verification Modal */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#172554]">
                  Verifikasi Foto Kegiatan ({activePhoto.ID})
                </h3>
                <p className="text-xs text-slate-500">
                  {activePhoto.Desa} · {activePhoto.BulanVerifikasi} · {activePhoto.Tanggal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePhoto(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
              <div className="md:col-span-7 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px]">
                <AuthDriveImage
                  fotoRef={activePhoto.Foto}
                  alt={`Foto ${activePhoto.JenisKegiatan}`}
                  workspaceToken={workspaceToken}
                  sessionToken={sessionToken}
                  className="w-full max-h-[420px] object-contain"
                />
              </div>
              <div className="md:col-span-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5 text-xs text-slate-700">
                  <div>
                    <span className="text-slate-500 block">Nama Pengurus</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {activePhoto.NamaPengurus || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">No. KK</span>
                    <span className="font-mono tabular-nums">{activePhoto.NoKK}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Anggota / Kategori</span>
                    <span>
                      {activePhoto.NamaAnggota || '-'} · {activePhoto.Kategori}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Jenis Kegiatan</span>
                    <span>{activePhoto.JenisKegiatan}</span>
                  </div>
                  {activePhoto.Catatan && (
                    <div>
                      <span className="text-slate-500 block">Catatan KPM</span>
                      <span>{activePhoto.Catatan}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-500 block mb-1">Catatan Petugas</span>
                    <textarea
                      rows={3}
                      value={catatanPetugas}
                      onChange={(e) => setCatatanPetugas(e.target.value)}
                      placeholder="Tambahkan catatan verifikasi..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#1d4ed8] focus:outline-none focus:ring-1 focus:ring-blue-200"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleVerify(activePhoto, 'Diterima')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#047857]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Terima
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleVerify(activePhoto, 'Ditolak')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-red-800"
                    >
                      <XCircle className="h-4 w-4" />
                      Tolak
                    </button>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(activePhoto)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus Baris Foto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
