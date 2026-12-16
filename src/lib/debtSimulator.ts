export interface SimulatedDebtAccount {
  id: string;
  title: string;
  balance: number;
  annualRatePct: number;
  minPayment: number;
}

export type PayoffStrategy = 'avalanche' | 'snowball';

export interface PayoffAccountMilestone {
  id: string;
  title: string;
  initialBalance: number;
  annualRatePct: number;
  payoffMonth: number;
  payoffLabel: string;
  totalInterestPaid: number;
}

export interface DebtPayoffSimulationResult {
  strategy: PayoffStrategy;
  monthsToPayoff: number;
  payoffLabel: string;
  totalPaid: number;
  totalInterestPaid: number;
  baselineMonths: number;
  baselineInterest: number;
  monthsSaved: number;
  interestSaved: number;
  cappedAtLimit: boolean;
  payoffOrder: PayoffAccountMilestone[];
}

function formatFutureMonthLabel(monthsAhead: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + Math.max(0, monthsAhead), 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    year: 'numeric',
  }).format(target);
}

function runSingleStrategyPass(params: {
  accounts: SimulatedDebtAccount[];
  strategy: PayoffStrategy;
  extraMonthly: number;
  oneTimeLumpSum: number;
  maxMonths?: number;
}): {
  monthsToPayoff: number;
  totalPaid: number;
  totalInterestPaid: number;
  cappedAtLimit: boolean;
  payoffOrder: PayoffAccountMilestone[];
} {
  const maxMonths = params.maxMonths ?? 360;
  const active = params.accounts
    .filter((a) => a.balance > 0)
    .map((a) => ({
      id: a.id,
      title: a.title,
      initialBalance: a.balance,
      remaining: a.balance,
      annualRatePct: Math.max(0, a.annualRatePct),
      minPayment: Math.max(0, a.minPayment),
      interestAccrued: 0,
      paidOffMonth: 0,
    }));

  if (active.length === 0) {
    return {
      monthsToPayoff: 0,
      totalPaid: 0,
      totalInterestPaid: 0,
      cappedAtLimit: false,
      payoffOrder: [],
    };
  }

  const sortTargets = (list: typeof active) => {
    return [...list]
      .filter((a) => a.remaining > 0.5)
      .sort((a, b) => {
        if (params.strategy === 'avalanche') {
          if (b.annualRatePct !== a.annualRatePct) return b.annualRatePct - a.annualRatePct;
          return a.remaining - b.remaining;
        }
        if (a.remaining !== b.remaining) return a.remaining - b.remaining;
        return b.annualRatePct - a.annualRatePct;
      });
  };

  let month = 0;
  let totalPaid = 0;
  let totalInterestPaid = 0;
  let pendingLumpSum = Math.max(0, params.oneTimeLumpSum);

  // Total committed monthly budget stays constant as individual debts finish (true snowball/avalanche rollover)
  const baseMonthlyMinSum = active.reduce((s, a) => s + a.minPayment, 0);
  const monthlyBudget = baseMonthlyMinSum + Math.max(0, params.extraMonthly);

  while (active.some((a) => a.remaining > 0.5) && month < maxMonths) {
    month += 1;

    // 1. Accrue monthly interest
    for (const acc of active) {
      if (acc.remaining <= 0.5) continue;
      const monthlyRate = acc.annualRatePct / 100 / 12;
      const interest = acc.remaining * monthlyRate;
      acc.remaining += interest;
      acc.interestAccrued += interest;
      totalInterestPaid += interest;
    }

    let availablePool = monthlyBudget + pendingLumpSum;
    pendingLumpSum = 0;

    // 2. Pay required minimum on each active debt first
    for (const acc of active) {
      if (acc.remaining <= 0.5) continue;
      const minPay = acc.minPayment > 0 ? acc.minPayment : acc.remaining;
      const payment = Math.min(acc.remaining, Math.min(minPay, availablePool));
      acc.remaining -= payment;
      availablePool -= payment;
      totalPaid += payment;
      if (acc.remaining <= 0.5) {
        acc.remaining = 0;
        if (acc.paidOffMonth === 0) acc.paidOffMonth = month;
      }
    }

    // 3. Apply remaining pool (extra + rolled-over minimums + lump sum) in priority order
    if (availablePool > 0.5) {
      const priorityList = sortTargets(active);
      for (const acc of priorityList) {
        if (availablePool <= 0.5) break;
        const extraPay = Math.min(acc.remaining, availablePool);
        acc.remaining -= extraPay;
        availablePool -= extraPay;
        totalPaid += extraPay;
        if (acc.remaining <= 0.5) {
          acc.remaining = 0;
          if (acc.paidOffMonth === 0) acc.paidOffMonth = month;
        }
      }
    }
  }

  const cappedAtLimit = active.some((a) => a.remaining > 0.5);

  const payoffOrder: PayoffAccountMilestone[] = [...active]
    .sort((a, b) => {
      const ma = a.paidOffMonth || maxMonths + 1;
      const mb = b.paidOffMonth || maxMonths + 1;
      return ma - mb;
    })
    .map((acc) => ({
      id: acc.id,
      title: acc.title,
      initialBalance: acc.initialBalance,
      annualRatePct: acc.annualRatePct,
      payoffMonth: acc.paidOffMonth || maxMonths,
      payoffLabel: acc.paidOffMonth ? formatFutureMonthLabel(acc.paidOffMonth) : `>${maxMonths} bln`,
      totalInterestPaid: Math.round(acc.interestAccrued),
    }));

  return {
    monthsToPayoff: month,
    totalPaid: Math.round(totalPaid),
    totalInterestPaid: Math.round(totalInterestPaid),
    cappedAtLimit,
    payoffOrder,
  };
}

