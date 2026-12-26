import type { AnggotaKesehatan, KategoriKesehatan, Tahap } from '../types';
import { KATEGORI_SHORT } from '../types';

function escapeHtml(val: string): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvSafeCell(val: string | number): string {
  const str = String(val ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  // Neutralize formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvUtf8(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const lines = [
    headers.map(csvSafeCell).join(','),
    ...rows.map((r) => r.map(csvSafeCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function downloadExcelXls(
  filename: string,
  sheetTitle: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const headerCells = headers
    .map(
      (h) =>
        `<th style="background:#1e3a8a;color:#ffffff;font-weight:bold;border:1px solid #94a3b8;padding:6px 8px;text-align:left;">${escapeHtml(
          h
        )}</th>`
    )
    .join('');

  const bodyRows = rows
    .map((r) => {
      const cells = r
        .map(
          (val) =>
            `<td style="border:1px solid #cbd5e1;padding:5px 8px;mso-number-format:'\\@';">${escapeHtml(
              String(val ?? '')
            )}</td>`
        )
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<meta name="ProgId" content="Excel.Sheet" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(
    sheetTitle.slice(0, 31)
  )}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body>
<table>
<thead><tr>${headerCells}</tr></thead>
<tbody>${bodyRows}</tbody>
</table>
</body>
</html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const MAX_PHOTO_BYTES = 500 * 1024; // 500 KB

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

/**
 * Iteratively compress & downscale image client-side until strictly <= 500 KB
 * before uploading to Google Drive (Foto_Kegiatan_KPM).
 */
export async function compressImageFile(
  file: File,
  maxBytes = MAX_PHOTO_BYTES
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih harus berupa gambar (JPG, PNG, atau WebP).');
  }
  const sourceDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File foto tidak valid atau rusak.'));
    el.src = sourceDataUrl;
  });

  const dimensionSteps = [1280, 1024, 860, 720, 600, 480];
  const qualitySteps = [0.82, 0.72, 0.62, 0.52, 0.42, 0.32];

  let bestUrl = '';
  let bestBytes = Number.MAX_SAFE_INTEGER;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal menyiapkan kompresi foto.');
  }

  for (const maxSide of dimensionSteps) {
    const longest = Math.max(img.width, img.height);
    const scale = longest > maxSide ? maxSide / longest : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const q of qualitySteps) {
      const candidate = canvas.toDataURL('image/jpeg', q);
      const bytes = estimateDataUrlBytes(candidate);
      if (bytes < bestBytes) {
        bestUrl = candidate;
        bestBytes = bytes;
      }
      if (bytes <= maxBytes) {
        return { dataUrl: candidate, sizeBytes: bytes };
      }
    }
  }

  if (bestBytes > maxBytes) {
    throw new Error(
      'Foto terlalu besar untuk dikompres di bawah 500 KB. Silakan ambil foto ulang dengan resolusi lebih rendah.'
    );
  }
  return { dataUrl: bestUrl, sizeBytes: bestBytes };
}

/**
 * Parse tab-separated Excel paste OR CSV text into RekonKesehatan rows
 */
export function parsePastedRekonText(raw: string): Array<Record<string, string | number>> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('Tempel minimal 1 baris header dan 1 baris data dari Excel/CSV.');
  }

  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const splitRow = (line: string) => {
    if (delimiter === '\t') return line.split('\t').map((c) => c.trim());
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toUpperCase().replace(/\s+/g, '_'));
  const results: Array<Record<string, string | number>> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitRow(lines[i]);
    const rec: Record<string, string | number> = {};
    headers.forEach((h, idx) => {
      if (h) rec[h] = cols[idx] ?? '';
    });

    const nokk = String(rec.NOKK || rec.NO_KK || '').replace(/\D+/g, '');
    const nama = String(rec.NAMA_PENERIMA || rec.NAMA_PENGURUS || rec.NAMA || '').trim();
    if (!nokk || !nama) continue;

    results.push({
      NOKK: nokk,
      NAMA_PENERIMA: nama,
      NIK: String(rec.NIK || '').replace(/\D+/g, ''),
      PENYALURAN_OLEH: String(rec.PENYALURAN_OLEH || ''),
      BANSOS: String(rec.BANSOS || 'PKH'),
      PROP_NAME: String(rec.PROP_NAME || 'JAWA TENGAH'),
      KAB_NAME: String(rec.KAB_NAME || 'SUKOHARJO'),
      KEC_NAME: String(rec.KEC_NAME || 'BAKI'),
      KEL_NAME: String(rec.KEL_NAME || rec.DESA || ''),
      ALAMAT: String(rec.ALAMAT || ''),
      RT: String(rec.RT || ''),
      RW: String(rec.RW || ''),
      status: String(rec.STATUS || 'AKTIF'),
      kode_batch_penyaluran: String(rec.KODE_BATCH_PENYALURAN || ''),
      AK: Number(rec.AK || 0) || 0,
      KOMPONEN: Number(rec.KOMPONEN || 0) || 0,
      AUD: Number(rec.AUD || 0) || 0,
      SD: Number(rec.SD || 0) || 0,
      SMP: Number(rec.SMP || 0) || 0,
      SMA: Number(rec.SMA || 0) || 0,
      DISABILITAS: Number(rec.DISABILITAS || 0) || 0,
      LANSIA: Number(rec.LANSIA || 0) || 0,
      HAMIL: Number(rec.HAMIL || rec.HAM || 0) || 0,
      HAM: Number(rec.HAM || rec.HAMIL || 0) || 0,
      NOMINAL: Number(String(rec.NOMINAL || '0').replace(/\D+/g, '')) || 0,
      Desa: String(rec.DESA || rec.KEL_NAME || ''),
      Pendamping: String(rec.PENDAMPING || ''),
    });
  }

  if (results.length === 0) {
    throw new Error('Tidak ditemukan baris valid dengan kolom NOKK dan NAMA_PENERIMA.');
  }
  return results;
}

