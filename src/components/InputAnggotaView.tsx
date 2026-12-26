import React, { useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  Save,
  Copy,
  Download,
  Upload,
  UserPlus,
  UserMinus,
  Trash2,
  Lock,
  X,
} from 'lucide-react';
import {
  KATEGORI_COLOR,
  KATEGORI_LABEL,
  type AnggotaKesehatan,
  type ConfirmDialogState,
  type KategoriKesehatan,
  type Pendamping,
  type PenggunaPublic,
  type RekonKesehatan,
  type StatusLengkap,
  type Tahap,
} from '../types';
import {
  downloadCsvUtf8,
  downloadExcelXls,
  parsePastedRekonText,
} from '../lib/exportUtils';
import { apiRequest } from '../lib/api';

interface InputAnggotaViewProps {
  currentUser: PenggunaPublic;
  selectedTahap: Tahap | null;
  tahapList: Tahap[];
  pendampingList: Pendamping[];
  rekonList: RekonKesehatan[];
  anggotaList: AnggotaKesehatan[];
  workspaceToken: string;
  sessionToken: string;
  onRefresh: () => Promise<void>;
  onRequestConfirm: (state: Omit<ConfirmDialogState, 'open'>) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const InputAnggotaView: React.FC<InputAnggotaViewProps> = ({
  currentUser,
  selectedTahap,
  tahapList,
  pendampingList,
  rekonList,
  anggotaList,
  workspaceToken,
  sessionToken,
  onRefresh,
  onRequestConfirm,
  onShowToast,
}) => {
  const isAdmin = currentUser.Role === 'Admin';
  const isLocked = selectedTahap?.StatusBuka === 'Terkunci' && !isAdmin;

  const [filterPendamping, setFilterPendamping] = useState('ALL');
  const [filterDesa, setFilterDesa] = useState('ALL');
  const [filterScope, setFilterScope] = useState<'ALL' | 'MINE' | 'UNASSIGNED' | 'CHECKED'>('ALL');
  const [filterKategori, setFilterKategori] = useState<'ALL' | KategoriKesehatan>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | StatusLengkap>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [checkedKpmIds, setCheckedKpmIds] = useState<Set<string>>(new Set());
  const [draftEdits, setDraftEdits] = useState<Record<string, { NamaAnggota: string; NIK: string }>>({});
  const [assignPendampingTarget, setAssignPendampingTarget] = useState('');

  // Modals: Sync & Import Excel Paste
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [copyFromTahap, setCopyFromTahap] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const kpmMap = useMemo(() => {
    const map = new Map<string, RekonKesehatan>();
    rekonList.forEach((r) => map.set(r.ID, r));
    return map;
  }, [rekonList]);

  const desaOptions = useMemo(() => {
    const s = new Set<string>();
    rekonList.forEach((r) => {
      if (r.Desa) s.add(r.Desa);
    });
    anggotaList.forEach((a) => {
      if (a.Desa) s.add(a.Desa);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rekonList, anggotaList]);

  const activePendampingNames = useMemo(
    () => pendampingList.filter((p) => p.Status === 'Aktif').map((p) => p.NamaPendamping),
    [pendampingList]
  );

  const myPendampingName = currentUser.NamaPendamping || currentUser.NamaLengkap;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return anggotaList.filter((row) => {
      if (filterPendamping !== 'ALL' && (row.Pendamping || '') !== filterPendamping) {
        if (!(filterPendamping === 'EMPTY' && !row.Pendamping)) return false;
      }
      if (filterDesa !== 'ALL' && row.Desa !== filterDesa) return false;
      if (filterKategori !== 'ALL' && row.Kategori !== filterKategori) return false;
      if (filterStatus !== 'ALL' && row.StatusLengkap !== filterStatus) return false;
      if (filterScope === 'MINE' && row.Pendamping !== myPendampingName) return false;
      if (filterScope === 'UNASSIGNED' && row.Pendamping) return false;
      if (filterScope === 'CHECKED' && !checkedKpmIds.has(row.KpmID)) return false;

      if (q) {
        const kpm = kpmMap.get(row.KpmID);
        const hay = `${row.NOKK} ${row.NIK} ${row.NamaAnggota} ${row.Desa} ${
          kpm?.NAMA_PENERIMA || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    anggotaList,
    filterPendamping,
    filterDesa,
    filterKategori,
    filterStatus,
    filterScope,
    searchQuery,
    checkedKpmIds,
    kpmMap,
    myPendampingName,
  ]);

  const pendingEditCount = Object.keys(draftEdits).length;

  const getDraft = (row: AnggotaKesehatan) =>
    draftEdits[row.ID] || { NamaAnggota: row.NamaAnggota, NIK: row.NIK };

  const updateDraft = (row: AnggotaKesehatan, field: 'NamaAnggota' | 'NIK', value: string) => {
    const current = getDraft(row);
    const nextValue = field === 'NIK' ? value.replace(/\D+/g, '').slice(0, 16) : value;
    const next = { ...current, [field]: nextValue };

    if (next.NamaAnggota === row.NamaAnggota && next.NIK === row.NIK) {
      setDraftEdits((prev) => {
        const copy = { ...prev };
        delete copy[row.ID];
        return copy;
      });
    } else {
      setDraftEdits((prev) => ({ ...prev, [row.ID]: next }));
    }
  };

  const toggleCheckKpm = (kpmId: string) => {
    setCheckedKpmIds((prev) => {
      const next = new Set(prev);
      if (next.has(kpmId)) next.delete(kpmId);
      else next.add(kpmId);
      return next;
    });
  };

  const visibleKpmIds = useMemo(
    () => Array.from(new Set(filteredRows.map((r) => r.KpmID))),
    [filteredRows]
  );

  const groupedKpmCards = useMemo(() => {
    const groups = new Map<
      string,
      {
        kpmId: string;
        nokk: string;
        desa: string;
        pendamping: string;
        kpm?: RekonKesehatan;
        members: AnggotaKesehatan[];
      }
    >();
    filteredRows.forEach((row) => {
      let group = groups.get(row.KpmID);
      if (!group) {
        const kpm = kpmMap.get(row.KpmID);
        group = {
          kpmId: row.KpmID,
          nokk: row.NOKK || kpm?.NOKK || '',
          desa: row.Desa || kpm?.Desa || kpm?.KEL_NAME || '',
          pendamping: kpm?.Pendamping ?? row.Pendamping ?? '',
          kpm,
          members: [],
        };
        groups.set(row.KpmID, group);
      }
      group.members.push(row);
    });
    return Array.from(groups.values());
  }, [filteredRows, kpmMap]);

  const handleSingleKpmPendampingChange = (
    kpmId: string,
    namaPengurus: string,
    nextPendamping: string
  ) => {
    if (isLocked) return;
    const label = nextPendamping
      ? `Tetapkan pendamping "${nextPendamping}"?`
      : 'Kosongkan pendamping untuk KPM ini?';
    onRequestConfirm({
      title: label,
      description: `Kolom Pendamping untuk KPM ${namaPengurus || kpmId} pada RekonKesehatan dan AnggotaKesehatan (${selectedTahap?.KodeTahap}) akan diperbarui.`,
      confirmLabel: nextPendamping ? 'Simpan Pendamping' : 'Kosongkan',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/rekon/claim', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              kpmIds: [kpmId],
              kodeTahap: selectedTahap?.KodeTahap,
              pendamping: nextPendamping,
            }),
          });
          await onRefresh();
          onShowToast(
            nextPendamping
              ? `Pendamping "${nextPendamping}" berhasil disimpan.`
              : 'Pendamping berhasil dikosongkan.',
            'success'
          );
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui pendamping.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const toggleCheckAllVisible = () => {
    const allChecked =
      visibleKpmIds.length > 0 && visibleKpmIds.every((id) => checkedKpmIds.has(id));
    setCheckedKpmIds((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        visibleKpmIds.forEach((id) => next.delete(id));
      } else {
        visibleKpmIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleSaveBatch = () => {
    if (pendingEditCount === 0) return;
    const items = Object.entries(draftEdits).map(([ID, vals]) => ({
      ID,
      NamaAnggota: vals.NamaAnggota,
      NIK: vals.NIK,
    }));
    onRequestConfirm({
      title: `Simpan ${items.length} perubahan anggota ke Google Sheets?`,
      description:
        'Perubahan Nama Anggota dan NIK akan diperbarui pada tab AnggotaKesehatan. Status Lengkap dihitung otomatis (NIK 16 digit + nama min. 2 karakter).',
      confirmLabel: 'Simpan Perubahan',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/anggota/batch-save', {
            method: 'PUT',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({ items }),
          });
          setDraftEdits({});
          await onRefresh();
          onShowToast(`${items.length} baris anggota berhasil disimpan ke Google Sheets.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleClaimAction = (targetName: string, actionLabel: string) => {
    const ids = Array.from(checkedKpmIds);
    if (ids.length === 0) {
      onShowToast('Centang minimal 1 KPM terlebih dahulu.', 'error');
      return;
    }
    onRequestConfirm({
      title: `${actionLabel} (${ids.length} KPM)?`,
      description: targetName
        ? `Kolom Pendamping pada ${ids.length} KPM terpilih di RekonKesehatan dan AnggotaKesehatan (${selectedTahap?.KodeTahap}) akan diatur menjadi "${targetName}".`
        : `Klaim pendamping pada ${ids.length} KPM terpilih akan dikosongkan.`,
      confirmLabel: actionLabel,
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/rekon/claim', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              kpmIds: ids,
              kodeTahap: selectedTahap?.KodeTahap,
              pendamping: targetName,
            }),
          });
          await onRefresh();
          onShowToast(`${actionLabel} berhasil diterapkan pada ${ids.length} KPM.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui pendamping.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleSync = () => {
    if (!selectedTahap) return;
    setShowSyncModal(false);
    onRequestConfirm({
      title: `Sinkronkan anggota untuk ${selectedTahap.NamaTahap}?`,
      description: copyFromTahap
        ? `Sistem akan membuat baris AnggotaKesehatan sesuai jumlah HAMIL/AUD/LANSIA/DISABILITAS di RekonKesehatan serta menyalin otomatis NIK & Nama yang cocok dari tahap ${copyFromTahap}.`
        : `Sistem akan membuat baris AnggotaKesehatan yang belum ada sesuai jumlah HAMIL/AUD/LANSIA/DISABILITAS di RekonKesehatan.`,
      confirmLabel: 'Mulai Sinkronisasi',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          const res = await apiRequest<{
            createdCount: number;
            copiedFromPrev: number;
            assignedRekonCount: number;
          }>('/api/anggota/sync', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              kodeTahap: selectedTahap.KodeTahap,
              copyFromTahap: copyFromTahap || undefined,
            }),
          });
          await onRefresh();
          onShowToast(
            `Sinkronisasi selesai: ${res.createdCount} baris dibuat, ${res.copiedFromPrev} disalin dari tahap sebelumnya.`,
            'success'
          );
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menyinkronkan anggota.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleImportPaste = () => {
    if (!selectedTahap) return;
    let parsedRows: Array<Record<string, string | number>>;
    try {
      parsedRows = parsePastedRekonText(pasteText);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Format tempelan tidak valid.', 'error');
      return;
    }
    setShowImportModal(false);
    onRequestConfirm({
      title: `Impor ${parsedRows.length} baris KPM ke RekonKesehatan?`,
      description: `Data akan ditambahkan ke tab RekonKesehatan dengan KodeTahap "${selectedTahap.KodeTahap}". Setelah selesai, jalankan Sinkronkan Anggota untuk membentuk baris per jiwa.`,
      confirmLabel: `Impor ${parsedRows.length} Baris`,
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/rekon/import', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              kodeTahap: selectedTahap.KodeTahap,
              rows: parsedRows,
            }),
          });
          setPasteText('');
          await onRefresh();
          onShowToast(`${parsedRows.length} baris KPM berhasil diimpor.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal mengimpor data.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleDeleteRow = (row: AnggotaKesehatan) => {
    onRequestConfirm({
      title: 'Hapus baris anggota ini?',
      description: `Baris ${row.Kategori} atas nama "${row.NamaAnggota || '(kosong)'}" (No. KK ${row.NOKK}) akan dihapus dari AnggotaKesehatan. Penghapusan ditolak bila sudah ada foto kegiatan berstatus Diterima.`,
      confirmLabel: 'Hapus Baris',
      variant: 'danger',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest(`/api/anggota/${encodeURIComponent(row.ID)}`, {
            method: 'DELETE',
            workspaceToken,
            sessionToken,
          });
          await onRefresh();
          onShowToast('Baris anggota berhasil dihapus.', 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menghapus baris.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleExport = (type: 'xls' | 'csv') => {
    const headers = [
      'No',
      'KodeTahap',
      'NoKK',
      'NamaPengurus',
      'Desa',
      'Pendamping',
      'Kategori',
      'NamaAnggota',
      'NIK',
      'StatusLengkap',
    ];
    const rows = filteredRows.map((r, i) => [
      i + 1,
      r.KodeTahap,
      r.NOKK,
      kpmMap.get(r.KpmID)?.NAMA_PENERIMA || '',
      r.Desa,
      r.Pendamping,
      r.Kategori,
      getDraft(r).NamaAnggota,
      getDraft(r).NIK,
      r.StatusLengkap,
    ]);
    const fileBase = `Anggota_PKH_Baki_${selectedTahap?.KodeTahap || 'Data'}`;
    if (type === 'xls') downloadExcelXls(fileBase, 'AnggotaKesehatan', headers, rows);
    else downloadCsvUtf8(fileBase, headers, rows);
  };

  return (
    <div className="space-y-4">
      {isLocked && (
        <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Tahap <strong>{selectedTahap?.NamaTahap}</strong> berstatus{' '}
            <strong>Terkunci (Baca-Saja)</strong>. Anda tetap dapat melihat, mencari, dan mengunduh
            data riwayat ini.
          </span>
        </div>
      )}

      {/* Action & Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pengurus, anggota, NIK, atau No. KK..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Impor Excel/CSV
              </button>
            )}
            {!isLocked && (
              <button
                type="button"
                onClick={() => {
                  const others = tahapList.filter((t) => t.KodeTahap !== selectedTahap?.KodeTahap);
                  setCopyFromTahap(others[0]?.KodeTahap || '');
                  setShowSyncModal(true);
                }}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e3a8a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#172554] whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                Sinkronkan Anggota
              </button>
            )}
            <button
              type="button"
              onClick={() => handleExport('xls')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Excel (.xls)
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              CSV
            </button>
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <select
            value={filterScope}
            onChange={(e) => setFilterScope(e.target.value as typeof filterScope)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Cakupan: Semua</option>
            <option value="MINE">Dampingan Saya</option>
            <option value="UNASSIGNED">Belum Ada Pendamping</option>
            <option value="CHECKED">Dicentang ({checkedKpmIds.size})</option>
          </select>

          <select
            value={filterDesa}
            onChange={(e) => setFilterDesa(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Desa</option>
            {desaOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={filterPendamping}
            onChange={(e) => setFilterPendamping(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Pendamping</option>
            <option value="EMPTY">Belum Diklaim</option>
            {activePendampingNames.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value as typeof filterKategori)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="HAMIL">Ibu Hamil</option>
            <option value="AUD">Balita / AUD</option>
            <option value="LANSIA">Lansia</option>
            <option value="DISABILITAS">Disabilitas</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="Lengkap">Lengkap</option>
            <option value="Sebagian">Sebagian</option>
            <option value="Belum Lengkap">Belum Lengkap</option>
          </select>
        </div>

        {/* Bulk Claim Bar */}
        {!isLocked && checkedKpmIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 border border-blue-200 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[#172554] tabular-nums">
              {checkedKpmIds.size} KPM dipilih
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin ? (
                <>
                  <select
                    value={assignPendampingTarget}
                    onChange={(e) => setAssignPendampingTarget(e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="">Pilih Pendamping...</option>
                    {activePendampingNames.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!assignPendampingTarget}
                    onClick={() => handleClaimAction(assignPendampingTarget, 'Tugaskan Pendamping')}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1e3a8a] px-3 py-1.5 text-xs font-semibold text-white disabled:bg-slate-300"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Tugaskan
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleClaimAction(myPendampingName, 'Klaim Dampingan Saya')}
                  className="inline-flex items-center gap-1 rounded-md bg-[#1e3a8a] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Klaim untuk {myPendampingName}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleClaimAction('', 'Lepas Klaim')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Lepas Klaim
              </button>
              <button
                type="button"
                onClick={() => setCheckedKpmIds(new Set())}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 px-1"
              >
                Batal Pilih
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Toolbar ringkas jumlah & pilih semua */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-600">
        <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium">
          <input
            type="checkbox"
            checked={
              visibleKpmIds.length > 0 &&
              visibleKpmIds.every((id) => checkedKpmIds.has(id))
            }
            onChange={toggleCheckAllVisible}
            className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a] focus:ring-blue-200"
          />
          <span className="tabular-nums">
            Pilih semua KPM yang tampil ({groupedKpmCards.length} KPM · {filteredRows.length} jiwa)
          </span>
        </label>
        <div className="flex items-center gap-3">
          {pendingEditCount > 0 && (
            <span className="font-semibold text-amber-700 tabular-nums">
              {pendingEditCount} baris belum disimpan
            </span>
          )}
          <span className="text-slate-400 tabular-nums">
            Total: {rekonList.length} KPM · {anggotaList.length} jiwa
          </span>
        </div>
      </div>

      {/* Grouped KPM Cards matching reference screenshot */}
      <div className="space-y-4">
        {groupedKpmCards.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
            {anggotaList.length === 0
              ? 'Belum ada baris anggota pada tahap ini. Impor RekonKesehatan (Admin) lalu klik "Sinkronkan Anggota".'
              : 'Tidak ada KPM atau anggota yang sesuai dengan filter atau pencarian.'}
          </div>
        ) : (
          groupedKpmCards.map((group, idx) => {
            const kpm = group.kpm;
            const namaPengurus = kpm?.NAMA_PENERIMA || '(Tanpa Nama Pengurus)';
            const alamatLine = [
              kpm?.ALAMAT ? kpm.ALAMAT.trim() : '',
              `RT ${kpm?.RT || '0'} / RW ${kpm?.RW || '0'}`,
              `DESA ${group.desa || '-'}`,
            ]
              .filter(Boolean)
              .join(' • ');

            const selectablePendamping = isAdmin
              ? activePendampingNames
              : activePendampingNames.includes(myPendampingName)
                ? [myPendampingName]
                : myPendampingName
                  ? [myPendampingName]
                  : [];

            return (
              <div
                key={group.kpmId}
                className={`rounded-2xl border bg-white px-5 py-4 space-y-3.5 transition-colors ${
                  checkedKpmIds.has(group.kpmId)
                    ? 'border-[#1d4ed8] ring-1 ring-blue-100'
                    : 'border-slate-200'
                }`}
              >
                {/* KPM Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checkedKpmIds.has(group.kpmId)}
                      onChange={() => toggleCheckKpm(group.kpmId)}
                      aria-label={`Pilih KPM ${namaPengurus}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-[#1e3a8a] focus:ring-blue-200 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <h3 className="text-base font-bold tracking-tight text-slate-900 uppercase">
                          {namaPengurus}
                        </h3>
                        <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          KK: {group.nokk}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                        {alamatLine}
                      </p>
                    </div>
                  </div>

                  {/* Right Inline Pendamping Selector */}
                  <div className="sm:shrink-0">
                    <select
                      aria-label={`Pendamping untuk ${namaPengurus}`}
                      disabled={
                        isLocked ||
                        isBusy ||
                        (!isAdmin &&
                          Boolean(group.pendamping) &&
                          group.pendamping !== myPendampingName)
                      }
                      value={group.pendamping}
                      onChange={(e) =>
                        handleSingleKpmPendampingChange(
                          group.kpmId,
                          namaPengurus,
                          e.target.value
                        )
                      }
                      className={`w-full sm:w-56 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-500 ${
                        group.pendamping
                          ? 'border-slate-300 bg-white text-slate-900'
                          : 'border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      <option value="">-- Belum Ditentukan --</option>
                      {group.pendamping &&
                        !selectablePendamping.includes(group.pendamping) && (
                          <option value={group.pendamping}>{group.pendamping}</option>
                        )}
                      {selectablePendamping.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Member Input Rows */}
                <div className="border-t border-slate-100 pt-3 space-y-2.5">
                  {group.members.map((row) => {
                    const draft = getDraft(row);
                    const isDirty = Boolean(draftEdits[row.ID]);
                    const katColor = KATEGORI_COLOR[row.Kategori];
                    const liveStatus: StatusLengkap =
                      /^\d{16}$/.test(draft.NIK) && draft.NamaAnggota.trim().length >= 2
                        ? 'Lengkap'
                        : draft.NIK.length > 0 || draft.NamaAnggota.trim().length > 0
                          ? 'Sebagian'
                          : 'Belum Lengkap';

                    const statusBadgeClass =
                      liveStatus === 'Lengkap'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : liveStatus === 'Sebagian'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700';

                    return (
                      <div
                        key={row.ID}
                        className={`flex flex-col lg:flex-row lg:items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                          isDirty
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-slate-200 bg-slate-50/30'
                        }`}
                      >
                        {/* Badges */}
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center justify-center rounded-md border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap min-w-[96px] ${katColor.bg} ${katColor.text} ${katColor.border}`}
                          >
                            {KATEGORI_LABEL[row.Kategori]}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap min-w-[98px] ${statusBadgeClass}`}
                          >
                            {liveStatus}
                          </span>
                        </div>

                        {/* NIK Input */}
                        <div className="relative flex-1 min-w-[180px]">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={16}
                            disabled={isLocked}
                            value={draft.NIK}
                            onChange={(e) => updateDraft(row, 'NIK', e.target.value)}
                            placeholder="NIK Anggota (16 Digit)"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-11 font-mono text-xs tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                          />
                          {draft.NIK.length > 0 && (
                            <span
                              className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] font-semibold tabular-nums ${
                                draft.NIK.length === 16 ? 'text-[#059669]' : 'text-slate-400'
                              }`}
                            >
                              {draft.NIK.length}/16
                            </span>
                          )}
                        </div>

                        {/* Full Name Input */}
                        <div className="flex-[1.25] min-w-[190px]">
                          <input
                            type="text"
                            disabled={isLocked}
                            value={draft.NamaAnggota}
                            onChange={(e) => updateDraft(row, 'NamaAnggota', e.target.value)}
                            placeholder="NAMA LENGKAP ANGGOTA"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isLocked && kpm?.NAMA_PENERIMA && (
                            <button
                              type="button"
                              onClick={() => updateDraft(row, 'NamaAnggota', kpm.NAMA_PENERIMA)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-[#1d4ed8] hover:bg-blue-100 transition-colors whitespace-nowrap"
                            >
                              <Copy className="h-3.5 w-3.5 lg:hidden" />
                              Salin Nama Pengurus
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row)}
                              title="Hapus baris anggota"
                              className="rounded-lg border border-transparent p-2 text-slate-400 hover:border-red-100 hover:bg-red-50 hover:text-red-700 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sticky Save Bar when unsaved edits exist */}
      {pendingEditCount > 0 && !isLocked && (
        <div className="sticky bottom-4 z-20 mx-auto flex max-w-2xl items-center justify-between gap-4 rounded-xl border border-[#1e3a8a] bg-[#172554] px-5 py-3 text-white shadow-lg">
          <span className="text-sm font-medium tabular-nums">
            {pendingEditCount} baris perubahan belum disimpan ke Google Sheets
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDraftEdits({})}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white"
            >
              Batalkan
            </button>
            <button
              type="button"
              onClick={handleSaveBatch}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857]"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Sekarang
            </button>
          </div>
        </div>
      )}

      {/* Modal: Sinkronkan Anggota */}
      {showSyncModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#172554]">
                Sinkronkan Anggota dari RekonKesehatan
              </h3>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sistem akan membuat baris <span className="font-mono text-xs">AnggotaKesehatan</span>{' '}
              untuk tahap <strong>{selectedTahap?.NamaTahap}</strong> sesuai jumlah komponen
              HAMIL, AUD, LANSIA, dan DISABILITAS.
            </p>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Salin otomatis NIK &amp; Nama dari tahap sebelumnya (opsional)
              </label>
              <select
                value={copyFromTahap}
                onChange={(e) => setCopyFromTahap(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Jangan salin (buat baris kosong / dari MEMBERS_JSON)</option>
                {tahapList
                  .filter((t) => t.KodeTahap !== selectedTahap?.KodeTahap)
                  .map((t) => (
                    <option key={t.KodeTahap} value={t.KodeTahap}>
                      {t.NamaTahap} ({t.KodeTahap})
                    </option>
                  ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">
                Data disalin berdasarkan kecocokan No. KK dan kategori kesehatan.
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSync}
                className="rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857]"
              >
                Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Impor Paste Excel/CSV */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#172554]">
                Impor Data RekonKesehatan ({selectedTahap?.KodeTahap})
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-3">
              Salin tabel langsung dari Excel (termasuk baris header dengan kolom minimal{' '}
              <span className="font-mono">NOKK</span>,{' '}
              <span className="font-mono">NAMA_PENERIMA</span>,{' '}
              <span className="font-mono">Desa</span>, <span className="font-mono">HAMIL</span>,{' '}
              <span className="font-mono">AUD</span>, <span className="font-mono">LANSIA</span>,{' '}
              <span className="font-mono">DISABILITAS</span>) lalu tempel di bawah.
            </p>
            <textarea
              rows={9}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`NOKK\tNAMA_PENERIMA\tDesa\tHAMIL\tAUD\tLANSIA\tDISABILITAS`}
              className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!pasteText.trim()}
                onClick={handleImportPaste}
                className="rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:bg-slate-300"
              >
                Pratinjau &amp; Impor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
