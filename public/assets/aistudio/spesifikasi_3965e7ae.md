# Ringkasan Kebutuhan — Verifikasi Kesehatan PKH (Kec. Baki) — Lintas Tahap

## Tujuan
Membantu pendamping sosial PKH Kecamatan Baki melengkapi data NIK dan nama anggota sasaran komponen kesehatan (Bumil, AUD/Balita, Lansia, Disabilitas) dengan database anggota terpisah yang dapat digunakan **lintas tahap secara berkelanjutan** (Tahap aktif dapat diatur), mencetak formulir verifikasi komitmen A4 landscape otomatis sesuai periode tahap, mengarsipkan ke Google Drive, serta menerima laporan foto kehadiran posyandu/kegiatan positif langsung dari KPM tanpa login.

## Pengguna & Peran
- **Admin:** Akses penuh semua desa, pendamping, dan tahap; mengatur **Tahap Aktif** & buat tahap baru; mengelola akun pengguna dan daftar pendamping; menyinkronkan/mengimpor baris anggota dari `RekonKesehatan` (termasuk opsi salin NIK/nama anggota dari tahap sebelumnya); memverifikasi foto kegiatan publik; mencetak & mengarsipkan formulir ke Google Drive.
- **Pendamping:** Mengelola dan mengklaim data KPM/anggota pada tahap aktif (bisa juga melihat riwayat tahap lama dalam mode baca); melengkapi NIK & nama anggota; cetak formulir A4 landscape & unduh Excel/CSV; mengarsipkan formulir ke Google Drive; meninjau & memverifikasi foto kegiatan KPM.
- **Publik (KPM tanpa login):** Hanya dapat membuka halaman **Lapor Foto Kegiatan** untuk mengirim foto kehadiran posyandu/kegiatan positif pada **tahap yang sedang aktif**, menggunakan validasi No. KK + Desa di server (tidak dapat melihat daftar data KPM lain maupun NIK warga).

## Menu
- **Halaman Awal (sebelum login):** Pilihan masuk (**Login Petugas**) atau tombol langsung (**Lapor Foto Kehadiran KPM** — akses publik). Menampilkan info **Tahap Aktif** secara otomatis.
- **M1. Dashboard Rekap** *(Admin, Pendamping)* — Ringkasan progres kelengkapan NIK/Nama per desa, per kategori (Bumil, AUD, Lansia, Disabilitas), per pendamping, dan jumlah foto kegiatan menunggu verifikasi sesuai tahap yang dipilih.
- **M2. Input & Pilih KPM/Anggota** *(Admin, Pendamping)* — Pemilih **Tahap** (bawaan: Tahap Aktif; tahap arsip otomatis baca-saja bila dikunci), filter pendamping, desa, cakupan (semua/dampingan saya/belum ada pendamping/dicentang), kategori, status kelengkapan, pencarian; klaim/lepas pendamping massal; isi NIK (16 digit) & nama anggota langsung per baris `AnggotaKesehatan`; tombol salin nama pengurus; tombol **Sinkronkan Anggota** dari `RekonKesehatan`.
- **M3. Pratinjau & Cetak Formulir** *(Admin, Pendamping)* — Formulir resmi A4 Landscape dengan judul periode, nama 3 bulan verifikasi, dan tanggal TTD **dinamis mengikuti Tahap terpilih**; pengaturan faskes (`{DESA}` otomatis), petugas kesehatan, baris kosong tambahan, opsi garis titik-titik / hanya terisi; tombol **Cetak (Ctrl+P)**, **Download Excel**, dan **Arsip ke Google Drive** (tercatat di `LogVerifikasi`).
- **M4. Verifikasi Foto KPM** *(Admin, Pendamping)* — Galeri & tabel kiriman foto publik dari KPM; filter tahap/desa/bulan/status; lihat foto ukuran penuh; setujui (`Diterima`) atau tolak (`Ditolak`) dengan catatan petugas.
- **M5. Pengaturan Tahap** *(Admin)* — Daftar semua tahap; tambah tahap baru (mis. `T1-2027` dengan periode `Jan–Mar 2027`); pilih **Tahap Aktif** (hanya 1 aktif pada satu waktu); kunci/buka edit tahap; opsi **Salin NIK & Nama Anggota dari Tahap Sebelumnya** saat sinkronisasi.
- **M6. Kelola Pengguna & Pendamping** *(Admin)* — Tambah/ubah/nonaktifkan akun login Admin & Pendamping, atur reset password, dan kelola daftar nama Pendamping.
- **M7. Lapor Foto Kegiatan (Publik / KPM)** *(Publik tanpa login, juga bisa lewat tautan `?page=lapor`)* — Formulir ramah HP: otomatis memakai **Tahap Aktif** beserta 3 pilihan bulan tahap tersebut; pilih Desa, isi No. KK (divalidasi di server tanpa membocorkan data warga), pilih kategori komponen, jenis kegiatan (Posyandu / Periksa Faskes / Kegiatan Positif / Lainnya), nama anggota (opsional), catatan singkat, dan unggah/ambil foto langsung dari kamera HP.

