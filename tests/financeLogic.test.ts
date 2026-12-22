import test from 'node:test';
import assert from 'node:assert/strict';
import { detectCsvAutoMatches } from '../src/lib/csvAutoMatcher.ts';
import { computeBudgetRolloverByCategory } from '../src/lib/budgetRollover.ts';
import { computeHaulProgress, HIJRI_YEAR_DAYS } from '../src/lib/zakatHaulStorage.ts';
import { compareDebtStrategies } from '../src/lib/debtSimulator.ts';
import { calculateItemizedSplit } from '../src/lib/splitBillItemized.ts';
import type { ImportedTransactionDraft } from '../src/lib/csvImporter.ts';
import type {
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FundingSource,
  TransactionItem,
} from '../src/types/finance.ts';

test('detectCsvAutoMatches detects opposing internal transfer pairs, reminders, and active debts', () => {
  const drafts: ImportedTransactionDraft[] = [
    {
      id: 'd1',
      selected: true,
      type: 'expense',
      category: 'Lainnya',
      subCategory: '',
      tags: [],
      amount: 500_000,
      description: 'Transfer ke rekening mandiri',
      transactionDate: '2026-12-10',
      memberName: 'Ayah',
    },
    {
      id: 'd2',
      selected: true,
      type: 'income',
      category: 'Lainnya',
      subCategory: '',
      tags: [],
      amount: 500_000,
      description: 'Dana masuk dari BCA Utama',
      transactionDate: '2026-12-11',
      memberName: 'Ayah',
    },
    {
      id: 'd3',
      selected: true,
      type: 'expense',
      category: 'Tagihan',
      subCategory: '',
      tags: [],
      amount: 350_000,
      description: 'Bayar Internet Indihome Bulanan',
      transactionDate: '2026-12-12',
      memberName: 'Ayah',
    },
    {
      id: 'd4',
      selected: true,
      type: 'expense',
      category: 'Cicilan',
      subCategory: '',
      tags: [],
      amount: 1_200_000,
      description: 'Cicilan motor BCA Finance',
      transactionDate: '2026-12-15',
      memberName: 'Ayah',
    },
  ];

  const sources: FundingSource[] = [
    { id: 's1', ownerId: 'u1', name: 'BCA Utama', accountType: 'bank', initialBalance: 10_000_000 },
    { id: 's2', ownerId: 'u1', name: 'Mandiri', accountType: 'bank', initialBalance: 5_000_000 },
  ];

  const reminders: BillReminder[] = [
    {
      id: 'r1',
      ownerId: 'u1',
      title: 'Internet Indihome',
      category: 'Tagihan',
      amount: 350_000,
      dueDay: 15,
      remindDaysBefore: 3,
      fundingSourceId: 's1',
      fundingSourceName: 'BCA Utama',
      isActive: true,
      lastPaidMonth: '',
    },
  ];

  const debts: DebtReceivableItem[] = [
    {
      id: 'debt1',
      kind: 'debt',
      counterparty: 'BCA Finance',
      title: 'Cicilan Motor',
      totalAmount: 12_000_000,
      paidAmount: 2_400_000,
      dueDate: '2027-06-15',
      notes: '',
      payments: [],
      createdAt: '2026-01-01',
    },
  ];

  const matches = detectCsvAutoMatches(drafts, sources, reminders, debts);
  assert.equal(matches.d1?.isSuspectedInternalTransfer, true);
  assert.equal(matches.d2?.isSuspectedInternalTransfer, true);
  assert.equal(matches.d3?.matchedReminder?.id, 'r1');
  assert.equal(matches.d4?.matchedDebt?.id, 'debt1');
});

