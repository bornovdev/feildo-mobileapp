import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  AppButton,
  Banner,
  Card,
  FormModal,
  ResponsiveContainer,
  StatusChip,
} from '@/components/UiPrimitives';
import { COLORS, RADII } from '@/theme/tokens';

interface CategoryRow {
  id: string;
  name: string;
}

interface ServiceRow {
  id: string;
  name: string;
  measurementType: string;
  billingUnit: string;
  defaultRate: string;
  taxRatePercent: string;
  currentPriceVersion: number;
  category: { id: string; name: string };
}

interface MaterialRow {
  id: string;
  name: string;
  unit: string;
  unitCost: string;
}

export function CatalogueScreen() {
  const { activeTenant, hasPermission } = useAuth();
  const canWrite = hasPermission('catalogue.write');
  const qc = useQueryClient();

  const [tab, setTab] = useState<'services' | 'materials'>('services');
  const [showNewSvc, setShowNewSvc] = useState(false);
  const [svcName, setSvcName] = useState('');
  const [svcCatId, setSvcCatId] = useState('');
  const [svcRate, setSvcRate] = useState('25.00');
  const [rateEditSvc, setRateEditSvc] = useState<ServiceRow | null>(null);
  const [newRate, setNewRate] = useState('');
  const [rateReason, setRateReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const catsQuery = useQuery({
    queryKey: ['service-categories', activeTenant?.id],
    queryFn: () => apiRequest<CategoryRow[]>('/service-categories'),
  });

  const svcsQuery = useQuery({
    queryKey: ['services', activeTenant?.id],
    queryFn: () => apiRequest<ServiceRow[]>('/services'),
  });

  const matsQuery = useQuery({
    queryKey: ['materials', activeTenant?.id],
    queryFn: () => apiRequest<MaterialRow[]>('/materials'),
    enabled: tab === 'materials',
  });

  const createSvcMut = useMutation({
    mutationFn: () =>
      apiRequest('/services', {
        method: 'POST',
        body: {
          categoryId: svcCatId || catsQuery.data?.[0]?.id,
          name: svcName.trim(),
          measurementType: 'AREA',
          inputUnit: 'ft',
          billingUnit: 'sq_ft',
          defaultRate: svcRate,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['services'] });
      setShowNewSvc(false);
      setSvcName('');
      setNotice('Service added to catalogue.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create service'),
  });

  const updateRateMut = useMutation({
    mutationFn: () =>
      apiRequest(`/services/${rateEditSvc!.id}`, {
        method: 'PATCH',
        body: { defaultRate: newRate, rateChangeReason: rateReason.trim() },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['services'] });
      setRateEditSvc(null);
      setNotice('New service price version published.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update rate'),
  });

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={svcsQuery.isRefetching}
          onRefresh={() => void svcsQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>Service Catalogue</Text>
          <Text style={styles.sub}>Services, unit pricing, tax rates, and materials.</Text>
        </View>
        {canWrite && tab === 'services' ? (
          <AppButton
            title="New"
            onPress={() => setShowNewSvc(true)}
            icon={<Plus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <View style={styles.rowGap}>
        <AppButton
          title="Services"
          variant={tab === 'services' ? 'primary' : 'ghost'}
          onPress={() => setTab('services')}
          style={styles.flex}
        />
        <AppButton
          title="Materials"
          variant={tab === 'materials' ? 'primary' : 'ghost'}
          onPress={() => setTab('materials')}
          style={styles.flex}
        />
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {tab === 'services'
        ? (svcsQuery.data ?? []).map((svc) => (
            <Card key={svc.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.name}>{svc.name}</Text>
                <StatusChip label={`v${svc.currentPriceVersion}`} tone="orange" />
              </View>
              <Text style={styles.meta}>
                {svc.category.name} • {svc.measurementType} ({svc.billingUnit})
              </Text>
              <View style={styles.rowBetween}>
                <Text style={styles.rate}>
                  {activeTenant?.currency ?? 'INR'} {svc.defaultRate} / {svc.billingUnit} (+{svc.taxRatePercent}% tax)
                </Text>
                {canWrite ? (
                  <AppButton
                    title="Edit Rate"
                    variant="secondary"
                    onPress={() => {
                      setRateEditSvc(svc);
                      setNewRate(svc.defaultRate);
                      setRateReason('');
                    }}
                    icon={<Pencil size={12} color={COLORS.brandPressed} />}
                    style={styles.smallBtn}
                  />
                ) : null}
              </View>
            </Card>
          ))
        : (matsQuery.data ?? []).map((m) => (
            <Card key={m.id} style={styles.card}>
              <Text style={styles.name}>{m.name}</Text>
              <Text style={styles.meta}>
                {activeTenant?.currency ?? 'INR'} {m.unitCost} / {m.unit}
              </Text>
            </Card>
          ))}

      <FormModal visible={showNewSvc} title="Add Catalogue Service" onClose={() => setShowNewSvc(false)}>
        <Text style={styles.label}>Category</Text>
        <View style={styles.chipWrap}>
          {(catsQuery.data ?? []).map((c) => (
            <AppButton
              key={c.id}
              title={c.name}
              variant={(svcCatId || catsQuery.data?.[0]?.id) === c.id ? 'primary' : 'ghost'}
              onPress={() => setSvcCatId(c.id)}
              style={styles.smallBtn}
            />
          ))}
        </View>
        <Text style={styles.label}>Service Name</Text>
        <TextInput style={styles.input} value={svcName} onChangeText={setSvcName} />
        <Text style={styles.label}>Default Rate (per sq_ft)</Text>
        <TextInput style={styles.input} keyboardType="decimal-pad" value={svcRate} onChangeText={setSvcRate} />
        <AppButton
          title="Save Service"
          loading={createSvcMut.isPending}
          disabled={!svcName.trim()}
          onPress={() => createSvcMut.mutate()}
        />
      </FormModal>

      <FormModal
        visible={Boolean(rateEditSvc)}
        title={`Publish Rate — ${rateEditSvc?.name ?? ''}`}
        onClose={() => setRateEditSvc(null)}
      >
        <Text style={styles.label}>New Default Rate</Text>
        <TextInput style={styles.input} keyboardType="decimal-pad" value={newRate} onChangeText={setNewRate} />
        <Text style={styles.label}>Reason for Revision</Text>
        <TextInput style={styles.input} value={rateReason} onChangeText={setRateReason} />
        <AppButton
          title="Publish Price Version"
          loading={updateRateMut.isPending}
          disabled={!newRate.trim() || !rateReason.trim()}
          onPress={() => updateRateMut.mutate()}
        />
      </FormModal>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted, marginTop: 2 },
  rowGap: { flexDirection: 'row', gap: 8 },
  card: { gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  rate: { fontSize: 13, fontWeight: '700', color: COLORS.brand },
  smallBtn: { paddingVertical: 6, paddingHorizontal: 10 },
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
});
