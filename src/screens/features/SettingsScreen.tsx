import React, { useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  AppButton,
  Banner,
  Card,
  ResponsiveContainer,
} from '@/components/UiPrimitives';
import { COLORS, RADII } from '@/theme/tokens';

interface SettingsData {
  businessDisplayName: string;
  supportPhone: string | null;
  supportEmail: string | null;
  defaultTaxRatePercent: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
  supervisorCanEditRates: boolean;
  supervisorMaxDiscountPct: string;
  supervisorCanRecordPayment: boolean;
}

export function SettingsScreen() {
  const { activeTenant, hasPermission } = useAuth();
  const canWrite = hasPermission('tenant.settings.write');
  const qc = useQueryClient();

  const [dirty, setDirty] = useState(false);
  const [baseline, setBaseline] = useState<SettingsData | null>(null);
  const [form, setForm] = useState({
    businessDisplayName: '',
    supportPhone: '',
    supportEmail: '',
    defaultTaxRatePercent: '18.00',
    slotDurationMinutes: '60',
    bufferMinutes: '30',
    supervisorCanEditRates: false,
    supervisorMaxDiscountPct: '0.00',
    supervisorCanRecordPayment: false,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDirty(false);
    setBaseline(null);
  }, [activeTenant?.id]);

  const profileQuery = useQuery({
    queryKey: ['tenant-profile', activeTenant?.id],
    queryFn: () => apiRequest<{ settings: SettingsData }>('/tenant/profile'),
  });

  useEffect(() => {
    const s = profileQuery.data?.settings;
    if (s && !dirty) {
      setBaseline(s);
      setForm({
        businessDisplayName: s.businessDisplayName,
        supportPhone: s.supportPhone ?? '',
        supportEmail: s.supportEmail ?? '',
        defaultTaxRatePercent: s.defaultTaxRatePercent,
        slotDurationMinutes: String(s.slotDurationMinutes),
        bufferMinutes: String(s.bufferMinutes),
        supervisorCanEditRates: s.supervisorCanEditRates,
        supervisorMaxDiscountPct: s.supervisorMaxDiscountPct,
        supervisorCanRecordPayment: s.supervisorCanRecordPayment,
      });
    }
  }, [profileQuery.data, dirty]);

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiRequest<SettingsData>('/tenant/settings', { method: 'PATCH', body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tenant-profile'] });
      setDirty(false);
      setNotice('Business settings saved.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to save settings'),
  });

  const handleSave = () => {
    if (!baseline) return;
    const payload: Record<string, unknown> = {};
    if (form.businessDisplayName !== baseline.businessDisplayName) {
      payload.businessDisplayName = form.businessDisplayName;
    }
    if ((form.supportPhone || null) !== baseline.supportPhone) {
      payload.supportPhone = form.supportPhone || null;
    }
    if ((form.supportEmail || null) !== baseline.supportEmail) {
      payload.supportEmail = form.supportEmail || null;
    }
    if (form.defaultTaxRatePercent !== baseline.defaultTaxRatePercent) {
      payload.defaultTaxRatePercent = form.defaultTaxRatePercent;
    }
    if (Number(form.slotDurationMinutes) !== baseline.slotDurationMinutes) {
      payload.slotDurationMinutes = Number(form.slotDurationMinutes);
    }
    if (Number(form.bufferMinutes) !== baseline.bufferMinutes) {
      payload.bufferMinutes = Number(form.bufferMinutes);
    }
    if (form.supervisorCanEditRates !== baseline.supervisorCanEditRates) {
      payload.supervisorCanEditRates = form.supervisorCanEditRates;
    }
    if (form.supervisorMaxDiscountPct !== baseline.supervisorMaxDiscountPct) {
      payload.supervisorMaxDiscountPct = form.supervisorMaxDiscountPct;
    }
    if (form.supervisorCanRecordPayment !== baseline.supervisorCanRecordPayment) {
      payload.supervisorCanRecordPayment = form.supervisorCanRecordPayment;
    }
    if (Object.keys(payload).length === 0) return;
    saveMut.mutate(payload);
  };

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={profileQuery.isRefetching}
          onRefresh={() => void profileQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Business Settings</Text>
        <Text style={styles.sub}>Profile, default tax, slot rules, and supervisor guardrails.</Text>
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      <Card style={styles.card}>
        <Text style={styles.label}>Business Display Name</Text>
        <TextInput
          style={styles.input}
          editable={canWrite}
          value={form.businessDisplayName}
          onChangeText={(v) => {
            setDirty(true);
            setForm((f) => ({ ...f, businessDisplayName: v }));
          }}
        />
        <Text style={styles.label}>Support Phone</Text>
        <TextInput
          style={styles.input}
          editable={canWrite}
          value={form.supportPhone}
          onChangeText={(v) => {
            setDirty(true);
            setForm((f) => ({ ...f, supportPhone: v }));
          }}
        />
        <Text style={styles.label}>Default Tax Rate %</Text>
        <TextInput
          style={styles.input}
          editable={canWrite}
          keyboardType="decimal-pad"
          value={form.defaultTaxRatePercent}
          onChangeText={(v) => {
            setDirty(true);
            setForm((f) => ({ ...f, defaultTaxRatePercent: v }));
          }}
        />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Supervisor can edit rates</Text>
          <Switch
            disabled={!canWrite}
            value={form.supervisorCanEditRates}
            onValueChange={(v) => {
              setDirty(true);
              setForm((f) => ({ ...f, supervisorCanEditRates: v }));
            }}
            trackColor={{ true: COLORS.brand }}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Supervisor can record payment</Text>
          <Switch
            disabled={!canWrite}
            value={form.supervisorCanRecordPayment}
            onValueChange={(v) => {
              setDirty(true);
              setForm((f) => ({ ...f, supervisorCanRecordPayment: v }));
            }}
            trackColor={{ true: COLORS.brand }}
          />
        </View>
        {canWrite ? (
          <AppButton title="Save Settings" loading={saveMut.isPending} onPress={handleSave} />
        ) : null}
      </Card>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  card: { gap: 10 },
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
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.ink },
});
