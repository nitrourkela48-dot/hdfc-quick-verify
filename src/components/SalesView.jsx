import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  IndianRupee,
  Lock,
  Percent,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import {
  LOAN_PRODUCTS,
  LOAN_STATUS,
  MANDATORY_DOCS,
  PRODUCT_BENCHMARKS,
  TENURE_OPTIONS,
  calculateNameSimilarity,
  calculateReducingBalanceEmi,
  evaluateLead,
  formatINR,
  formatTimestamp,
  generateNextLeadId,
  maskMobile,
  maskName,
  sanitizeText,
  validateLeadForm,
} from '../utils/loanEngine';

const DEFAULT_PRODUCT = LOAN_PRODUCTS[0];
const DEFAULT_BENCHMARK = PRODUCT_BENCHMARKS[DEFAULT_PRODUCT];

const INITIAL_FORM = {
  applicantName: '',
  aadhaarName: '',
  mobile: '',
  product: DEFAULT_PRODUCT,
  loanAmount: '',
  interestRate: DEFAULT_BENCHMARK.interestRate,
  tenureMonths: DEFAULT_BENCHMARK.tenureMonths,
  cibilScore: '',
  monthlyIncome: '',
  existingEmi: '',
  docs: {
    panAadhaarMatched: false,
    bankStatementVerified: false,
    addressProofAttached: false,
  },
  dpdpConsent: false,
};

