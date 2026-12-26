import React from 'react';
import { Camera, ArrowRight, ShieldCheck, Lock } from 'lucide-react';
import type { PublicPortalStatus } from '../types';

interface LandingPortalProps {
  portalStatus: PublicPortalStatus;
  onOpenStaffLogin: () => void;
  onOpenPublicLapor: () => void;
}

export const LandingPortal: React.FC<LandingPortalProps> = ({
  portalStatus,
  onOpenStaffLogin,
  onOpenPublicLapor,
}) => {
  const activeTahap = portalStatus.activeTahap;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      {/* Top Bar: Login Petugas positioned quietly in the far corner only */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <span className="text-lg font-bold tracking-tight text-[#172554] whitespace-nowrap shrink-0">
            PKH Kec. Baki
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#cara-lapor"
              className="hover:text-[#1e3a8a] transition-colors whitespace-nowrap shrink-0"
            >
              Cara Lapor
            </a>
            <a
              href="#keamanan"
              className="hover:text-[#1e3a8a] transition-colors whitespace-nowrap shrink-0"
            >
              Keamanan Data
            </a>
          </nav>

          <button
            type="button"
            onClick={onOpenStaffLogin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1e3a8a] hover:text-[#1e3a8a] transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5" />
            Login Petugas
          </button>
        </div>
      </header>

      {/* Main Hero Section: Dedicated solely to Lapor Foto Kegiatan KPM */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#1d4ed8]">
                Verifikasi Kesehatan PKH · Kecamatan Baki
              </p>
              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#172554] leading-[1.15] [text-wrap:balance]">
                Lapor foto kehadiran posyandu &amp; kesehatan KPM
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">
                Keluarga Penerima Manfaat (KPM) dapat langsung mengirimkan bukti foto kehadiran
                posyandu, pemeriksaan faskes, atau kegiatan positif tanpa perlu login. Foto
                dikompres otomatis maksimal 500 KB agar cepat terkirim dan hemat kuota.
              </p>

              {/* Active Stage metadata line (unboxed, clean separators) */}
              <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                {activeTahap ? (
                  <>
                    <span className="font-semibold text-[#172554]">
                      Tahap aktif: {activeTahap.NamaTahap}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>{activeTahap.PeriodeLabel}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={
                        activeTahap.StatusBuka === 'Terbuka'
                          ? 'text-[#059669] font-medium'
                          : 'text-amber-700 font-medium'
                      }
                    >
                      {activeTahap.StatusBuka === 'Terbuka'
                        ? 'Penerimaan foto terbuka'
                        : 'Tahap terkunci'}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-500">
                    Menunggu Admin mengaktifkan database tahap verifikasi.
                  </span>
                )}
              </div>

              {/* Single Dominant Prominent Action for KPM */}
              <div className="mt-8">
                <button
                  type="button"
                  onClick={onOpenPublicLapor}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-xl bg-[#059669] px-8 py-4 text-base font-bold text-white shadow-sm hover:bg-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] transition-colors whitespace-nowrap min-h-[56px]"
                >
                  <Camera className="h-5 w-5 shrink-0" />
                  Lapor Foto Kehadiran KPM
                  <ArrowRight className="h-5 w-5 shrink-0" />
                </button>
                <p className="mt-3 text-xs text-slate-500">
                  Tanpa login · Cukup siapkan No. KK (16 digit) dan pilih desa domisili Anda.
                </p>
              </div>
            </div>

            {/* Right panel: Simple 3-step visual guide for KPM */}
            <div
              id="cara-lapor"
              className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-7"
            >
              <div>
                <h2 className="text-lg font-semibold text-[#172554]">
                  3 Langkah Mudah Lapor Foto
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Dapat dikirim langsung dari kamera HP.
                </p>

                <ol className="mt-6 divide-y divide-slate-100">
                  <li className="py-4 first:pt-0 flex items-start gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-[#059669] tabular-nums">
                      1
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Pilih bulan, desa, dan isi No. KK
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Masukkan 16 digit No. KK Anda untuk verifikasi otomatis. Data warga lain
                        tidak pernah ditampilkan.
                      </p>
                    </div>
                  </li>
                  <li className="py-4 flex items-start gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-[#059669] tabular-nums">
                      2
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Ambil foto kegiatan
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Foto kehadiran posyandu, periksa faskes, atau kegiatan positif. Foto
                        otomatis dikompres maksimal 500 KB.
                      </p>
                    </div>
                  </li>
                  <li className="py-4 last:pb-0 flex items-start gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-[#059669] tabular-nums">
                      3
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Kirim &amp; simpan kode laporan
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Pendamping sosial PKH akan meninjau dan memverifikasi laporan Anda.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
                Mohon <strong>tidak mengunggah foto KTP atau KK</strong> di formulir kegiatan.
              </div>
            </div>
          </div>
        </section>

        {/* Bottom quiet overview */}
        <section
          id="keamanan"
          className="border-t border-slate-200 bg-white py-12"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <h3 className="text-sm font-semibold text-[#172554]">
                  01. Ramah Ponsel &amp; Hemat Kuota
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Formulir dirancang nyaman di layar HP. Setiap foto yang diunggah dikompres
                  otomatis di perangkat Anda hingga maksimal 500 KB sebelum dikirim.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#172554]">
                  02. Terarsip Rapi per Tahap
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Seluruh bukti kegiatan tersimpan rapi di folder Google Drive sesuai kode tahap
                  aktif dan tercatat pada database Google Sheets.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#059669]" />
                  <h3 className="text-sm font-semibold text-[#172554]">
                    03. Privasi Warga Terjaga
                  </h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Validasi No. KK dilakukan di server tanpa membocorkan nama, alamat, maupun NIK
                  penerima manfaat ke halaman publik.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#f8fafc] py-6">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Verifikasi Kesehatan PKH · Kecamatan Baki, Kabupaten Sukoharjo</span>
          <span>Kategori sasaran: Ibu Hamil · Balita/AUD · Lansia · Disabilitas</span>
        </div>
      </footer>
    </div>
  );
};
