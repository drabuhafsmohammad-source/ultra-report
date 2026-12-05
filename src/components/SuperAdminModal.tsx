import React, { useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Megaphone,
  RefreshCw,
  Settings2,
  Ticket,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type { CommercialStateSnapshot, PricingConfig } from '../types/commercial';
import {
  generateActivationCodeAction,
  loadMoreSuperAdminRecordsAction,
  reviewPaymentRequestAction,
  saveCommercialState,
  superAdminApproveCentreTrialAction,
  superAdminExtendOrUpdateAction,
  updatePricingConfigAction,
} from '../utils/commercialStore';

interface SuperAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  commercialState: CommercialStateSnapshot;
  onUpdateCommercialState: (next: CommercialStateSnapshot) => void;
}

type SuperTab = 'approvals' | 'accounts' | 'pricing' | 'codes';

export const SuperAdminModal: React.FC<SuperAdminModalProps> = ({
  isOpen,
  onClose,
  commercialState,
  onUpdateCommercialState,
}) => {
  const [tab, setTab] = useState<SuperTab>('approvals');
  const [pricingDraft, setPricingDraft] = useState<PricingConfig>(commercialState.pricing);
  const [noticeInput, setNoticeInput] = useState(commercialState.broadcastNotice);
  const [codeType, setCodeType] = useState<'personal' | 'centre'>('personal');
  const [codeDays, setCodeDays] = useState(365);
  const [codeSeats, setCodeSeats] = useState(2);
  const [pageSize, setPageSize] = useState(50);
  const [loadingMore, setLoadingMore] = useState(false);
  const [toast, setToast] = useState('');

  if (!isOpen || commercialState.currentUser?.role !== 'super_admin') return null;

  const pendingPayments = commercialState.paymentRequests.filter((p) => p.status === 'pending');
  const pendingCentres = commercialState.centres.filter((c) => c.pendingApproval);
  const personalUsers = commercialState.users.filter((u) => u.role === 'personal');

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="super-admin-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-amber-300" />
            <div>
              <h2 id="super-admin-title" className="font-display text-base font-bold">
                Ultra Report — Super Admin Console
              </h2>
              <p className="text-[11px] text-slate-300">
                Approve payments &amp; centre trials, adjust flexible seats, reset device locks &amp; set pricing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Super Admin"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs">
          <div>
            <span className="text-slate-500">Personal Doctors:</span>{' '}
            <strong className="font-mono-tabular text-slate-900">{personalUsers.length}</strong>
          </div>
          <div>
            <span className="text-slate-500">Diagnostic Centres:</span>{' '}
            <strong className="font-mono-tabular text-slate-900">{commercialState.centres.length}</strong>
          </div>
          <div>
            <span className="text-slate-500">Pending Approvals:</span>{' '}
            <strong className="font-mono-tabular text-amber-700">
              {pendingPayments.length + pendingCentres.length}
            </strong>
          </div>
          {commercialState.mode === 'firebase' && (
            <div className="flex items-center justify-end gap-1.5">
              <span className="text-[10px] text-slate-500 font-mono-tabular">Limit: {pageSize}/col</span>
              <button
                type="button"
                disabled={loadingMore}
                onClick={async () => {
                  const nextLimit = pageSize + 50;
                  setLoadingMore(true);
                  const res = await loadMoreSuperAdminRecordsAction(commercialState, nextLimit);
                  setLoadingMore(false);
                  if (res.error) {
                    setToast(res.error);
                  } else {
                    setPageSize(nextLimit);
                    onUpdateCommercialState(res.nextState);
                    setToast(`Loaded up to ${nextLimit} records per collection.`);
                  }
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${loadingMore ? 'animate-spin' : ''}`} />
                {loadingMore ? 'Loading...' : 'Load +50'}
              </button>
            </div>
          )}
          <div>
            <span className="text-slate-500">Trial Devices Tracked:</span>{' '}
            <strong className="font-mono-tabular text-slate-900">
              {commercialState.trialDevices.length}
            </strong>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-200 px-5 py-2 overflow-x-auto">
          {(
            [
              { id: 'approvals', label: `Approvals (${pendingPayments.length + pendingCentres.length})`, icon: CheckCircle2 },
              { id: 'accounts', label: 'Centres & Personal Users', icon: Users },
              { id: 'pricing', label: 'Pricing, bKash & Notice', icon: Settings2 },
              { id: 'codes', label: 'Activation Codes', icon: Ticket },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  tab === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="clinical-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {toast && (
            <div className="rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
              {toast}
            </div>
          )}

          {tab === 'approvals' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Pending bKash / Nagad Payment Requests ({pendingPayments.length})
                </h3>
                {pendingPayments.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded border border-slate-200 p-3">
                    No pending payment requests right now.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {pendingPayments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                        <div>
                          <div className="font-bold text-slate-900">
                            {p.centreName || p.requesterName} ·{' '}
                            <span className="text-teal-700 font-mono-tabular">{p.amountBdt} BDT</span>
                          </div>
                          <div className="text-slate-600">
                            {p.method} TrxID: <strong className="font-mono-tabular">{p.trxId}</strong> ·{' '}
                            {p.requestType === 'add_seats'
                              ? `+${p.requestedSeats} extra seats`
                              : `${p.accountType} (${p.billingCycle}, ${p.requestedSeats} seat${p.requestedSeats > 1 ? 's' : ''})`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateCommercialState(reviewPaymentRequestAction(commercialState, p.id, true));
                              setToast(`Approved ${p.trxId}. Plan activated.`);
                            }}
                            className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateCommercialState(reviewPaymentRequestAction(commercialState, p.id, false));
                              setToast(`Rejected ${p.trxId}.`);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Pending Diagnostic Centre 30-Day Trial Requests ({pendingCentres.length})
                </h3>
                {pendingCentres.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded border border-slate-200 p-3">
                    No pending centre trial verifications.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {pendingCentres.map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                        <div>
                          <div className="font-bold text-slate-900">
                            {c.name} ({c.centreCode})
                          </div>
                          <div className="text-slate-600">
                            Phone: {c.phone} · Requested Seats: {c.maxUsers}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCommercialState(superAdminApproveCentreTrialAction(commercialState, c.id));
                            setToast(`Approved 30-day free trial for ${c.name}.`);
                          }}
                          className="rounded bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800 cursor-pointer"
                        >
                          Approve 30-Day Trial
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'accounts' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                <div className="bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700">
                  Diagnostic Centres ({commercialState.centres.length})
                </div>
                {commercialState.centres.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {c.name} <span className="font-mono-tabular text-indigo-700">({c.centreCode})</span>
                      </div>
                      <div className="text-slate-600">
                        Status: <strong className="uppercase">{c.status}</strong> · Seats:{' '}
                        <strong>{c.activeUsersCount}/{c.maxUsers}</strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'centre',
                              targetId: c.id,
                              setMaxSeats: c.maxUsers + 1,
                            })
                          )
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        +1 Seat
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'centre',
                              targetId: c.id,
                              addDays: 30,
                            })
                          )
                        }
                        className="rounded bg-teal-700 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        +30d
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'centre',
                              targetId: c.id,
                              addDays: 365,
                            })
                          )
                        }
                        className="rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        +1yr
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'centre',
                              targetId: c.id,
                              suspend: c.status !== 'suspended',
                            })
                          )
                        }
                        className="rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 cursor-pointer"
                      >
                        {c.status === 'suspended' ? 'Unsuspend' : 'Suspend'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                <div className="bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700">
                  Personal Doctors ({personalUsers.length})
                </div>
                {personalUsers.map((u) => (
                  <div key={u.uid} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{u.displayName}</div>
                      <div className="text-slate-600">
                        {u.email} · Status: <strong className="uppercase">{u.status}</strong> · Devices:{' '}
                        {u.registeredDeviceHashes.length}/{u.maxDevices}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'user',
                              targetId: u.uid,
                              resetDeviceLock: true,
                            })
                          );
                          setToast(`Reset device lock for ${u.displayName}.`);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Reset Device
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'user',
                              targetId: u.uid,
                              addDays: 30,
                            })
                          )
                        }
                        className="rounded bg-teal-700 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        +30d
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'user',
                              targetId: u.uid,
                              addDays: 365,
                            })
                          )
                        }
                        className="rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        +1yr
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCommercialState(
                            superAdminExtendOrUpdateAction(commercialState, {
                              targetKind: 'user',
                              targetId: u.uid,
                              suspend: u.status !== 'suspended',
                            })
                          )
                        }
                        className="rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 cursor-pointer"
                      >
                        {u.status === 'suspended' ? 'Unsuspend' : 'Suspend'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'pricing' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-lg border border-slate-200 p-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Personal Monthly (BDT)</label>
                  <input
                    type="number"
                    value={pricingDraft.personalMonthlyBdt}
                    onChange={(e) =>
                      setPricingDraft({ ...pricingDraft, personalMonthlyBdt: Number(e.target.value) || 0 })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Personal Yearly (BDT)</label>
                  <input
                    type="number"
                    value={pricingDraft.personalYearlyBdt}
                    onChange={(e) =>
                      setPricingDraft({ ...pricingDraft, personalYearlyBdt: Number(e.target.value) || 0 })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Centre Base 2 Users / Mo</label>
                  <input
                    type="number"
                    value={pricingDraft.centreBaseMonthlyBdt}
                    onChange={(e) =>
                      setPricingDraft({ ...pricingDraft, centreBaseMonthlyBdt: Number(e.target.value) || 0 })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Centre Base 2 Users / Yr</label>
                  <input
                    type="number"
                    value={pricingDraft.centreBaseYearlyBdt}
                    onChange={(e) =>
                      setPricingDraft({ ...pricingDraft, centreBaseYearlyBdt: Number(e.target.value) || 0 })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Extra User / Month</label>
                  <input
                    type="number"
                    value={pricingDraft.centreExtraSeatMonthlyBdt}
                    onChange={(e) =>
                      setPricingDraft({
                        ...pricingDraft,
                        centreExtraSeatMonthlyBdt: Number(e.target.value) || 0,
                      })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Extra User / Year</label>
                  <input
                    type="number"
                    value={pricingDraft.centreExtraSeatYearlyBdt}
                    onChange={(e) =>
                      setPricingDraft({
                        ...pricingDraft,
                        centreExtraSeatYearlyBdt: Number(e.target.value) || 0,
                      })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">bKash Number</label>
                  <input
                    value={pricingDraft.bkashNumber}
                    onChange={(e) => setPricingDraft({ ...pricingDraft, bkashNumber: e.target.value })}
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Nagad Number</label>
                  <input
                    value={pricingDraft.nagadNumber}
                    onChange={(e) => setPricingDraft({ ...pricingDraft, nagadNumber: e.target.value })}
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Free Trial Days</label>
                  <input
                    type="number"
                    value={pricingDraft.trialDays}
                    onChange={(e) =>
                      setPricingDraft({ ...pricingDraft, trialDays: Number(e.target.value) || 30 })
                    }
                    className="h-8 w-full rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 space-y-2 text-xs">
                <label className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Megaphone className="h-4 w-4 text-teal-700" />
                  Global Broadcast Banner (Optional)
                </label>
                <input
                  value={noticeInput}
                  onChange={(e) => setNoticeInput(e.target.value)}
                  placeholder="e.g. Support WhatsApp: 017XXXXXXXX · New update live!"
                  className="h-8 w-full rounded border border-slate-300 px-2.5"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const withPricing = updatePricingConfigAction(commercialState, pricingDraft);
                  const withNotice = { ...withPricing, broadcastNotice: noticeInput.trim() };
                  saveCommercialState(withNotice);
                  onUpdateCommercialState(withNotice);
                  setToast('Saved pricing, payment numbers, and broadcast notice.');
                }}
                className="rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                Save Super Admin Settings
              </button>
            </div>
          )}

          {tab === 'codes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-2.5 rounded-lg border border-slate-200 p-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Plan Type</label>
                  <select
                    value={codeType}
                    onChange={(e) => setCodeType(e.target.value as 'personal' | 'centre')}
                    className="h-8 rounded border border-slate-300 px-2"
                  >
                    <option value="personal">Personal Doctor</option>
                    <option value="centre">Diagnostic Centre</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Valid Days</label>
                  <input
                    type="number"
                    value={codeDays}
                    onChange={(e) => setCodeDays(Math.max(1, Number(e.target.value) || 30))}
                    className="h-8 w-20 rounded border border-slate-300 px-2 font-mono-tabular"
                  />
                </div>
                {codeType === 'centre' && (
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Seats</label>
                    <input
                      type="number"
                      min={2}
                      value={codeSeats}
                      onChange={(e) => setCodeSeats(Math.max(2, Number(e.target.value) || 2))}
                      className="h-8 w-20 rounded border border-slate-300 px-2 font-mono-tabular"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const res = generateActivationCodeAction(commercialState, {
                      accountType: codeType,
                      days: codeDays,
                      seats: codeSeats,
                    });
                    onUpdateCommercialState(res.nextState);
                    setToast(`Generated Prepaid Code: ${res.code}`);
                  }}
                  className="h-8 rounded-md bg-slate-900 px-3.5 font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Generate Prepaid Code
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                {commercialState.activationCodes.length === 0 ? (
                  <p className="p-3 text-slate-500">No prepaid activation codes generated yet.</p>
                ) : (
                  commercialState.activationCodes.map((c) => (
                    <div key={c.code} className="flex items-center justify-between px-3.5 py-2">
                      <div>
                        <strong className="font-mono-tabular text-slate-900">{c.code}</strong> ·{' '}
                        {c.accountType} · {c.days} days
                        {c.accountType === 'centre' ? ` · ${c.seats} seats` : ''}
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          c.usedByUid ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {c.usedByUid ? 'Redeemed' : 'Available'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