/**
 * Generate standalone printable A4 Landscape HTML document for Google Drive archiving
 */
export function buildArchiveHtmlDocument(params: {
  tahap: Tahap;
  desa: string;
  faskes: string;
  petugasKesehatan: string;
  pendampingLabel: string;
  kategoriLabel: string;
  tanggalTtd: string;
  rows: AnggotaKesehatan[];
  kpmMap: Map<string, { nama: string; alamat: string; rt: string; rw: string }>;
  extraBlankRows: number;
  showDottedLines: boolean;
}): string {
  const {
    tahap,
    desa,
    faskes,
    petugasKesehatan,
    pendampingLabel,
    kategoriLabel,
    tanggalTtd,
    rows,
    kpmMap,
    extraBlankRows,
    showDottedLines,
  } = params;

  const blankCell = showDottedLines ? '..........................' : '&nbsp;';
  const dataRowsHtml = rows
    .map((r, i) => {
      const kpm = kpmMap.get(r.KpmID);
      const alamat = kpm
        ? [kpm.alamat, kpm.rt ? `RT ${kpm.rt}` : '', kpm.rw ? `RW ${kpm.rw}` : '']
            .filter(Boolean)
            .join(' ')
        : '';
      return `<tr>
        <td style="text-align:center;">${i + 1}</td>
        <td style="font-family:monospace;">${escapeHtml(r.NOKK)}</td>
        <td>${escapeHtml(kpm?.nama || '-')}</td>
        <td style="font-family:monospace;">${escapeHtml(r.NIK || (showDottedLines ? '................' : ''))}</td>
        <td>${escapeHtml(r.NamaAnggota || (showDottedLines ? '........................' : ''))}</td>
        <td style="text-align:center;">${escapeHtml(KATEGORI_SHORT[r.Kategori as KategoriKesehatan] || r.Kategori)}</td>
        <td>${escapeHtml(alamat || r.Desa)}</td>
        <td></td><td></td><td></td><td></td>
      </tr>`;
    })
    .join('');

  const extraRowsHtml = Array.from({ length: extraBlankRows })
    .map(
      (_, idx) => `<tr>
        <td style="text-align:center;">${rows.length + idx + 1}</td>
        <td>${blankCell}</td>
        <td>${blankCell}</td>
        <td>${blankCell}</td>
        <td>${blankCell}</td>
        <td></td>
        <td>${blankCell}</td>
        <td></td><td></td><td></td><td></td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Formulir Verifikasi Kesehatan PKH - ${escapeHtml(tahap.KodeTahap)} - ${escapeHtml(desa)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm 12mm; }
  body { font-family: Arial, sans-serif; color: #000; font-size: 10px; }
  h1 { font-size: 13px; margin: 0 0 2px; text-align: center; text-transform: uppercase; }
  h2 { font-size: 11px; margin: 0 0 8px; text-align: center; font-weight: normal; }
  .meta { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #000; padding: 4px 5px; vertical-align: middle; }
  th { background: #e2e8f0; text-align: center; }
  .sign { display: flex; justify-content: space-between; margin-top: 24px; font-size: 10px; text-align: center; }
</style>
</head>
<body>
  <h1>Formulir Verifikasi Komitmen Kesehatan PKH Kecamatan Baki</h1>
  <h2>Periode ${escapeHtml(tahap.PeriodeLabel)} (${escapeHtml(tahap.NamaTahap)})</h2>
  <div class="meta">
    <div><strong>Desa:</strong> ${escapeHtml(desa)} &nbsp;|&nbsp; <strong>Faskes:</strong> ${escapeHtml(faskes)}</div>
    <div><strong>Kategori:</strong> ${escapeHtml(kategoriLabel)} &nbsp;|&nbsp; <strong>Pendamping:</strong> ${escapeHtml(pendampingLabel)}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th rowspan="2" style="width:28px;">No</th>
        <th rowspan="2" style="width:110px;">No. KK</th>
        <th rowspan="2">Nama Pengurus</th>
        <th rowspan="2" style="width:115px;">NIK Anggota</th>
        <th rowspan="2">Nama Anggota Sasaran</th>
        <th rowspan="2" style="width:70px;">Kategori</th>
        <th rowspan="2">Alamat / RT-RW</th>
        <th colspan="3">Kehadiran (${escapeHtml(tahap.KodeTahap)})</th>
        <th rowspan="2" style="width:110px;">Ket. / Catatan</th>
      </tr>
      <tr>
        <th style="width:52px;">${escapeHtml(tahap.Bulan1)}</th>
        <th style="width:52px;">${escapeHtml(tahap.Bulan2)}</th>
        <th style="width:52px;">${escapeHtml(tahap.Bulan3)}</th>
      </tr>
    </thead>
    <tbody>
      ${dataRowsHtml}
      ${extraRowsHtml}
    </tbody>
  </table>
  <div class="sign">
    <div style="width:260px;">
      <div>Mengetahui,</div>
      <div>Pendamping Sosial PKH</div>
      <div style="height:56px;"></div>
      <div style="font-weight:bold;text-decoration:underline;">${escapeHtml(pendampingLabel)}</div>
    </div>
    <div style="width:260px;">
      <div>${escapeHtml(tanggalTtd)}</div>
      <div>Petugas Kesehatan / ${escapeHtml(faskes)}</div>
      <div style="height:56px;"></div>
      <div style="font-weight:bold;text-decoration:underline;">${escapeHtml(petugasKesehatan || '....................................')}</div>
    </div>
  </div>
</body>
</html>`;
}