export default function SalesView({ leads, onAddLead, highlightedLeadId }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submittedBanner, setSubmittedBanner] = useState(null);
  const [revealedIds, setRevealedIds] = useState({});
  const recentSectionRef = useRef(null);

  const nameMatchScore = useMemo(
    () => calculateNameSimilarity(form.applicantName, form.aadhaarName),
    [form.applicantName, form.aadhaarName]
  );

  const livePreview = useMemo(() => {
    const loanAmountRaw = String(form.loanAmount).trim();
    const rateRaw = String(form.interestRate).trim();
    const cibilRaw = String(form.cibilScore).trim();
    const incomeRaw = String(form.monthlyIncome).trim();
    const emiRaw = String(form.existingEmi).trim();

    const loanAmountNum = Number(loanAmountRaw);
    const rateNum = Number(rateRaw);
    const tenureNum = Number(form.tenureMonths);
    const cibilNum = Number(cibilRaw);
    const incomeNum = Number(incomeRaw);
    const emiNum = Number(emiRaw);

    const hasValidEmiInputs =
      loanAmountRaw !== '' &&
      !Number.isNaN(loanAmountNum) &&
      loanAmountNum > 0 &&
      rateRaw !== '' &&
      !Number.isNaN(rateNum) &&
      rateNum >= 0 &&
      tenureNum > 0;

    const proposedEmi = hasValidEmiInputs
      ? calculateReducingBalanceEmi(loanAmountNum, rateNum, tenureNum)
      : 0;

    const hasCalculableFoir =
      incomeRaw !== '' &&
      emiRaw !== '' &&
      !Number.isNaN(incomeNum) &&
      !Number.isNaN(emiNum) &&
      incomeNum > 0 &&
      emiNum >= 0;

    const totalObligation = hasCalculableFoir ? emiNum + proposedEmi : null;
    const foir =
      hasCalculableFoir && totalObligation !== null
        ? Number(((totalObligation / incomeNum) * 100).toFixed(1))
        : null;

    const cibilValid =
      cibilRaw !== '' &&
      Number.isInteger(cibilNum) &&
      cibilNum >= 300 &&
      cibilNum <= 900;

    const incomeValid =
      incomeRaw !== '' && !Number.isNaN(incomeNum) && incomeNum >= 10000;

    const emiValid = emiRaw !== '' && !Number.isNaN(emiNum) && emiNum >= 0;

    const docsCheckedCount = MANDATORY_DOCS.filter(
      (doc) => form.docs[doc.key]
    ).length;

    if (cibilValid && incomeValid && emiValid) {
      const evaluation = evaluateLead({
        cibilScore: cibilNum,
        monthlyIncome: incomeNum,
        existingEmi: emiNum,
        proposedEmi,
        docs: form.docs,
      });
      return {
        ready: true,
        hasProposedEmi: hasValidEmiInputs,
        ...evaluation,
        docsCheckedCount,
      };
    }

    const earlyRejectionReasons = [];
    if (cibilValid && cibilNum < 650) {
      earlyRejectionReasons.push('CIBIL Score below 650 minimum');
    }
    if (foir !== null && foir > 50) {
      earlyRejectionReasons.push('Combined FOIR exceeds 50% threshold');
    }

    if (earlyRejectionReasons.length > 0) {
      return {
        ready: true,
        hasProposedEmi: hasValidEmiInputs,
        status: LOAN_STATUS.REJECTED,
        proposedEmi,
        totalObligation: totalObligation ?? 0,
        foir,
        rejectionReasons: earlyRejectionReasons,
        missingDocs: [],
        docsCheckedCount,
      };
    }

    return {
      ready: false,
      hasProposedEmi: hasValidEmiInputs,
      status: null,
      proposedEmi,
      totalObligation: totalObligation ?? 0,
      foir,
      rejectionReasons: [],
      missingDocs: [],
      docsCheckedCount,
    };
  }, [
    form.loanAmount,
    form.interestRate,
    form.tenureMonths,
    form.cibilScore,
    form.monthlyIncome,
    form.existingEmi,
    form.docs,
  ]);

  const liveCibilError = useMemo(() => {
    const raw = String(form.cibilScore).trim();
    if (!raw) return errors.cibilScore || '';
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 300 || num > 900) {
      return 'CIBIL Score must be between 300 and 900.';
    }
    return '';
  }, [form.cibilScore, errors.cibilScore]);

  function clearFieldError(field) {
    if (!errors[field]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleNameFieldChange(field, rawValue) {
    const clean = sanitizeText(rawValue);
    setForm((prev) => {
      const next = { ...prev, [field]: clean };
      const score = calculateNameSimilarity(
        next.applicantName,
        next.aadhaarName
      );
      if (score !== null) {
        next.docs = {
          ...prev.docs,
          panAadhaarMatched: score >= 80,
        };
      }
      return next;
    });
    clearFieldError(field);
  }

  function handleProductChange(newProduct) {
    const benchmark = PRODUCT_BENCHMARKS[newProduct] || DEFAULT_BENCHMARK;
    setForm((prev) => ({
      ...prev,
      product: newProduct,
      interestRate: benchmark.interestRate,
      tenureMonths: benchmark.tenureMonths,
    }));
    clearFieldError('interestRate');
    clearFieldError('tenureMonths');
  }

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
  }

  function handleNumericInput(field, rawValue, maxLength) {
    const digitsOnly = rawValue.replace(/\D/g, '');
    const sliced = maxLength ? digitsOnly.slice(0, maxLength) : digitsOnly;
    handleFieldChange(field, sliced);
  }

  function handleDocToggle(docKey) {
    setForm((prev) => ({
      ...prev,
      docs: {
        ...prev.docs,
        [docKey]: !prev.docs[docKey],
      },
    }));
  }

  function toggleRevealPii(leadId) {
    setRevealedIds((prev) => ({
      ...prev,
      [leadId]: !prev[leadId],
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const validation = validateLeadForm(form);
    if (!validation.isValid) {
      setErrors(validation.errors);
      setSubmittedBanner(null);
      return;
    }

    const loanAmount = Number(form.loanAmount);
    const interestRate = Number(form.interestRate);
    const tenureMonths = Number(form.tenureMonths);
    const cibilScore = Number(form.cibilScore);
    const monthlyIncome = Number(form.monthlyIncome);
    const existingEmi = Number(form.existingEmi);

    const proposedEmi = calculateReducingBalanceEmi(
      loanAmount,
      interestRate,
      tenureMonths
    );

    const evaluation = evaluateLead({
      cibilScore,
      monthlyIncome,
      existingEmi,
      proposedEmi,
      docs: form.docs,
    });

    const newLead = {
      id: generateNextLeadId(leads),
      applicantName: sanitizeText(form.applicantName).trim(),
      mobile: form.mobile.trim(),
      product: form.product,
      loanAmount,
      interestRate,
      tenureMonths,
      cibilScore,
      monthlyIncome,
      existingEmi,
      docs: { ...form.docs },
      dpdpConsent: true,
      createdAt: new Date().toISOString(),
      ...evaluation,
    };

    onAddLead(newLead);
    setForm(INITIAL_FORM);
    setErrors({});
    setSubmittedBanner({
      id: newLead.id,
      maskedName: maskName(newLead.applicantName),
      status: newLead.status,
      foir: newLead.foir,
      proposedEmi: newLead.proposedEmi,
    });

    requestAnimationFrame(() => {
      recentSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }

  const foirBadgeClass =
    livePreview.foir === null
      ? 'bg-slate-100 text-slate-600 border-slate-200'
      : livePreview.foir <= 50
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-red-50 text-red-700 border-red-200';

  const isAadhaarAutoControlled = nameMatchScore !== null;

  return (
    <div className="space-y-4">
      {/* Live Eligibility & Combined FOIR Preview Banner */}
      <section
        aria-label="Live Eligibility and Combined FOIR Preview"
        className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#004C8F]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#004C8F]">
              Live Eligibility &amp; Combined FOIR
            </h2>
          </div>
          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
            {livePreview.docsCheckedCount}/3 Docs
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Proposed New EMI
            </span>
            <span className="text-sm font-extrabold text-[#004C8F] tabular-nums">
              {livePreview.hasProposedEmi
                ? `${formatINR(livePreview.proposedEmi)}/mo`
                : '--/mo'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Total FOIR (Cap 50%)
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${foirBadgeClass}`}
              >
                {livePreview.foir !== null ? `${livePreview.foir}%` : '--%'}
              </span>
              {livePreview.foir !== null && (
                <span className="text-[10px] text-slate-500 tabular-nums truncate">
                  {formatINR(livePreview.totalObligation)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] font-medium text-slate-500">
            Predicted Outcome:
          </span>
          {livePreview.ready && livePreview.status ? (
            <StatusBadge status={livePreview.status} compact />
          ) : (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              Enter CIBIL &amp; Income
            </span>
          )}
        </div>

        {livePreview.ready && livePreview.rejectionReasons.length > 0 && (
          <p className="rounded-lg bg-red-50 border border-red-100 px-2.5 py-1.5 text-xs font-medium text-red-700">
            Gate Alert: {livePreview.rejectionReasons.join(' • ')}
          </p>
        )}

        {livePreview.ready &&
          livePreview.status === LOAN_STATUS.HOLD &&
          livePreview.missingDocs.length > 0 && (
            <p className="rounded-lg bg-amber-50 border border-amber-100 px-2.5 py-1.5 text-xs font-medium text-amber-800">
              Pending Docs ({livePreview.missingDocs.length}):{' '}
              {livePreview.missingDocs.join(', ')}
            </p>
          )}
      </section>

      {/* Pre-Screening Form Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Field Pre-Screening Form
            </h2>
            <p className="text-xs text-slate-500">
              Instant EMI, combined FOIR &amp; DPDP-safe KYC check
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#004C8F]">
            <Lock className="h-3 w-3" />
            DPDP
          </span>
        </div>

        {/* Applicant Full Name (as per PAN) */}
        <div>
          <label
            htmlFor="applicantName"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Applicant Full Name (as per PAN){' '}
            <span className="text-[#ED232A]">*</span>
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="applicantName"
              type="text"
              autoComplete="name"
              placeholder="e.g., Vikramaditya Deshmukh"
              value={form.applicantName}
              onChange={(e) =>
                handleNameFieldChange('applicantName', e.target.value)
              }
              className={`w-full min-h-[44px] rounded-lg border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.applicantName
                  ? 'border-red-400 focus:ring-red-200'
                  : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
              }`}
            />
          </div>
          {errors.applicantName && (
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.applicantName}
            </p>
          )}
        </div>

        {/* Name on Aadhaar (Auto-Match Check) */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label
              htmlFor="aadhaarName"
              className="block text-xs font-semibold text-slate-700"
            >
              Name on Aadhaar (Auto-Match Check)
            </label>
            {nameMatchScore !== null && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  nameMatchScore >= 80
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {nameMatchScore}% {nameMatchScore >= 80 ? 'Match' : 'Mismatch'}
              </span>
            )}
          </div>
          <input
            id="aadhaarName"
            type="text"
            placeholder="Optional — verify spelling match without storing ID"
            value={form.aadhaarName}
            onChange={(e) =>
              handleNameFieldChange('aadhaarName', e.target.value)
            }
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#004C8F] focus:outline-none focus:ring-2 focus:ring-[#004C8F]/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Used transiently for similarity check; never saved to storage.
          </p>
        </div>

        {/* Mobile Number */}
        <div>
          <label
            htmlFor="mobile"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            10-Digit Mobile Number <span className="text-[#ED232A]">*</span>
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="mobile"
              type="text"
              inputMode="numeric"
              maxLength={10}
              placeholder="e.g., 9820194432"
              value={form.mobile}
              onChange={(e) => handleNumericInput('mobile', e.target.value, 10)}
              className={`w-full min-h-[44px] rounded-lg border bg-white pl-9 pr-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.mobile
                  ? 'border-red-400 focus:ring-red-200'
                  : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
              }`}
            />
          </div>
          {errors.mobile && (
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.mobile}
            </p>
          )}
        </div>

        {/* Loan Product & Requested Loan Amount */}
        <div className="grid grid-cols-1 gap-3.5">
          <div>
            <label
              htmlFor="product"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Loan Product
            </label>
            <select
              id="product"
              value={form.product}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#004C8F] focus:outline-none focus:ring-2 focus:ring-[#004C8F]/20"
            >
              {LOAN_PRODUCTS.map((product) => (
                <option key={product} value={product}>
                  {product}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="loanAmount"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Requested Loan Amount (₹) <span className="text-[#ED232A]">*</span>
            </label>
            <div className="relative">
              <IndianRupee className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="loanAmount"
                type="text"
                inputMode="numeric"
                placeholder="e.g., 350000"
                value={form.loanAmount}
                onChange={(e) =>
                  handleNumericInput('loanAmount', e.target.value)
                }
                className={`w-full min-h-[44px] rounded-lg border bg-white pl-9 pr-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.loanAmount
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
                }`}
              />
            </div>
            {errors.loanAmount && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.loanAmount}
              </p>
            )}
          </div>
        </div>

        {/* Interest Rate (% p.a.) & Tenure (Months) 2-column row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label
              htmlFor="interestRate"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Interest Rate (% p.a.) <span className="text-[#ED232A]">*</span>
            </label>
            <div className="relative">
              <Percent className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                id="interestRate"
                type="number"
                step="0.05"
                min="1"
                max="36"
                inputMode="decimal"
                value={form.interestRate}
                onChange={(e) =>
                  handleFieldChange('interestRate', e.target.value)
                }
                className={`w-full min-h-[44px] rounded-lg border bg-white pl-3 pr-8 text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 ${
                  errors.interestRate
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
                }`}
              />
            </div>
            {errors.interestRate && (
              <p className="mt-1 text-[11px] font-medium text-red-600 leading-tight">
                {errors.interestRate}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor="tenureMonths"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Tenure (Months)
            </label>
            <select
              id="tenureMonths"
              value={form.tenureMonths}
              onChange={(e) =>
                handleFieldChange('tenureMonths', Number(e.target.value))
              }
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-[#004C8F] focus:outline-none focus:ring-2 focus:ring-[#004C8F]/20"
            >
              {TENURE_OPTIONS.map((months) => (
                <option key={months} value={months}>
                  {months} months
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* CIBIL Score */}
        <div>
          <label
            htmlFor="cibilScore"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            CIBIL Score (300–900) <span className="text-[#ED232A]">*</span>
          </label>
          <input
            id="cibilScore"
            type="text"
            inputMode="numeric"
            maxLength={3}
            placeholder="e.g., 750"
            value={form.cibilScore}
            onChange={(e) =>
              handleNumericInput('cibilScore', e.target.value, 3)
            }
            className={`w-full min-h-[44px] rounded-lg border bg-white px-3 text-sm font-semibold text-slate-900 tabular-nums placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 ${
              liveCibilError
                ? 'border-red-400 focus:ring-red-200 text-red-700'
                : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
            }`}
          />
          {liveCibilError && (
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {liveCibilError}
            </p>
          )}
        </div>

        {/* Monthly Net Income & Existing Monthly EMI side-by-side */}
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label
              htmlFor="monthlyIncome"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Monthly Income (₹) <span className="text-[#ED232A]">*</span>
            </label>
            <div className="relative">
              <IndianRupee className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                id="monthlyIncome"
                type="text"
                inputMode="numeric"
                placeholder="65000"
                value={form.monthlyIncome}
                onChange={(e) =>
                  handleNumericInput('monthlyIncome', e.target.value)
                }
                className={`w-full min-h-[44px] rounded-lg border bg-white pl-7 pr-2.5 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.monthlyIncome
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
                }`}
              />
            </div>
            {errors.monthlyIncome && (
              <p className="mt-1 text-[11px] font-medium text-red-600 leading-tight">
                {errors.monthlyIncome}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor="existingEmi"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Existing EMI (₹) <span className="text-[#ED232A]">*</span>
            </label>
            <div className="relative">
              <IndianRupee className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                id="existingEmi"
                type="text"
                inputMode="numeric"
                placeholder="12000"
                value={form.existingEmi}
                onChange={(e) =>
                  handleNumericInput('existingEmi', e.target.value)
                }
                className={`w-full min-h-[44px] rounded-lg border bg-white pl-7 pr-2.5 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.existingEmi
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#004C8F] focus:ring-[#004C8F]/20'
                }`}
              />
            </div>
            {errors.existingEmi && (
              <p className="mt-1 text-[11px] font-medium text-red-600 leading-tight">
                {errors.existingEmi}
              </p>
            )}
          </div>
        </div>

        {/* Mandatory Document Verification Checklist */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <FileCheck2 className="h-4 w-4 text-[#004C8F]" />
              Mandatory Document Checklist
            </span>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {livePreview.docsCheckedCount}/3 verified
            </span>
          </div>

          <div className="space-y-2">
            {MANDATORY_DOCS.map((doc) => {
              const checked = Boolean(form.docs[doc.key]);
              const isAutoPanDoc =
                doc.key === 'panAadhaarMatched' && isAadhaarAutoControlled;

              return (
                <label
                  key={doc.key}
                  className={`flex items-center justify-between gap-2 min-h-[48px] rounded-lg border px-3 py-2.5 cursor-pointer transition-colors select-none ${
                    checked
                      ? 'border-[#004C8F] bg-[#004C8F]/5'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleDocToggle(doc.key)}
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
                    <span
                      className={`text-sm font-medium ${
                        checked ? 'text-[#004C8F]' : 'text-slate-700'
                      }`}
                    >
                      {doc.label}
                    </span>
                  </div>
                  {isAutoPanDoc && (
                    <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      Auto
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>

        {/* Mandatory DPDP Digital Consent (Section 6) */}
        <div className="pt-1">
          <label
            className={`flex items-start gap-3 min-h-[48px] rounded-lg border p-3 cursor-pointer transition-colors select-none ${
              form.dpdpConsent
                ? 'border-emerald-300 bg-emerald-50/60'
                : errors.dpdpConsent
                  ? 'border-red-400 bg-red-50/40'
                  : 'border-slate-200 bg-slate-50'
            }`}
          >
            <input
              type="checkbox"
              checked={form.dpdpConsent}
              onChange={(e) =>
                handleFieldChange('dpdpConsent', e.target.checked)
              }
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                form.dpdpConsent
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
            <span className="text-xs font-semibold text-slate-700 leading-snug">
              Customer Digital Consent Obtained (DPDP Act 2023 – Credit &amp; KYC
              Pre-Screening Only) <span className="text-[#ED232A]">*</span>
            </span>
          </label>
          {errors.dpdpConsent && (
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errors.dpdpConsent}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-lg bg-[#004C8F] px-4 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#003b70] active:bg-[#002f5a] cursor-pointer"
        >
          Run Pre-Screen &amp; Log Lead
        </button>
      </form>

      {/* Success Banner on Lead Logging */}
      {submittedBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 shadow-xs"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-bold text-sm">
              Lead Logged:{' '}
              <span className="tabular-nums">{submittedBanner.id}</span>
            </p>
            <p className="mt-0.5 text-emerald-800">
              {submittedBanner.maskedName} • New EMI{' '}
              <span className="font-semibold tabular-nums">
                {formatINR(submittedBanner.proposedEmi)}
              </span>{' '}
              • FOIR{' '}
              <span className="font-semibold tabular-nums">
                {submittedBanner.foir}%
              </span>{' '}
              •{' '}
              <span className="font-bold">{submittedBanner.status}</span>
            </p>
          </div>
        </div>
      )}

      {/* Recent Field Submissions List */}
      <section ref={recentSectionRef} className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-bold text-slate-900">
            Recent Field Submissions
          </h2>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
            {leads.length} Leads
          </span>
        </div>

        {leads.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xs">
            <ShieldCheck className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              No field leads logged yet
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Submit a pre-screening check above or tap Reset Demo in the header.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {leads.map((lead) => {
              const isHighlighted = highlightedLeadId === lead.id;
              const isRevealed = Boolean(revealedIds[lead.id]);
              const foirHigh = lead.foir > 50;

              return (
                <article
                  key={lead.id}
                  className={`rounded-xl border bg-white p-3.5 shadow-xs transition-all space-y-2.5 ${
                    isHighlighted
                      ? 'border-[#004C8F] ring-2 ring-[#004C8F]/25'
                      : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#004C8F] tabular-nums">
                          {lead.id}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatTimestamp(lead.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-bold text-slate-900 truncate">
                        {isRevealed
                          ? lead.applicantName
                          : maskName(lead.applicantName)}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {isRevealed ? lead.mobile : maskMobile(lead.mobile)} •{' '}
                        {lead.product}
                      </p>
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
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        PII Audit Unmasked
                      </span>
                    )}
                  </div>

                  {/* Metrics Strip */}
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 px-2.5 py-2 border border-slate-100">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        CIBIL
                      </span>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          lead.cibilScore < 650
                            ? 'text-red-600'
                            : 'text-slate-800'
                        }`}
                      >
                        {lead.cibilScore}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Total FOIR
                      </span>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          foirHigh ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {lead.foir}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        New EMI
                      </span>
                      <span className="text-xs font-bold text-slate-800 tabular-nums">
                        {formatINR(lead.proposedEmi ?? 0)}
                      </span>
                    </div>
                  </div>

                  {/* Transparency Strip: Missing Docs or Rejection Reasons */}
                  {lead.status === LOAN_STATUS.REJECTED &&
                    lead.rejectionReasons?.length > 0 && (
                      <div className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Rejected: </span>
                          {lead.rejectionReasons.join(' • ')}
                        </div>
                      </div>
                    )}

                  {lead.status === LOAN_STATUS.HOLD &&
                    lead.missingDocs?.length > 0 && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
                        <span className="font-bold">Missing Docs: </span>
                        {lead.missingDocs.join(', ')}
                      </div>
                    )}

                  {lead.status === LOAN_STATUS.READY && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>All 3 mandatory KYC &amp; income checks verified</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
