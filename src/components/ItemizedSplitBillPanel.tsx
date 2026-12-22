import { useMemo, useState } from 'react';
import { Loader2, Plus, Send, Trash2 } from 'lucide-react';
import { formatRupiah, getTodayDateString } from '../lib/constants';
import { buildWaShareHref, sendWaWebMessage } from '../lib/messagingHelper';
import {
  buildPersonalSplitWaText,
  calculateItemizedSplit,
  SplitOrderItem,
  SplitParticipant,
} from '../lib/splitBillItemized';
import { DebtReceivableItem } from '../types/finance';

interface ItemizedSplitBillPanelProps {
  memberOptions: string[];
  onSaveReceivable?: (item: DebtReceivableItem) => void;
}

export function ItemizedSplitBillPanel({
  memberOptions,
  onSaveReceivable,
}: ItemizedSplitBillPanelProps) {
  const [title, setTitle] = useState('Makan Bersama');
  const [payerName, setPayerName] = useState(memberOptions[0] || 'Ayah');
  const [participants, setParticipants] = useState<SplitParticipant[]>(() => [
    { id: 'p-1', name: memberOptions[0] || 'Ayah', phone: '' },
    { id: 'p-2', name: memberOptions[1] || 'Ibu', phone: '' },
  ]);
  const [items, setItems] = useState<SplitOrderItem[]>([
    { id: 'i-1', name: 'Nasi Goreng Spesial', unitPrice: 38000, qty: 1, assigneeIds: ['p-1'] },
    { id: 'i-2', name: 'Ayam Bakar Madu', unitPrice: 45000, qty: 1, assigneeIds: ['p-2'] },
    { id: 'i-3', name: 'Es Teh Manis (Sharing)', unitPrice: 12000, qty: 2, assigneeIds: ['p-1', 'p-2'] },
  ]);
  const [taxPct, setTaxPct] = useState('10');
  const [servicePct, setServicePct] = useState('0');
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');

  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonPhone, setNewPersonPhone] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemQty, setNewItemQty] = useState('1');

  const [sendingId, setSendingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const result = useMemo(
    () =>
      calculateItemizedSplit(participants, items, {
        taxPct: Number(taxPct) || 0,
        servicePct: Number(servicePct) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        discountAmount: Number(discountAmount) || 0,
      }),
    [participants, items, taxPct, servicePct, deliveryFee, discountAmount],
  );

  function addParticipant() {
    if (!newPersonName.trim()) return;
    setParticipants((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}`,
        name: newPersonName.trim().slice(0, 32),
        phone: newPersonPhone.trim(),
      },
    ]);
    setNewPersonName('');
    setNewPersonPhone('');
  }

  function addOrderItem() {
    const price = Math.max(0, Math.round(Number(newItemPrice) || 0));
    if (!newItemName.trim() || price <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        id: `i-${Date.now()}`,
        name: newItemName.trim().slice(0, 60),
        unitPrice: price,
        qty: Math.max(1, Math.round(Number(newItemQty) || 1)),
        assigneeIds: participants.map((p) => p.id),
      },
    ]);
    setNewItemName('');
    setNewItemPrice('');
    setNewItemQty('1');
  }

  function toggleAssignee(itemId: string, participantId: string) {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.assigneeIds.includes(participantId);
        return {
          ...it,
          assigneeIds: exists
            ? it.assigneeIds.filter((id) => id !== participantId)
            : [...it.assigneeIds, participantId],
        };
      }),
    );
  }

  async function handleSendWa(personId: string) {
    const breakdown = result.perPerson.find((r) => r.participant.id === personId);
    if (!breakdown || breakdown.finalTotal <= 0) return;
    const text = buildPersonalSplitWaText({ title, payerName, breakdown });
    setSendingId(personId);
    setStatusMsg(null);
    try {
      if (breakdown.participant.phone.trim()) {
        await sendWaWebMessage({ phone: breakdown.participant.phone, text });
        setStatusMsg(`Tagihan ${breakdown.participant.name} terkirim otomatis via WhatsApp Web.`);
      } else {
        setStatusMsg(`Nomor WA ${breakdown.participant.name} belum diisi — gunakan tombol buka WA.`);
      }
    } catch {
      const href = buildWaShareHref(text, breakdown.participant.phone);
      if (href) {
        setStatusMsg(`WA Web belum terhubung — silakan gunakan tombol Buka WA untuk ${breakdown.participant.name}.`);
      }
    } finally {
      setSendingId(null);
    }
  }

  function handleSaveToReceivable(personId: string) {
    if (!onSaveReceivable) return;
    const breakdown = result.perPerson.find((r) => r.participant.id === personId);
    if (!breakdown || breakdown.finalTotal <= 0) return;
    onSaveReceivable({
      id: `recv-${Date.now()}-${personId}`,
      kind: 'receivable',
      counterparty: breakdown.participant.name,
      title: `Patungan: ${title}`,
      totalAmount: breakdown.finalTotal,
      paidAmount: 0,
      dueDate: '',
      notes: breakdown.lines.map((l) => `${l.itemName} (${l.qtyLabel})`).join(', ').slice(0, 180),
      payments: [],
      createdAt: getTodayDateString(),
    });
    setStatusMsg(`Bagian ${breakdown.participant.name} disimpan ke daftar Piutang.`);
  }

  return (
    <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div>
          <h4 className="text-base font-semibold text-ink">
            Split Bill Per-Item + Pajak &amp; Ongkir Proporsional
          </h4>
          <p className="text-xs text-ink-subtle mt-0.5">
            Centang siapa memesan item apa; pajak, layanan, ongkir, dan diskon dibagi rata sesuai porsi pesanan lalu kirim ke WA.
          </p>
        </div>
        <div className="text-left sm:text-right font-mono tabular-nums">
          <p className="text-[11px] text-ink-subtle">Total Tagihan Akhir</p>
          <p className="text-lg font-bold text-ink">{formatRupiah(result.grandTotal)}</p>
        </div>
      </div>

      {/* Meta inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nama acara / restoran"
          className="lg:col-span-2 px-3 py-2 rounded-lg border border-line bg-surface text-ink"
        />
        <input
          type="text"
          value={payerName}
          onChange={(e) => setPayerName(e.target.value)}
          placeholder="Dibayari oleh"
          className="px-3 py-2 rounded-lg border border-line bg-surface text-ink"
        />
        <label className="flex flex-col gap-0.5 text-[11px] text-ink-subtle">
          Pajak (%)
          <input
            type="number"
            min="0"
            max="30"
            value={taxPct}
            onChange={(e) => setTaxPct(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[11px] text-ink-subtle">
          Ongkir (Rp)
          <input
            type="number"
            min="0"
            value={deliveryFee}
            onChange={(e) => setDeliveryFee(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[11px] text-ink-subtle">
          Diskon (Rp)
          <input
            type="number"
            min="0"
            value={discountAmount}
            onChange={(e) => setDiscountAmount(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
          />
        </label>
      </div>

      {/* Optional service fee row */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-subtle">
        <label className="inline-flex items-center gap-2">
          <span>Biaya layanan (%)</span>
          <input
            type="number"
            min="0"
            max="25"
            value={servicePct}
            onChange={(e) => setServicePct(e.target.value)}
            className="w-16 px-2 py-1 rounded-lg border border-line bg-surface text-ink font-mono"
          />
        </label>
        {result.unassignedCount > 0 && (
          <span className="text-amber-600 dark:text-amber-400 font-medium">
            {result.unassignedCount} item belum dicentang pesertanya.
          </span>
        )}
      </div>

      {/* Participants section */}
      <div className="space-y-2.5 border-t border-line-subtle pt-4">
        <p className="text-xs font-semibold text-ink">Peserta &amp; Nomor WhatsApp</p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            type="text"
            value={newPersonName}
            onChange={(e) => setNewPersonName(e.target.value)}
            placeholder="Nama peserta"
            className="px-3 py-2 rounded-lg border border-line bg-surface text-ink"
          />
          <input
            type="text"
            value={newPersonPhone}
            onChange={(e) => setNewPersonPhone(e.target.value)}
            placeholder="No. WA (mis. 0812...)"
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-line bg-surface text-ink font-mono"
          />
          <button
            type="button"
            onClick={addParticipant}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Orang</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {participants.map((p) => (
            <div
              key={p.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg bg-surface-hover text-ink"
            >
              <span className="font-medium">{p.name}</span>
              <input
                type="text"
                value={p.phone}
                onChange={(e) =>
                  setParticipants((prev) =>
                    prev.map((row) => (row.id === p.id ? { ...row, phone: e.target.value } : row)),
                  )
                }
                placeholder="No. WA"
                className="w-28 bg-transparent border-b border-line text-[11px] font-mono text-ink-muted focus:outline-none"
              />
              {participants.length > 1 && (
                <button
                  type="button"
                  onClick={() => setParticipants((prev) => prev.filter((row) => row.id !== p.id))}
                  className="text-ink-subtle hover:text-red-600"
                  aria-label={`Hapus ${p.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Items section */}
      <div className="space-y-2.5 border-t border-line-subtle pt-4">
        <p className="text-xs font-semibold text-ink">Daftar Pesanan (Centang yang Memesan)</p>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
          <input
            type="text"
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            placeholder="Nama menu / item"
            className="sm:col-span-3 px-3 py-2 rounded-lg border border-line bg-surface text-ink"
          />
          <input
            type="number"
            min="1"
            value={newItemPrice}
            onChange={(e) => setNewItemPrice(e.target.value)}
            placeholder="Harga satuan"
            className="px-3 py-2 rounded-lg border border-line bg-surface text-ink font-mono"
          />
          <input
            type="number"
            min="1"
            value={newItemQty}
            onChange={(e) => setNewItemQty(e.target.value)}
            placeholder="Qty"
            className="px-3 py-2 rounded-lg border border-line bg-surface text-ink font-mono"
          />
          <button
            type="button"
            onClick={addOrderItem}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-brand text-white hover:bg-brand-hover font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Item</span>
          </button>
        </div>

        <ul className="divide-y divide-line-subtle border-y border-line-subtle">
          {items.map((item) => (
            <li key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-ink">
                  {item.name} · <span className="font-mono tabular-nums">{item.qty}x {formatRupiah(item.unitPrice)}</span>
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {participants.map((p) => {
                    const checked = item.assigneeIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleAssignee(item.id, p.id)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                          checked
                            ? 'bg-brand text-white'
                            : 'bg-surface-hover text-ink-muted hover:text-ink'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono font-semibold tabular-nums text-ink">
                  {formatRupiah(item.unitPrice * item.qty)}
                </span>
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((row) => row.id !== item.id))}
                  className="p-1 text-ink-subtle hover:text-red-600"
                  aria-label="Hapus item"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Results & WhatsApp send */}
      {statusMsg && (
        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{statusMsg}</p>
      )}

      <div className="space-y-2 border-t border-line-subtle pt-4">
        <p className="text-xs font-semibold text-ink">Rincian Tagihan Per Orang</p>
        <div className="divide-y divide-line-subtle">
          {result.perPerson.map((row) => {
            const waText = buildPersonalSplitWaText({ title, payerName, breakdown: row });
            const waHref = buildWaShareHref(waText, row.participant.phone);
            return (
              <div
                key={row.participant.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-ink">{row.participant.name}</p>
                  <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                    Item {formatRupiah(row.itemsSubtotal)}
                    {row.taxShare > 0 ? ` · Pajak ${formatRupiah(row.taxShare)}` : ''}
                    {row.serviceShare > 0 ? ` · Layanan ${formatRupiah(row.serviceShare)}` : ''}
                    {row.deliveryShare > 0 ? ` · Ongkir ${formatRupiah(row.deliveryShare)}` : ''}
                    {row.discountShare > 0 ? ` · Diskon -${formatRupiah(row.discountShare)}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="font-mono text-sm font-bold tabular-nums text-brand-ink mr-1">
                    {formatRupiah(row.finalTotal)}
                  </span>
                  {row.participant.phone.trim() && (
                    <button
                      type="button"
                      disabled={sendingId === row.participant.id || row.finalTotal <= 0}
                      onClick={() => void handleSendWa(row.participant.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand text-white hover:bg-brand-hover font-medium disabled:opacity-45"
                    >
                      {sendingId === row.participant.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      <span>Kirim WA Web</span>
                    </button>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink font-medium"
                    >
                      Buka WA
                    </a>
                  )}
                  {onSaveReceivable && row.participant.name !== payerName && row.finalTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSaveToReceivable(row.participant.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink font-medium"
                    >
                      + Piutang
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