test('computeBudgetRolloverByCategory respects includeDeficit flag', () => {
  const budgets: CategoryBudget[] = [
    { id: 'b1', ownerId: 'u1', category: 'Belanja Dapur', monthlyLimit: 2_000_000 },
    { id: 'b2', ownerId: 'u1', category: 'Transportasi', monthlyLimit: 500_000 },
  ];

  const txs: TransactionItem[] = [
    {
      id: 't1',
      ownerId: 'u1',
      type: 'expense',
      category: 'Belanja Dapur',
      amount: 1_500_000,
      fundingSourceId: 's1',
      fundingSourceName: 'BCA',
      description: 'Belanja',
      transactionDate: '2026-11-10',
      memberName: 'Ibu',
    },
    {
      id: 't2',
      ownerId: 'u1',
      type: 'expense',
      category: 'Transportasi',
      amount: 700_000,
      fundingSourceId: 's1',
      fundingSourceName: 'BCA',
      description: 'BBM',
      transactionDate: '2026-11-14',
      memberName: 'Ayah',
    },
  ];

  const surplusOnly = computeBudgetRolloverByCategory('2026-12', budgets, txs, false);
  assert.equal(surplusOnly.prevMonthKey, '2026-11');
  assert.equal(surplusOnly.byCategory['Belanja Dapur']?.carryAmount, 500_000);
  assert.equal(surplusOnly.byCategory.Transportasi?.carryAmount, 0);
  assert.equal(surplusOnly.totalCarry, 500_000);

  const withDeficit = computeBudgetRolloverByCategory('2026-12', budgets, txs, true);
  assert.equal(withDeficit.byCategory.Transportasi?.carryAmount, -200_000);
  assert.equal(withDeficit.totalCarry, 300_000);
});

test('computeHaulProgress computes 354-day Hijri haul status correctly', () => {
  const empty = computeHaulProgress('');
  assert.equal(empty.elapsedDays, 0);
  assert.equal(empty.remainingDays, HIJRI_YEAR_DAYS);
  assert.equal(empty.isDue, false);

  const oldDate = new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10);
  const due = computeHaulProgress(oldDate);
  assert.equal(due.isDue, true);
  assert.equal(due.progressPercent, 100);
  assert.equal(due.remainingDays, 0);

  const recentDate = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
  const active = computeHaulProgress(recentDate);
  assert.equal(active.isDue, false);
  assert.ok(active.elapsedDays >= 9 && active.elapsedDays <= 11);
  assert.equal(active.elapsedDays + active.remainingDays, HIJRI_YEAR_DAYS);
});

test('compareDebtStrategies saves months and interest with extra payment', () => {
  const result = compareDebtStrategies({
    accounts: [
      {
        id: 'acc1',
        title: 'Kartu Kredit',
        balance: 10_000_000,
        annualRatePct: 24,
        minPayment: 1_000_000,
      },
      {
        id: 'acc2',
        title: 'KTA',
        balance: 5_000_000,
        annualRatePct: 12,
        minPayment: 600_000,
      },
    ],
    extraMonthly: 500_000,
    oneTimeLumpSum: 0,
  });

  assert.ok(result.avalanche.monthsToPayoff < result.baselineMonths);
  assert.ok(result.avalanche.interestSaved > 0);
  assert.ok(result.avalanche.totalInterestPaid <= result.snowball.totalInterestPaid);
});

test('calculateItemizedSplit distributes shared items, tax, delivery, and discount accurately', () => {
  const res = calculateItemizedSplit(
    [
      { id: 'p1', name: 'Ayah', phone: '628111' },
      { id: 'p2', name: 'Ibu', phone: '628222' },
    ],
    [
      { id: 'i1', name: 'Nasi Goreng', unitPrice: 50_000, qty: 2, assigneeIds: ['p1', 'p2'] },
      { id: 'i2', name: 'Kopi', unitPrice: 20_000, qty: 1, assigneeIds: ['p1'] },
    ],
    { taxPct: 10, servicePct: 0, deliveryFee: 10_000, discountAmount: 2_000 },
  );

  assert.equal(res.itemsGrandSubtotal, 120_000);
  assert.equal(res.totalTax, 12_000);
  assert.equal(res.totalDelivery, 10_000);
  assert.equal(res.totalDiscount, 2_000);
  assert.equal(res.grandTotal, 140_000);
  const sumPerPerson = res.perPerson.reduce((s, p) => s + p.finalTotal, 0);
  assert.equal(sumPerPerson, res.grandTotal);
  assert.equal(res.unassignedCount, 0);
});

