import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { CommercialStateSnapshot } from '../types/commercial';
import { calculateCentrePlanPriceBdt, calculatePersonalPlanPriceBdt } from '../utils/commercialLogic';
import {
  claimTrialAction,
  clearCurrentDeviceTrialForTestingAction,
  loginCentreStaffAction,
  loginDoctorEmailAction,
  loginDoctorGoogleAction,
  logoutCommercialAction,
  switchSandboxRole,
} from '../utils/commercialStore';

interface AuthGateModalProps {
  isOpen: boolean;
  blockingGate: boolean;
  onClose: () => void;
  commercialState: CommercialStateSnapshot;
  onUpdateCommercialState: (next: CommercialStateSnapshot) => void;
  onOpenUpgrade: () => void;
  onOpenCentreAdmin: () => void;
  onOpenSuperAdmin: () => void;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  isOpen,
  blockingGate,
  onClose,
  commercialState,
  onUpdateCommercialState,
  onOpenUpgrade,
  onOpenCentreAdmin,
  onOpenSuperAdmin,
}) => {
  const [tab, setTab] = useState<'doctor' | 'staff'>('doctor');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [googleEmailSandbox, setGoogleEmailSandbox] = useState('');

  const [centreCode, setCentreCode] = useState('ULTRADEMO');
  const [staffUsername, setStaffUsername] = useState('dr_farhana');
  const [staffPassword, setStaffPassword] = useState('123456');

  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [onboardingType, setOnboardingType] = useState<'personal' | 'centre'>('personal');
  const [onbName, setOnbName] = useState('');
  const [onbEmail, setOnbEmail] = useState('');
  const [onbPhone, setOnbPhone] = useState('');
  const [onbCentreName, setOnbCentreName] = useState('');
  const [onbSeats, setOnbSeats] = useState(2);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!isOpen) return null;

  const { currentUser, currentCentre, pricing, mode } = commercialState;
  const isSandbox = mode === 'sandbox';

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (isSandbox) {
        const clean = googleEmailSandbox.trim().toLowerCase() || `dr.${Date.now().toString(36).slice(-4)}@gmail.com`;
        const existing = commercialState.users.find((u) => u.email.toLowerCase() === clean);
        if (existing) {
          const next = switchSandboxRole(commercialState, existing.uid);
          onUpdateCommercialState(next);
          setNotice(`Signed in as ${existing.displayName}.`);
          setNeedsOnboarding(false);
        } else {
          setOnbEmail(clean);
          setOnbName(clean.split('@')[0]);
          setNeedsOnboarding(true);
        }
        return;
      }

      const res = await loginDoctorGoogleAction(commercialState);
      if (res.error) {
        setError(res.error);
        return;
      }
      onUpdateCommercialState(res.nextState);
      if (res.needsOnboarding) {
        setOnbEmail(res.nextState.currentUser?.email || '');
        setOnbName(res.nextState.currentUser?.displayName || '');
        setNeedsOnboarding(true);
      } else {
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await loginDoctorEmailAction(commercialState, {
        email,
        password,
        isSignUp,
        displayName,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      onUpdateCommercialState(res.nextState);
      if (res.notice) setNotice(res.notice);
      if (res.needsOnboarding) {
        setOnbEmail(email.trim().toLowerCase());
        setOnbName(displayName.trim() || email.split('@')[0]);
        setNeedsOnboarding(true);
      } else if (!blockingGate) {
        setNotice('Signed in cleanly.');
      } else {
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await loginCentreStaffAction(commercialState, {
        centreCode,
        username: staffUsername,
        password: staffPassword,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      onUpdateCommercialState(res.nextState);
      if (blockingGate) onClose();
      else setNotice(`Signed in as ${res.nextState.currentUser?.displayName}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleClaimTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await claimTrialAction(commercialState, {
        accountType: onboardingType,
        displayName: onbName || 'Doctor',
        email: onbEmail || 'doctor@gmail.com',
        phone: onbPhone,
        centreName: onbCentreName,
        requestedSeats: onbSeats,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      onUpdateCommercialState(res.nextState);
      setNeedsOnboarding(false);
      if (onboardingType === 'centre') {
        setNotice(
          'Diagnostic Centre trial request submitted! Super Admin can approve it in 1 click from Super Admin Panel.'
        );
      } else {
        setNotice('30-Day Personal Free Trial activated on this device!');
      }
    } finally {
      setBusy(false);
    }
  };

  const estimatedCentreMonthly = calculateCentrePlanPriceBdt(onbSeats, 'monthly', pricing);
  const estimatedCentreYearly = calculateCentrePlanPriceBdt(onbSeats, 'yearly', pricing);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-gate-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-cyan-300" />
            <div>
              <h2 id="auth-gate-title" className="font-display text-base font-bold">
                Ultra Report Account &amp; Access
              </h2>
              <p className="text-[11px] text-cyan-200/90">
                {isSandbox
                  ? 'Sandbox Preview Mode (Firebase not configured yet — test all roles safely)'
                  : 'Connected to Live Firebase Auth & Cloudflare Security'}
              </p>
            </div>
          </div>
          {!blockingGate && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="clinical-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {/* Active Session Summary */}
          {currentUser && !needsOnboarding && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-slate-900">
                      {currentUser.displayName}
                    </span>
                    <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      {currentUser.role.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {currentCentre
                      ? `${currentCentre.name} · Code: ${currentCentre.centreCode} (${currentCentre.activeUsersCount}/${currentCentre.maxUsers} seats)`
                      : currentUser.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const next = await logoutCommercialAction(commercialState);
                    onUpdateCommercialState(next);
                    setNotice('Signed out.');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {currentUser.role !== 'super_admin' && currentUser.role !== 'centre_staff' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenUpgrade();
                    }}
                    className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    Manage Plan / Upgrade / Add Seats
                  </button>
                )}
                {currentUser.role === 'centre_admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCentreAdmin();
                    }}
                    className="rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 cursor-pointer"
                  >
                    Manage Centre Staff ({currentCentre?.activeUsersCount}/{currentCentre?.maxUsers})
                  </button>
                )}
                {currentUser.role === 'super_admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSuperAdmin();
                    }}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Open Super Admin Panel
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Onboarding Choice (Personal vs Diagnostic Centre 30-Day Trial) */}
          {needsOnboarding ? (
            <form onSubmit={handleClaimTrial} className="space-y-3 rounded-lg border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Start Your 30-Day Free Trial
                </h3>
                <button
                  type="button"
                  onClick={() => setNeedsOnboarding(false)}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  Back to Login
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setOnboardingType('personal')}
                  className={`rounded-lg border p-3 text-left cursor-pointer ${
                    onboardingType === 'personal'
                      ? 'border-teal-700 bg-teal-50/70'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <UserRound className="h-4 w-4 text-teal-700" />
                    Personal Doctor
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    30 days free, then {pricing.personalMonthlyBdt}৳/mo or {pricing.personalYearlyBdt}৳/yr · Up to {pricing.personalMaxDevices} devices
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setOnboardingType('centre')}
                  className={`rounded-lg border p-3 text-left cursor-pointer ${
                    onboardingType === 'centre'
                      ? 'border-teal-700 bg-teal-50/70'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Building2 className="h-4 w-4 text-indigo-700" />
                    Diagnostic Centre
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    30 days free (Admin verified), then {pricing.centreBaseMonthlyBdt}৳/mo ({pricing.centreBaseYearlyBdt}৳/yr) for 2 users + {pricing.centreExtraSeatMonthlyBdt}৳/mo ({pricing.centreExtraSeatYearlyBdt}৳/yr) per extra user
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Your Name</label>
                  <input
                    required
                    value={onbName}
                    onChange={(e) => setOnbName(e.target.value)}
                    placeholder="Dr. Ahmedul Karim"
                    className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    required
                    value={onbPhone}
                    onChange={(e) => setOnbPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                  />
                </div>
              </div>

              {onboardingType === 'centre' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-md bg-slate-50 p-3 border border-slate-200">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Diagnostic Centre Name</label>
                    <input
                      required
                      value={onbCentreName}
                      onChange={(e) => setOnbCentreName(e.target.value)}
                      placeholder="City Ultrasound & Diagnostic"
                      className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Initial Users Needed (Flexible)
                    </label>
                    <input
                      type="number"
                      min={pricing.minCentreSeats}
                      max={50}
                      value={onbSeats}
                      onChange={(e) => setOnbSeats(Math.max(pricing.minCentreSeats, Number(e.target.value) || 2))}
                      className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-mono-tabular"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">
                      After trial: {estimatedCentreMonthly}৳/mo or {estimatedCentreYearly}৳/yr (add more anytime)
                    </p>
                  </div>
                </div>
              )}

              <div className="rounded bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                Anti-Abuse Guard: Each PC/device (`{commercialState.currentDeviceHash.slice(0, 10)}...`) is eligible for one 30-day free trial. API keys remain 100% BYOK (zero shared key).
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-md bg-teal-700 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                {busy
                  ? 'Activating...'
                  : onboardingType === 'centre'
                    ? 'Submit 30-Day Centre Trial Request'
                    : 'Activate 30-Day Personal Free Trial'}
              </button>
            </form>
          ) : !currentUser ? (
            <>
              {/* 2-Tab Login Switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('doctor');
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'doctor' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <UserRound className="h-3.5 w-3.5" />
                  Doctor / Centre Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('staff');
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'staff' ? 'bg-white text-indigo-800 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Centre Staff (No Email)
                </button>
              </div>

              {tab === 'doctor' ? (
                <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                  <div className="space-y-2">
                    {isSandbox && (
                      <input
                        type="email"
                        value={googleEmailSandbox}
                        onChange={(e) => setGoogleEmailSandbox(e.target.value)}
                        placeholder="Test Gmail for 1-Click Trial (optional, e.g. dr.new@gmail.com)"
                        className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                      />
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleGoogleLogin}
                      className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4 text-teal-700" />
                      Continue with Google (1-Click Login / 30-Day Trial)
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span>or Email &amp; Password</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>

                  <form onSubmit={handleEmailAuth} className="space-y-2.5">
                    {isSignUp && (
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Full Name (e.g. Dr. Arifur Rahman)"
                        className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                      />
                    )}
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                    />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min 6 chars)"
                      className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setIsSignUp((v) => !v)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {isSignUp ? 'Already have an account? Sign In' : 'New here? Create Verified Account'}
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        {isSignUp ? 'Sign Up' : 'Sign In'}
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <form onSubmit={handleStaffLogin} className="space-y-3 rounded-lg border border-slate-200 p-4">
                  <p className="text-xs text-slate-600">
                    For diagnostic centre doctors &amp; operators. Ask your Centre Admin for your <strong>Centre Code</strong>, <strong>Username</strong>, and <strong>Password</strong> (no email needed).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Centre Code</label>
                      <input
                        required
                        value={centreCode}
                        onChange={(e) => setCentreCode(e.target.value)}
                        placeholder="ULTRADEMO"
                        className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Username</label>
                      <input
                        required
                        value={staffUsername}
                        onChange={(e) => setStaffUsername(e.target.value)}
                        placeholder="dr_farhana"
                        className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Password</label>
                      <input
                        type="password"
                        required
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                        placeholder="••••••"
                        className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-md bg-indigo-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 cursor-pointer"
                    >
                      Staff Sign In
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : null}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
              {notice}
            </div>
          )}

          {/* Plan Overview Footer */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Personal:</strong> {calculatePersonalPlanPriceBdt('monthly', pricing)}৳/mo ·{' '}
              {calculatePersonalPlanPriceBdt('yearly', pricing)}৳/yr
            </span>
            <span>
              <strong>Diagnostic Centre:</strong> {pricing.centreBaseMonthlyBdt}৳/mo ({pricing.centreBaseYearlyBdt}৳/yr) for 2 users, then +{pricing.centreExtraSeatMonthlyBdt}৳/mo (+{pricing.centreExtraSeatYearlyBdt}৳/yr) per user
            </span>
          </div>

          {/* Sandbox Role Switcher (only shown before Firebase env vars are configured) */}
          {isSandbox && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <KeyRound className="h-3.5 w-3.5 text-amber-700" />
                  Sandbox Quick Role Tester (Before Firebase Setup)
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={commercialState.enforceLoginGate}
                    onChange={(e) => {
                      const next = { ...commercialState, enforceLoginGate: e.target.checked };
                      onUpdateCommercialState(next);
                    }}
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                  <Lock className="h-3 w-3" />
                  Enforce Login Gate
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {commercialState.users.slice(0, 4).map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => {
                      onUpdateCommercialState(switchSandboxRole(commercialState, u.uid));
                      setNeedsOnboarding(false);
                      setError('');
                      setNotice(`Switched Sandbox role to ${u.role.replace('_', ' ')}`);
                    }}
                    className={`rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      currentUser?.uid === u.uid
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100'
                    }`}
                  >
                    {u.role === 'super_admin'
                      ? 'Super Admin (You)'
                      : u.role === 'personal'
                        ? 'Personal (30d Trial)'
                        : u.role === 'centre_admin'
                          ? 'Centre Admin'
                          : 'Centre Staff'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const next = clearCurrentDeviceTrialForTestingAction(commercialState);
                    onUpdateCommercialState(next);
                    setNotice('Cleared current PC trial flag in Sandbox so you can test fresh signup.');
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Reset PC Trial Lock
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
