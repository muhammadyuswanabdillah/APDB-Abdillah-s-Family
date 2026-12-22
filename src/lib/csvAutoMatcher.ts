import { ImportedTransactionDraft } from './csvImporter';
import { BillReminder, DebtReceivableItem, FundingSource } from '../types/finance';

export interface DraftAutoMatchInfo {
  isSuspectedInternalTransfer: boolean;
  transferReason?: string;
  matchedReminder?: { id: string; title: string; dueDay: number };
  matchedDebt?: { id: string; title: string; counterparty: string };
}

const TRANSFER_KEYWORDS = [
  'pindah buku',
  'transfer ke rek',
  'transfer antar',
  'top up gopay',
  'topup gopay',
  'top up ovo',
  'topup ovo',
  'top up dana',
  'topup dana',
  'top up shopeepay',
  'topup shopeepay',
  'top up linkaja',
  'topup linkaja',
  'isi saldo',
  'tarik tunai',
  'setor tunai',
];

function dateDiffDays(a: string, b: string): number {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 999;
  return Math.abs(Math.round((ta - tb) / 86_400_000));
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

export function detectCsvAutoMatches(
  drafts: ImportedTransactionDraft[],
  fundingSources: FundingSource[],
  reminders: BillReminder[],
  debts: DebtReceivableItem[],
): Record<string, DraftAutoMatchInfo> {
  const result: Record<string, DraftAutoMatchInfo> = {};

  // Build lowercased funding source keywords (skip ultra-generic names)
  const sourceKeywords = fundingSources
    .map((s) => s.name.trim().toLowerCase())
    .filter((name) => name.length >= 3 && !['bank', 'kas', 'cash', 'tunai', 'dompet'].includes(name));

  // Pre-group drafts by exact amount for opposing debit/credit pair detection
  const byAmount = new Map<number, ImportedTransactionDraft[]>();
  for (const d of drafts) {
    const bucket = byAmount.get(d.amount) || [];
    bucket.push(d);
    byAmount.set(d.amount, bucket);
  }

  for (const draft of drafts) {
    const lowerDesc = draft.description.toLowerCase();
    const info: DraftAutoMatchInfo = {
      isSuspectedInternalTransfer: false,
    };

    // 1. Check opposing amount pair within ±2 days
    const sameAmount = byAmount.get(draft.amount) || [];
    const opposing = sameAmount.find(
      (other) =>
        other.id !== draft.id &&
        other.type !== draft.type &&
        dateDiffDays(other.transactionDate, draft.transactionDate) <= 2,
    );
    if (opposing) {
      info.isSuspectedInternalTransfer = true;
      info.transferReason = 'Nominal sama berlawanan (debit/kredit)';
    } else {
      const hasTransferKeyword = TRANSFER_KEYWORDS.some((kw) => lowerDesc.includes(kw));
      const mentionsOwnSource =
        /transfer|trf|top\s*up|bi-?fast|pindah/.test(lowerDesc) &&
        sourceKeywords.some((src) => lowerDesc.includes(src));
      if (hasTransferKeyword || mentionsOwnSource) {
        info.isSuspectedInternalTransfer = true;
        info.transferReason = mentionsOwnSource
          ? 'Menyebut rekening / dompet sendiri'
          : 'Kata kunci pindah dana / top-up';
      }
    }

    // 2. Match unpaid bill reminder (expense only)
    if (draft.type === 'expense' && reminders.length > 0) {
      const descWords = normalizeWords(draft.description);
      const matchedRem = reminders.find((r) => {
        if (!r.isActive) return false;
        const titleWords = normalizeWords(r.title);
        const keywordHit = titleWords.some((tw) => descWords.includes(tw) || lowerDesc.includes(tw));
        const amountClose =
          r.amount > 0 && Math.abs(draft.amount - r.amount) / r.amount <= 0.12;
        return (keywordHit && amountClose) || (keywordHit && lowerDesc.length >= 6);
      });
      if (matchedRem) {
        info.matchedReminder = {
          id: matchedRem.id,
          title: matchedRem.title,
          dueDay: matchedRem.dueDay,
        };
      }
    }

    // 3. Match active debt/receivable
    if (debts.length > 0) {
      const matchedDebt = debts.find((debt) => {
        if (debt.paidAmount >= debt.totalAmount) return false;
        const party = debt.counterparty.trim().toLowerCase();
        const titleWords = normalizeWords(debt.title);
        const partyHit = party.length >= 3 && lowerDesc.includes(party);
        const titleHit = titleWords.some((tw) => lowerDesc.includes(tw));
        return partyHit || (titleHit && /cicil|angsur|hutang|utang|piutang|bayar/.test(lowerDesc));
      });
      if (matchedDebt) {
        info.matchedDebt = {
          id: matchedDebt.id,
          title: matchedDebt.title,
          counterparty: matchedDebt.counterparty,
        };
      }
    }

    if (info.isSuspectedInternalTransfer || info.matchedReminder || info.matchedDebt) {
      result[draft.id] = info;
    }
  }

  return result;
}
