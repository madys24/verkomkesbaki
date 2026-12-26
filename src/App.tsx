import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Printer,
  Camera,
  CalendarRange,
  Users,
  LogOut,
  RefreshCw,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import {
  clearWorkspaceSession,
  googleSignIn,
  initAuth,
} from './lib/googleAuth';
import { apiRequest, ApiError, isSafeExternalUrl } from './lib/api';
import { LandingPortal } from './components/LandingPortal';
import { StaffAuthFlow } from './components/StaffAuthFlow';
import { PublicLaporForm } from './components/PublicLaporForm';
import { DashboardView } from './components/DashboardView';
import { InputAnggotaView } from './components/InputAnggotaView';
import { CetakFormulirView } from './components/CetakFormulirView';
import { FotoVerifikasiView } from './components/FotoVerifikasiView';
import { TahapSettingsView } from './components/TahapSettingsView';
import { PenggunaPendampingView } from './components/PenggunaPendampingView';
import { ConfirmModal } from './components/ConfirmModal';
import {
  DAFTAR_DESA_BAKI_DEFAULT,
  type ActiveMenu,
  type AnggotaKesehatan,
  type ConfirmDialogState,
  type FotoKegiatan,
  type LogVerifikasi,
  type Pendamping,
  type PenggunaPublic,
  type PublicPortalStatus,
  type RekonKesehatan,
  type Tahap,
  type WorkspaceStatusResponse,
} from './types';

type Screen = 'landing' | 'lapor' | 'auth' | 'app';

