export type RolePengguna = 'Admin' | 'Pendamping';
export type StatusAktif = 'Aktif' | 'Arsip';
export type StatusBuka = 'Terbuka' | 'Terkunci';
export type KategoriKesehatan = 'HAMIL' | 'AUD' | 'LANSIA' | 'DISABILITAS';
export type KategoriFoto = KategoriKesehatan | 'UMUM';
export type StatusLengkap = 'Lengkap' | 'Sebagian' | 'Belum Lengkap';
export type StatusVerifikasiFoto = 'Menunggu' | 'Diterima' | 'Ditolak';
export type JenisKegiatan =
  | 'Posyandu'
  | 'Pemeriksaan Faskes'
  | 'Kegiatan Positif'
  | 'Lainnya';
export type StatusMaster = 'Aktif' | 'Nonaktif';

export interface Tahap {
  ID: string;
  Dibuat: string;
  KodeTahap: string;
  NamaTahap: string;
  Tahun: number;
  NomorTahap: 1 | 2 | 3 | 4;
  Bulan1: string;
  Bulan2: string;
  Bulan3: string;
  PeriodeLabel: string;
  TanggalTtdDefault: string;
  StatusAktif: StatusAktif;
  StatusBuka: StatusBuka;
}

export interface RekonKesehatan {
  ID: string;
  Dibuat: string;
  KodeTahap: string;
  NOKK: string;
  NAMA_PENERIMA: string;
  NIK: string;
  PENYALURAN_OLEH: string;
  BANSOS: string;
  PROP_NAME: string;
  KAB_NAME: string;
  KEC_NAME: string;
  KEL_NAME: string;
  ALAMAT: string;
  RT: string;
  RW: string;
  status: string;
  kode_batch_penyaluran: string;
  AK: number;
  KOMPONEN: number;
  AUD: number;
  SD: number;
  SMP: number;
  SMA: number;
  DISABILITAS: number;
  LANSIA: number;
  HAMIL: number;
  HAM: number;
  NOMINAL: number;
  Desa: string;
  Pendamping: string;
  DIPERBARUI: string;
}

export interface AnggotaKesehatan {
  ID: string;
  Dibuat: string;
  KodeTahap: string;
  KpmID: string;
  NOKK: string;
  Desa: string;
  Pendamping: string;
  Kategori: KategoriKesehatan;
  NamaAnggota: string;
  NIK: string;
  StatusLengkap: StatusLengkap;
  Diperbarui: string;
  DiperbaruiOleh: string;
}

export interface FotoKegiatan {
  ID: string;
  Dibuat: string;
  KodeTahap: string;
  Tanggal: string;
  BulanVerifikasi: string;
  KpmID: string;
  Desa: string;
  NoKK: string;
  NamaPengurus: string;
  NamaAnggota: string;
  Kategori: KategoriFoto;
  JenisKegiatan: JenisKegiatan;
  Catatan: string;
  Foto: string;
  StatusVerifikasi: StatusVerifikasiFoto;
  DiverifikasiOleh: string;
  CatatanPetugas: string;
  TanggalVerifikasi: string;
}

export interface LogVerifikasi {
  ID: string;
  Dibuat: string;
  KodeTahap: string;
  Waktu: string;
  Desa: string;
  Pendamping: string;
  Faskes: string;
  Kategori: string;
  JumlahJiwa: number;
  FileDriveUrl: string;
  DibuatOleh: string;
}

export interface Pendamping {
  ID: string;
  Dibuat: string;
  NamaPendamping: string;
  Status: StatusMaster;
}

export interface PenggunaPublic {
  ID: string;
  Dibuat: string;
  Username: string;
  NamaLengkap: string;
  Role: RolePengguna;
  NamaPendamping: string;
  Status: StatusMaster;
}

export interface PublicPortalStatus {
  ready: boolean;
  activeTahap: {
    KodeTahap: string;
    NamaTahap: string;
    Bulan1: string;
    Bulan2: string;
    Bulan3: string;
    PeriodeLabel: string;
    StatusBuka: StatusBuka;
  } | null;
  desaList: string[];
}

export interface WorkspaceSpreadsheetOption {
  id: string;
  name: string;
  modifiedTime?: string;
}

export interface WorkspaceStatusResponse {
  spreadsheetId: string;
  spreadsheetName: string;
  spreadsheetUrl: string;
  hasAllSheets: boolean;
  missingSheets: string[];
  needsAdminSetup: boolean;
  tahapAktif: Tahap | null;
  driveFolders: {
    arsipFolderId?: string;
    fotoFolderId?: string;
  };
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => void | Promise<void>;
}

export const KATEGORI_LABEL: Record<KategoriKesehatan, string> = {
  HAMIL: 'Ibu Hamil',
  AUD: 'Balita / AUD',
  LANSIA: 'Lansia',
  DISABILITAS: 'Disabilitas',
};

export const KATEGORI_SHORT: Record<KategoriKesehatan, string> = {
  HAMIL: 'Bumil',
  AUD: 'AUD',
  LANSIA: 'Lansia',
  DISABILITAS: 'Disabilitas',
};

export const KATEGORI_COLOR: Record<
  KategoriKesehatan,
  { text: string; bg: string; bar: string; border: string }
> = {
  HAMIL: {
    text: 'text-pink-700',
    bg: 'bg-pink-50',
    bar: 'bg-pink-600',
    border: 'border-pink-200',
  },
  AUD: {
    text: 'text-sky-700',
    bg: 'bg-sky-50',
    bar: 'bg-sky-600',
    border: 'border-sky-200',
  },
  LANSIA: {
    text: 'text-amber-700',
    bg: 'bg-amber-50',
    bar: 'bg-amber-600',
    border: 'border-amber-200',
  },
  DISABILITAS: {
    text: 'text-purple-700',
    bg: 'bg-purple-50',
    bar: 'bg-purple-600',
    border: 'border-purple-200',
  },
};

export const DAFTAR_DESA_BAKI_DEFAULT = [
  'Bakipandeyan',
  'Bentakan',
  'Duwet',
  'Gedongan',
  'Gentan',
  'Jetis',
  'Kadilangu',
  'Kudu',
  'Mancasan',
  'Menuran',
  'Ngrombo',
  'Purbayan',
  'Siwal',
  'Waru',
];

export type ActiveMenu =
  | 'dashboard'
  | 'input'
  | 'cetak'
  | 'foto'
  | 'tahap'
  | 'pengguna';
