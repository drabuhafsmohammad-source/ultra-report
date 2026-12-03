import React, { useState } from 'react';
import { Building2, KeyRound, Plus, UserCheck, UserPlus, UserX, Users, X } from 'lucide-react';
import type { CommercialStateSnapshot } from '../types/commercial';
import {
  createCentreStaffAction,
  resetStaffPasswordAction,
  toggleStaffDisabledAction,
} from '../utils/commercialStore';

interface CentreAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  commercialState: CommercialStateSnapshot;
  onUpdateCommercialState: (next: CommercialStateSnapshot) => void;
  onOpenUpgrade: () => void;
}

export const CentreAdminModal: React.FC<CentreAdminModalProps> = ({
  isOpen,
  onClose,
  commercialState,
  onUpdateCommercialState,
  onOpenUpgrade,
}) => {
  const { currentCentre, currentUser, staff } = commercialState;
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [resetTargetUid, setResetTargetUid] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen || !currentCentre || currentUser?.role !== 'centre_admin') return null;

  const centreStaff = staff.filter((s) => s.centreId === currentCentre.id);
  const activeStaffCount = centreStaff.filter((s) => !s.disabled).length;
  const usedSeats = 1 + activeStaffCount; // 1 Centre Admin + active staff
  const seatPct = Math.min(100, Math.round((usedSeats / Math.max(1, currentCentre.maxUsers)) * 100));

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await createCentreStaffAction(commercialState, {
        username,
        displayName,
        password,
      });
      if (res.error) {
        setStatusMsg({ ok: false, text: res.error });
        return;
      }
      onUpdateCommercialState(res.nextState);
      setUsername('');
      setDisplayName('');
      setPassword('');
      setStatusMsg({ ok: true, text: 'Staff user created! Share Centre Code + Username + Password.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPass = async (staffUid: string) => {
    setBusy(true);
    try {
      const res = await resetStaffPasswordAction(commercialState, staffUid, resetPasswordVal);
      if (res.error) {
        setStatusMsg({ ok: false, text: res.error });
        return;
      }
      onUpdateCommercialState(res.nextState);
      setResetTargetUid(null);
      setResetPasswordVal('');
      setStatusMsg({ ok: true, text: 'Staff password updated cleanly.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="centre-admin-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-indigo-700" />
            <div>
              <h2 id="centre-admin-title" className="font-display text-base font-bold text-slate-900">
                {currentCentre.name} — Staff &amp; Seat Manager
              </h2>
              <p className="text-[11px] text-slate-500">
                Staff login uses Centre Code{' '}
                <strong className="font-mono-tabular text-indigo-800">{currentCentre.centreCode}</strong>{' '}
                + Username + Password
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Centre Admin"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="clinical-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {/* Seat Meter */}
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-indigo-950">
                <Users className="h-4 w-4 text-indigo-700" />
                Seat Usage: {usedSeats} / {currentCentre.maxUsers} users (1 Admin + {activeStaffCount} Staff)
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpgrade();
                }}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add Extra Users
              </button>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200/70">
              <div
                className={`h-full rounded-full transition-all ${
                  usedSeats >= currentCentre.maxUsers ? 'bg-amber-600' : 'bg-indigo-700'
                }`}
                style={{ width: `${seatPct}%` }}
              />
            </div>
          </div>

          {/* Create Staff Form */}
          <form onSubmit={handleCreateStaff} className="rounded-lg border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-teal-700" />
              Create New Staff Login (No Email Needed)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Doctor/Operator Name"
                className="h-8 rounded-md border border-slate-300 px-2.5 text-xs"
              />
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (e.g. dr_sara)"
                className="h-8 rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="h-8 rounded-md border border-slate-300 px-2.5 text-xs"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                Remaining free seats: {Math.max(0, currentCentre.maxUsers - usedSeats)}
              </span>
              <button
                type="submit"
                disabled={busy || usedSeats >= currentCentre.maxUsers}
                className="rounded-md bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 cursor-pointer"
              >
                Create Staff Account
              </button>
            </div>
          </form>

          {statusMsg && (
            <div
              className={`rounded-md border px-3 py-2 text-xs font-medium ${
                statusMsg.ok
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Staff Table */}
          <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
            <div className="bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700">
              Centre Users ({centreStaff.length + 1})
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 text-xs bg-slate-50/40">
              <div>
                <div className="font-semibold text-slate-900">{currentUser.displayName} (Centre Admin)</div>
                <div className="text-[11px] text-slate-500">{currentUser.email}</div>
              </div>
              <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                Admin Seat
              </span>
            </div>

            {centreStaff.map((s) => (
              <div key={s.uid} className="px-3.5 py-2.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {s.displayName}{' '}
                      {s.disabled && (
                        <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] text-red-700">
                          Disabled
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-slate-500">
                      Login: {currentCentre.centreCode} / {s.username}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetUid(resetTargetUid === s.uid ? null : s.uid);
                        setResetPasswordVal('');
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <KeyRound className="h-3 w-3" />
                      Reset Password
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = toggleStaffDisabledAction(commercialState, s.uid);
                        if (res.error) setStatusMsg({ ok: false, text: res.error });
                        else {
                          onUpdateCommercialState(res.nextState);
                          setStatusMsg({
                            ok: true,
                            text: `${s.username} status updated.`,
                          });
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        s.disabled
                          ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                          : 'border-red-200 text-red-700 hover:bg-red-50'
                      }`}
                    >
                      {s.disabled ? <UserCheck className="h-3 w-3" /> : <UserX className="h-3 w-3" />}
                      {s.disabled ? 'Enable' : 'Disable'}
                    </button>
                  </div>
                </div>

                {resetTargetUid === s.uid && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="password"
                      value={resetPasswordVal}
                      onChange={(e) => setResetPasswordVal(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="h-7 flex-1 rounded border border-slate-300 px-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResetPass(s.uid)}
                      className="h-7 rounded bg-slate-900 px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
