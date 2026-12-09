export const STORAGE_KEY = 'hdfc_quick_verify_leads_v1';

export const LOAN_STATUS = {
  READY: 'Ready for Approval',
  HOLD: 'Hold - Incomplete Docs',
  REJECTED: 'Rejected - High Risk',
};

export const LOAN_PRODUCTS = [
  'Personal Loan',
  'Business Loan',
  'Home Loan',
  'Auto / Two-Wheeler Loan',
];

export const PRODUCT_BENCHMARKS = {
  'Personal Loan': { interestRate: '10.85', tenureMonths: 36 },
  'Business Loan': { interestRate: '14.50', tenureMonths: 36 },
  'Home Loan': { interestRate: '8.75', tenureMonths: 240 },
  'Auto / Two-Wheeler Loan': { interestRate: '9.40', tenureMonths: 48 },
};

export const TENURE_OPTIONS = [12, 24, 36, 48, 60, 120, 240];

export const MANDATORY_DOCS = [
  {
    key: 'panAadhaarMatched',
    label: 'PAN–Aadhaar Name & DOB Matched',
    shortLabel: 'PAN–Aadhaar KYC',
  },
  {
    key: 'bankStatementVerified',
    label: '6-Month Bank Statement Verified',
    shortLabel: '6M Bank Statement',
  },
  {
    key: 'addressProofAttached',
    label: 'Current Address Proof Attached',
    shortLabel: 'Address Proof',
  },
];

/**
 * Strips angle brackets to neutralize basic HTML/XSS injection in text inputs.
 */
export function sanitizeText(value) {
  return String(value ?? '').replace(/[<>]/g, '');
}

/**
 * Computes monthly reducing-balance EMI rounded to nearest rupee.
 */
export function calculateReducingBalanceEmi(
  principal,
  annualRate,
  tenureMonths
) {
  const p = Number(principal);
  const r = Number(annualRate);
  const n = Number(tenureMonths);

  if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(n) || n <= 0) {
    return 0;
  }

  const monthlyRate = r / (12 * 100);
  if (monthlyRate === 0) {
    return Math.round(p / n);
  }

  const factor = Math.pow(1 + monthlyRate, n);
  return Math.round((p * monthlyRate * factor) / (factor - 1));
}

/**
 * Evaluates a retail loan lead using strict HDFC Quick-Verify gating order:
 * 1. Credit & Combined FOIR Gate (CIBIL < 650 or Combined FOIR > 50%)
 * 2. Document Completeness Gate (all 3 mandatory KYC/income docs required)
 * 3. Approval Gate
 */
export function evaluateLead({
  cibilScore,
  monthlyIncome,
  existingEmi,
  proposedEmi = 0,
  docs,
}) {
  const cibil = Number(cibilScore);
  const income = Number(monthlyIncome);
  const emi = Number(existingEmi);
  const newEmi = Number(proposedEmi) || 0;

  const totalObligation = emi + newEmi;
  const foir =
    income > 0 ? Number(((totalObligation / income) * 100).toFixed(1)) : 0;

  const rejectionReasons = [];
  if (cibil < 650) {
    rejectionReasons.push('CIBIL Score below 650 minimum');
  }
  if (foir > 50) {
    rejectionReasons.push('Combined FOIR exceeds 50% threshold');
  }

  if (rejectionReasons.length > 0) {
    return {
      status: LOAN_STATUS.REJECTED,
      proposedEmi: newEmi,
      totalObligation,
      foir,
      rejectionReasons,
      missingDocs: [],
    };
  }

  const missingDocs = MANDATORY_DOCS.filter((doc) => !docs?.[doc.key]).map(
    (doc) => doc.label
  );

  if (missingDocs.length > 0) {
    return {
      status: LOAN_STATUS.HOLD,
      proposedEmi: newEmi,
      totalObligation,
      foir,
      rejectionReasons: [],
      missingDocs,
    };
  }

  return {
    status: LOAN_STATUS.READY,
    proposedEmi: newEmi,
    totalObligation,
    foir,
    rejectionReasons: [],
    missingDocs: [],
  };
}

/**
 * Validates all pre-screening form fields before submission.
 */
