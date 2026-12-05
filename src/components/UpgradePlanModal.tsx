import React, { useState } from 'react';
import { CheckCircle2, CreditCard, LogOut, Plus, Ticket, Users, X } from 'lucide-react';
import type { BillingCycle, CommercialStateSnapshot } from '../types/commercial';
import {
  calculateAddSeatProRataBdt,
  calculateCentrePlanPriceBdt,
  calculatePersonalPlanPriceBdt,
  computeLicenseAccessState,
} from '../utils/commercialLogic';
import {
  logoutCommercialAction,
  redeemActivationCodeAction,
  submitPaymentRequestAction,
} from '../utils/commercialStore';

interface UpgradePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  commercialState: CommercialStateSnapshot;
  onUpdateCommercialState: (next: CommercialStateSnapshot) => void;
}

export const UpgradePlanModal: React.FC<UpgradePlanModalProps> = ({
  isOpen,
  onClose,
  commercialState,
  onUpdateCommercialState,
}) => {
  const { currentUser, currentCentre, pricing } = commercialState;
  const isCentre =
    currentUser?.role === 'centre_admin' || currentUser?.role === 'centre_staff';

  const [cycle, setCycle] = useState<BillingCycle>(currentCentre?.billingCycle || 'yearly');
  const [requestType, setRequestType] = useState<'renew' | 'add_seats'>('renew');
  const [totalSeats, setTotalSeats] = useState<number>(
    Math.max(pricing.minCentreSeats, currentCentre?.maxUsers ?? 2)
  );
  const [addSeatsCount, setAddSeatsCount] = useState<number>(1);
  const [method, setMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [trxId, setTrxId] = useState('');
  const [senderPhone, setSenderPhone] = useState(currentUser?.phone || '');
  const [activationCode, setActivationCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen || !currentUser) return null;

  const access = computeLicenseAccessState(currentUser, currentCentre, Date.now(), pricing.graceDays);
  const remainingDays = Math.max(1, access.daysRemaining || 30);
  const rawNagad = (pricing.nagadNumber || '').trim();
  const hasNagad = Boolean(rawNagad) && rawNagad !== '01XXXXXXXXX';
  const activeMethod: 'bKash' | 'Nagad' = hasNagad ? method : 'bKash';

  const amountBdt = !isCentre
    ? calculatePersonalPlanPriceBdt(cycle, pricing)
    : requestType === 'add_seats' && currentCentre
      ? calculateAddSeatProRataBdt(
          addSeatsCount,
          remainingDays,
          currentCentre.billingCycle || cycle,
          pricing
        )
      : calculateCentrePlanPriceBdt(totalSeats, cycle, pricing);

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitPaymentRequestAction(commercialState, {
      requestType: isCentre ? requestType : 'renew',
      billingCycle: cycle,
      requestedSeats: !isCentre
        ? 1
        : requestType === 'add_seats'
          ? addSeatsCount
          : totalSeats,
      method: activeMethod,
      trxId,
      senderPhone,
    });
    if (res.error) {
      setStatusMsg({ ok: false, text: res.error });
      return;
    }
    onUpdateCommercialState(res.nextState);
    setTrxId('');
    setStatusMsg({
      ok: true,
      text: `Payment request (${amountBdt}৳ via ${activeMethod}) submitted! Super Admin will verify & approve shortly.`,
    });
  };

  const handleRedeemCode = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemActivationCodeAction(commercialState, activationCode);
    if (res.error) {
      setStatusMsg({ ok: false, text: res.error });
      return;
    }
    onUpdateCommercialState(res.nextState);
    setActivationCode('');
    setStatusMsg({ ok: true, text: 'Activation code redeemed! Your subscription is now active.' });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-plan-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-teal-700" />
            <h2 id="upgrade-plan-title" className="font-display text-base font-bold text-slate-900">
              {isCentre ? 'Account & Diagnostic Centre Plan' : 'Account & Personal Plan'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="clinical-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {/* Logged-in Account & Sign Out */}
          <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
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
                  ? `${currentCentre.name} · Code: ${currentCentre.centreCode}`
                  : currentUser.email}
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const next = await logoutCommercialAction(commercialState);
                onUpdateCommercialState(next);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
          {/* Current Status */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-900">Status: </span>
              <span className="uppercase font-bold text-teal-700">{access.effectiveStatus}</span>
              {access.daysRemaining > 0 && (
                <span className="text-slate-600"> · {access.daysRemaining} day(s) left</span>
              )}
              {currentCentre && (
                <span className="text-slate-600">
                  {' '}· Seats: <strong>{currentCentre.activeUsersCount}/{currentCentre.maxUsers}</strong>
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500">100% BYOK AI (no extra AI charge)</span>
          </div>

          {/* Centre Action Mode Switch: Renew/New Seats vs Mid-cycle Add Extra Seats */}
          {isCentre && currentCentre && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRequestType('renew')}
                className={`rounded-lg border p-2.5 text-left text-xs cursor-pointer ${
                  requestType === 'renew'
                    ? 'border-teal-700 bg-teal-50/70 font-semibold text-teal-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Users className="h-3.5 w-3.5 text-teal-700" />
                  Select Total Seats &amp; Renew
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Choose any number of users ({pricing.minCentreSeats}+)
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRequestType('add_seats')}
                className={`rounded-lg border p-2.5 text-left text-xs cursor-pointer ${
                  requestType === 'add_seats'
                    ? 'border-indigo-700 bg-indigo-50/70 font-semibold text-indigo-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Plus className="h-3.5 w-3.5 text-indigo-700" />
                  Add Extra Users Mid-Cycle
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Pay pro-rata for remaining {remainingDays} days
                </div>
              </button>
            </div>
          )}

          {/* Plan / Seat Configurator */}
          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            {(!isCentre || requestType === 'renew') && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCycle('monthly')}
                  className={`rounded-md border px-3 py-2 text-left text-xs cursor-pointer ${
                    cycle === 'monthly'
                      ? 'border-teal-700 bg-teal-50/70 text-teal-950'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="font-bold">Monthly Plan</div>
                  <div className="text-[11px] text-slate-600">
                    {isCentre
                      ? `${pricing.centreBaseMonthlyBdt}৳ (2 users) + ${pricing.centreExtraSeatMonthlyBdt}৳/extra`
                      : `${pricing.personalMonthlyBdt}৳ / month`}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setCycle('yearly')}
                  className={`rounded-md border px-3 py-2 text-left text-xs cursor-pointer ${
                    cycle === 'yearly'
                      ? 'border-teal-700 bg-teal-50/70 text-teal-950'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>Yearly Plan</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                      Best Value
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {isCentre
                      ? `${pricing.centreBaseYearlyBdt}৳ (2 users) + ${pricing.centreExtraSeatYearlyBdt}৳/extra`
                      : `${pricing.personalYearlyBdt}৳ / year (Save 450৳)`}
                  </div>
                </button>
              </div>
            )}

            {isCentre && requestType === 'renew' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <label htmlFor="seat-slider">Total User Seats (Flexible)</label>
                  <span className="font-mono-tabular text-teal-800">{totalSeats} users</span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    id="seat-slider"
                    type="range"
                    min={pricing.minCentreSeats}
                    max={25}
                    value={Math.min(25, totalSeats)}
                    onChange={(e) => setTotalSeats(Number(e.target.value))}
                    className="flex-1 accent-teal-700"
                  />
                  <input
                    type="number"
                    min={pricing.minCentreSeats}
                    max={100}
                    value={totalSeats}
                    onChange={(e) =>
                      setTotalSeats(Math.max(pricing.minCentreSeats, Number(e.target.value) || 2))
                    }
                    className="h-8 w-16 rounded border border-slate-300 px-2 text-xs font-mono-tabular"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  2 users included in base ({cycle === 'yearly' ? `${pricing.centreBaseYearlyBdt}৳/yr` : `${pricing.centreBaseMonthlyBdt}৳/mo`}) +{' '}
                  {Math.max(0, totalSeats - pricing.centreBaseIncludedSeats)} extra seat(s) ×{' '}
                  {cycle === 'yearly' ? `${pricing.centreExtraSeatYearlyBdt}৳/yr` : `${pricing.centreExtraSeatMonthlyBdt}৳/mo`}
                </p>
              </div>
            )}

            {isCentre && requestType === 'add_seats' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <label htmlFor="add-seat-count">Additional Seats to Add Now</label>
                  <span className="font-mono-tabular text-indigo-800">
                    +{addSeatsCount} (New total: {(currentCentre?.maxUsers ?? 2) + addSeatsCount})
                  </span>
                </div>
                <input
                  id="add-seat-count"
                  type="number"
                  min={1}
                  max={50}
                  value={addSeatsCount}
                  onChange={(e) => setAddSeatsCount(Math.max(1, Number(e.target.value) || 1))}
                  className="h-8 w-24 rounded border border-slate-300 px-2 text-xs font-mono-tabular"
                />
                <p className="text-[11px] text-slate-500">
                  Pro-rata charge for {remainingDays} remaining days so all seats keep the exact same expiry date.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between rounded-md bg-teal-50 px-3 py-2 border border-teal-200">
              <span className="text-xs font-semibold text-teal-950">Total Payable Amount</span>
              <span className="font-mono-tabular text-base font-extrabold text-teal-800">
                {amountBdt} BDT
              </span>
            </div>
          </div>

          {/* bKash / Nagad TrxID Form */}
          <form onSubmit={handleSubmitPayment} className="rounded-lg border border-slate-200 p-4 space-y-2.5">
            <div className="text-xs font-bold text-slate-900">
              {hasNagad ? 'Pay via bKash / Nagad' : 'Pay via bKash'}
            </div>
            <div className={`grid gap-2 text-xs ${hasNagad ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                onClick={() => setMethod('bKash')}
                className={`rounded-md border px-3 py-2 text-left cursor-pointer ${
                  activeMethod === 'bKash'
                    ? 'border-pink-600 bg-pink-50/70 text-pink-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <div className="font-bold">bKash</div>
                <div className="font-mono-tabular text-[11px]">{pricing.bkashNumber}</div>
              </button>
              {hasNagad && (
                <button
                  type="button"
                  onClick={() => setMethod('Nagad')}
                  className={`rounded-md border px-3 py-2 text-left cursor-pointer ${
                    activeMethod === 'Nagad'
                      ? 'border-orange-600 bg-orange-50/70 text-orange-950'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="font-bold">Nagad</div>
                  <div className="font-mono-tabular text-[11px]">{pricing.nagadNumber}</div>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <input
                required
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder={hasNagad ? 'Your bKash/Nagad Number' : 'Your bKash Number'}
                className="h-8 rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular"
              />
              <input
                required
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder="Transaction ID (TrxID)"
                className="h-8 rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular uppercase"
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-teal-700 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Submit Payment ({amountBdt}৳) for Activation
            </button>
          </form>

          {/* Prepaid Activation Code */}
          <form onSubmit={handleRedeemCode} className="rounded-lg border border-slate-200 p-3.5 flex flex-wrap items-center gap-2">
            <Ticket className="h-4 w-4 text-slate-500 shrink-0" />
            <input
              value={activationCode}
              onChange={(e) => setActivationCode(e.target.value)}
              placeholder="Have a Prepaid Code? (e.g. ULTRA-XXXX-XXXX)"
              className="h-8 flex-1 min-w-[180px] rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular uppercase"
            />
            <button
              type="submit"
              className="h-8 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Redeem Code
            </button>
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
        </div>
      </div>
    </div>
  );
};