## Data (Sheet di Google Spreadsheet)
- **`Tahap`** (pengaturan lintas tahap):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis)
  - `KodeTahap` (Teks, Wajib, Unik — mis. `T4-2026`), `NamaTahap` (Teks, Wajib — mis. `Tahap 4 2026`), `Tahun` (Angka, Wajib), `NomorTahap` (Pilihan: `1`/`2`/`3`/`4`, Wajib)
  - `Bulan1` (Teks, Wajib — mis. `Okt`), `Bulan2` (Teks, Wajib — mis. `Nov`), `Bulan3` (Teks, Wajib — mis. `Des`)
  - `PeriodeLabel` (Teks — mis. `OKTOBER – DESEMBER 2026`), `TanggalTtdDefault` (Teks — mis. `Baki, Desember 2026`)
  - `StatusAktif` (Pilihan: `Aktif`/`Arsip`, Wajib), `StatusBuka` (Pilihan: `Terbuka`/`Terkunci`, Wajib)
- **`RekonKesehatan`** (master keluarga/pengurus, kompatibel kolom Excel asli):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis), `KodeTahap` (Teks — otomatis terisi tahap aktif bila kosong)
  - `NOKK` (Teks, Wajib), `NAMA_PENERIMA` (Teks, Wajib), `NIK` (Teks), `PENYALURAN_OLEH` (Teks), `BANSOS` (Teks), `PROP_NAME` (Teks), `KAB_NAME` (Teks), `KEC_NAME` (Teks), `KEL_NAME` (Teks), `ALAMAT` (Teks), `RT` (Teks), `RW` (Teks), `status` (Teks), `kode_batch_penyaluran` (Teks), `AK` (Angka), `KOMPONEN` (Angka), `AUD` (Angka), `SD` (Angka), `SMP` (Angka), `SMA` (Angka), `DISABILITAS` (Angka), `LANSIA` (Angka), `HAMIL` (Angka), `HAM` (Angka), `NOMINAL` (Uang), `Desa` (Teks), `Pendamping` (Teks), `DIPERBARUI` (Tanggal, Otomatis)
- **`AnggotaKesehatan`** (relasi terpisah — 1 baris = 1 jiwa sasaran komponen kesehatan):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis), `KodeTahap` (Relasi → `Tahap`, Wajib)
  - `KpmID` (Relasi → `RekonKesehatan`, Wajib), `NOKK` (Teks), `Desa` (Teks), `Pendamping` (Teks)
  - `Kategori` (Pilihan: `HAMIL`/`AUD`/`LANSIA`/`DISABILITAS`, Wajib)
  - `NamaAnggota` (Teks), `NIK` (Teks, 16 digit saat lengkap)
  - `StatusLengkap` (Pilihan: `Lengkap`/`Sebagian`/`Belum Lengkap`, Otomatis)
  - `Diperbarui` (Tanggal, Otomatis), `DiperbaruiOleh` (Teks, Otomatis)
