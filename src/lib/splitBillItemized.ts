import { formatRupiah } from './constants';

export interface SplitParticipant {
  id: string;
  name: string;
  phone: string;
}

export interface SplitOrderItem {
  id: string;
  name: string;
  unitPrice: number;
  qty: number;
  assigneeIds: string[];
}

export interface SplitExtraFees {
  taxPct: number;
  servicePct: number;
  deliveryFee: number;
  discountAmount: number;
}

export interface PersonSplitBreakdown {
  participant: SplitParticipant;
  itemsSubtotal: number;
  taxShare: number;
  serviceShare: number;
  deliveryShare: number;
  discountShare: number;
  finalTotal: number;
  lines: Array<{ itemName: string; qtyLabel: string; shareAmount: number }>;
}

export interface ItemizedSplitResult {
  itemsGrandSubtotal: number;
  totalTax: number;
  totalService: number;
  totalDelivery: number;
  totalDiscount: number;
  grandTotal: number;
  unassignedCount: number;
  perPerson: PersonSplitBreakdown[];
}

export function calculateItemizedSplit(
  participants: SplitParticipant[],
  items: SplitOrderItem[],
  fees: SplitExtraFees,
): ItemizedSplitResult {
  const validParticipants = participants.filter((p) => p.name.trim().length > 0);
  const participantMap = new Map<string, PersonSplitBreakdown>();

  for (const p of validParticipants) {
    participantMap.set(p.id, {
      participant: p,
      itemsSubtotal: 0,
      taxShare: 0,
      serviceShare: 0,
      deliveryShare: 0,
      discountShare: 0,
      finalTotal: 0,
      lines: [],
    });
  }

  let itemsGrandSubtotal = 0;
  let unassignedCount = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.round(item.qty || 1));
    const lineTotal = Math.max(0, Math.round(item.unitPrice || 0)) * qty;
    if (lineTotal <= 0) continue;

    const activeIds = item.assigneeIds.filter((id) => participantMap.has(id));
    if (activeIds.length === 0) {
      unassignedCount += 1;
      continue;
    }

    itemsGrandSubtotal += lineTotal;
    const baseShare = Math.floor(lineTotal / activeIds.length);
    const remainder = lineTotal - baseShare * activeIds.length;

    activeIds.forEach((pid, idx) => {
      const target = participantMap.get(pid);
      if (!target) return;
      const shareAmount = baseShare + (idx < remainder ? 1 : 0);
      target.itemsSubtotal += shareAmount;
      target.lines.push({
        itemName: item.name || 'Item',
        qtyLabel: activeIds.length > 1 ? `÷${activeIds.length}` : `${qty}x`,
        shareAmount,
      });
    });
  }

  const totalTax = Math.round((itemsGrandSubtotal * Math.max(0, fees.taxPct || 0)) / 100);
  const totalService = Math.round((itemsGrandSubtotal * Math.max(0, fees.servicePct || 0)) / 100);
  const totalDelivery = Math.max(0, Math.round(fees.deliveryFee || 0));
  const totalDiscount = Math.min(
    itemsGrandSubtotal + totalTax + totalService + totalDelivery,
    Math.max(0, Math.round(fees.discountAmount || 0)),
  );

  const perPerson = Array.from(participantMap.values());
  if (itemsGrandSubtotal > 0) {
    for (const row of perPerson) {
      const ratio = row.itemsSubtotal / itemsGrandSubtotal;
      row.taxShare = Math.round(totalTax * ratio);
      row.serviceShare = Math.round(totalService * ratio);
      row.deliveryShare = Math.round(totalDelivery * ratio);
      row.discountShare = Math.round(totalDiscount * ratio);
      row.finalTotal = Math.max(
        0,
        row.itemsSubtotal + row.taxShare + row.serviceShare + row.deliveryShare - row.discountShare,
      );
    }

    // Reconcile rounding difference onto the highest subtotal participant
    const grandTotalTarget = Math.max(
      0,
      itemsGrandSubtotal + totalTax + totalService + totalDelivery - totalDiscount,
    );
    const currentSum = perPerson.reduce((s, r) => s + r.finalTotal, 0);
    const diff = grandTotalTarget - currentSum;
    if (diff !== 0) {
      const heaviest = [...perPerson].sort((a, b) => b.itemsSubtotal - a.itemsSubtotal)[0];
      if (heaviest) {
        heaviest.finalTotal = Math.max(0, heaviest.finalTotal + diff);
      }
    }
  }

  const grandTotal = Math.max(
    0,
    itemsGrandSubtotal + totalTax + totalService + totalDelivery - totalDiscount,
  );

  return {
    itemsGrandSubtotal,
    totalTax,
    totalService,
    totalDelivery,
    totalDiscount,
    grandTotal,
    unassignedCount,
    perPerson,
  };
}

export function buildPersonalSplitWaText(params: {
  title: string;
  payerName: string;
  breakdown: PersonSplitBreakdown;
}): string {
  const { title, payerName, breakdown } = params;
  const itemLines = breakdown.lines.map(
    (line) => `• ${line.itemName} (${line.qtyLabel}): ${formatRupiah(line.shareAmount)}`,
  );
  const feeLines: string[] = [];
  if (breakdown.taxShare > 0) feeLines.push(`• Pajak proporsional: ${formatRupiah(breakdown.taxShare)}`);
  if (breakdown.serviceShare > 0) feeLines.push(`• Biaya layanan: ${formatRupiah(breakdown.serviceShare)}`);
  if (breakdown.deliveryShare > 0) feeLines.push(`• Ongkir proporsional: ${formatRupiah(breakdown.deliveryShare)}`);
  if (breakdown.discountShare > 0) feeLines.push(`• Diskon proporsional: -${formatRupiah(breakdown.discountShare)}`);

  return [
    `Halo *${breakdown.participant.name}*, berikut rincian patungan *${title}* (dibayari oleh ${payerName}):`,
    '',
    ...itemLines,
    ...(feeLines.length > 0 ? ['', ...feeLines] : []),
    '',
    `*Total bagian Anda: ${formatRupiah(breakdown.finalTotal)}*`,
    'Terima kasih ya!',
  ].join('\n');
}
