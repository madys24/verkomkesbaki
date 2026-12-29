import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Upload,
  AlertCircle,
  RefreshCw,
  Image as ImageIcon,
  Search,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { compressImageFile } from '../lib/exportUtils';
import {
  KATEGORI_COLOR,
  KATEGORI_LABEL,
  type PublicPortalStatus,
  type KategoriFoto,
  type KategoriKesehatan,
  type JenisKegiatan,
} from '../types';

interface VerifiedMember {
  id: string;
  kategori: KategoriKesehatan;
  namaAnggota: string;
}

interface VerifiedKKData {
  kodeTahap: string;
  desa: string;
  namaPengurus: string;
  members: VerifiedMember[];
}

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

  // KK verification & synced AnggotaKesehatan list
  const [isCheckingKK, setIsCheckingKK] = useState(false);
  const [kkError, setKkError] = useState<string | null>(null);
  const [verifiedData, setVerifiedData] = useState<VerifiedKKData | null>(null);
  const [selectedAnggotaId, setSelectedAnggotaId] = useState<string>('');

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

  // Separate refs so Android/iOS can open EITHER Camera OR Photo Gallery
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const effectiveBulan = bulanVerifikasi || bulanOptions[0] || '';
  const effectiveDesa = desa || portalStatus.desaList[0] || '';

  const clearVerification = () => {
    setVerifiedData(null);
    setSelectedAnggotaId('');
    setKkError(null);
    setNamaAnggota('');
  };

  const handleCheckKK = async () => {
    const cleanKK = noKK.replace(/\D+/g, '');
    setKkError(null);
    setError(null);
    if (!effectiveDesa) {
      setKkError('Silakan pilih desa domisili terlebih dahulu.');
      return;
    }
    if (!/^\d{16}$/.test(cleanKK)) {
      setKkError('No. KK wajib tepat 16 digit angka.');
      return;
    }

    setIsCheckingKK(true);
    try {
      const res = await apiRequest<
        {
          ok: boolean;
        } & VerifiedKKData
      >('/api/public/cek-kk', {
        method: 'POST',
        body: JSON.stringify({
          desa: effectiveDesa,
          noKK: cleanKK,
        }),
      });
      setVerifiedData({
        kodeTahap: res.kodeTahap,
        desa: res.desa,
        namaPengurus: res.namaPengurus,
        members: res.members || [],
      });
      if (res.members && res.members.length > 0) {
        const first = res.members[0];
        setSelectedAnggotaId(first.id || 'MEMBER_0');
        setKategori(first.kategori);
        setNamaAnggota(first.namaAnggota || '');
      } else {
        setSelectedAnggotaId('UMUM');
        setKategori('UMUM');
        setNamaAnggota('');
      }
    } catch (err) {
      setVerifiedData(null);
      setSelectedAnggotaId('');
      setKkError(
        err instanceof Error ? err.message : 'Gagal memeriksa No. KK pada database.'
      );
    } finally {
      setIsCheckingKK(false);
    }
  };

  const handleSelectMember = (member: VerifiedMember | 'UMUM') => {
    if (member === 'UMUM') {
      setSelectedAnggotaId('UMUM');
      setKategori('UMUM');
      setNamaAnggota('');
      return;
    }
    setSelectedAnggotaId(member.id);
    setKategori(member.kategori);
    setNamaAnggota(member.namaAnggota || '');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so picking the same image again still triggers onChange
    e.target.value = '';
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
    if (!verifiedData) {
      setError('Silakan tekan tombol "Cek No. KK & Muat Anggota" terlebih dahulu.');
      return;
    }
    if (!fotoDataUrl) {
      setError('Silakan ambil foto dari kamera atau pilih dari galeri HP terlebih dahulu.');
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
          anggotaId:
            selectedAnggotaId && selectedAnggotaId !== 'UMUM'
              ? selectedAnggotaId
              : undefined,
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
    clearVerification();
    setCatatan('');
    setFotoDataUrl(null);
    setFotoFileName('');
    setFotoSizeBytes(0);
    setError(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const selectedMemberObj = verifiedData?.members.find((m) => m.id === selectedAnggotaId);
  const showManualNameInput =
    selectedAnggotaId === 'UMUM' ||
    !selectedMemberObj ||
    !selectedMemberObj.namaAnggota;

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
                Verifikasi No. KK Anda untuk menampilkan daftar anggota kesehatan sesuai database,
                lalu unggah foto dari kamera atau galeri HP.{' '}
                <strong>Jangan mengunggah foto KTP atau KK.</strong>
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}

            {/* Step 1: Bulan, Desa & Cek No. KK */}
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
                  onChange={(e) => {
                    setDesa(e.target.value);
                    clearVerification();
                  }}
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
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="lapor-kk"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={16}
                    value={noKK}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D+/g, '').slice(0, 16);
                      setNoKK(next);
                      clearVerification();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleCheckKK();
                      }
                    }}
                    placeholder="16 digit angka No. KK"
                    className="flex-1 min-h-[44px] rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono tabular-nums focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCheckKK()}
                    disabled={isCheckingKK || noKK.length !== 16}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:bg-slate-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isCheckingKK ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    {isCheckingKK ? 'Mengecek...' : 'Cek KK & Anggota'}
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Masukkan 16 digit No. KK lalu tekan <strong>Cek KK &amp; Anggota</strong>. Data
                  NIK tidak pernah ditampilkan.
                </p>
              </div>

              {kkError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {kkError}
                </div>
              )}

              {verifiedData && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[#059669]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Data KK Terverifikasi ({verifiedData.desa})
                  </div>
                  {verifiedData.namaPengurus && (
                    <p className="text-slate-700">
                      Pengurus: <strong className="uppercase">{verifiedData.namaPengurus}</strong>
                    </p>
                  )}
                  <p className="text-slate-600 tabular-nums">
                    Ditemukan <strong>{verifiedData.members.length}</strong> anggota sasaran
                    kesehatan pada tahap {verifiedData.kodeTahap}.
                  </p>
                </div>
              )}
            </div>

            {/* Step 2: Synced Member Selection + Activity Details */}
            {verifiedData && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="h-4 w-4 text-[#1e3a8a]" />
                    <label className="text-sm font-semibold text-slate-800">
                      Pilih Anggota yang Hadir
                    </label>
                  </div>

                  {verifiedData.members.length === 0 ? (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2.5">
                      Belum ada daftar anggota yang tersinkron di database untuk No. KK ini. Anda
                      tetap dapat melapor pada pilihan Umum di bawah.
                    </p>
                  ) : null}

                  <div className="space-y-2">
                    {verifiedData.members.map((member) => {
                      const active = selectedAnggotaId === member.id;
                      const c = KATEGORI_COLOR[member.kategori];
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => handleSelectMember(member)}
                          className={`w-full text-left flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 min-h-[48px] transition-colors ${
                            active
                              ? 'border-[#1e3a8a] bg-blue-50/60 ring-1 ring-blue-200'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className={`block text-[11px] font-bold uppercase ${c.text}`}>
                              {KATEGORI_LABEL[member.kategori]}
                            </span>
                            <span className="block text-sm font-semibold text-slate-900 truncate">
                              {member.namaAnggota || '(Nama belum dilengkapi pendamping)'}
                            </span>
                          </div>
                          <span
                            className={`h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                              active ? 'border-[#1e3a8a] bg-[#1e3a8a]' : 'border-slate-300'
                            }`}
                          >
                            {active && <span className="h-2 w-2 rounded-full bg-white" />}
                          </span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleSelectMember('UMUM')}
                      className={`w-full text-left flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 min-h-[48px] transition-colors ${
                        selectedAnggotaId === 'UMUM'
                          ? 'border-[#1e3a8a] bg-blue-50/60 ring-1 ring-blue-200'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-[11px] font-bold uppercase text-slate-500">
                          Umum / Kegiatan KPM
                        </span>
                        <span className="block text-sm font-medium text-slate-800">
                          Kegiatan positif atau lainnya
                        </span>
                      </div>
                      <span
                        className={`h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                          selectedAnggotaId === 'UMUM'
                            ? 'border-[#1e3a8a] bg-[#1e3a8a]'
                            : 'border-slate-300'
                        }`}
                      >
                        {selectedAnggotaId === 'UMUM' && (
                          <span className="h-2 w-2 rounded-full bg-white" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>

                {showManualNameInput && (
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
                )}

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
              </div>
            )}

            {/* Step 3: Photo Upload (Separate Camera & Gallery Inputs!) */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Foto Kegiatan
                </label>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih ambil langsung dari kamera atau ambil dari galeri HP (otomatis dikompres
                  maks. 500 KB).
                </p>
              </div>

              {/* Camera input (with capture) */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
                id="lapor-foto-camera"
              />
              {/* Gallery input (NO capture attribute so Android/iOS opens gallery!) */}
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
                id="lapor-foto-gallery"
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="truncate">
                      {fotoFileName}
                      {fotoSizeBytes > 0 && (
                        <span className="ml-1.5 font-semibold text-[#059669] tabular-nums">
                          ({Math.max(1, Math.round(fotoSizeBytes / 1024))} KB)
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="font-semibold text-[#1d4ed8] hover:underline"
                      >
                        Foto Ulang
                      </button>
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="font-semibold text-[#059669] hover:underline"
                      >
                        Pilih Galeri
                      </button>
                    </div>
                  </div>
                </div>
              ) : isCompressing ? (
                <div className="w-full flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
                  <RefreshCw className="h-6 w-6 animate-spin text-[#1e3a8a]" />
                  <span className="text-sm font-semibold text-slate-800">
                    Mengompres foto (maks. 500 KB)...
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[88px] flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/40 px-4 py-4 text-center hover:border-[#1d4ed8] hover:bg-blue-50 transition-colors"
                  >
                    <Camera className="h-6 w-6 text-[#1e3a8a]" />
                    <span className="text-sm font-semibold text-[#172554]">
                      Ambil dari Kamera
                    </span>
                    <span className="text-[11px] text-slate-500">Buka kamera langsung</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[88px] flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 px-4 py-4 text-center hover:border-[#059669] hover:bg-emerald-50 transition-colors"
                  >
                    <ImageIcon className="h-6 w-6 text-[#059669]" />
                    <span className="text-sm font-semibold text-[#172554]">
                      Pilih dari Galeri HP
                    </span>
                    <span className="text-[11px] text-slate-500">Foto yang sudah tersimpan</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isCompressing || !verifiedData}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-6 py-3 text-sm font-semibold text-white hover:bg-[#047857] disabled:bg-slate-300 transition-colors"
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