interface BootstrapPayload {
  selectedKode: string;
  tahapAktif: Tahap | null;
  tahapList: Tahap[];
  pendampingList: Pendamping[];
  rekonList: RekonKesehatan[];
  anggotaList: AnggotaKesehatan[];
  fotoList: FotoKegiatan[];
  logList: LogVerifikasi[];
  penggunaList: PenggunaPublic[];
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('page') === 'lapor') return 'lapor';
    }
    return 'landing';
  });

  // Public portal status (contains only active stage label & village list, zero PII)
  const [portalStatus, setPortalStatus] = useState<PublicPortalStatus>({
    ready: false,
    activeTahap: null,
    desaList: DAFTAR_DESA_BAKI_DEFAULT,
  });

  // Google Workspace Auth state (in memory only)
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);

  // PKH App Session state (in memory only)
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(null);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PenggunaPublic | null>(null);

  // Workspace data state
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedKodeTahap, setSelectedKodeTahap] = useState<string>('');
  const [tahapAktif, setTahapAktif] = useState<Tahap | null>(null);
  const [tahapList, setTahapList] = useState<Tahap[]>([]);
  const [pendampingList, setPendampingList] = useState<Pendamping[]>([]);
  const [rekonList, setRekonList] = useState<RekonKesehatan[]>([]);
  const [anggotaList, setAnggotaList] = useState<AnggotaKesehatan[]>([]);
  const [fotoList, setFotoList] = useState<FotoKegiatan[]>([]);
  const [logList, setLogList] = useState<LogVerifikasi[]>([]);
  const [penggunaList, setPenggunaList] = useState<PenggunaPublic[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Global toast & confirm dialog
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState>({
    open: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  }, []);

  const requestConfirm = useCallback((opts: Omit<ConfirmDialogState, 'open'>) => {
    setConfirmState({
      ...opts,
      open: true,
      onConfirm: async () => {
        setConfirmBusy(true);
        try {
          await opts.onConfirm();
        } finally {
          setConfirmBusy(false);
          setConfirmState((prev) => ({ ...prev, open: false }));
        }
      },
    });
  }, []);

  const loadPublicStatus = useCallback(async () => {
    try {
      const data = await apiRequest<PublicPortalStatus>('/api/public/status');
      setPortalStatus(data);
    } catch {
      // Keep default empty portal state without mock data
    }
  }, []);

  useEffect(() => {
    void loadPublicStatus();
  }, [loadPublicStatus]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleEmail(user.email);
        setWorkspaceToken(token);
      },
      () => {
        setGoogleEmail(null);
        setWorkspaceToken(null);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsConnectingGoogle(true);
    setGoogleAuthError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setWorkspaceToken(res.accessToken);
        setGoogleEmail(res.user.email);
      }
    } catch (err) {
      setGoogleAuthError(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau pop-up diblokir. Izinkan pop-up lalu coba lagi.'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    if (sessionToken) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST', sessionToken });
      } catch {
        // Ignore logout network error
      }
    }
    await clearWorkspaceSession();
    setWorkspaceToken(null);
    setGoogleEmail(null);
    setSessionToken(null);
    setCurrentUser(null);
    setSpreadsheetId(null);
    setSpreadsheetUrl(null);
    setScreen('landing');
  };

  const handleLogoutStaff = async () => {
    if (sessionToken) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST', sessionToken });
      } catch {
        // Ignore logout error
      }
    }
    setSessionToken(null);
    setCurrentUser(null);
    setScreen('auth');
  };

  const loadBootstrapData = useCallback(
    async (kodeTahapOverride?: string, wsToken?: string, sessToken?: string) => {
      const wt = wsToken || workspaceToken;
      const st = sessToken || sessionToken;
      if (!wt || !st) return;

      setIsLoadingData(true);
      try {
        const targetKode = kodeTahapOverride !== undefined ? kodeTahapOverride : selectedKodeTahap;
        const query = targetKode ? `?kodeTahap=${encodeURIComponent(targetKode)}` : '';
        const data = await apiRequest<BootstrapPayload>(`/api/data/bootstrap${query}`, {
          workspaceToken: wt,
          sessionToken: st,
        });
        setTahapList(data.tahapList || []);
        setTahapAktif(data.tahapAktif || null);
        setSelectedKodeTahap(data.selectedKode || data.tahapAktif?.KodeTahap || '');
        setPendampingList(data.pendampingList || []);
        setRekonList(data.rekonList || []);
        setAnggotaList(data.anggotaList || []);
        setFotoList(data.fotoList || []);
        setLogList(data.logList || []);
        setPenggunaList(data.penggunaList || []);
        void loadPublicStatus();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setSessionToken(null);
          setCurrentUser(null);
          setScreen('auth');
          showToast(err.message, 'error');
          return;
        }
        showToast(err instanceof Error ? err.message : 'Gagal memuat data Google Sheets.', 'error');
      } finally {
        setIsLoadingData(false);
      }
    },
    [workspaceToken, sessionToken, selectedKodeTahap, loadPublicStatus, showToast]
  );

  const handleLoginSuccess = (
    ssId: string,
    wsStatus: WorkspaceStatusResponse,
    sessToken: string,
    user: PenggunaPublic
  ) => {
    setSpreadsheetId(ssId);
    setSpreadsheetUrl(wsStatus.spreadsheetUrl);
    setSessionToken(sessToken);
    setCurrentUser(user);
    setActiveMenu('dashboard');
    setScreen('app');
    void loadBootstrapData('', workspaceToken || undefined, sessToken);
  };

  const selectedTahap =
    tahapList.find((t) => t.KodeTahap === selectedKodeTahap) || tahapAktif || null;
  const waitingFotoCount = fotoList.filter((f) => f.StatusVerifikasi === 'Menunggu').length;
  const isAdmin = currentUser?.Role === 'Admin';

  const navItems: Array<{
    id: ActiveMenu;
    label: string;
    icon: React.FC<{ className?: string }>;
    adminOnly?: boolean;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard Rekap', icon: LayoutDashboard },
    { id: 'input', label: 'Input & Pilih KPM', icon: ClipboardList },
    { id: 'cetak', label: 'Cetak Formulir', icon: Printer },
    {
      id: 'foto',
      label: 'Verifikasi Foto KPM',
      icon: Camera,
      badge: waitingFotoCount > 0 ? waitingFotoCount : undefined,
    },
    { id: 'tahap', label: 'Pengaturan Tahap', icon: CalendarRange, adminOnly: true },
    { id: 'pengguna', label: 'Pengguna & Pendamping', icon: Users, adminOnly: true },
  ];

  const menuTitleMap: Record<ActiveMenu, string> = {
    dashboard: 'Dashboard Rekap',
    input: 'Input & Pilih KPM / Anggota',
    cetak: 'Pratinjau & Cetak Formulir A4 Landscape',
    foto: 'Verifikasi Foto Kegiatan KPM',
    tahap: 'Pengaturan Tahap Lintas Periode',
    pengguna: 'Kelola Pengguna & Pendamping',
  };

  const goScreen = (next: Screen) => {
    setScreen(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next === 'lapor') url.searchParams.set('page', 'lapor');
      else url.searchParams.delete('page');
      window.history.replaceState({}, '', url.toString());
    }
  };

  return (
    <>
      {screen === 'landing' && (
        <LandingPortal
          portalStatus={portalStatus}
          onOpenStaffLogin={() => goScreen('auth')}
          onOpenPublicLapor={() => {
            void loadPublicStatus();
            goScreen('lapor');
          }}
        />
      )}

      {screen === 'lapor' && (
        <PublicLaporForm
          portalStatus={portalStatus}
          onRefreshStatus={() => void loadPublicStatus()}
          onBackHome={() => goScreen('landing')}
        />
      )}

      {screen === 'auth' && (
        <StaffAuthFlow
          googleEmail={googleEmail}
          workspaceToken={workspaceToken}
          isConnectingGoogle={isConnectingGoogle}
          authError={googleAuthError}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onGoogleSignOut={() => void handleGoogleSignOut()}
          onBackHome={() => goScreen('landing')}
          onLoginSuccess={handleLoginSuccess}
          onRequestConfirm={requestConfirm}
          onUnauthorizedWorkspace={() => {
            setWorkspaceToken(null);
            setGoogleAuthError(
              'Token koneksi Google berakhir. Silakan hubungkan kembali dengan Sign in with Google.'
            );
          }}
        />
      )}

      {screen === 'app' && currentUser && workspaceToken && sessionToken && (
        <div className="min-h-screen flex bg-[#f8fafc]">
          {/* Mobile backdrop */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden no-print"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}

          {/* Sidebar */}
          <aside
            className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 bg-[#172554] text-slate-100 flex flex-col transition-transform lg:translate-x-0 ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex h-16 items-center justify-between px-5 border-b border-blue-900/70">
              <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
                PKH Kec. Baki
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden rounded-md p-1 text-blue-200 hover:bg-blue-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems
                .filter((item) => !item.adminOnly || isAdmin)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveMenu(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#1d4ed8] text-white'
                          : 'text-blue-100 hover:bg-blue-900/60 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="text-xs font-semibold tabular-nums text-amber-300">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </nav>

            <div className="border-t border-blue-900/70 p-4 space-y-3">
              <div className="text-xs">
                <div className="font-semibold text-white truncate">
                  {currentUser.NamaLengkap}
                </div>
                <div className="text-blue-200 truncate">
                  {currentUser.Role}
                  {currentUser.NamaPendamping ? ` · ${currentUser.NamaPendamping}` : ''}
                </div>
              </div>
              {spreadsheetUrl && isSafeExternalUrl(spreadsheetUrl) && (
                <a
                  href={spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-blue-800 bg-blue-950/60 px-3 py-2 text-xs font-medium text-blue-100 hover:bg-blue-900/60"
                >
                  <span>Buka Google Sheet</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleLogoutStaff()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-blue-800 px-3 py-2 text-xs font-medium text-blue-100 hover:bg-blue-900/60"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar Petugas
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 min-w-0 flex flex-col">
            <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Buka menu"
                  className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <h1 className="text-base lg:text-lg font-bold text-[#172554] truncate">
                  {menuTitleMap[activeMenu]}
                </h1>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {tahapList.length > 0 && (
                  <select
                    aria-label="Pilih tahap verifikasi"
                    value={selectedKodeTahap}
                    onChange={(e) => {
                      const nextKode = e.target.value;
                      setSelectedKodeTahap(nextKode);
                      void loadBootstrapData(nextKode);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#172554]"
                  >
                    {tahapList.map((t) => (
                      <option key={t.ID} value={t.KodeTahap}>
                        {t.NamaTahap}
                        {t.StatusAktif === 'Aktif' ? ' (Aktif)' : ' (Arsip)'}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => void loadBootstrapData()}
                  disabled={isLoadingData}
                  title="Muat ulang data dari Google Sheets"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoadingData ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </header>

            <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto">
              {isLoadingData && rekonList.length === 0 && anggotaList.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  Memuat data langsung dari Google Spreadsheet ({spreadsheetId?.slice(0, 8)}...)
                </div>
              ) : (
                <>
                  {activeMenu === 'dashboard' && (
                    <DashboardView
                      selectedTahap={selectedTahap}
                      rekonList={rekonList}
                      anggotaList={anggotaList}
                      fotoList={fotoList}
                      onNavigate={setActiveMenu}
                    />
                  )}
                  {activeMenu === 'input' && (
                    <InputAnggotaView
                      currentUser={currentUser}
                      selectedTahap={selectedTahap}
                      tahapList={tahapList}
                      pendampingList={pendampingList}
                      rekonList={rekonList}
                      anggotaList={anggotaList}
                      workspaceToken={workspaceToken}
                      sessionToken={sessionToken}
                      onRefresh={() => loadBootstrapData()}
                      onRequestConfirm={requestConfirm}
                      onShowToast={showToast}
                    />
                  )}
                  {activeMenu === 'cetak' && (
                    <CetakFormulirView
                      selectedTahap={selectedTahap}
                      pendampingList={pendampingList}
                      rekonList={rekonList}
                      anggotaList={anggotaList}
                      logList={logList}
                      workspaceToken={workspaceToken}
                      sessionToken={sessionToken}
                      onRefresh={() => loadBootstrapData()}
                      onRequestConfirm={requestConfirm}
                      onShowToast={showToast}
                    />
                  )}
                  {activeMenu === 'foto' && (
                    <FotoVerifikasiView
                      currentUser={currentUser}
                      selectedTahap={selectedTahap}
                      fotoList={fotoList}
                      workspaceToken={workspaceToken}
                      sessionToken={sessionToken}
                      onRefresh={() => loadBootstrapData()}
                      onRequestConfirm={requestConfirm}
                      onShowToast={showToast}
                    />
                  )}
                  {activeMenu === 'tahap' && isAdmin && (
                    <TahapSettingsView
                      tahapList={tahapList}
                      workspaceToken={workspaceToken}
                      sessionToken={sessionToken}
                      onRefresh={() => loadBootstrapData()}
                      onRequestConfirm={requestConfirm}
                      onShowToast={showToast}
                    />
                  )}
                  {activeMenu === 'pengguna' && isAdmin && (
                    <PenggunaPendampingView
                      penggunaList={penggunaList}
                      pendampingList={pendampingList}
                      workspaceToken={workspaceToken}
                      sessionToken={sessionToken}
                      onRefresh={() => loadBootstrapData()}
                      onRequestConfirm={requestConfirm}
                      onShowToast={showToast}
                    />
                  )}
                </>
              )}
            </main>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed bottom-5 right-5 z-50 max-w-md rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
          role="status"
        >
          {toast.msg}
        </div>
      )}

      {/* Global Confirmation Modal for Google Sheets / Drive mutations */}
      <ConfirmModal
        state={confirmState}
        isBusy={confirmBusy}
        onClose={() => {
          if (!confirmBusy) setConfirmState((prev) => ({ ...prev, open: false }));
        }}
      />
    </>
  );
}
