import React, { useMemo, useState } from 'react';
import { Printer, Download, CloudUpload, ExternalLink } from 'lucide-react';
import {
  KATEGORI_LABEL,
  KATEGORI_SHORT,
  type AnggotaKesehatan,
  type ConfirmDialogState,
  type KategoriKesehatan,
  type LogVerifikasi,
  type Pendamping,
  type RekonKesehatan,
  type Tahap,
} from '../types';
import {
  buildArchiveHtmlDocument,
  downloadExcelXls,
} from '../lib/exportUtils';
import { apiRequest, isSafeExternalUrl } from '../lib/api';

interface CetakFormulirViewProps {
  selectedTahap: Tahap | null;
  pendampingList: Pendamping[];
  rekonList: RekonKesehatan[];
  anggotaList: AnggotaKesehatan[];
  logList: LogVerifikasi[];
  workspaceToken: string;
  sessionToken: string;
  onRefresh: () => Promise<void>;
  onRequestConfirm: (state: Omit<ConfirmDialogState, 'open'>) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const CetakFormulirView: React.FC<CetakFormulirViewProps> = ({
  selectedTahap,
  pendampingList,
  rekonList,
  anggotaList,
  logList,
  workspaceToken,
  sessionToken,
  onRefresh,
  onRequestConfirm,
  onShowToast,
}) => {
  const desaOptions = useMemo(() => {
    const s = new Set<string>();
    rekonList.forEach((r) => r.Desa && s.add(r.Desa));
    anggotaList.forEach((a) => a.Desa && s.add(a.Desa));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rekonList, anggotaList]);

  const [selectedDesa, setSelectedDesa] = useState('ALL');
  const [selectedPendamping, setSelectedPendamping] = useState('ALL');
  const [selectedKategori, setSelectedKategori] = useState<'ALL' | KategoriKesehatan>('ALL');
  const [faskesTemplate, setFaskesTemplate] = useState('PKD / Posyandu Desa {DESA}');
  const [petugasKesehatan, setPetugasKesehatan] = useState('');
  const [tanggalTtdOverride, setTanggalTtdOverride] = useState('');
  const [extraBlankRows, setExtraBlankRows] = useState(5);
  const [showDottedLines, setShowDottedLines] = useState(true);
  const [onlyFilled, setOnlyFilled] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const kpmMap = useMemo(() => {
    const map = new Map<string, { nama: string; alamat: string; rt: string; rw: string }>();
    rekonList.forEach((r) =>
      map.set(r.ID, {
        nama: r.NAMA_PENERIMA,
        alamat: r.ALAMAT,
        rt: r.RT,
        rw: r.RW,
      })
    );
    return map;
  }, [rekonList]);

  const filteredRows = useMemo(() => {
    return anggotaList.filter((a) => {
      if (selectedDesa !== 'ALL' && a.Desa !== selectedDesa) return false;
      if (selectedPendamping !== 'ALL' && a.Pendamping !== selectedPendamping) return false;
      if (selectedKategori !== 'ALL' && a.Kategori !== selectedKategori) return false;
      if (onlyFilled && !a.NamaAnggota.trim() && !a.NIK.trim()) return false;
      return true;
    });
  }, [anggotaList, selectedDesa, selectedPendamping, selectedKategori, onlyFilled]);

  const desaLabel = selectedDesa === 'ALL' ? 'Semua Desa' : selectedDesa;
  const resolvedFaskes = faskesTemplate.replace(/\{DESA\}/gi, desaLabel);
  const tanggalTtd = tanggalTtdOverride.trim() || selectedTahap?.TanggalTtdDefault || 'Baki, 2026';
  const pendampingLabel =
    selectedPendamping === 'ALL' ? 'Tim Pendamping PKH Kec. Baki' : selectedPendamping;
  const kategoriLabel =
    selectedKategori === 'ALL' ? 'Semua Kategori Kesehatan' : KATEGORI_LABEL[selectedKategori];

  const handleDownloadExcel = () => {
    if (!selectedTahap) return;
    const headers = [
      'No',
      'No. KK',
      'Nama Pengurus',
      'NIK Anggota',
      'Nama Anggota Sasaran',
      'Kategori',
      'Desa',
      selectedTahap.Bulan1,
      selectedTahap.Bulan2,
      selectedTahap.Bulan3,
      'Keterangan',
    ];
    const rows = filteredRows.map((r, i) => [
      i + 1,
      r.NOKK,
      kpmMap.get(r.KpmID)?.nama || '',
      r.NIK,
      r.NamaAnggota,
      KATEGORI_SHORT[r.Kategori],
      r.Desa,
      '',
      '',
      '',
      '',
    ]);
    downloadExcelXls(
      `Formulir_PKH_${selectedTahap.KodeTahap}_${desaLabel.replace(/\s+/g, '_')}`,
      selectedTahap.KodeTahap,
      headers,
      rows
    );
  };

  const handleArchiveToDrive = () => {
    if (!selectedTahap) return;
    const htmlContent = buildArchiveHtmlDocument({
      tahap: selectedTahap,
      desa: desaLabel,
      faskes: resolvedFaskes,
      petugasKesehatan,
      pendampingLabel,
      kategoriLabel,
      tanggalTtd,
      rows: filteredRows,
      kpmMap,
      extraBlankRows,
      showDottedLines,
    });

    onRequestConfirm({
      title: 'Arsipkan formulir ini ke Google Drive?',
      description: `Formulir (${filteredRows.length} jiwa sasaran) akan disimpan ke folder Google Drive "Arsip_Formulir_Kesehatan_PKH/${selectedTahap.KodeTahap}" dan dicatat pada tab LogVerifikasi.`,
      details: [
        `Desa: ${desaLabel}`,
        `Faskes: ${resolvedFaskes}`,
        `Kategori: ${kategoriLabel}`,
        `Tahap: ${selectedTahap.NamaTahap}`,
      ],
      confirmLabel: 'Arsipkan ke Drive',
      onConfirm: async () => {
        setIsArchiving(true);
        try {
          await apiRequest('/api/arsip/save', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              kodeTahap: selectedTahap.KodeTahap,
              desa: desaLabel,
              pendamping: pendampingLabel,
              faskes: resolvedFaskes,
              kategori: kategoriLabel,
              jumlahJiwa: filteredRows.length,
              htmlContent,
            }),
          });
          await onRefresh();
          onShowToast('Formulir berhasil diarsipkan ke Google Drive & tercatat di LogVerifikasi.', 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal mengarsipkan formulir.', 'error');
        } finally {
          setIsArchiving(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Control Panel (hidden on print) */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#172554]">
              Pengaturan Formulir A4 Landscape
            </h2>
            <p className="text-xs text-slate-500">
              Periode, 3 bulan verifikasi, dan tanggal TTD mengikuti tahap terpilih ({selectedTahap?.KodeTahap || '-'}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172554]"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak (Ctrl+P)
            </button>
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Excel
            </button>
            <button
              type="button"
              onClick={handleArchiveToDrive}
              disabled={isArchiving || !selectedTahap}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:bg-emerald-400"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {isArchiving ? 'Mengarsipkan...' : 'Arsip ke Google Drive'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Desa</label>
            <select
              value={selectedDesa}
              onChange={(e) => setSelectedDesa(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="ALL">Semua Desa</option>
              {desaOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Pendamping</label>
            <select
              value={selectedPendamping}
              onChange={(e) => setSelectedPendamping(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="ALL">Semua Pendamping</option>
              {pendampingList
                .filter((p) => p.Status === 'Aktif')
                .map((p) => (
                  <option key={p.ID} value={p.NamaPendamping}>
                    {p.NamaPendamping}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Kategori</label>
            <select
              value={selectedKategori}
              onChange={(e) => setSelectedKategori(e.target.value as typeof selectedKategori)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="HAMIL">Ibu Hamil</option>
              <option value="AUD">Balita / AUD</option>
              <option value="LANSIA">Lansia</option>
              <option value="DISABILITAS">Disabilitas</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Template Faskes (<span className="font-mono">{'{DESA}'}</span>)
            </label>
            <input
              type="text"
              value={faskesTemplate}
              onChange={(e) => setFaskesTemplate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Petugas Kesehatan
            </label>
            <input
              type="text"
              value={petugasKesehatan}
              onChange={(e) => setPetugasKesehatan(e.target.value)}
              placeholder="Bidan Desa / Petugas Pustu"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tanggal TTD (kosong = bawaan tahap)
            </label>
            <input
              type="text"
              value={tanggalTtdOverride}
              onChange={(e) => setTanggalTtdOverride(e.target.value)}
              placeholder={selectedTahap?.TanggalTtdDefault || 'Baki, Desember 2026'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Baris Kosong Tambahan
            </label>
            <input
              type="number"
              min={0}
              max={25}
              value={extraBlankRows}
              onChange={(e) => setExtraBlankRows(Math.max(0, Math.min(25, Number(e.target.value))))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
            />
          </div>

          <div className="flex flex-col justify-end gap-1.5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showDottedLines}
                onChange={(e) => setShowDottedLines(e.target.checked)}
              />
              Garis titik-titik untuk kolom kosong
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFilled}
                onChange={(e) => setOnlyFilled(e.target.checked)}
              />
              Tampilkan hanya yang sudah terisi
            </label>
          </div>
        </div>
      </div>

      {/* Printable A4 Landscape Sheet */}
      <div className="print-only-root rounded-xl border border-slate-300 bg-white p-6 md:p-8 shadow-sm overflow-x-auto">
        <div className="print-sheet min-w-[820px]">
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
            <h1 className="text-sm font-bold uppercase tracking-wide text-slate-900">
              Formulir Verifikasi Komitmen Kesehatan PKH Kecamatan Baki
            </h1>
            <p className="text-xs font-medium text-slate-700 mt-0.5">
              Periode {selectedTahap?.PeriodeLabel || '-'} ({selectedTahap?.NamaTahap || '-'})
            </p>
          </div>

          <div className="flex items-start justify-between gap-4 text-[11px] mb-3 text-slate-900">
            <div className="space-y-0.5">
              <div>
                <strong>Desa:</strong> {desaLabel}
              </div>
              <div>
                <strong>Faskes:</strong> {resolvedFaskes}
              </div>
            </div>
            <div className="space-y-0.5 text-right">
              <div>
                <strong>Kategori:</strong> {kategoriLabel}
              </div>
              <div>
                <strong>Pendamping:</strong> {pendampingLabel}
              </div>
            </div>
          </div>

          <table className="formulir-pkh w-full border-collapse text-[10px] text-slate-900">
            <thead>
              <tr className="bg-slate-100">
                <th rowSpan={2} className="border border-slate-800 px-1.5 py-1.5 text-center w-8">
                  No
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-center w-28">
                  No. KK
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-left">
                  Nama Pengurus
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-center w-28">
                  NIK Anggota
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-left">
                  Nama Anggota Sasaran
                </th>
                <th rowSpan={2} className="border border-slate-800 px-1.5 py-1.5 text-center w-16">
                  Kategori
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-left">
                  Alamat / RT-RW
                </th>
                <th colSpan={3} className="border border-slate-800 px-2 py-1 text-center">
                  Kehadiran ({selectedTahap?.KodeTahap || '-'})
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-center w-24">
                  Ket. / Paraf
                </th>
              </tr>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-1.5 py-1 text-center w-14">
                  {selectedTahap?.Bulan1 || 'Bln 1'}
                </th>
                <th className="border border-slate-800 px-1.5 py-1 text-center w-14">
                  {selectedTahap?.Bulan2 || 'Bln 2'}
                </th>
                <th className="border border-slate-800 px-1.5 py-1 text-center w-14">
                  {selectedTahap?.Bulan3 || 'Bln 3'}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, idx) => {
                const kpm = kpmMap.get(row.KpmID);
                const alamat = kpm
                  ? [kpm.alamat, kpm.rt ? `RT ${kpm.rt}` : '', kpm.rw ? `RW ${kpm.rw}` : '']
                      .filter(Boolean)
                      .join(' ')
                  : row.Desa;
                return (
                  <tr key={row.ID}>
                    <td className="border border-slate-800 px-1 py-1.5 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 font-mono tabular-nums">
                      {row.NOKK}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5">
                      {kpm?.nama || '-'}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 font-mono tabular-nums">
                      {row.NIK || (showDottedLines ? '................' : '')}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5">
                      {row.NamaAnggota || (showDottedLines ? '........................' : '')}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-center">
                      {KATEGORI_SHORT[row.Kategori]}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5">{alamat}</td>
                    <td className="border border-slate-800 px-1.5 py-1.5" />
                    <td className="border border-slate-800 px-1.5 py-1.5" />
                    <td className="border border-slate-800 px-1.5 py-1.5" />
                    <td className="border border-slate-800 px-1.5 py-1.5" />
                  </tr>
                );
              })}

              {Array.from({ length: extraBlankRows }).map((_, idx) => (
                <tr key={`blank-${idx}`}>
                  <td className="border border-slate-800 px-1 py-2 text-center tabular-nums">
                    {filteredRows.length + idx + 1}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-2 text-slate-400">
                    {showDottedLines ? '................' : ''}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-slate-400">
                    {showDottedLines ? '....................' : ''}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-2 text-slate-400">
                    {showDottedLines ? '................' : ''}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-slate-400">
                    {showDottedLines ? '....................' : ''}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-2" />
                  <td className="border border-slate-800 px-2 py-2 text-slate-400">
                    {showDottedLines ? '................' : ''}
                  </td>
                  <td className="border border-slate-800 px-1.5 py-2" />
                  <td className="border border-slate-800 px-1.5 py-2" />
                  <td className="border border-slate-800 px-1.5 py-2" />
                  <td className="border border-slate-800 px-1.5 py-2" />
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 flex items-start justify-between px-8 text-[11px] text-center text-slate-900">
            <div className="w-64">
              <div>Mengetahui,</div>
              <div>Pendamping Sosial PKH</div>
              <div className="h-14" />
              <div className="font-bold underline">{pendampingLabel}</div>
            </div>
            <div className="w-64">
              <div>{tanggalTtd}</div>
              <div>Petugas Kesehatan / {resolvedFaskes}</div>
              <div className="h-14" />
              <div className="font-bold underline">
                {petugasKesehatan || '....................................'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LogVerifikasi (hidden on print) */}
      <div className="no-print rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-[#172554]">
            Riwayat Arsip ke Google Drive ({selectedTahap?.KodeTahap || '-'})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold text-slate-600">
                <th className="px-4 py-2.5">Waktu</th>
                <th className="px-3 py-2.5">Desa</th>
                <th className="px-3 py-2.5">Faskes</th>
                <th className="px-3 py-2.5">Kategori</th>
                <th className="px-3 py-2.5 text-right">Jiwa</th>
                <th className="px-3 py-2.5">Petugas</th>
                <th className="px-4 py-2.5 text-right">Arsip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Belum ada formulir yang diarsipkan ke Google Drive pada tahap ini.
                  </td>
                </tr>
              ) : (
                logList.map((l) => (
                  <tr key={l.ID} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 tabular-nums text-slate-700 whitespace-nowrap">
                      {l.Waktu}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{l.Desa}</td>
                    <td className="px-3 py-2.5 text-slate-700">{l.Faskes}</td>
                    <td className="px-3 py-2.5 text-slate-700">{l.Kategori}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{l.JumlahJiwa}</td>
                    <td className="px-3 py-2.5 text-slate-600">{l.DibuatOleh}</td>
                    <td className="px-4 py-2.5 text-right">
                      {isSafeExternalUrl(l.FileDriveUrl) ? (
                        <a
                          href={l.FileDriveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1d4ed8] hover:underline"
                        >
                          Buka
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
