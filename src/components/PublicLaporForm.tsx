import React, { useState, useRef } from 'react';
import { ArrowLeft, Camera, CheckCircle2, Upload, AlertCircle, RefreshCw } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { compressImageFile } from '../lib/exportUtils';
import type { PublicPortalStatus, KategoriFoto, JenisKegiatan } from '../types';

interface PublicLaporFormProps {
  portalStatus: PublicPortalStatus;
  onRefreshStatus: () => void;
  onBackHome: () => void;
}

export const PublicLaporForm: React.FC<PublicLaporFormProps> = ({
  portalStatus,
  onRefreshStatus,
  onBackHome,
}) => {
  const activeTahap = portalStatus.activeTahap;
  const bulanOptions = activeTahap
    ? [activeTahap.Bulan1, activeTahap.Bulan2, activeTahap.Bulan3].filter(Boolean)
    : [];

  const [desa, setDesa] = useState(portalStatus.desaList[0] || '');
  const [noKK, setNoKK] = useState('');
  const [bulanVerifikasi, setBulanVerifikasi] = useState(bulanOptions[0] || '');
  const [kategori, setKategori] = useState<KategoriFoto>('AUD');
  const [jenisKegiatan, setJenisKegiatan] = useState<JenisKegiatan>('Posyandu');
  const [namaAnggota, setNamaAnggota] = useState('');
  const [catatan, setCatatan] = useState('');
  const [fotoDataUrl, setFotoDataUrl] = useState<string | null>(null);
  const [fotoFileName, setFotoFileName] = useState<string>('');
  const [fotoSizeBytes, setFotoSizeBytes] = useState<number>(0);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    id: string;
    kodeTahap: string;
    tanggal: string;
    bulanVerifikasi: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveBulan = bulanVerifikasi || bulanOptions[0] || '';
  const effectiveDesa = desa || portalStatus.desaList[0] || '';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setFotoDataUrl(compressed.dataUrl);
      setFotoSizeBytes(compressed.sizeBytes);
      setFotoFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanKK = noKK.replace(/\D+/g, '');
    if (!effectiveDesa) {
      setError('Silakan pilih desa domisili.');
      return;
    }
    if (!/^\d{16}$/.test(cleanKK)) {
      setError('No. KK wajib tepat 16 digit angka.');
      return;
    }
    if (!fotoDataUrl) {
      setError('Silakan ambil atau unggah foto kegiatan terlebih dahulu.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        id: string;
        kodeTahap: string;
        tanggal: string;
        bulanVerifikasi: string;
      }>('/api/public/lapor', {
        method: 'POST',
        body: JSON.stringify({
          desa: effectiveDesa,
          noKK: cleanKK,
          bulanVerifikasi: effectiveBulan,
          kategori,
          jenisKegiatan,
          namaAnggota,
          catatan,
          fotoDataUrl,
        }),
      });
      setReceipt({
        id: res.id,
        kodeTahap: res.kodeTahap,
        tanggal: res.tanggal,
        bulanVerifikasi: res.bulanVerifikasi,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan foto.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setReceipt(null);
    setNoKK('');
    setNamaAnggota('');
    setCatatan('');
    setFotoDataUrl(null);
    setFotoFileName('');
    setFotoSizeBytes(0);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1e3a8a] min-h-[44px] pr-2 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Beranda
          </button>
          <span className="text-sm font-bold text-[#172554] truncate">
            Lapor Foto Kegiatan KPM
          </span>
          <button
            type="button"
            onClick={onRefreshStatus}
            aria-label="Muat ulang status tahap"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-6">
        {!portalStatus.ready ? (
          <div className="rounded-xl border border-amber-200 bg-white p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-amber-600" />
            <h1 className="mt-3 text-lg font-bold text-[#172554]">
              Portal Belum Diaktifkan
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Saat ini Admin PKH belum menghubungkan database Google Sheets pada sesi server ini.
              Silakan coba beberapa saat lagi atau hubungi Pendamping Sosial PKH setempat.
            </p>
            <button
              type="button"
              onClick={onRefreshStatus}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <RefreshCw className="h-4 w-4" />
              Periksa Lagi
            </button>
          </div>
        ) : activeTahap && activeTahap.StatusBuka === 'Terkunci' ? (
          <div className="rounded-xl border border-amber-200 bg-white p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-amber-600" />
            <h1 className="mt-3 text-lg font-bold text-[#172554]">
              Penerimaan Foto Ditutup Sementara
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {activeTahap.NamaTahap} ({activeTahap.PeriodeLabel}) sedang dikunci oleh Admin PKH
              dan tidak menerima unggahan foto baru.
            </p>
          </div>
        ) : receipt ? (
          <div className="rounded-xl border border-emerald-200 bg-white p-7 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#059669]" />
            <h1 className="mt-3 text-xl font-bold text-[#172554]">
              Foto Kegiatan Berhasil Terkirim
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Terima kasih telah mengirimkan laporan kehadiran. Foto Anda kini menunggu verifikasi
              dari Pendamping Sosial PKH Kecamatan Baki.
            </p>
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-700 space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Kode Laporan</span>
                <span className="font-mono font-semibold">{receipt.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Tahap</span>
                <span className="font-semibold">{receipt.kodeTahap}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Bulan Verifikasi</span>
                <span className="font-semibold">{receipt.bulanVerifikasi}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Tanggal Kirim</span>
                <span className="tabular-nums">{receipt.tanggal}</span>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="w-full rounded-lg bg-[#059669] px-5 py-3 text-sm font-semibold text-white hover:bg-[#047857]"
              >
                Kirim Foto Lainnya
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="w-full rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Kembali ke Beranda
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-[#1d4ed8]">
                {activeTahap?.NamaTahap} · {activeTahap?.PeriodeLabel}
              </p>
              <h1 className="mt-1 text-xl font-bold text-[#172554]">
                Kirim Bukti Kehadiran Kegiatan
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Gunakan formulir ini untuk melaporkan kehadiran posyandu, pemeriksaan faskes, atau
                kegiatan positif. <strong>Jangan mengunggah foto KTP atau KK.</strong>
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Bulan Verifikasi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {bulanOptions.map((bln) => (
                    <button
                      key={bln}
                      type="button"
                      onClick={() => setBulanVerifikasi(bln)}
                      className={`min-h-[44px] rounded-lg border text-sm font-semibold transition-colors ${
                        effectiveBulan === bln
                          ? 'border-[#1e3a8a] bg-[#1e3a8a] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {bln}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="lapor-desa"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Desa / Kelurahan
                </label>
                <select
                  id="lapor-desa"
                  required
                  value={effectiveDesa}
                  onChange={(e) => setDesa(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  {portalStatus.desaList.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="lapor-kk"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Nomor Kartu Keluarga (No. KK)
                </label>
                <input
                  id="lapor-kk"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={16}
                  value={noKK}
                  onChange={(e) => setNoKK(e.target.value.replace(/\D+/g, '').slice(0, 16))}
                  placeholder="16 digit angka No. KK"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono tabular-nums focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-slate-500">
                  No. KK divalidasi secara rahasia di server dan tidak ditampilkan kepada publik.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="lapor-kategori"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Kategori Sasaran
                  </label>
                  <select
                    id="lapor-kategori"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value as KategoriFoto)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="AUD">Balita / AUD</option>
                    <option value="HAMIL">Ibu Hamil</option>
                    <option value="LANSIA">Lansia</option>
                    <option value="DISABILITAS">Disabilitas</option>
                    <option value="UMUM">Umum / Kegiatan KPM</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="lapor-jenis"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Jenis Kegiatan
                  </label>
                  <select
                    id="lapor-jenis"
                    value={jenisKegiatan}
                    onChange={(e) => setJenisKegiatan(e.target.value as JenisKegiatan)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="Posyandu">Posyandu</option>
                    <option value="Pemeriksaan Faskes">Pemeriksaan Faskes</option>
                    <option value="Kegiatan Positif">Kegiatan Positif</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="lapor-nama"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Nama Anggota yang Hadir (opsional)
                </label>
                <input
                  id="lapor-nama"
                  type="text"
                  value={namaAnggota}
                  onChange={(e) => setNamaAnggota(e.target.value)}
                  placeholder="Contoh: nama balita / lansia / ibu hamil"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="lapor-catatan"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Catatan Singkat (opsional)
                </label>
                <textarea
                  id="lapor-catatan"
                  rows={2}
                  maxLength={500}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Penimbangan balita di Posyandu Melati"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Foto Kegiatan
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                  id="lapor-foto-input"
                />
                {fotoDataUrl ? (
                  <div className="space-y-2.5">
                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                      <img
                        src={fotoDataUrl}
                        alt="Pratinjau foto kegiatan"
                        className="w-full max-h-72 object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="truncate">
                        {fotoFileName}
                        {fotoSizeBytes > 0 && (
                          <span className="ml-1.5 font-semibold text-[#059669] tabular-nums">
                            ({Math.max(1, Math.round(fotoSizeBytes / 1024))} KB)
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="font-semibold text-[#1d4ed8] hover:underline whitespace-nowrap shrink-0"
                      >
                        Ganti Foto
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isCompressing}
                    className="w-full flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center hover:border-[#1d4ed8] hover:bg-blue-50/30 transition-colors"
                  >
                    {isCompressing ? (
                      <RefreshCw className="h-6 w-6 animate-spin text-[#1e3a8a]" />
                    ) : (
                      <Camera className="h-6 w-6 text-[#1e3a8a]" />
                    )}
                    <span className="text-sm font-semibold text-slate-800">
                      {isCompressing
                        ? 'Mengompres foto (maks. 500 KB)...'
                        : 'Ambil Foto dari Kamera / Pilih Galeri'}
                    </span>
                    <span className="text-xs text-slate-500">
                      JPG, PNG, atau WebP · otomatis dikompres maksimal 500 KB
                    </span>
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isCompressing}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-6 py-3 text-sm font-semibold text-white hover:bg-[#047857] disabled:bg-emerald-400 transition-colors"
            >
              <Upload className="h-4 w-4" />
              {isSubmitting ? 'Mengirim ke Server...' : 'Kirim Laporan Foto'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