- **`FotoKegiatan`** (kiriman foto publik oleh KPM):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis), `KodeTahap` (Relasi → `Tahap`, Otomatis tahap aktif)
  - `Tanggal` (Tanggal, Wajib), `BulanVerifikasi` (Teks — mengikuti `Bulan1`/`Bulan2`/`Bulan3` tahap aktif, Wajib)
  - `KpmID` (Relasi → `RekonKesehatan`), `Desa` (Teks, Wajib), `NoKK` (Teks, Wajib), `NamaPengurus` (Teks)
  - `NamaAnggota` (Teks), `Kategori` (Pilihan: `HAMIL`/`AUD`/`LANSIA`/`DISABILITAS`/`UMUM`)
  - `JenisKegiatan` (Pilihan: `Posyandu`/`Pemeriksaan Faskes`/`Kegiatan Positif`/`Lainnya`, Wajib)
  - `Catatan` (TeksPanjang), `Foto` (Gambar — simpan ke Google Drive, bukan untuk KTP/dokumen pribadi)
  - `StatusVerifikasi` (Pilihan: `Menunggu`/`Diterima`/`Ditolak`, Otomatis awal `Menunggu`)
  - `DiverifikasiOleh` (Teks), `CatatanPetugas` (TeksPanjang), `TanggalVerifikasi` (Tanggal)
- **`LogVerifikasi`** (riwayat arsip formulir ke Google Drive):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis), `KodeTahap` (Relasi → `Tahap`), `Waktu` (Tanggal, Otomatis), `Desa` (Teks), `Pendamping` (Teks), `Faskes` (Teks), `Kategori` (Teks), `JumlahJiwa` (Angka), `FileDriveUrl` (Teks), `DibuatOleh` (Teks)
- **`Pendamping`** (master daftar nama pendamping):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis), `NamaPendamping` (Teks, Wajib, Unik), `Status` (Pilihan: `Aktif`/`Nonaktif`)
- **`Pengguna`** (akun login sistem):
  - `ID` (Teks, Otomatis), `Dibuat` (Tanggal, Otomatis), `Username` (Teks, Wajib, Unik), `Password` (Teks, hash SHA-256 + salt), `NamaLengkap` (Teks, Wajib), `Role` (Pilihan: `Admin`/`Pendamping`), `NamaPendamping` (Teks), `Status` (Pilihan: `Aktif`/`Nonaktif`)

## Hak Data (Lihat / Tambah / Ubah / Hapus)
- `Tahap`: lihat Admin, Pendamping (label tahap aktif terlihat publik); tambah Admin; ubah Admin (set aktif / kunci / buka); hapus ✗ (arsipkan saja)
- `RekonKesehatan`: lihat Admin, Pendamping; tambah Admin (atau paste manual di Sheet); ubah Pendamping (hanya klaim kolom `Pendamping` pada tahap terbuka), Admin (semua); hapus Admin
- `AnggotaKesehatan`: lihat Admin, Pendamping; tambah Admin/Pendamping & sinkronisasi otomatis; ubah Admin, Pendamping (bila tahap `Terbuka`); hapus Admin (ditolak bila ada foto terverifikasi terkait)
- `FotoKegiatan`: lihat Admin, Pendamping; tambah **Publik (tanpa login)** hanya ke tahap `Aktif` & `Terbuka`; ubah Admin, Pendamping (hanya status & catatan verifikasi); hapus Admin
- `LogVerifikasi`: lihat Admin, Pendamping; tambah otomatis saat arsip; ubah ✗; hapus ✗
- `Pendamping`: lihat Admin, Pendamping; tambah Admin; ubah Admin; hapus ✗ (nonaktifkan)
- `Pengguna`: lihat Admin; tambah Admin; ubah Admin; hapus ✗ (nonaktifkan)

