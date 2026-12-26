import React, { useMemo } from 'react';
import { ArrowRight, Camera, FileSpreadsheet, Users } from 'lucide-react';
import {
  KATEGORI_COLOR,
  KATEGORI_LABEL,
  type AnggotaKesehatan,
  type FotoKegiatan,
  type KategoriKesehatan,
  type RekonKesehatan,
  type Tahap,
  type ActiveMenu,
} from '../types';

interface DashboardViewProps {
  selectedTahap: Tahap | null;
  rekonList: RekonKesehatan[];
  anggotaList: AnggotaKesehatan[];
  fotoList: FotoKegiatan[];
  onNavigate: (menu: ActiveMenu) => void;
}

const KATEGORI_ORDER: KategoriKesehatan[] = ['HAMIL', 'AUD', 'LANSIA', 'DISABILITAS'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  selectedTahap,
  rekonList,
  anggotaList,
  fotoList,
  onNavigate,
}) => {
  const stats = useMemo(() => {
    const totalKpm = rekonList.length;
    const totalJiwa = anggotaList.length;
    const lengkap = anggotaList.filter((a) => a.StatusLengkap === 'Lengkap').length;
    const sebagian = anggotaList.filter((a) => a.StatusLengkap === 'Sebagian').length;
    const belum = anggotaList.filter((a) => a.StatusLengkap === 'Belum Lengkap').length;
    const persenLengkap = totalJiwa > 0 ? Math.round((lengkap / totalJiwa) * 100) : 0;

    const fotoMenunggu = fotoList.filter((f) => f.StatusVerifikasi === 'Menunggu').length;
    const fotoDiterima = fotoList.filter((f) => f.StatusVerifikasi === 'Diterima').length;

    const perKategori = KATEGORI_ORDER.map((kat) => {
      const items = anggotaList.filter((a) => a.Kategori === kat);
      const ok = items.filter((a) => a.StatusLengkap === 'Lengkap').length;
      return {
        kat,
        total: items.length,
        lengkap: ok,
        pct: items.length > 0 ? Math.round((ok / items.length) * 100) : 0,
      };
    });

    const desaMap = new Map<
      string,
      { desa: string; kpm: number; jiwa: number; lengkap: number; menungguFoto: number }
    >();
    rekonList.forEach((r) => {
      const d = r.Desa || r.KEL_NAME || '(Tanpa Desa)';
      const cur = desaMap.get(d) || { desa: d, kpm: 0, jiwa: 0, lengkap: 0, menungguFoto: 0 };
      cur.kpm++;
      desaMap.set(d, cur);
    });
    anggotaList.forEach((a) => {
      const d = a.Desa || '(Tanpa Desa)';
      const cur = desaMap.get(d) || { desa: d, kpm: 0, jiwa: 0, lengkap: 0, menungguFoto: 0 };
      cur.jiwa++;
      if (a.StatusLengkap === 'Lengkap') cur.lengkap++;
      desaMap.set(d, cur);
    });
    fotoList.forEach((f) => {
      if (f.StatusVerifikasi !== 'Menunggu') return;
      const d = f.Desa || '(Tanpa Desa)';
      const cur = desaMap.get(d) || { desa: d, kpm: 0, jiwa: 0, lengkap: 0, menungguFoto: 0 };
      cur.menungguFoto++;
      desaMap.set(d, cur);
    });

    const pendMap = new Map<string, { nama: string; kpm: number; jiwa: number; lengkap: number }>();
    rekonList.forEach((r) => {
      const p = r.Pendamping || 'Belum Ada Pendamping';
      const cur = pendMap.get(p) || { nama: p, kpm: 0, jiwa: 0, lengkap: 0 };
      cur.kpm++;
      pendMap.set(p, cur);
    });
    anggotaList.forEach((a) => {
      const p = a.Pendamping || 'Belum Ada Pendamping';
      const cur = pendMap.get(p) || { nama: p, kpm: 0, jiwa: 0, lengkap: 0 };
      cur.jiwa++;
      if (a.StatusLengkap === 'Lengkap') cur.lengkap++;
      pendMap.set(p, cur);
    });

    return {
      totalKpm,
      totalJiwa,
      lengkap,
      sebagian,
      belum,
      persenLengkap,
      fotoMenunggu,
      fotoDiterima,
      perKategori,
      perDesa: Array.from(desaMap.values()).sort((a, b) => a.desa.localeCompare(b.desa, 'id')),
      perPendamping: Array.from(pendMap.values()).sort((a, b) =>
        a.nama === 'Belum Ada Pendamping'
          ? 1
          : b.nama === 'Belum Ada Pendamping'
            ? -1
            : a.nama.localeCompare(b.nama, 'id')
      ),
    };
  }, [rekonList, anggotaList, fotoList]);

  if (rekonList.length === 0 && anggotaList.length === 0) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <FileSpreadsheet className="mx-auto h-10 w-10 text-[#1e3a8a]" />
          <h2 className="mt-4 text-lg font-bold text-[#172554]">
            Belum Ada Data Sasaran pada {selectedTahap?.NamaTahap || 'Tahap Ini'}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 leading-relaxed">
            Impor data keluarga penerima manfaat dari Excel/CSV ke sheet{' '}
            <span className="font-mono text-xs">RekonKesehatan</span>, lalu jalankan{' '}
            <strong>Sinkronkan Anggota</strong> agar baris sasaran komponen kesehatan otomatis
            terbentuk.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('input')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
          >
            Buka Menu Input &amp; Impor Data
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Keluarga (KPM)</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {stats.totalKpm.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {selectedTahap?.KodeTahap || '-'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Jiwa Sasaran Kesehatan</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {stats.totalJiwa.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.belum} belum lengkap · {stats.sebagian} sebagian
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">NIK &amp; Nama Lengkap</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-[#059669] tabular-nums">
              {stats.persenLengkap}%
            </p>
            <span className="text-xs text-slate-500 tabular-nums">
              {stats.lengkap} / {stats.totalJiwa}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#059669] transition-all"
              style={{ width: `${stats.persenLengkap}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('foto')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-[#1d4ed8] transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Foto Menunggu Verifikasi</p>
            <Camera className="h-4 w-4 text-[#1d4ed8]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {stats.fotoMenunggu.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.fotoDiterima} diterima
          </p>
        </button>
      </div>

      {/* Category Progress */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#172554]">
              Progres per Kategori Kesehatan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Status Lengkap mensyaratkan NIK tepat 16 digit dan nama anggota minimal 2 karakter.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('input')}
            className="text-xs font-semibold text-[#1d4ed8] hover:underline whitespace-nowrap shrink-0"
          >
            Lengkapi Data →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {stats.perKategori.map(({ kat, total, lengkap, pct }) => {
            const c = KATEGORI_COLOR[kat];
            return (
              <div key={kat} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`text-sm font-semibold ${c.text}`}>
                    {KATEGORI_LABEL[kat]}
                  </span>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">{pct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${c.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {lengkap} dari {total} jiwa lengkap
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tables: Per Desa & Per Pendamping */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-[#172554]">Rekap per Desa</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Desa</th>
                  <th className="px-3 py-2.5 text-right">KPM</th>
                  <th className="px-3 py-2.5 text-right">Jiwa</th>
                  <th className="px-3 py-2.5 text-right">Lengkap</th>
                  <th className="px-3 py-2.5 text-right">Progres</th>
                  <th className="px-4 py-2.5 text-right">Foto Tunggu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.perDesa.map((d) => {
                  const pct = d.jiwa > 0 ? Math.round((d.lengkap / d.jiwa) * 100) : 0;
                  return (
                    <tr key={d.desa} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{d.desa}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{d.kpm}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{d.jiwa}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[#059669] font-medium">
                        {d.lengkap}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{pct}%</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                        {d.menungguFoto > 0 ? (
                          <span className="font-semibold text-amber-700">{d.menungguFoto}</span>
                        ) : (
                          '0'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#172554]">Rekap per Pendamping</h2>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Pendamping</th>
                  <th className="px-3 py-2.5 text-right">KPM</th>
                  <th className="px-3 py-2.5 text-right">Lengkap</th>
                  <th className="px-4 py-2.5 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.perPendamping.map((p) => {
                  const pct = p.jiwa > 0 ? Math.round((p.lengkap / p.jiwa) * 100) : 0;
                  return (
                    <tr key={p.nama} className="hover:bg-slate-50/70">
                      <td
                        className={`px-4 py-2.5 font-medium ${
                          p.nama === 'Belum Ada Pendamping'
                            ? 'text-slate-500 italic'
                            : 'text-slate-900'
                        }`}
                      >
                        {p.nama}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{p.kpm}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                        {p.lengkap}/{p.jiwa}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#172554]">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
