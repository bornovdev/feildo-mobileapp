import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, IndianRupee, Send } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  AppButton,
  Banner,
  Card,
  FormModal,
  ResponsiveContainer,
  StatusChip,
  type ChipTone,
} from '@/components/UiPrimitives';
import { COLORS, RADII } from '@/theme/tokens';

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  customer: { fullName: string } | null;
  payments: Array<{ id: string; amount: string; method: string; status: string }>;
  receipts: Array<{ id: string; receiptNumber: string; amount: string }>;
}

const TONE: Record<string, ChipTone> = {
  DRAFT: 'slate',
  ISSUED: 'orange',
  PARTIALLY_PAID: 'blue',
  PAID: 'green',
  OVERDUE: 'red',
  VOID: 'slate',
};

function makeUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function FinanceScreen() {
  const { activeTenant, hasPermission, isSupervisor } = useAuth();
  const canIssue = hasPermission('invoices.issue');
  const canPay = hasPermission('payments.record') || isSupervisor;
  const qc = useQueryClient();

  const [payingInv, setPayingInv] = useState<InvoiceRow | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'UPI' | 'CASH' | 'BANK_TRANSFER' | 'CARD'>('UPI');
  const [payRef, setPayRef] = useState('');
  const [pendingKeys, setPendingKeys] = useState<Record<string, { key: string; amount: string; method: string; ref: string }>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['invoices', activeTenant?.id],
    queryFn: () => apiRequest<InvoiceRow[]>('/invoices'),
  });

  const issueMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/invoices/${id}/issue`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      setNotice('Invoice issued.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to issue invoice'),
  });

  const voidMut = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/invoices/${id}/void`, { method: 'POST', body: { reason: 'Voided from mobile' } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      setNotice('Invoice voided.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to void invoice'),
  });

  const payMut = useMutation({
    mutationFn: (params: { invId: string; amount: string; method: string; ref: string; key: string }) =>
      apiRequest<{ replayed?: boolean }>(`/invoices/${params.invId}/payments`, {
        method: 'POST',
        idempotencyKey: params.key,
        body: {
          amount: params.amount,
          method: params.method,
          reference: params.ref || undefined,
        },
      }),
    onSuccess: (res, vars) => {
      setPendingKeys((prev) => {
        const next = { ...prev };
        delete next[vars.invId];
        return next;
      });
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      setPayingInv(null);
      setNotice(res.replayed ? 'Idempotent replay: existing payment returned.' : 'Payment recorded.');
      setErrorMsg(null);
    },
    onError: (err, vars) => {
      if (
        err instanceof ApiError &&
        err.status >= 400 &&
        err.status < 500 &&
        err.code !== 'IDEMPOTENCY_IN_PROGRESS'
      ) {
        setPendingKeys((prev) => {
          const next = { ...prev };
          delete next[vars.invId];
          return next;
        });
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to record payment');
    },
  });

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={listQuery.isRefetching}
          onRefresh={() => void listQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Invoices &amp; Payments</Text>
        <Text style={styles.sub}>Immutable invoices, idempotent collections, and receipts.</Text>
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {(listQuery.data ?? []).map((inv) => {
        const remaining = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)).toFixed(2);
        return (
          <Card key={inv.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.code}>{inv.invoiceNumber}</Text>
              <StatusChip label={inv.status} tone={TONE[inv.status] ?? 'slate'} />
            </View>
            <Text style={styles.customer}>{inv.customer?.fullName ?? 'Customer'}</Text>
            <Text style={styles.meta}>
              Total: {inv.currency} {inv.totalAmount} • Paid: {inv.currency} {inv.paidAmount} • Due:{' '}
              {inv.currency} {remaining}
            </Text>

            <View style={styles.actions}>
              {canIssue && inv.status === 'DRAFT' ? (
                <AppButton
                  title="Issue"
                  onPress={() => issueMut.mutate(inv.id)}
                  icon={<Send size={14} color="#FFFFFF" />}
                />
              ) : null}
              {canPay && (inv.status === 'ISSUED' || inv.status === 'PARTIALLY_PAID' || inv.status === 'OVERDUE') ? (
                <AppButton
                  title="Record Payment"
                  variant="secondary"
                  onPress={() => {
                    setPayingInv(inv);
                    setPayAmount(remaining);
                    setPayMethod('UPI');
                    setPayRef('');
                  }}
                  icon={<IndianRupee size={14} color={COLORS.brandPressed} />}
                />
              ) : null}
              {canIssue && inv.status !== 'PAID' && inv.status !== 'VOID' ? (
                <AppButton
                  title="Void"
                  variant="ghost"
                  onPress={() => voidMut.mutate(inv.id)}
                  icon={<Ban size={14} color={COLORS.inkSecondary} />}
                />
              ) : null}
            </View>
          </Card>
        );
      })}

      <FormModal
        visible={Boolean(payingInv)}
        title={`Record Payment — ${payingInv?.invoiceNumber ?? ''}`}
        onClose={() => setPayingInv(null)}
      >
        <Text style={styles.label}>Amount ({payingInv?.currency ?? 'INR'})</Text>
        <TextInput style={styles.input} keyboardType="decimal-pad" value={payAmount} onChangeText={setPayAmount} />
        <Text style={styles.label}>Payment Method</Text>
        <View style={styles.chipWrap}>
          {(['UPI', 'CASH', 'BANK_TRANSFER', 'CARD'] as const).map((m) => (
            <AppButton
              key={m}
              title={m.replace('_', ' ')}
              variant={payMethod === m ? 'primary' : 'ghost'}
              onPress={() => setPayMethod(m)}
              style={styles.smallBtn}
            />
          ))}
        </View>
        <Text style={styles.label}>Reference (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Txn / UTR / Receipt ref"
          placeholderTextColor={COLORS.inkSubtle}
          value={payRef}
          onChangeText={setPayRef}
        />
        <AppButton
          title="Submit Payment"
          loading={payMut.isPending}
          onPress={() => {
            if (!payingInv) return;
            const prev = pendingKeys[payingInv.id];
            const changed =
              prev && (prev.amount !== payAmount || prev.method !== payMethod || prev.ref !== payRef);
            const key = !prev || changed ? makeUuid() : prev.key;
            setPendingKeys((cur) => ({
              ...cur,
              [payingInv.id]: { key, amount: payAmount, method: payMethod, ref: payRef },
            }));
            payMut.mutate({ invId: payingInv.id, amount: payAmount, method: payMethod, ref: payRef, key });
          }}
        />
      </FormModal>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.inkSecondary },
  input: {
    borderRadius: RADII.input,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: COLORS.ink,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallBtn: { paddingVertical: 7, paddingHorizontal: 10 },
});