export function compareDebtStrategies(params: {
  accounts: SimulatedDebtAccount[];
  extraMonthly: number;
  oneTimeLumpSum: number;
}): {
  avalanche: DebtPayoffSimulationResult;
  snowball: DebtPayoffSimulationResult;
  baselineMonths: number;
  baselineInterest: number;
} {
  const baseline = runSingleStrategyPass({
    accounts: params.accounts,
    strategy: 'avalanche',
    extraMonthly: 0,
    oneTimeLumpSum: 0,
  });

  const runAvalanche = runSingleStrategyPass({
    accounts: params.accounts,
    strategy: 'avalanche',
    extraMonthly: params.extraMonthly,
    oneTimeLumpSum: params.oneTimeLumpSum,
  });

  const runSnowball = runSingleStrategyPass({
    accounts: params.accounts,
    strategy: 'snowball',
    extraMonthly: params.extraMonthly,
    oneTimeLumpSum: params.oneTimeLumpSum,
  });

  return {
    baselineMonths: baseline.monthsToPayoff,
    baselineInterest: baseline.totalInterestPaid,
    avalanche: {
      strategy: 'avalanche',
      ...runAvalanche,
      payoffLabel: runAvalanche.cappedAtLimit
        ? '> 30 tahun'
        : formatFutureMonthLabel(runAvalanche.monthsToPayoff),
      baselineMonths: baseline.monthsToPayoff,
      baselineInterest: baseline.totalInterestPaid,
      monthsSaved: Math.max(0, baseline.monthsToPayoff - runAvalanche.monthsToPayoff),
      interestSaved: Math.max(0, baseline.totalInterestPaid - runAvalanche.totalInterestPaid),
    },
    snowball: {
      strategy: 'snowball',
      ...runSnowball,
      payoffLabel: runSnowball.cappedAtLimit
        ? '> 30 tahun'
        : formatFutureMonthLabel(runSnowball.monthsToPayoff),
      baselineMonths: baseline.monthsToPayoff,
      baselineInterest: baseline.totalInterestPaid,
      monthsSaved: Math.max(0, baseline.monthsToPayoff - runSnowball.monthsToPayoff),
      interestSaved: Math.max(0, baseline.totalInterestPaid - runSnowball.totalInterestPaid),
    },
  };
}
