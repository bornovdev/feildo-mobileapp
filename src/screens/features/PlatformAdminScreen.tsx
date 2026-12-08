import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, FilePlus2, IndianRupee, Plus } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import {
  AppButton,
  Banner,
  Card,
  FormModal,
  ResponsiveContainer,
  StatusChip,
} from '@/components/UiPrimitives';
import { COLORS, RADII } from '@/theme/tokens';

interface UsageRow {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  billingCurrency: string;
  estimatedChargeTotal: string;
  billingConfig: { billingMode: string } | null;
  usage: {
    servicesTakenCount: number;
    billableAppointmentsCount: number;
    appointmentsCount: number;
    customerInvoicesCount: number;
    customerInvoicesBasisTotal: string;
  };
}

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  defaultCurrency: string;
  defaultTimezone: string;
}

interface PlatformInvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  tenant: { name: string } | null;
}

export function PlatformAdminScreen() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'usage' | 'tenants' | 'invoices'>('usage');
  const [showNewTenant, setShowNewTenant] = useState(false);
  const [tName, setTName] = useState('');
  const [tSlug, setTSlug] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPass, setOwnerPass] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const now = new Date();
  const fromIso = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const toIso = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();

  const usageQuery = useQuery({
    queryKey: ['platform-usage', fromIso, toIso],
    queryFn: () =>
      apiRequest<{ tenants: UsageRow[] }>(
        `/platform/usage?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`,
      ),
  });

  const tenantsQuery = useQuery({
    queryKey: ['platform-tenants'],
    queryFn: () => apiRequest<TenantRow[]>('/platform/tenants'),
    enabled: tab === 'tenants',
  });

  const invoicesQuery = useQuery({
    queryKey: ['platform-invoices'],
    queryFn: () => apiRequest<PlatformInvoiceRow[]>('/platform/invoices'),
    enabled: tab === 'invoices',
  });

  const createTenantMut = useMutation({
    mutationFn: () =>
      apiRequest<{ ownerAccountMessage?: string }>('/platform/tenants', {
        method: 'POST',
        body: {
          name: tName.trim(),
          slug: tSlug.trim().toLowerCase(),
          ownerFullName: ownerName.trim(),
          ownerEmail: ownerEmail.trim().toLowerCase(),
          ownerPassword: ownerPass,
          defaultCurrency: 'INR',
          defaultTimezone: 'Asia/Kolkata',
        },
      }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['platform-usage'] });
      void qc.invalidateQueries({ queryKey: ['platform-tenants'] });
      setShowNewTenant(false);
      setTName('');
      setTSlug('');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPass('');
      setNotice(res?.ownerAccountMessage ?? 'Tenant onboarded.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create tenant'),
  });

  const issueMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/platform/invoices/${id}/issue`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform-invoices'] });
      setNotice('Platform invoice issued.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to issue invoice'),
  });

  const payMut = useMutation({
    mutationFn: (inv: PlatformInvoiceRow) => {
      const remaining = (Number(inv.totalAmount) - Number(inv.paidAmount)).toFixed(2);
      return apiRequest(`/platform/invoices/${inv.id}/payments`, {
        method: 'POST',
        idempotencyKey: `${inv.id}-${Date.now()}`,
        body: { amount: remaining, method: 'BANK_TRANSFER', paidAt: new Date().toISOString() },
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform-invoices'] });
      setNotice('Platform invoice marked paid.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to record payment'),
  });

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={usageQuery.isRefetching}
          onRefresh={() => void usageQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>Platform Console</Text>
          <Text style={styles.sub}>Tenant onboarding, usage metering, and SaaS billing.</Text>
        </View>
        <AppButton
          title="Onboard"
          onPress={() => setShowNewTenant(true)}
          icon={<Plus size={15} color="#FFFFFF" />}
        />
      </View>

      <View style={styles.rowGap}>
        {(['usage', 'tenants', 'invoices'] as const).map((t) => (
          <AppButton
            key={t}
            title={t === 'usage' ? 'Usage' : t === 'tenants' ? 'Tenants' : 'Invoices'}
            variant={tab === t ? 'primary' : 'ghost'}
            onPress={() => setTab(t)}
            style={styles.flex}
          />
        ))}
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {tab === 'usage'
        ? (usageQuery.data?.tenants ?? []).map((row) => (
            <Card key={row.tenantId} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.name}>{row.tenantName}</Text>
                <StatusChip label={row.billingConfig?.billingMode ?? 'NONE'} tone="orange" />
              </View>
              <Text style={styles.meta}>
                Completed Jobs: {row.usage.servicesTakenCount} • Billable Appts:{' '}
                {row.usage.billableAppointmentsCount}/{row.usage.appointmentsCount}
              </Text>
              <Text style={styles.amount}>
                Est. Charge: {row.billingCurrency} {row.estimatedChargeTotal}
              </Text>
            </Card>
          ))
        : null}

      {tab === 'tenants'
        ? (tenantsQuery.data ?? []).map((t) => (
            <Card key={t.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Building2 size={15} color={COLORS.brand} />
                  <Text style={styles.name}>{t.name}</Text>
                </View>
                <StatusChip label={t.status} tone={t.status === 'ACTIVE' ? 'green' : 'slate'} />
              </View>
              <Text style={styles.meta}>
                {t.slug} • {t.defaultCurrency} • {t.defaultTimezone}
              </Text>
            </Card>
          ))
        : null}

      {tab === 'invoices'
        ? (invoicesQuery.data ?? []).map((inv) => (
            <Card key={inv.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.code}>{inv.invoiceNumber}</Text>
                <StatusChip label={inv.status} tone={inv.status === 'PAID' ? 'green' : 'orange'} />
              </View>
              <Text style={styles.name}>{inv.tenant?.name ?? 'Tenant'}</Text>
              <Text style={styles.meta}>
                {inv.currency} {inv.paidAmount} / {inv.totalAmount}
              </Text>
              <View style={styles.rowGap}>
                {inv.status === 'DRAFT' ? (
                  <AppButton
                    title="Issue"
                    onPress={() => issueMut.mutate(inv.id)}
                    icon={<FilePlus2 size={14} color="#FFFFFF" />}
                  />
                ) : null}
                {(inv.status === 'ISSUED' || inv.status === 'PARTIALLY_PAID') ? (
                  <AppButton
                    title="Mark Paid"
                    variant="secondary"
                    onPress={() => payMut.mutate(inv)}
                    icon={<IndianRupee size={14} color={COLORS.brandPressed} />}
                  />
                ) : null}
              </View>
            </Card>
          ))
        : null}

      <FormModal visible={showNewTenant} title="Onboard New Tenant" onClose={() => setShowNewTenant(false)}>
        <Text style={styles.label}>Business Name</Text>
        <TextInput style={styles.input} value={tName} onChangeText={setTName} />
        <Text style={styles.label}>Slug</Text>
        <TextInput style={styles.input} autoCapitalize="none" value={tSlug} onChangeText={setTSlug} />
        <Text style={styles.label}>Owner Full Name</Text>
        <TextInput style={styles.input} value={ownerName} onChangeText={setOwnerName} />
        <Text style={styles.label}>Owner Email</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          value={ownerEmail}
          onChangeText={setOwnerEmail}
        />
        <Text style={styles.label}>Initial Password</Text>
        <TextInput style={styles.input} secureTextEntry value={ownerPass} onChangeText={setOwnerPass} />
        <AppButton
          title="Create Tenant"
          loading={createTenantMut.isPending}
          disabled={!tName.trim() || !tSlug.trim() || !ownerEmail.trim() || ownerPass.length < 8}
          onPress={() => createTenantMut.mutate()}
        />
      </FormModal>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { gap: 6 },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  amount: { fontSize: 14, fontWeight: '800', color: COLORS.brand },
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
});
