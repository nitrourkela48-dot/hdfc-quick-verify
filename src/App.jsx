import { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import BackOfficeView from './components/BackOfficeView';
import SalesView from './components/SalesView';
import { createSampleLeads } from './data/sampleLeads';
import {
  PRODUCT_BENCHMARKS,
  STORAGE_KEY,
  calculateReducingBalanceEmi,
  evaluateLead,
} from './utils/loanEngine';

function normalizeStoredLead(lead) {
  if (
    typeof lead.proposedEmi === 'number' &&
    typeof lead.interestRate === 'number' &&
    typeof lead.tenureMonths === 'number'
  ) {
    return lead;
  }
  const benchmark =
    PRODUCT_BENCHMARKS[lead.product] || PRODUCT_BENCHMARKS['Personal Loan'];
  const interestRate = Number(lead.interestRate ?? benchmark.interestRate);
  const tenureMonths = Number(lead.tenureMonths ?? benchmark.tenureMonths);
  const proposedEmi = calculateReducingBalanceEmi(
    lead.loanAmount,
    interestRate,
    tenureMonths
  );
  const evaluation = evaluateLead({
    cibilScore: lead.cibilScore,
    monthlyIncome: lead.monthlyIncome,
    existingEmi: lead.existingEmi,
    proposedEmi,
    docs: lead.docs,
  });

  return {
    ...lead,
    interestRate,
    tenureMonths,
    dpdpConsent: lead.dpdpConsent ?? true,
    ...evaluation,
  };
}

function loadInitialLeads() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seeded = createSampleLeads();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(normalizeStoredLead);
    }
  } catch {
    // Fall back to sample data if localStorage is unavailable or malformed
  }
  const seeded = createSampleLeads();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore storage write failure
  }
  return seeded;
}

export default function App() {
  const [leads, setLeads] = useState(loadInitialLeads);
  const [activeTab, setActiveTab] = useState('sales');
  const [highlightedLeadId, setHighlightedLeadId] = useState(null);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // Ignore storage write failure
    }
  }, [leads]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  function showToast(message, variant = 'success') {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, variant });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3000);
  }

  function handleAddLead(newLead) {
    setLeads((prev) => [newLead, ...prev]);
    setHighlightedLeadId(newLead.id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedLeadId(null);
    }, 4000);
    showToast(`Lead ${newLead.id} logged (${newLead.status})`, 'success');
  }

  function handleUpdateLead(updatedLead) {
    setLeads((prev) =>
      prev.map((lead) => (lead.id === updatedLead.id ? updatedLead : lead))
    );
  }

  function handleResetDemo() {
    const restored = createSampleLeads();
    setLeads(restored);
    setHighlightedLeadId(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    } catch {
      // Ignore storage write failure
    }
    showToast('Demo data restored', 'success');
  }

  function handlePurgeAll() {
    setLeads([]);
    setHighlightedLeadId(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    } catch {
      // Ignore storage write failure
    }
    showToast('All local lead data purged', 'info');
  }

  return (
    <div className="max-w-md mx-auto min-h-screen bg-[#F4F6F9] shadow-md overflow-x-hidden pb-20 flex flex-col">
      {/* Top 4px Crimson Brand Accent Bar */}
      <div className="h-1 w-full bg-[#ED232A]" />

      {/* Persistent Top Banking Header */}
      <header className="sticky top-0 z-30 bg-[#004C8F] text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/20">
              <ShieldCheck className="h-4.5 w-4.5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight leading-tight truncate">
                HDFC Quick-Verify
              </h1>
              <p className="text-[10px] font-medium text-blue-100/90 truncate">
                Retail Loan Pre-Screening &amp; FTR
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2 text-[11px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-white/20 active:bg-white/25 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              <span>Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={handlePurgeAll}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-red-300/40 bg-[#ED232A]/85 px-2 text-[11px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#ED232A] active:bg-red-700 cursor-pointer"
            >
              <Trash2 className="h-3 w-3 shrink-0" />
              <span>Purge All</span>
            </button>
          </div>
        </div>

        {/* Full-Width 2-Tab Segmented Switcher */}
        <nav
          aria-label="Portal role switcher"
          className="bg-[#003B70] px-3 py-2"
        >
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#002B52] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('sales')}
              aria-pressed={activeTab === 'sales'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'sales'
                  ? 'bg-white text-[#004C8F] shadow-xs'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>Sales View</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('backoffice')}
              aria-pressed={activeTab === 'backoffice'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'backoffice'
                  ? 'bg-white text-[#004C8F] shadow-xs'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              <Briefcase className="h-4 w-4 shrink-0" />
              <span>Back-Office View</span>
              <span
                className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                  activeTab === 'backoffice'
                    ? 'bg-[#004C8F] text-white'
                    : 'bg-white/20 text-white'
                }`}
              >
                {leads.length}
              </span>
            </button>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="p-3.5 flex-1">
        {activeTab === 'sales' ? (
          <SalesView
            leads={leads}
            onAddLead={handleAddLead}
            highlightedLeadId={highlightedLeadId}
          />
        ) : (
          <BackOfficeView
            leads={leads}
            onUpdateLead={handleUpdateLead}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Security & Compliance Footer */}
      <footer className="px-3.5 pt-2 pb-4 text-center">
        <div className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 shadow-2xs">
          <Lock className="h-3 w-3 shrink-0 text-[#004C8F]" />
          <span>
            DPDP Act 2023 Compliant • PII Masked • Local Zero-Leak Storage
          </span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"
        >
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-semibold shadow-lg ${
              toast.variant === 'info'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-slate-900 text-white'
            }`}
          >
            {toast.variant === 'info' ? (
              <Info className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
