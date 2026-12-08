import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react-native';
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

interface StaffMember {
  id: string;
  isActive: boolean;
  user: { fullName: string; email: string; phone: string | null };
  role: { code: string; name: string };
}

export function StaffScreen() {
  const { activeTenant, hasPermission } = useAuth();
  const canManage = hasPermission('staff.manage');
  const qc = useQueryClient();

  const [showAdd, setShowAdd] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleCode, setRoleCode] = useState<'SUPERVISOR' | 'OPERATIONS_ADMIN'>('SUPERVISOR');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['staff', activeTenant?.id],
    queryFn: () => apiRequest<StaffMember[]>('/staff'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/staff', {
        method: 'POST',
        body: { fullName: fullName.trim(), email: email.trim(), password, roleCode },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['staff'] });
      setShowAdd(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setNotice('Staff member created.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to add staff'),
  });

  const toggleActiveMut = useMutation({
    mutationFn: (m: StaffMember) =>
      apiRequest(`/staff/${m.id}`, { method: 'PATCH', body: { isActive: !m.isActive } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['staff'] });
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update staff'),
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
          <Text style={styles.title}>Staff &amp; Roles</Text>
          <Text style={styles.sub}>Manage supervisors, admins, and account status.</Text>
        </View>
        {canManage ? (
          <AppButton
            title="Add"
            onPress={() => setShowAdd(true)}
            icon={<UserPlus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {(listQuery.data ?? []).map((m) => (
        <Card key={m.id} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.name}>{m.user.fullName}</Text>
            <StatusChip label={m.isActive ? 'ACTIVE' : 'INACTIVE'} tone={m.isActive ? 'green' : 'slate'} />
          </View>
          <Text style={styles.meta}>
            {m.user.email} • {m.role.name}
          </Text>
          {canManage ? (
            <AppButton
              title={m.isActive ? 'Deactivate' : 'Activate'}
              variant="ghost"
              onPress={() => toggleActiveMut.mutate(m)}
            />
          ) : null}
        </Card>
      ))}

      <FormModal
        visible={showAdd}
        title="Add Staff Member"
        onClose={() => {
          setShowAdd(false);
          setPassword('');
        }}
      >
        <Text style={styles.label}>Full Name</Text>
        <TextInput style={styles.input} value={fullName} onChangeText={setFullName} />
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Text style={styles.label}>Initial Password (min 8 chars)</Text>
        <TextInput style={styles.input} secureTextEntry value={password} onChangeText={setPassword} />
        <Text style={styles.label}>Role</Text>
        <View style={styles.rowGap}>
          <AppButton
            title="Supervisor"
            variant={roleCode === 'SUPERVISOR' ? 'primary' : 'ghost'}
            onPress={() => setRoleCode('SUPERVISOR')}
            style={styles.flex}
          />
          <AppButton
            title="Ops Admin"
            variant={roleCode === 'OPERATIONS_ADMIN' ? 'primary' : 'ghost'}
            onPress={() => setRoleCode('OPERATIONS_ADMIN')}
            style={styles.flex}
          />
        </View>
        <AppButton
          title="Create Staff Account"
          loading={createMut.isPending}
          disabled={!fullName.trim() || !email.trim() || password.length < 8}
          onPress={() => createMut.mutate()}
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
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 8 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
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
