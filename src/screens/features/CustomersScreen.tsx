import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  AppButton,
  Banner,
  Card,
  FormModal,
  ResponsiveContainer,
} from '@/components/UiPrimitives';
import { COLORS, RADII } from '@/theme/tokens';

interface SiteRow {
  id: string;
  label: string;
  propertyType: string;
  addressLine1: string;
  city: string;
}

interface CustomerRow {
  id: string;
  fullName: string;
  phoneE164: string;
  email: string | null;
  sites: SiteRow[];
}

export function CustomersScreen() {
  const { activeTenant, hasPermission } = useAuth();
  const canWrite = hasPermission('customers.write');
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [siteLabel, setSiteLabel] = useState('');
  const [propertyType, setPropertyType] = useState('3 BHK Apartment');
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [siteOwnerId, setSiteOwnerId] = useState<string | null>(null);
  const [editingSite, setEditingSite] = useState<SiteRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['customers', activeTenant?.id, search],
    queryFn: () =>
      apiRequest<CustomerRow[]>(
        `/customers?limit=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`,
      ),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/customers', {
        method: 'POST',
        body: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          ...(siteLabel.trim() && addressLine1.trim() && city.trim()
            ? {
                site: {
                  label: siteLabel.trim(),
                  propertyType: propertyType.trim() || 'Residential',
                  addressLine1: addressLine1.trim(),
                  city: city.trim(),
                },
              }
            : {}),
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      setShowCreate(false);
      setFullName('');
      setPhone('');
      setSiteLabel('');
      setAddressLine1('');
      setCity('');
      setNotice('Customer created.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create customer'),
  });

  const saveSiteMut = useMutation({
    mutationFn: () => {
      if (editingSite) {
        return apiRequest(`/sites/${editingSite.id}`, {
          method: 'PATCH',
          body: {
            label: siteLabel.trim(),
            propertyType: propertyType.trim(),
            addressLine1: addressLine1.trim(),
            city: city.trim(),
          },
        });
      }
      return apiRequest(`/customers/${siteOwnerId}/sites`, {
        method: 'POST',
        body: {
          label: siteLabel.trim(),
          propertyType: propertyType.trim() || 'Residential',
          addressLine1: addressLine1.trim(),
          city: city.trim(),
        },
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      setSiteOwnerId(null);
      setEditingSite(null);
      setSiteLabel('');
      setAddressLine1('');
      setCity('');
      setNotice('Site saved.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to save site'),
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
        <View style={styles.flex}>
          <Text style={styles.title}>Customers &amp; Sites</Text>
          <Text style={styles.sub}>Tenant-scoped customer directory and service locations.</Text>
        </View>
        {canWrite ? (
          <AppButton
            title="Add"
            onPress={() => setShowCreate(true)}
            icon={<Plus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Search by name or phone..."
        placeholderTextColor={COLORS.inkSubtle}
        value={search}
        onChangeText={setSearch}
      />

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {(listQuery.data ?? []).map((c) => (
        <Card key={c.id} style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.flex}>
              <Text style={styles.name}>{c.fullName}</Text>
              <Text style={styles.meta}>{c.phoneE164}</Text>
            </View>
            {canWrite ? (
              <AppButton
                title="Add Site"
                variant="secondary"
                onPress={() => {
                  setEditingSite(null);
                  setSiteOwnerId(c.id);
                  setSiteLabel('');
                  setPropertyType('3 BHK Apartment');
                  setAddressLine1('');
                  setCity('');
                }}
                style={styles.smallBtn}
              />
            ) : null}
          </View>
          {c.sites.map((s) => (
            <View key={s.id} style={styles.siteRow}>
              <MapPin size={14} color={COLORS.brand} />
              <View style={styles.flex}>
                <Text style={styles.siteTitle}>
                  {s.label} ({s.propertyType})
                </Text>
                <Text style={styles.meta}>
                  {s.addressLine1}, {s.city}
                </Text>
              </View>
              {canWrite ? (
                <AppButton
                  title="Edit"
                  variant="ghost"
                  onPress={() => {
                    setSiteOwnerId(c.id);
                    setEditingSite(s);
                    setSiteLabel(s.label);
                    setPropertyType(s.propertyType);
                    setAddressLine1(s.addressLine1);
                    setCity(s.city);
                  }}
                  icon={<Pencil size={12} color={COLORS.inkSecondary} />}
                  style={styles.smallBtn}
                />
              ) : null}
            </View>
          ))}
        </Card>
      ))}

      <FormModal visible={showCreate} title="Add Customer" onClose={() => setShowCreate(false)}>
        <Text style={styles.label}>Full Name</Text>
        <TextInput style={styles.input} value={fullName} onChangeText={setFullName} />
        <Text style={styles.label}>Phone (+91...)</Text>
        <TextInput style={styles.input} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
        <Text style={styles.label}>Initial Site Label (Optional)</Text>
        <TextInput style={styles.input} value={siteLabel} onChangeText={setSiteLabel} />
        <Text style={styles.label}>Property Type</Text>
        <TextInput style={styles.input} value={propertyType} onChangeText={setPropertyType} />
        <Text style={styles.label}>Address Line 1</Text>
        <TextInput style={styles.input} value={addressLine1} onChangeText={setAddressLine1} />
        <Text style={styles.label}>City</Text>
        <TextInput style={styles.input} value={city} onChangeText={setCity} />
        <AppButton
          title="Save Customer"
          loading={createMut.isPending}
          disabled={!fullName.trim() || !phone.trim()}
          onPress={() => createMut.mutate()}
        />
      </FormModal>

      <FormModal
        visible={Boolean(siteOwnerId)}
        title={editingSite ? 'Edit Site' : 'Add Site'}
        onClose={() => {
          setSiteOwnerId(null);
          setEditingSite(null);
        }}
      >
        <Text style={styles.label}>Site Label</Text>
        <TextInput style={styles.input} value={siteLabel} onChangeText={setSiteLabel} />
        <Text style={styles.label}>Property Type</Text>
        <TextInput style={styles.input} value={propertyType} onChangeText={setPropertyType} />
        <Text style={styles.label}>Address Line 1</Text>
        <TextInput style={styles.input} value={addressLine1} onChangeText={setAddressLine1} />
        <Text style={styles.label}>City</Text>
        <TextInput style={styles.input} value={city} onChangeText={setCity} />
        <AppButton
          title="Save Site"
          loading={saveSiteMut.isPending}
          disabled={!siteLabel.trim() || !addressLine1.trim() || !city.trim()}
          onPress={() => saveSiteMut.mutate()}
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
  card: { gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  smallBtn: { paddingVertical: 6, paddingHorizontal: 10 },
  siteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  siteTitle: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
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
