import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Play, Plus, RefreshCw, XCircle } from 'lucide-react-native';
import { apiRequest, apiRequestWithMeta, ApiError } from '@/api/client';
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

interface AppointmentRow {
  id: string;
  appointmentNumber: string;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  notes: string | null;
  customer: { id: string; fullName: string; phoneE164: string } | null;
  site: { id: string; label: string; city: string } | null;
  assignedSupervisor: { id: string; fullName: string } | null;
  inspection: { id: string; status: string } | null;
}

interface AvailabilitySlot {
  start: string;
  end: string;
  available: boolean;
  eligibleSupervisors: Array<{ tenantUserId: string; fullName: string; dayWorkload: number }>;
}

interface CustomerOption {
  id: string;
  fullName: string;
  sites: Array<{ id: string; label: string; propertyType: string }>;
}

const TONE: Record<string, ChipTone> = {
  REQUESTED: 'purple',
  SLOT_PROPOSED: 'blue',
  CONFIRMED: 'orange',
  RESCHEDULE_REQUESTED: 'blue',
  COMPLETED: 'green',
  CANCELLED: 'slate',
  NO_SHOW: 'red',
};

export function AppointmentsScreen({
  onOpenInspection,
}: {
  onOpenInspection: (inspectionId: string) => void;
}) {
  const { activeTenant, hasPermission } = useAuth();
  const canManage = hasPermission('appointments.manage');
  const qc = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'lanes'>('list');
  const [showBook, setShowBook] = useState(false);
  const [slotDate, setSlotDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedSlotStart, setSelectedSlotStart] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [notes, setNotes] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRow | null>(null);
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dispatchTz = activeTenant?.timezone || 'Asia/Kolkata';

  const toLocalInput = (iso: string) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: dispatchTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(iso));
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
  };

  const fromLocalInput = (wallTime: string) => {
    const parseWall = (wt: string) => {
      const [datePart, timePart] = wt.split('T');
      const [y, m, d] = (datePart ?? '').split('-').map(Number);
      const [hh, mm] = (timePart ?? '').split(':').map(Number);
      return Date.UTC(y!, (m ?? 1) - 1, d!, hh ?? 0, mm ?? 0, 0);
    };
    const targetWallMs = parseWall(wallTime);
    let candidate = targetWallMs;
    for (let i = 0; i < 2; i += 1) {
      const observedWallMs = parseWall(toLocalInput(new Date(candidate).toISOString()));
      const diff = targetWallMs - observedWallMs;
      if (diff === 0) break;
      candidate += diff;
    }
    return new Date(candidate).toISOString();
  };

  const apptsQuery = useInfiniteQuery({
    queryKey: ['appointments', activeTenant?.id],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      apiRequestWithMeta<AppointmentRow[]>(
        pageParam ? `/appointments?limit=50&cursor=${encodeURIComponent(pageParam)}` : '/appointments?limit=50',
      ),
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.nextCursor ?? undefined : undefined),
  });

  const availQuery = useQuery({
    queryKey: ['availability', activeTenant?.id, slotDate],
    queryFn: () => apiRequest<{ slots: AvailabilitySlot[] }>(`/appointments/availability?date=${slotDate}`),
    enabled: showBook && canManage,
  });

  const customersQuery = useQuery({
    queryKey: ['appointments-customers', activeTenant?.id],
    queryFn: () => apiRequest<CustomerOption[]>('/customers?limit=50'),
    enabled: showBook && canManage,
  });

  const selectedSlot = (availQuery.data?.slots ?? []).find((s) => s.start === selectedSlotStart) ?? null;
  const activeCustomer =
    (customersQuery.data ?? []).find((c) => c.id === customerId) ?? customersQuery.data?.[0] ?? null;
  const activeSiteId = (activeCustomer?.sites ?? []).some((s) => s.id === siteId)
    ? siteId
    : activeCustomer?.sites?.[0]?.id || '';

  const createMut = useMutation({
    mutationFn: () => {
      if (!selectedSlot || !activeCustomer || !activeSiteId) {
        return Promise.reject(new Error('Select customer, site, and time slot'));
      }
      return apiRequest('/appointments', {
        method: 'POST',
        body: {
          customerId: activeCustomer.id,
          siteId: activeSiteId,
          scheduledStart: selectedSlot.start,
          scheduledEnd: selectedSlot.end,
          assignedSupervisorId: supervisorId || undefined,
          autoAssign: !supervisorId,
          confirmImmediately: true,
          notes: notes.trim() || undefined,
        },
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void qc.invalidateQueries({ queryKey: ['availability'] });
      setShowBook(false);
      setSelectedSlotStart(null);
      setSupervisorId('');
      setNotes('');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to book appointment'),
  });

  const arriveMut = useMutation({
    mutationFn: (appointmentId: string) =>
      apiRequest<{ inspection: { id: string } }>(`/appointments/${appointmentId}/arrive`, { method: 'POST' }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      onOpenInspection(res.inspection.id);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to start visit'),
  });

  const rescheduleMut = useMutation({
    mutationFn: () => {
      const target = rescheduleTarget!;
      const scheduledStart =
        rescheduleStart === toLocalInput(target.scheduledStart)
          ? target.scheduledStart
          : fromLocalInput(rescheduleStart);
      const scheduledEnd =
        rescheduleEnd === toLocalInput(target.scheduledEnd)
          ? target.scheduledEnd
          : fromLocalInput(rescheduleEnd);
      return apiRequest(`/appointments/${target.id}/reschedule`, {
        method: 'POST',
        body: { scheduledStart, scheduledEnd, reason: rescheduleReason.trim() },
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      setRescheduleTarget(null);
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to reschedule'),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/appointments/${id}/cancel`, { method: 'POST', body: { reason: 'Cancelled via mobile' } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to cancel'),
  });

  const appointments = (apptsQuery.data?.pages ?? []).flatMap((p) => p.data);
  const supervisorLanes = Array.from(
    appointments
      .reduce((map, apt) => {
        const key = apt.assignedSupervisor?.id ?? '__unassigned__';
        const label = apt.assignedSupervisor?.fullName ?? 'Unassigned';
        const entry = map.get(key) ?? { label, items: [] as AppointmentRow[] };
        entry.items.push(apt);
        map.set(key, entry);
        return map;
      }, new Map<string, { label: string; items: AppointmentRow[] }>())
      .entries(),
  );

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={apptsQuery.isRefetching}
          onRefresh={() => void apptsQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>Appointments</Text>
          <Text style={styles.sub}>Dispatch calendar, slot availability, and supervisor lanes.</Text>
        </View>
        {canManage ? (
          <AppButton
            title="Book"
            onPress={() => setShowBook(true)}
            icon={<Plus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <View style={styles.rowGap}>
        <AppButton
          title="List View"
          variant={viewMode === 'list' ? 'primary' : 'ghost'}
          onPress={() => setViewMode('list')}
          style={styles.flex}
        />
        <AppButton
          title="Supervisor Lanes"
          variant={viewMode === 'lanes' ? 'primary' : 'ghost'}
          onPress={() => setViewMode('lanes')}
          style={styles.flex}
        />
      </View>

      <Banner message={errorMsg} tone="error" />

      {viewMode === 'lanes' ? (
        supervisorLanes.map(([key, lane]) => (
          <Card key={key} style={styles.laneCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.laneTitle}>{lane.label}</Text>
              <StatusChip label={`${lane.items.length} visits`} tone="orange" />
            </View>
            {lane.items.map((apt) => (
              <View key={apt.id} style={styles.laneItem}>
                <View style={styles.rowBetween}>
                  <Text style={styles.code}>{apt.appointmentNumber}</Text>
                  <StatusChip label={apt.status} tone={TONE[apt.status] ?? 'slate'} />
                </View>
                <Text style={styles.customer}>{apt.customer?.fullName ?? 'Customer'}</Text>
                <Text style={styles.meta}>
                  {apt.site?.label} • {new Date(apt.scheduledStart).toLocaleString()}
                </Text>
              </View>
            ))}
          </Card>
        ))
      ) : appointments.length === 0 ? (
        <Card>
          <View style={styles.emptyWrap}>
            <CalendarDays size={24} color={COLORS.inkSubtle} />
            <Text style={styles.meta}>No appointments scheduled yet.</Text>
          </View>
        </Card>
      ) : (
        appointments.map((apt) => (
          <Card key={apt.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.code}>{apt.appointmentNumber}</Text>
              <StatusChip label={apt.status} tone={TONE[apt.status] ?? 'slate'} />
            </View>
            <Text style={styles.customer}>{apt.customer?.fullName ?? 'Customer'}</Text>
            <Text style={styles.meta}>
              {apt.site ? `${apt.site.label} • ${apt.site.city}` : 'Site'}
            </Text>
            <Text style={styles.meta}>
              {new Date(apt.scheduledStart).toLocaleString()} • Supervisor: {apt.assignedSupervisor?.fullName ?? 'Unassigned'}
            </Text>
            <View style={styles.actions}>
              {apt.inspection ? (
                <AppButton
                  title="Inspection"
                  variant="secondary"
                  onPress={() => onOpenInspection(apt.inspection!.id)}
                  icon={<Play size={14} color={COLORS.brandPressed} />}
                />
              ) : apt.status === 'CONFIRMED' ? (
                <AppButton
                  title="Start Visit"
                  loading={arriveMut.isPending}
                  onPress={() => arriveMut.mutate(apt.id)}
                  icon={<Play size={14} color="#FFFFFF" />}
                />
              ) : null}
              {canManage && apt.status !== 'CANCELLED' && apt.status !== 'COMPLETED' ? (
                <AppButton
                  title="Reschedule"
                  variant="ghost"
                  onPress={() => {
                    setRescheduleTarget(apt);
                    setRescheduleStart(toLocalInput(apt.scheduledStart));
                    setRescheduleEnd(toLocalInput(apt.scheduledEnd));
                    setRescheduleReason('');
                  }}
                  icon={<RefreshCw size={14} color={COLORS.inkSecondary} />}
                />
              ) : null}
              {canManage && (apt.status === 'CONFIRMED' || apt.status === 'REQUESTED') ? (
                <AppButton
                  title="Cancel"
                  variant="ghost"
                  onPress={() => cancelMut.mutate(apt.id)}
                  icon={<XCircle size={14} color={COLORS.inkSecondary} />}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}

      {apptsQuery.hasNextPage ? (
        <AppButton
          title={apptsQuery.isFetchingNextPage ? 'Loading...' : 'Load More Appointments'}
          variant="secondary"
          loading={apptsQuery.isFetchingNextPage}
          onPress={() => void apptsQuery.fetchNextPage()}
        />
      ) : null}

      <FormModal visible={showBook} title="Book Inspection Appointment" onClose={() => setShowBook(false)}>
        <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          value={slotDate}
          onChangeText={(d) => {
            setSlotDate(d);
            setSelectedSlotStart(null);
          }}
        />
        <Text style={styles.label}>Customer</Text>
        <View style={styles.chipWrap}>
          {(customersQuery.data ?? []).slice(0, 6).map((c) => (
            <AppButton
              key={c.id}
              title={c.fullName}
              variant={activeCustomer?.id === c.id ? 'primary' : 'ghost'}
              onPress={() => {
                setCustomerId(c.id);
                setSiteId('');
              }}
              style={styles.smallChipBtn}
            />
          ))}
        </View>
        {activeCustomer && activeCustomer.sites.length > 0 ? (
          <>
            <Text style={styles.label}>Site</Text>
            <View style={styles.chipWrap}>
              {activeCustomer.sites.map((s) => (
                <AppButton
                  key={s.id}
                  title={s.label}
                  variant={activeSiteId === s.id ? 'secondary' : 'ghost'}
                  onPress={() => setSiteId(s.id)}
                  style={styles.smallChipBtn}
                />
              ))}
            </View>
          </>
        ) : null}
        <Text style={styles.label}>Available Time Slots</Text>
        <View style={styles.chipWrap}>
          {(availQuery.data?.slots ?? []).map((slot) => (
            <AppButton
              key={slot.start}
              title={new Date(slot.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              disabled={!slot.available}
              variant={selectedSlotStart === slot.start ? 'primary' : 'ghost'}
              onPress={() => {
                setSelectedSlotStart(slot.start);
                setSupervisorId('');
              }}
              style={styles.smallChipBtn}
            />
          ))}
        </View>
        {selectedSlot && selectedSlot.eligibleSupervisors.length > 0 ? (
          <>
            <Text style={styles.label}>Supervisor (Auto-assign if unselected)</Text>
            <View style={styles.chipWrap}>
              {selectedSlot.eligibleSupervisors.map((sup) => (
                <AppButton
                  key={sup.tenantUserId}
                  title={sup.fullName}
                  variant={supervisorId === sup.tenantUserId ? 'secondary' : 'ghost'}
                  onPress={() =>
                    setSupervisorId(supervisorId === sup.tenantUserId ? '' : sup.tenantUserId)
                  }
                  style={styles.smallChipBtn}
                />
              ))}
            </View>
          </>
        ) : null}
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={styles.input}
          placeholder="Access or inspection notes..."
          placeholderTextColor={COLORS.inkSubtle}
          value={notes}
          onChangeText={setNotes}
        />
        <AppButton
          title="Confirm Booking"
          loading={createMut.isPending}
          disabled={!selectedSlot || !activeCustomer || !activeSiteId}
          onPress={() => createMut.mutate()}
        />
      </FormModal>

      <FormModal
        visible={Boolean(rescheduleTarget)}
        title={`Reschedule ${rescheduleTarget?.appointmentNumber ?? ''}`}
        onClose={() => setRescheduleTarget(null)}
      >
        <Text style={styles.label}>Start ({dispatchTz}, YYYY-MM-DDTHH:mm)</Text>
        <TextInput style={styles.input} value={rescheduleStart} onChangeText={setRescheduleStart} />
        <Text style={styles.label}>End ({dispatchTz}, YYYY-MM-DDTHH:mm)</Text>
        <TextInput style={styles.input} value={rescheduleEnd} onChangeText={setRescheduleEnd} />
        <Text style={styles.label}>Reason</Text>
        <TextInput
          style={styles.input}
          placeholder="Reason for reschedule"
          placeholderTextColor={COLORS.inkSubtle}
          value={rescheduleReason}
          onChangeText={setRescheduleReason}
        />
        <AppButton
          title="Save Reschedule"
          loading={rescheduleMut.isPending}
          disabled={!rescheduleReason.trim()}
          onPress={() => rescheduleMut.mutate()}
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { gap: 6 },
  laneCard: { gap: 10 },
  laneTitle: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  laneItem: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 8, gap: 4 },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  emptyWrap: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.inkSecondary, marginTop: 4 },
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
  smallChipBtn: { paddingVertical: 7, paddingHorizontal: 10 },
});
