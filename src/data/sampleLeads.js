import {
  calculateReducingBalanceEmi,
  evaluateLead,
} from '../utils/loanEngine.js';

const RAW_SAMPLE_LEADS = [
  {
    id: 'HDFC-2026-1044',
    applicantName: 'Amit Verma',
    mobile: '9910283746',
    product: 'Auto / Two-Wheeler Loan',
    loanAmount: 180000,
    interestRate: 9.4,
    tenureMonths: 48,
    cibilScore: 615,
    monthlyIncome: 38000,
    existingEmi: 21500,
    docs: {
      panAadhaarMatched: true,
      bankStatementVerified: true,
      addressProofAttached: true,
    },
    dpdpConsent: true,
    createdAt: '2026-12-09T12:10:00+05:30',
  },
  {
    id: 'HDFC-2026-1043',
    applicantName: 'Sneha Kulkarni',
    mobile: '9765432109',
    product: 'Home Loan',
    loanAmount: 2500000,
    interestRate: 8.75,
    tenureMonths: 240,
    cibilScore: 785,
    monthlyIncome: 95000,
    existingEmi: 18000,
    docs: {
      panAadhaarMatched: false,
      bankStatementVerified: true,
      addressProofAttached: false,
    },
    dpdpConsent: true,
    createdAt: '2026-12-09T11:20:00+05:30',
  },
  {
    id: 'HDFC-2026-1042',
    applicantName: 'Priya Nair',
    mobile: '9820194432',
    product: 'Business Loan',
    loanAmount: 800000,
    interestRate: 14.5,
    tenureMonths: 48,
    cibilScore: 742,
    monthlyIncome: 110000,
    existingEmi: 28000,
    docs: {
      panAadhaarMatched: true,
      bankStatementVerified: false,
      addressProofAttached: true,
    },
    dpdpConsent: true,
    createdAt: '2026-12-09T10:05:00+05:30',
  },
  {
    id: 'HDFC-2026-1041',
    applicantName: 'Rajesh Sharma',
    mobile: '9830412890',
    product: 'Personal Loan',
    loanAmount: 350000,
    interestRate: 10.85,
    tenureMonths: 36,
    cibilScore: 768,
    monthlyIncome: 65000,
    existingEmi: 12000,
    docs: {
      panAadhaarMatched: true,
      bankStatementVerified: true,
      addressProofAttached: true,
    },
    dpdpConsent: true,
    createdAt: '2026-12-09T09:15:00+05:30',
  },
];

export function createSampleLeads() {
  return RAW_SAMPLE_LEADS.map((lead) => {
    const proposedEmi = calculateReducingBalanceEmi(
      lead.loanAmount,
      lead.interestRate,
      lead.tenureMonths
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
      docs: { ...lead.docs },
      ...evaluation,
    };
  });
}
