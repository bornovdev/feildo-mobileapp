import React, { useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import {
  CalendarCheck2,
  Camera,
  CheckSquare,
  Pause,
  Play,
  Plus,
  Receipt,
  Square,
  Star,
} from 'lucide-react-native';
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

interface BookingRow {
  id: string;
  quotationId: string;
  bookingNumber: string;
  status: string;
  proposedDate: string | null;
  customer: { fullName: string } | null;
  site: { label: string; city: string } | null;
  job: { id: string; jobNumber: string; status: string } | null;
}

interface JobRow {
  id: string;
  jobNumber: string;
  status: string;
  scheduledStart: string;
  currency: string;
  customer: { fullName: string } | null;
  site: { label: string; city: string } | null;
  checklistResults: Array<{
    id: string;
    label: string;
    isRequired: boolean;
    requiresPhoto?: boolean;
    isCompleted: boolean;
  }>;
  addOns: Array<{ id: string; description: string; totalAmount: string }>;
  invoices: Array<{ id: string; invoiceNumber: string; status: string; totalAmount: string }>;
  feedback: { status: string; rating: number | null; comments: string | null } | null;
}

interface ApprovedQuoteOption {
  id: string;
  quotationNumber: string;
  status: string;
  customer: { fullName: string } | null;
}

const TONE: Record<string, ChipTone> = {
  AWAITING_DATE: 'purple',
  DATE_PROPOSED: 'blue',
  SCHEDULED: 'orange',
  ASSIGNED: 'orange',
  IN_PROGRESS: 'blue',
  ON_HOLD: 'slate',
  COMPLETED: 'green',
};

export function JobsBookingScreen({ onGoFinance }: { onGoFinance?: () => void }) {
  const { activeTenant, hasPermission } = useAuth();
  const canManage = hasPermission('jobs.manage');
  const canInvoice = hasPermission('invoices.issue');
  const qc = useQueryClient();

  const [tab, setTab] = useState<'jobs' | 'bookings'>('jobs');
  const [confirmBooking, setConfirmBooking] = useState<BookingRow | null>(null);
  const [jobStart, setJobStart] = useState('');
  const [jobEnd, setJobEnd] = useState('');
  const [addOnJobId, setAddOnJobId] = useState<string | null>(null);
  const [addOnDesc, setAddOnDesc] = useState('');
  const [addOnQty, setAddOnQty] = useState('1');
  const [addOnRate, setAddOnRate] = useState('500.00');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const jobsQuery = useQuery({
    queryKey: ['jobs', activeTenant?.id],
    queryFn: () => apiRequest<JobRow[]>('/jobs'),
  });

  const bookingsQuery = useQuery({
    queryKey: ['service-bookings', activeTenant?.id],
    queryFn: () => apiRequest<BookingRow[]>('/service-bookings'),
    enabled: canManage && tab === 'bookings',
  });

  const quotesQuery = useQuery({
    queryKey: ['approved-quotes-for-booking', activeTenant?.id],
    queryFn: () => apiRequest<ApprovedQuoteOption[]>('/quotations?limit=50'),
    enabled: canManage && tab === 'bookings',
  });

  const bookedQuoteIds = new Set((bookingsQuery.data ?? []).map((b) => b.quotationId));
  const unbookedApproved = (quotesQuery.data ?? []).filter(
    (q) => q.status === 'CUSTOMER_APPROVED' && !bookedQuoteIds.has(q.id),
  );

  const createBookingMut = useMutation({
    mutationFn: (quotationId: string) =>
      apiRequest('/service-bookings', { method: 'POST', body: { quotationId } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['service-bookings'] });
      setNotice('Service booking created.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create booking'),
  });

  const confirmDateMut = useMutation({
    mutationFn: () =>
      apiRequest(`/service-bookings/${confirmBooking!.id}/confirm-date`, {
        method: 'POST',
        body: {
          scheduledStart: new Date(jobStart).toISOString(),
          scheduledEnd: new Date(jobEnd).toISOString(),
          autoAssign: true,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['service-bookings'] });
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      setConfirmBooking(null);
      setTab('jobs');
      setNotice('Booking date confirmed & job scheduled.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to confirm booking date'),
  });

  const jobActionMut = useMutation({
    mutationFn: (params: { id: string; action: string; body?: unknown }) =>
      apiRequest(`/jobs/${params.id}/${params.action}`, { method: 'POST', body: params.body ?? {} }),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      if (vars.action === 'add-ons') {
        setAddOnJobId(null);
        setAddOnDesc('');
        setNotice('Authorized add-on item recorded.');
      }
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update job'),
  });

  const createInvoiceMut = useMutation({
    mutationFn: (jobId: string) => apiRequest('/invoices', { method: 'POST', body: { jobId } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      setNotice('Customer invoice generated.');
      onGoFinance?.();
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Failed to generate invoice'),
  });

  const requestFeedbackMut = useMutation({
    mutationFn: (jobId: string) =>
      apiRequest<{ publicPath: string; dispatchNotice: string }>(`/jobs/${jobId}/feedback-request`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      setNotice(`Feedback link ready: ${res.publicPath} (${res.dispatchNotice})`);
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to request feedback'),
  });

  const handleJobPhoto = async (jobId: string) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Camera permission is required.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    try {
      await apiRequest('/media/presign-upload', {
        method: 'POST',
        body: {
          entityType: 'JOB',
          entityId: jobId,
          mimeType: res.assets[0].mimeType ?? 'image/jpeg',
          extension: 'jpg',
          caption: 'Job execution photo',
        },
      });
      setNotice('Job photo presigned for upload.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to upload photo');
    }
  };

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={jobsQuery.isRefetching}
          onRefresh={() => void jobsQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Service Bookings &amp; Jobs</Text>
        <Text style={styles.sub}>Confirm dates, execute checklists, record add-ons, and invoice.</Text>
      </View>

      {canManage ? (
        <View style={styles.rowGap}>
          <AppButton
            title="Service Jobs"
            variant={tab === 'jobs' ? 'primary' : 'ghost'}
            onPress={() => setTab('jobs')}
            style={styles.flex}
          />
          <AppButton
            title="Bookings Queue"
            variant={tab === 'bookings' ? 'primary' : 'ghost'}
            onPress={() => setTab('bookings')}
            style={styles.flex}
          />
        </View>
      ) : null}

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {tab === 'bookings' && canManage ? (
        <>
          {unbookedApproved.length > 0 ? (
            <Card style={styles.warmCard}>
              <Text style={styles.sectionTitle}>Approved Quotes Ready for Booking</Text>
              {unbookedApproved.map((q) => (
                <View key={q.id} style={styles.rowBetween}>
                  <Text style={styles.meta}>
                    {q.quotationNumber} • {q.customer?.fullName}
                  </Text>
                  <AppButton
                    title="Create Booking"
                    onPress={() => createBookingMut.mutate(q.id)}
                    style={styles.smallBtn}
                  />
                </View>
              ))}
            </Card>
          ) : null}

          {(bookingsQuery.data ?? []).map((b) => (
            <Card key={b.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.code}>{b.bookingNumber}</Text>
                <StatusChip label={b.status} tone={TONE[b.status] ?? 'slate'} />
              </View>
              <Text style={styles.customer}>{b.customer?.fullName ?? 'Customer'}</Text>
              <Text style={styles.meta}>{b.site ? `${b.site.label} • ${b.site.city}` : 'Site'}</Text>
              {!b.job ? (
                <AppButton
                  title="Confirm Date & Schedule Job"
                  onPress={() => {
                    const base = b.proposedDate ? b.proposedDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
                    setConfirmBooking(b);
                    setJobStart(`${base}T09:00`);
                    setJobEnd(`${base}T13:00`);
                  }}
                  icon={<CalendarCheck2 size={15} color="#FFFFFF" />}
                />
              ) : null}
            </Card>
          ))}
        </>
      ) : (
        (jobsQuery.data ?? []).map((job) => (
          <Card key={job.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.code}>{job.jobNumber}</Text>
              <StatusChip label={job.status} tone={TONE[job.status] ?? 'slate'} />
            </View>
            <Text style={styles.customer}>{job.customer?.fullName ?? 'Customer'}</Text>
            <Text style={styles.meta}>
              {job.site ? `${job.site.label} • ${job.site.city}` : 'Site'}
            </Text>

            <View style={styles.actions}>
              {(job.status === 'SCHEDULED' || job.status === 'ASSIGNED') ? (
                <AppButton
                  title="Start"
                  onPress={() => jobActionMut.mutate({ id: job.id, action: 'start' })}
                  icon={<Play size={14} color="#FFFFFF" />}
                />
              ) : null}
              {job.status === 'IN_PROGRESS' ? (
                <>
                  <AppButton
                    title="Pause"
                    variant="ghost"
                    onPress={() => jobActionMut.mutate({ id: job.id, action: 'pause' })}
                    icon={<Pause size={14} color={COLORS.inkSecondary} />}
                  />
                  <AppButton
                    title="Photo"
                    variant="secondary"
                    onPress={() => void handleJobPhoto(job.id)}
                    icon={<Camera size={14} color={COLORS.brandPressed} />}
                  />
                  <AppButton
                    title="Complete"
                    onPress={() => jobActionMut.mutate({ id: job.id, action: 'complete' })}
                    icon={<CheckSquare size={14} color="#FFFFFF" />}
                  />
                </>
              ) : null}
              {job.status === 'ON_HOLD' ? (
                <AppButton
                  title="Resume"
                  onPress={() => jobActionMut.mutate({ id: job.id, action: 'resume' })}
                  icon={<Play size={14} color="#FFFFFF" />}
                />
              ) : null}
              {canManage && job.status !== 'COMPLETED' ? (
                <AppButton
                  title="Add-On"
                  variant="ghost"
                  onPress={() => setAddOnJobId(job.id)}
                  icon={<Plus size={14} color={COLORS.inkSecondary} />}
                />
              ) : null}
              {job.status === 'COMPLETED' && canInvoice && job.invoices.every((i) => i.status === 'VOID') ? (
                <AppButton
                  title="Invoice"
                  onPress={() => createInvoiceMut.mutate(job.id)}
                  icon={<Receipt size={14} color="#FFFFFF" />}
                />
              ) : null}
              {job.status === 'COMPLETED' && canManage ? (
                <AppButton
                  title="Feedback"
                  variant="secondary"
                  onPress={() => requestFeedbackMut.mutate(job.id)}
                  icon={<Star size={14} color={COLORS.brandPressed} />}
                />
              ) : null}
            </View>

            <View style={styles.checklist}>
              {job.checklistResults.map((item) => (
                <Pressable
                  key={item.id}
                  disabled={job.status === 'COMPLETED'}
                  onPress={() =>
                    jobActionMut.mutate({
                      id: job.id,
                      action: 'checklist-results',
                      body: { items: [{ id: item.id, isCompleted: !item.isCompleted }] },
                    })
                  }
                  style={styles.checkRow}
                >
                  {item.isCompleted ? (
                    <CheckSquare size={18} color={COLORS.green} />
                  ) : (
                    <Square size={18} color={COLORS.inkMuted} />
                  )}
                  <Text style={[styles.checkLabel, item.isCompleted && styles.checkDone]}>{item.label}</Text>
                  {item.requiresPhoto ? <StatusChip label="Photo" tone="blue" /> : null}
                </Pressable>
              ))}
            </View>
          </Card>
        ))
      )}

      <FormModal
        visible={Boolean(confirmBooking)}
        title={`Confirm Date — ${confirmBooking?.bookingNumber ?? ''}`}
        onClose={() => setConfirmBooking(null)}
      >
        <Text style={styles.label}>Start (YYYY-MM-DDTHH:mm)</Text>
        <TextInput style={styles.input} value={jobStart} onChangeText={setJobStart} />
        <Text style={styles.label}>End (YYYY-MM-DDTHH:mm)</Text>
        <TextInput style={styles.input} value={jobEnd} onChangeText={setJobEnd} />
        <AppButton title="Confirm & Schedule" loading={confirmDateMut.isPending} onPress={() => confirmDateMut.mutate()} />
      </FormModal>

      <FormModal
        visible={Boolean(addOnJobId)}
        title="Add Authorized Extra Work"
        onClose={() => setAddOnJobId(null)}
      >
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Balcony pressure wash"
          placeholderTextColor={COLORS.inkSubtle}
          value={addOnDesc}
          onChangeText={setAddOnDesc}
        />
        <Text style={styles.label}>Quantity</Text>
        <TextInput style={styles.input} keyboardType="decimal-pad" value={addOnQty} onChangeText={setAddOnQty} />
        <Text style={styles.label}>Unit Rate</Text>
        <TextInput style={styles.input} keyboardType="decimal-pad" value={addOnRate} onChangeText={setAddOnRate} />
        <AppButton
          title="Save Add-On"
          loading={jobActionMut.isPending}
          disabled={!addOnDesc.trim()}
          onPress={() =>
            addOnJobId &&
            jobActionMut.mutate({
              id: addOnJobId,
              action: 'add-ons',
              body: { description: addOnDesc.trim(), quantity: addOnQty, unit: 'unit', unitRate: addOnRate },
            })
          }
        />
      </FormModal>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  rowGap: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  warmCard: { backgroundColor: COLORS.warmSurface, borderColor: COLORS.warmBorder, gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  smallBtn: { paddingVertical: 6, paddingHorizontal: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  checklist: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, gap: 8 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkLabel: { flex: 1, fontSize: 13, color: COLORS.ink },
  checkDone: { textDecorationLine: 'line-through', color: COLORS.inkSubtle },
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