export function validateLeadForm(form) {
  const errors = {};

  const trimmedName = sanitizeText(form.applicantName).trim();
  if (trimmedName.length < 2) {
    errors.applicantName = 'Enter applicant full name (min 2 characters).';
  }

  const mobile = String(form.mobile || '').trim();
  if (!/^\d{10}$/.test(mobile)) {
    errors.mobile = 'Enter a valid 10-digit mobile number.';
  }

  const loanAmountRaw = String(form.loanAmount ?? '').trim();
  const loanAmount = Number(loanAmountRaw);
  if (!loanAmountRaw || Number.isNaN(loanAmount) || loanAmount < 10000) {
    errors.loanAmount = 'Loan amount must be at least ₹10,000.';
  }

  const rateRaw = String(form.interestRate ?? '').trim();
  const rate = Number(rateRaw);
  if (!rateRaw || Number.isNaN(rate) || rate < 1 || rate > 36) {
    errors.interestRate = 'Interest rate must be between 1% and 36%.';
  }

  const tenure = Number(form.tenureMonths);
  if (!Number.isInteger(tenure) || tenure < 1) {
    errors.tenureMonths = 'Select a valid loan tenure.';
  }

  const cibilRaw = String(form.cibilScore ?? '').trim();
  const cibil = Number(cibilRaw);
  if (!cibilRaw || !Number.isInteger(cibil) || cibil < 300 || cibil > 900) {
    errors.cibilScore = 'CIBIL score must be a whole number between 300 and 900.';
  }

  const incomeRaw = String(form.monthlyIncome ?? '').trim();
  const income = Number(incomeRaw);
  if (!incomeRaw || Number.isNaN(income) || income < 10000) {
    errors.monthlyIncome = 'Monthly net income must be at least ₹10,000.';
  }

  const emiRaw = String(form.existingEmi ?? '').trim();
  const emi = Number(emiRaw);
  if (emiRaw === '' || Number.isNaN(emi) || emi < 0) {
    errors.existingEmi = 'Existing monthly EMI must be ₹0 or higher.';
  }

  if (!form.dpdpConsent) {
    errors.dpdpConsent =
      'Customer digital consent under DPDP Act 2023 is mandatory.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function normalizeNameTokens(raw) {
  return sanitizeText(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Computes normalized token/character similarity percentage (0-100)
 * between PAN Name and Aadhaar Name for smart KYC auto-matching.
 */
export function calculateNameSimilarity(panName, aadhaarName) {
  const panTokens = normalizeNameTokens(panName);
  const aadhaarTokens = normalizeNameTokens(aadhaarName);

  if (panTokens.length === 0 || aadhaarTokens.length === 0) {
    return null;
  }

  const sortedPan = [...panTokens].sort().join(' ');
  const sortedAadhaar = [...aadhaarTokens].sort().join(' ');

  if (sortedPan === sortedAadhaar) {
    return 100;
  }

  const maxLen = Math.max(sortedPan.length, sortedAadhaar.length);
  const charSimilarity =
    maxLen > 0 ? 1 - levenshteinDistance(sortedPan, sortedAadhaar) / maxLen : 0;

  // Soft token Jaccard: count token matches when individual token similarity >= 0.75
  const usedIndices = new Set();
  let matchedTokenScore = 0;

  for (const tokenA of panTokens) {
    let bestScore = 0;
    let bestIdx = -1;
    for (let idx = 0; idx < aadhaarTokens.length; idx++) {
      if (usedIndices.has(idx)) continue;
      const tokenB = aadhaarTokens[idx];
      const tokMax = Math.max(tokenA.length, tokenB.length);
      const tokSim =
        tokMax > 0 ? 1 - levenshteinDistance(tokenA, tokenB) / tokMax : 0;
      if (tokSim > bestScore) {
        bestScore = tokSim;
        bestIdx = idx;
      }
    }
    if (bestScore >= 0.75 && bestIdx !== -1) {
      usedIndices.add(bestIdx);
      matchedTokenScore += bestScore;
    }
  }

  const totalUniqueTokens =
    panTokens.length + aadhaarTokens.length - usedIndices.size;
  const softJaccard =
    totalUniqueTokens > 0 ? matchedTokenScore / totalUniqueTokens : 0;

  const combined = 0.65 * charSimilarity + 0.35 * softJaccard;
  return Math.max(0, Math.min(100, Math.round(combined * 100)));
}

/**
 * Masks full name for DPDP Act 2023 shoulder-surfing protection
 * (e.g., "Rajesh Sharma" -> "R****h S****a").
 */
export function maskName(name) {
  const cleaned = sanitizeText(name).trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((part) => {
      if (part.length <= 1) return '*';
      if (part.length === 2) return `${part[0]}*`;
      return `${part[0]}${'*'.repeat(part.length - 2)}${part[part.length - 1]}`;
    })
    .join(' ');
}

/**
 * Masks 10-digit mobile number for DPDP Act 2023 privacy
 * (e.g., "9830412890" -> "XXXXXX2890").
 */
export function maskMobile(mobile) {
  const digits = String(mobile ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 4) return '*'.repeat(digits.length);
  return `${'X'.repeat(digits.length - 4)}${digits.slice(-4)}`;
}

/**
 * Formats numbers using Indian numbering system (e.g., ₹1,25,000).
 */
export function formatINR(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return '₹0';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

/**
 * Formats an ISO timestamp for compact mobile cards.
 */
export function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Generates the next sequential Lead ID (e.g., HDFC-2026-1045).
 */
export function generateNextLeadId(leads) {
  let maxSeq = 1040;
  for (const lead of leads) {
    const match = /^HDFC-2026-(\d+)$/.exec(lead.id || '');
    if (match) {
      const seq = Number(match[1]);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  return `HDFC-2026-${maxSeq + 1}`;
}