test('calculateItemizedSplit reconciles odd-rupiah rounding and counts unassigned items', () => {
  const res = calculateItemizedSplit(
    [
      { id: 'p1', name: 'Ayah', phone: '' },
      { id: 'p2', name: 'Ibu', phone: '' },
      { id: 'p3', name: 'Anak', phone: '' },
    ],
    [
      { id: 'i1', name: 'Pizza Keluarga', unitPrice: 100_000, qty: 1, assigneeIds: ['p1', 'p2', 'p3'] },
      { id: 'i2', name: 'Belum dipilih', unitPrice: 25_000, qty: 1, assigneeIds: [] },
    ],
    { taxPct: 11, servicePct: 5, deliveryFee: 10_001, discountAmount: 5_000 },
  );

  assert.equal(res.itemsGrandSubtotal, 100_000);
  assert.equal(res.unassignedCount, 1);
  assert.equal(res.grandTotal, 100_000 + 11_000 + 5_000 + 10_001 - 5_000);
  const sumPerPerson = res.perPerson.reduce((s, p) => s + p.finalTotal, 0);
  assert.equal(sumPerPerson, res.grandTotal);
});

test('calculateItemizedSplit clamps discount so grandTotal never goes negative', () => {
  const res = calculateItemizedSplit(
    [{ id: 'p1', name: 'Ayah', phone: '' }],
    [{ id: 'i1', name: 'Es Teh', unitPrice: 10_000, qty: 1, assigneeIds: ['p1'] }],
    { taxPct: 0, servicePct: 0, deliveryFee: 0, discountAmount: 50_000 },
  );

  assert.equal(res.totalDiscount, 10_000);
  assert.equal(res.grandTotal, 0);
  assert.equal(res.perPerson[0]?.finalTotal, 0);
});

test('compareDebtStrategies handles empty accounts and lump-sum payoff safely', () => {
  const empty = compareDebtStrategies({
    accounts: [],
    extraMonthly: 500_000,
    oneTimeLumpSum: 0,
  });
  assert.equal(empty.baselineMonths, 0);
  assert.equal(empty.avalanche.monthsToPayoff, 0);
  assert.equal(empty.snowball.totalInterestPaid, 0);

  const lumpSum = compareDebtStrategies({
    accounts: [
      { id: 'd1', title: 'Paylater', balance: 2_000_000, annualRatePct: 24, minPayment: 300_000 },
    ],
    extraMonthly: 0,
    oneTimeLumpSum: 5_000_000,
  });
  assert.equal(lumpSum.avalanche.monthsToPayoff, 1);
  assert.ok(lumpSum.avalanche.monthsSaved >= 1);
  assert.ok(lumpSum.avalanche.interestSaved > 0);
});

test('computeBudgetRolloverByCategory ignores zero-limit budgets and unrelated months', () => {
  const budgets: CategoryBudget[] = [
    { id: 'b1', ownerId: 'u1', category: 'Belanja Dapur', monthlyLimit: 0 },
    { id: 'b2', ownerId: 'u1', category: 'Pendidikan', monthlyLimit: 1_000_000 },
  ];
  const txs: TransactionItem[] = [
    {
      id: 't1',
      ownerId: 'u1',
      type: 'expense',
      category: 'Pendidikan',
      amount: 400_000,
      fundingSourceId: 's1',
      fundingSourceName: 'BCA',
      description: 'Les',
      transactionDate: '2026-10-12',
      memberName: 'Anak',
    },
    {
      id: 't2',
      ownerId: 'u1',
      type: 'income',
      category: 'Gaji',
      amount: 5_000_000,
      fundingSourceId: 's1',
      fundingSourceName: 'BCA',
      description: 'Gaji',
      transactionDate: '2026-11-01',
      memberName: 'Ayah',
    },
  ];

  const res = computeBudgetRolloverByCategory('2026-12', budgets, txs, true);
  assert.equal(res.byCategory['Belanja Dapur'], undefined);
  assert.equal(res.byCategory.Pendidikan?.prevSpent, 0);
  assert.equal(res.byCategory.Pendidikan?.carryAmount, 1_000_000);
  assert.equal(res.totalCarry, 1_000_000);
});

