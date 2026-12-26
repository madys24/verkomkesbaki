import React, { useState } from 'react';
import { UserPlus, KeyRound, Plus } from 'lucide-react';
import type {
  ConfirmDialogState,
  Pendamping,
  PenggunaPublic,
  RolePengguna,
} from '../types';
import { apiRequest } from '../lib/api';

interface PenggunaPendampingViewProps {
  penggunaList: PenggunaPublic[];
  pendampingList: Pendamping[];
  workspaceToken: string;
  sessionToken: string;
  onRefresh: () => Promise<void>;
  onRequestConfirm: (state: Omit<ConfirmDialogState, 'open'>) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PenggunaPendampingView: React.FC<PenggunaPendampingViewProps> = ({
  penggunaList,
  pendampingList,
  workspaceToken,
  sessionToken,
  onRefresh,
  onRequestConfirm,
  onShowToast,
}) => {
  // New User Form
  const [username, setUsername] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RolePengguna>('Pendamping');
  const [namaPendamping, setNamaPendamping] = useState('');

  // Password reset inline modal
  const [resetTarget, setResetTarget] = useState<PenggunaPublic | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // New Pendamping Form
  const [newPendampingName, setNewPendampingName] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    onRequestConfirm({
      title: `Buat akun ${role} baru "${username}"?`,
      description: `Akun login untuk ${namaLengkap} akan disimpan ke tab Pengguna dengan password ter-hash SHA-256 + salt acak.`,
      confirmLabel: 'Tambah Pengguna',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/pengguna', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({
              Username: username,
              NamaLengkap: namaLengkap,
              Password: password,
              Role: role,
              NamaPendamping: namaPendamping,
            }),
          });
          setUsername('');
          setNamaLengkap('');
          setPassword('');
          setNamaPendamping('');
          await onRefresh();
          onShowToast('Akun pengguna berhasil ditambahkan.', 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menambah pengguna.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleToggleUserStatus = (u: PenggunaPublic) => {
    const nextStatus = u.Status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    onRequestConfirm({
      title: `${nextStatus === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan'} akun "${u.Username}"?`,
      description:
        nextStatus === 'Nonaktif'
          ? 'Akun ini tidak akan dapat login ke sistem hingga diaktifkan kembali.'
          : 'Akun ini akan kembali dapat login ke sistem.',
      confirmLabel: nextStatus === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan',
      variant: nextStatus === 'Nonaktif' ? 'danger' : 'primary',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest(`/api/pengguna/${encodeURIComponent(u.ID)}`, {
            method: 'PUT',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({ Status: nextStatus }),
          });
          await onRefresh();
          onShowToast(`Akun ${u.Username} diubah menjadi ${nextStatus}.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui status akun.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setIsBusy(true);
    try {
      await apiRequest(`/api/pengguna/${encodeURIComponent(resetTarget.ID)}`, {
        method: 'PUT',
        workspaceToken,
        sessionToken,
        body: JSON.stringify({ newPassword }),
      });
      setResetTarget(null);
      setNewPassword('');
      onShowToast(`Password akun ${resetTarget.Username} berhasil direset.`, 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mereset password.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddPendamping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPendampingName.trim()) return;
    onRequestConfirm({
      title: `Tambahkan pendamping "${newPendampingName.trim()}"?`,
      description: 'Nama ini akan masuk ke daftar master Pendamping pada Google Sheets.',
      confirmLabel: 'Tambah Pendamping',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest('/api/pendamping', {
            method: 'POST',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({ NamaPendamping: newPendampingName.trim() }),
          });
          setNewPendampingName('');
          await onRefresh();
          onShowToast('Nama pendamping berhasil ditambahkan.', 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal menambah pendamping.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  const handleTogglePendamping = (p: Pendamping) => {
    const nextStatus = p.Status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    onRequestConfirm({
      title: `${nextStatus === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan'} "${p.NamaPendamping}"?`,
      description: 'Data historis klaim pendamping sebelumnya tetap aman di Google Sheets.',
      confirmLabel: nextStatus === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan',
      onConfirm: async () => {
        setIsBusy(true);
        try {
          await apiRequest(`/api/pendamping/${encodeURIComponent(p.ID)}`, {
            method: 'PUT',
            workspaceToken,
            sessionToken,
            body: JSON.stringify({ Status: nextStatus }),
          });
          await onRefresh();
          onShowToast(`Status pendamping diubah menjadi ${nextStatus}.`, 'success');
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Gagal mengubah status.', 'error');
        } finally {
          setIsBusy(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Pengguna Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-[#172554]">Daftar Akun Pengguna</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Password disimpan dalam bentuk hash SHA-256 + salt. Akun hanya dinonaktifkan, tidak dihapus.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold text-slate-600">
                <th className="px-4 py-2.5">Username</th>
                <th className="px-3 py-2.5">Nama Lengkap</th>
                <th className="px-3 py-2.5">Peran</th>
                <th className="px-3 py-2.5">Pendamping Terkait</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {penggunaList.map((u) => (
                <tr key={u.ID} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                    {u.Username}
                  </td>
                  <td className="px-3 py-2.5 text-slate-800">{u.NamaLengkap}</td>
                  <td className="px-3 py-2.5 text-slate-700">{u.Role}</td>
                  <td className="px-3 py-2.5 text-slate-600">{u.NamaPendamping || '-'}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`font-semibold ${
                        u.Status === 'Aktif' ? 'text-[#059669]' : 'text-red-700'
                      }`}
                    >
                      {u.Status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setNewPassword('');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[#1d4ed8] hover:underline"
                    >
                      <KeyRound className="h-3 w-3" />
                      Reset Password
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleUserStatus(u)}
                      className="font-medium text-slate-600 hover:text-red-700"
                    >
                      {u.Status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleAddUser}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-[#1e3a8a]" />
          <h3 className="text-base font-bold text-[#172554]">Tambah Akun Pengguna Baru</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            placeholder="username"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
          />
          <input
            required
            placeholder="Nama lengkap"
            value={namaLengkap}
            onChange={(e) => setNamaLengkap(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Password (min. 6)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as RolePengguna)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="Pendamping">Pendamping</option>
            <option value="Admin">Admin</option>
          </select>
          <select
            value={namaPendamping}
            onChange={(e) => setNamaPendamping(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Kaitkan pendamping (opsional)</option>
            {pendampingList
              .filter((p) => p.Status === 'Aktif')
              .map((p) => (
                <option key={p.ID} value={p.NamaPendamping}>
                  {p.NamaPendamping}
                </option>
              ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={isBusy}
          className="rounded-lg bg-[#059669] px-5 py-2 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          Simpan Akun
        </button>
      </form>

      {/* Master Pendamping */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#172554]">Master Daftar Pendamping</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Digunakan untuk filter, klaim KPM, dan penandatanganan formulir cetak.
            </p>
          </div>
          <form onSubmit={handleAddPendamping} className="flex items-center gap-2">
            <input
              type="text"
              value={newPendampingName}
              onChange={(e) => setNewPendampingName(e.target.value)}
              placeholder="Nama pendamping baru"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={!newPendampingName.trim() || isBusy}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1e3a8a] px-3 py-1.5 text-xs font-semibold text-white disabled:bg-slate-300 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </form>
        </div>

        <div className="divide-y divide-slate-100">
          {pendampingList.map((p) => (
            <div
              key={p.ID}
              className="flex items-center justify-between gap-4 px-6 py-3 text-sm"
            >
              <div>
                <span className="font-medium text-slate-900">{p.NamaPendamping}</span>
                <span
                  className={`ml-3 text-xs font-semibold ${
                    p.Status === 'Aktif' ? 'text-[#059669]' : 'text-slate-400'
                  }`}
                >
                  {p.Status}
                </span>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleTogglePendamping(p)}
                className="text-xs font-medium text-slate-600 hover:text-[#1e3a8a]"
              >
                {p.Status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Password Reset Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-[#172554]">
              Reset Password: {resetTarget.Username}
            </h3>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru (min. 6 karakter)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white"
              >
                Simpan Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
