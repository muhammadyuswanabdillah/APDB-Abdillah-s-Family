import { TransactionItem } from '../types/finance';

export const REIMBURSE_PENDING_TAG = 'reimburse';
export const REIMBURSE_SETTLED_TAG = 'reimburse-lunas';
export const SPLIT_PATUNGAN_TAG = 'patungan';

export type ReimburseMode = 'none' | 'pending' | 'settled';

export interface TxSpecialFlags {
  reimburseMode: ReimburseMode;
  isSplitPatungan: boolean;
}

export function getTxSpecialFlags(tx: Pick<TransactionItem, 'tags'>): TxSpecialFlags {
  const tags = Array.isArray(tx.tags) ? tx.tags : [];
  let reimburseMode: ReimburseMode = 'none';
  if (tags.includes(REIMBURSE_SETTLED_TAG)) {
    reimburseMode = 'settled';
  } else if (tags.includes(REIMBURSE_PENDING_TAG)) {
    reimburseMode = 'pending';
  }
  return {
    reimburseMode,
    isSplitPatungan: tags.includes(SPLIT_PATUNGAN_TAG),
  };
}

export function applyTxSpecialFlagsToTags(
  existingTags: string[],
  flags: TxSpecialFlags,
): string[] {
  const filtered = existingTags.filter(
    (t) =>
      t !== REIMBURSE_PENDING_TAG &&
      t !== REIMBURSE_SETTLED_TAG &&
      t !== SPLIT_PATUNGAN_TAG,
  );
  const special: string[] = [];
  if (flags.reimburseMode === 'pending') special.push(REIMBURSE_PENDING_TAG);
  if (flags.reimburseMode === 'settled') special.push(REIMBURSE_SETTLED_TAG);
  if (flags.isSplitPatungan) special.push(SPLIT_PATUNGAN_TAG);

  const merged = [...special, ...filtered];
  return Array.from(new Set(merged)).slice(0, 8);
}

export function markReimburseTagSettled(existingTags?: string[]): string[] {
  const current = Array.isArray(existingTags) ? existingTags : [];
  const flags = getTxSpecialFlags({ tags: current });
  return applyTxSpecialFlagsToTags(current, {
    reimburseMode: 'settled',
    isSplitPatungan: flags.isSplitPatungan,
  });
}
