import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  EyeOff,
  FileSearch,
  Phone,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import {
  LOAN_STATUS,
  MANDATORY_DOCS,
  evaluateLead,
  formatINR,
  formatTimestamp,
  maskMobile,
  maskName,
} from '../utils/loanEngine';

const FILTER_OPTIONS = [
  { key: 'ALL', label: 'All' },
  { key: LOAN_STATUS.READY, label: 'Ready' },
  { key: LOAN_STATUS.HOLD, label: 'On Hold' },
  { key: LOAN_STATUS.REJECTED, label: 'Rejected' },
];

export default function BackOfficeView({ leads, onUpdateLead, onShowToast }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [pendingDocChecks, setPendingDocChecks] = useState({});
  const [revealedIds, setRevealedIds] = useState({});

  const kpis = useMemo(() => {
    const total = leads.length;
    const ready = leads.filter((l) => l.status === LOAN_STATUS.READY).length;
    const hold = leads.filter((l) => l.status === LOAN_STATUS.HOLD).length;
    const rejected = leads.filter(
      (l) => l.status === LOAN_STATUS.REJECTED
    ).length;
    const ftrPercent = total > 0 ? Math.round((ready / total) * 100) : 0;

    return { total, ready, hold, rejected, ftrPercent };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesStatus =
        statusFilter === 'ALL' || lead.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;
      return (
        lead.applicantName.toLowerCase().includes(query) ||
        lead.id.toLowerCase().includes(query)
      );
    });
  }, [leads, searchQuery, statusFilter]);

  function toggleRevealPii(leadId) {
    setRevealedIds((prev) => ({
      ...prev,
      [leadId]: !prev[leadId],
    }));
  }

  function togglePendingDoc(leadId, docKey) {
    setPendingDocChecks((prev) => ({
      ...prev,
      [leadId]: {
        ...(prev[leadId] || {}),
        [docKey]: !prev[leadId]?.[docKey],
      },
    }));
  }

  function handleVerifyAndReEvaluate(lead) {
    const checkedForLead = pendingDocChecks[lead.id] || {};
    const anyChecked = Object.values(checkedForLead).some(Boolean);

    if (!anyChecked) {
      onShowToast('Select at least one missing document to verify.', 'info');
      return;
    }

    const updatedDocs = {
      ...lead.docs,
      ...Object.fromEntries(
        Object.entries(checkedForLead).filter(([, isChecked]) => isChecked)
      ),
    };

    const reEvaluation = evaluateLead({
      cibilScore: lead.cibilScore,
      monthlyIncome: lead.monthlyIncome,
      existingEmi: lead.existingEmi,
      proposedEmi: lead.proposedEmi ?? 0,
      docs: updatedDocs,
    });

    const updatedLead = {
      ...lead,
      docs: updatedDocs,
      ...reEvaluation,
    };

    onUpdateLead(updatedLead);
    setPendingDocChecks((prev) => {
      const next = { ...prev };
      delete next[lead.id];
      return next;
    });

    if (updatedLead.status === LOAN_STATUS.READY) {
      onShowToast(`${lead.id} promoted to Ready for Approval`, 'success');
    } else {
      onShowToast(
        `${lead.id} updated — ${updatedLead.missingDocs.length} doc(s) still pending`,
        'info'
      );
    }
  }

  return (
    <div className="space-y-4">
      {/* 2x2 Executive KPI Grid */}
      <section
        aria-label="Executive KPI Summary"
        className="grid grid-cols-2 gap-3"
      >
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Total Screened
            </span>
            <Users className="h-4 w-4 text-[#004C8F]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {kpis.total}
          </p>
          <p className="text-[11px] text-slate-500">Active queue files</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
              Ready (FTR %)
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {kpis.ready}
            </span>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
              {kpis.ftrPercent}% FTR
            </span>
          </div>
          <p className="text-[11px] text-slate-500">First-Time-Right files</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
              On Hold
            </span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-700 tabular-nums">
            {kpis.hold}
          </p>
          <p className="text-[11px] text-slate-500">Pending KYC / docs</p>
        </div>

        <div className="rounded-xl border border-red-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-red-700">
              Rejected
            </span>
            <XCircle className="h-4 w-4 text-[#ED232A]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-red-700 tabular-nums">
            {kpis.rejected}
          </p>
          <p className="text-[11px] text-slate-500">Credit / FOIR breach</p>
        </div>
      </section>

      {/* Search & Status Filter Bar */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-xs space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Name or Lead ID (HDFC-2026-...)"
            aria-label="Search leads by applicant name or lead ID"
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-slate-50/50 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#004C8F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#004C8F]/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div
          className="grid grid-cols-4 gap-1.5"
          role="group"
          aria-label="Filter by status"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`min-h-[44px] rounded-lg px-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#004C8F] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Actionable Verification Cards */}
      <section className="space-y-3" aria-label="Verification Queue">
        {filteredLeads.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xs">
            <FileSearch className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              {leads.length === 0
                ? 'Verification queue is empty'
                : 'No matching loan files found'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {leads.length === 0
                ? 'Log a new lead in Sales View or tap Reset Demo in the header.'
                : 'Adjust your search query or status filter.'}
            </p>
            {leads.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
                className="mt-3 min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-xs font-bold text-[#004C8F] hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          filteredLeads.map((lead) => {
            const missingDocItems = MANDATORY_DOCS.filter(
              (doc) => !lead.docs?.[doc.key]
            );
            const isRevealed = Boolean(revealedIds[lead.id]);
            const foirHigh = lead.foir > 50;

            return (
              <article
                key={lead.id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-[#004C8F] tabular-nums">
                        {lead.id}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatTimestamp(lead.createdAt)}
                      </span>
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 truncate">
                      {isRevealed
                        ? lead.applicantName
                        : maskName(lead.applicantName)}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {isRevealed ? lead.mobile : maskMobile(lead.mobile)}
                      </span>
                      <span>•</span>
                      <span className="font-medium text-slate-700">
                        {lead.product}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={lead.status} compact />
                </div>

                {/* PII Toggle Strip */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleRevealPii(lead.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                        <span>Hide PII</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#004C8F]" />
                        <span>Reveal PII</span>
                      </>
                    )}
                  </button>

                  {isRevealed && (
                    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      PII Audit Unmasked
                    </span>
                  )}
                </div>

                {/* Financial Grid */}
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Loan / Rate / Tenure
                    </span>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(lead.loanAmount)}
                    </span>
                    <span className="block text-[11px] text-slate-500 tabular-nums">
                      {lead.interestRate ?? '—'}% p.a. •{' '}
                      {lead.tenureMonths ?? '—'}m
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      CIBIL / Combined FOIR
                    </span>
                    <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums">
                      <span
                        className={
                          lead.cibilScore < 650
                            ? 'text-red-600'
                            : 'text-slate-900'
                        }
                      >
                        {lead.cibilScore}
                      </span>
                      <span className="text-slate-300">/</span>
                      <span
                        className={
                          foirHigh ? 'text-red-600' : 'text-emerald-700'
                        }
                      >
                        {lead.foir}%
                      </span>
                    </div>
                    <span className="block text-[11px] text-slate-500 tabular-nums">
                      Income {formatINR(lead.monthlyIncome)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Proposed New EMI
                    </span>
                    <span className="text-xs font-bold text-[#004C8F] tabular-nums">
                      {formatINR(lead.proposedEmi ?? 0)}/mo
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Existing EMI
                    </span>
                    <span className="text-xs font-bold text-slate-800 tabular-nums">
                      {formatINR(lead.existingEmi)}/mo
                    </span>
                  </div>
                </div>

                {/* Interactive Hold Resolution */}
                {lead.status === LOAN_STATUS.HOLD && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-900">
                        Verify Missing Documents ({missingDocItems.length})
                      </span>
                      <span className="text-[11px] font-medium text-amber-700">
                        Back-Office Cure
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {missingDocItems.map((doc) => {
                        const checked = Boolean(
                          pendingDocChecks[lead.id]?.[doc.key]
                        );
                        return (
                          <label
                            key={doc.key}
                            className={`flex items-center gap-2.5 min-h-[44px] rounded-lg border px-3 py-2 cursor-pointer transition-colors select-none ${
                              checked
                                ? 'border-[#004C8F] bg-white'
                                : 'border-amber-200 bg-white/80 hover:bg-white'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                togglePendingDoc(lead.id, doc.key)
                              }
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                                checked
                                  ? 'border-[#004C8F] bg-[#004C8F] text-white'
                                  : 'border-slate-300 bg-white text-transparent'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                            <span className="text-xs font-semibold text-slate-800">
                              {doc.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleVerifyAndReEvaluate(lead)}
                      className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#004C8F] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#003b70] active:bg-[#002f5a] cursor-pointer"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Verify Docs &amp; Re-Evaluate
                    </button>
                  </div>
                )}

                {/* Rejected High-Risk Reason Strip */}
                {lead.status === LOAN_STATUS.REJECTED && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#ED232A]" />
                    <div>
                      <p className="font-bold">Credit / FOIR Gate Rejection</p>
                      <p className="mt-0.5 text-red-700/90">
                        {lead.rejectionReasons?.join(' • ')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Ready for Approval Strip */}
                {lead.status === LOAN_STATUS.READY && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Cleared Credit, Combined FOIR &amp; 3/3 KYC Checks</span>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