## Aturan Akses
- Semua data KPM, NIK, No. KK, dan anggota **wajib login** (`cekSesi_`) — tidak pernah dikirim ke halaman publik.
- Formulir publik `FotoKegiatan` hanya menerima input ke **Tahap Aktif** dan memvalidasi kecocokan **No. KK + Desa** di server (tidak membocorkan data warga lain maupun NIK).
- Tahap yang statusnya **`Terkunci`** tidak bisa diubah datanya oleh Pendamping maupun menerima unggahan foto baru (riwayat tetap aman untuk dilihat & dicetak).
- Password disimpan dalam bentuk hash aman (SHA-256 + salt); akun awal hanya 1 Admin dengan username & password acak yang hanya muncul di Log eksekusi & Script Properties.

## Aturan Khusus
- **Sinkronisasi `RekonKesehatan` → `AnggotaKesehatan` per Tahap:** Membuat baris di `AnggotaKesehatan` sesuai jumlah `HAMIL`, `AUD`, `LANSIA`, dan `DISABILITAS`. Bila kolom `MEMBERS_JSON` lama ada, otomatis dimigrasikan. Bila tersedia data pada tahap sebelumnya, sistem dapat **menyalin otomatis NIK & nama anggota yang cocok berdasarkan `NOKK` + `Kategori`** agar pendamping tidak perlu mengetik ulang setiap pergantian tahap!
- **Validasi NIK:** Hanya angka; status otomatis menjadi `Lengkap` hanya bila NIK tepat 16 digit dan `NamaAnggota` minimal 2 karakter.
- **Format Cetak A4 Landscape:** Header periode, 3 kolom bulan (`Bulan1`/`Bulan2`/`Bulan3`), dan tanggal TTD otomatis mengikuti tahap yang dipilih.
- **Folder Google Drive:** `Arsip_Formulir_Kesehatan_PKH` dengan subfolder otomatis per `KodeTahap` (arsip formulir) dan `Foto_Kegiatan_KPM/<KodeTahap>` (foto publik KPM terkompresi).
- **Unduh Excel:** File Excel-compatible (`.xls`/`.csv` UTF-8) langsung dari browser tanpa library CDN eksternal.

## Tampilan
- Bersih, profesional, bernuansa biru tua Kemensos (`#1e3a8a`, `#1d4ed8`, `#172554`) dengan aksen hijau (`#059669`) untuk aksi simpan/sukses dan kode warna per kategori kesehatan (Bumil pink, Balita/AUD biru langit, Lansia amber, Disabilitas ungu).
- **Dioptimalkan untuk dua-duanya:** laptop/komputer (input massal & cetak A4 landscape) dan HP (formulir foto publik KPM & cek cepat oleh pendamping).

## Asumsi yang Saya Ambil
- Folder proyek menggunakan [verkes-baki](file:///Users/mac/Library/CloudStorage/GoogleDrive-androsendy@gmail.com/Drive%20Saya/ANTIGRAVITY/backupdatabase/verkes-baki).
- Nama aplikasi digeneralkan menjadi **Verifikasi Kesehatan PKH - Kec. Baki** (tanpa angka `T4 2026` statis) karena sekarang dinamis mengikuti tahap aktif.
- Tahap awal saat setup otomatis disiapkan: **`T4-2026` (Tahap 4 2026 — Okt–Des 2026, Aktif & Terbuka)**, dan Admin bisa langsung menambah tahap berikutnya kapan saja.
- Daftar awal 6 nama pendamping disiapkan di sheet `Pendamping`.
- Zona waktu: `Asia/Jakarta` (WIB).
- Dibuatkan **1 Google Spreadsheet baru** otomatis; baris di `RekonKesehatan` yang kolom `KodeTahap`-nya dibiarkan kosong saat paste Excel otomatis dianggap masuk ke tahap aktif saat sinkronisasi.
