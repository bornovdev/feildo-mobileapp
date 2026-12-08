import React, { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, MessageCircle, Plus, Send, XCircle } from 'lucide-react-native';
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

interface EnquiryListItem {
  id: string;
  enquiryNumber: string;
  status: string;
  source: string;
  requestedServiceSummary: string;
  propertyType: string | null;
  createdAt: string;
  customer: { id: string; fullName: string; phoneE164: string };
  site: { id: string; label: string; propertyType: string; city: string } | null;
}

interface EnquiryDetail extends EnquiryListItem {
  notes: string | null;
  conversation: {
    id: string;
    messages: Array<{
      id: string;
      direction: 'INBOUND' | 'OUTBOUND';
      body: string;
      deliveryStatus: string;
      createdAt: string;
    }>;
  } | null;
}

interface CustomerOption {
  id: string;
  fullName: string;
  phoneE164: string;
  sites: Array<{ id: string; label: string; propertyType: string; city?: string }>;
}

const TONE: Record<string, ChipTone> = {
  NEW: 'orange',
  IN_PROGRESS: 'blue',
  AWAITING_CUSTOMER: 'purple',
  INSPECTION_REQUIRED: 'green',
  LOST: 'red',
};

export function EnquiriesScreen() {
  const { activeTenant, hasPermission } = useAuth();
  const canWrite = hasPermission('enquiries.write');
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [custSearch, setCustSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [source, setSource] = useState<'PHONE' | 'WHATSAPP' | 'WEB' | 'MANUAL'>('PHONE');
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showLostModal, setShowLostModal] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['enquiries', activeTenant?.id],
    queryFn: () => apiRequest<EnquiryListItem[]>('/enquiries'),
  });

  const activeId = selectedId ?? listQuery.data?.[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ['enquiry', activeTenant?.id, activeId],
    queryFn: () => apiRequest<EnquiryDetail>(`/enquiries/${activeId}`),
    enabled: Boolean(activeId),
  });

  const customersQuery = useQuery({
    queryKey: ['enquiries-customers', activeTenant?.id, custSearch],
    queryFn: () =>
      apiRequest<CustomerOption[]>(
        `/customers?limit=25${custSearch.trim() ? `&search=${encodeURIComponent(custSearch.trim())}` : ''}`,
      ),
    enabled: showNew && canWrite,
  });

  const activeCustomer =
    (customersQuery.data ?? []).find((c) => c.id === customerId) ?? customersQuery.data?.[0] ?? null;
  const activeSiteId = (activeCustomer?.sites ?? []).some((s) => s.id === siteId) ? siteId : '';

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest<EnquiryListItem>('/enquiries', {
        method: 'POST',
        body: {
          customerId: activeCustomer?.id,
          siteId: activeSiteId || undefined,
          source,
          requestedServiceSummary: summary.trim(),
          notes: notes.trim() || undefined,
        },
      }),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['enquiries', activeTenant?.id] });
      setSelectedId(created.id);
      setShowNew(false);
      setSummary('');
      setNotes('');
      setSiteId('');
      setNotice('Enquiry created.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create enquiry'),
  });

  const sendReplyMut = useMutation({
    mutationFn: ({ conversationId, body }: { conversationId: string; body: string }) =>
      apiRequest<{ dispatchNotice: string }>(`/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: { body },
      }),
    onSuccess: (res, vars) => {
      void qc.invalidateQueries({ queryKey: ['enquiry', activeTenant?.id, activeId] });
      setReplyDrafts((prev) => ({ ...prev, [vars.conversationId]: '' }));
      setNotice(res.dispatchNotice);
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to queue reply'),
  });

  const requestInspMut = useMutation({
    mutationFn: () => apiRequest(`/enquiries/${activeId}/request-inspection`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['enquiries'] });
      void qc.invalidateQueries({ queryKey: ['enquiry', activeTenant?.id, activeId] });
      setNotice('Enquiry moved to INSPECTION_REQUIRED.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to request inspection'),
  });

  const closeLostMut = useMutation({
    mutationFn: (reason: string) =>
      apiRequest(`/enquiries/${activeId}/close-lost`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['enquiries'] });
      void qc.invalidateQueries({ queryKey: ['enquiry', activeTenant?.id, activeId] });
      setShowLostModal(false);
      setLostReason('');
      setNotice('Enquiry closed as lost.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to close enquiry'),
  });

  const detail = detailQuery.data;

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
          <Text style={styles.title}>Enquiries &amp; WhatsApp</Text>
          <Text style={styles.sub}>Intake queue, conversation threads, and inspection handoffs.</Text>
        </View>
        {canWrite ? (
          <AppButton
            title="New"
            onPress={() => setShowNew(true)}
            icon={<Plus size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      <View style={styles.listWrap}>
        {(listQuery.data ?? []).map((enq) => (
          <Pressable key={enq.id} onPress={() => setSelectedId(enq.id)}>
            <Card
              style={[
                styles.itemCard,
                activeId === enq.id && styles.selectedCard,
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.code}>{enq.enquiryNumber}</Text>
                <StatusChip label={enq.status} tone={TONE[enq.status] ?? 'slate'} />
              </View>
              <Text style={styles.customer}>{enq.customer.fullName}</Text>
              <Text style={styles.summary}>{enq.requestedServiceSummary}</Text>
              <Text style={styles.meta}>
                {enq.source} • {enq.site?.label ?? 'No site linked'}
              </Text>
            </Card>
          </Pressable>
        ))}
      </View>

      {detail ? (
        <Card style={styles.detailCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.code}>{detail.enquiryNumber}</Text>
            <StatusChip label={detail.status} tone={TONE[detail.status] ?? 'slate'} />
          </View>
          <Text style={styles.detailCustomer}>
            {detail.customer.fullName} • {detail.customer.phoneE164}
          </Text>
          <Text style={styles.summary}>{detail.requestedServiceSummary}</Text>
          {detail.notes ? <Text style={styles.meta}>{detail.notes}</Text> : null}

          {canWrite ? (
            <View style={styles.actionRow}>
              {(detail.status === 'NEW' ||
                detail.status === 'IN_PROGRESS' ||
                detail.status === 'AWAITING_CUSTOMER') ? (
                <AppButton
                  title="Request Inspection"
                  loading={requestInspMut.isPending}
                  onPress={() => requestInspMut.mutate()}
                  icon={<CalendarPlus size={15} color="#FFFFFF" />}
                  style={styles.flex}
                />
              ) : null}
              {(detail.status === 'NEW' ||
                detail.status === 'IN_PROGRESS' ||
                detail.status === 'AWAITING_CUSTOMER' ||
                detail.status === 'INSPECTION_REQUIRED') ? (
                <AppButton
                  title="Close Lost"
                  variant="ghost"
                  onPress={() => setShowLostModal(true)}
                  icon={<XCircle size={15} color={COLORS.inkSecondary} />}
                />
              ) : null}
            </View>
          ) : null}

          {detail.conversation ? (
            <View style={styles.threadWrap}>
              <View style={styles.rowGap}>
                <MessageCircle size={15} color={COLORS.brand} />
                <Text style={styles.threadTitle}>Conversation Thread</Text>
              </View>
              {detail.conversation.messages.map((m) => (
                <View
                  key={m.id}
                  style={[
                    styles.msgBubble,
                    m.direction === 'OUTBOUND' ? styles.msgOutbound : styles.msgInbound,
                  ]}
                >
                  <Text style={styles.msgBody}>{m.body}</Text>
                  <Text style={styles.msgMeta}>
                    {m.direction} • {m.deliveryStatus}
                  </Text>
                </View>
              ))}
              {canWrite ? (
                <View style={styles.rowGap}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Reply to customer..."
                    placeholderTextColor={COLORS.inkSubtle}
                    value={replyDrafts[detail.conversation.id] ?? ''}
                    onChangeText={(txt) =>
                      setReplyDrafts((prev) => ({ ...prev, [detail.conversation!.id]: txt }))
                    }
                  />
                  <AppButton
                    title="Send"
                    loading={sendReplyMut.isPending}
                    onPress={() => {
                      const msg = (replyDrafts[detail.conversation!.id] ?? '').trim();
                      if (msg) sendReplyMut.mutate({ conversationId: detail.conversation!.id, body: msg });
                    }}
                    icon={<Send size={14} color="#FFFFFF" />}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      <FormModal visible={showNew} title="New Customer Enquiry" onClose={() => setShowNew(false)}>
        <Text style={styles.label}>Search Customer</Text>
        <TextInput
          style={styles.input}
          placeholder="Search name or phone..."
          placeholderTextColor={COLORS.inkSubtle}
          value={custSearch}
          onChangeText={setCustSearch}
        />
        <Text style={styles.label}>Select Customer</Text>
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
            <Text style={styles.label}>Customer Site (Optional)</Text>
            <View style={styles.chipWrap}>
              {activeCustomer.sites.map((s) => (
                <AppButton
                  key={s.id}
                  title={s.label}
                  variant={activeSiteId === s.id ? 'secondary' : 'ghost'}
                  onPress={() => setSiteId(activeSiteId === s.id ? '' : s.id)}
                  style={styles.smallChipBtn}
                />
              ))}
            </View>
          </>
        ) : null}
        <Text style={styles.label}>Source</Text>
        <View style={styles.chipWrap}>
          {(['PHONE', 'WHATSAPP', 'WEB', 'MANUAL'] as const).map((src) => (
            <AppButton
              key={src}
              title={src}
              variant={source === src ? 'secondary' : 'ghost'}
              onPress={() => setSource(src)}
              style={styles.smallChipBtn}
            />
          ))}
        </View>
        <Text style={styles.label}>Requested Service Summary</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 3 BHK deep cleaning"
          placeholderTextColor={COLORS.inkSubtle}
          value={summary}
          onChangeText={setSummary}
        />
        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Customer preferences..."
          placeholderTextColor={COLORS.inkSubtle}
          value={notes}
          onChangeText={setNotes}
        />
        <AppButton
          title="Create Enquiry"
          loading={createMut.isPending}
          disabled={!activeCustomer || summary.trim().length < 2}
          onPress={() => createMut.mutate()}
        />
      </FormModal>

      <FormModal visible={showLostModal} title="Close Enquiry as Lost" onClose={() => setShowLostModal(false)}>
        <Text style={styles.label}>Reason (min 3 characters)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Customer postponed"
          placeholderTextColor={COLORS.inkSubtle}
          value={lostReason}
          onChangeText={setLostReason}
        />
        <AppButton
          title="Confirm Close Lost"
          variant="danger"
          loading={closeLostMut.isPending}
          disabled={lostReason.trim().length < 3}
          onPress={() => closeLostMut.mutate(lostReason.trim())}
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
  listWrap: { gap: 10 },
  itemCard: { gap: 5 },
  selectedCard: { borderColor: COLORS.brand, borderWidth: 1.5, backgroundColor: '#FCF9F6' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  detailCustomer: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  summary: { fontSize: 13, color: COLORS.inkSecondary },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  detailCard: { gap: 10 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  threadWrap: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12, gap: 8 },
  threadTitle: { fontSize: 13, fontWeight: '800', color: COLORS.ink },
  msgBubble: { borderRadius: RADII.button, padding: 10, gap: 4 },
  msgInbound: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.border },
  msgOutbound: { backgroundColor: COLORS.warmSurface, borderWidth: 1, borderColor: COLORS.warmBorder },
  msgBody: { fontSize: 13, color: COLORS.ink },
  msgMeta: { fontSize: 10, color: COLORS.inkMuted },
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
