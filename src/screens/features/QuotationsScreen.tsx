import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FilePlus2, GitBranch, Send, Share2, ShieldAlert } from 'lucide-react-native';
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

interface QuotationVersionLine {
  id: string;
  roomId?: string | null;
  roomName: string | null;
  serviceId?: string | null;
  serviceName: string;
  customerSpecification?: string | null;
  measurementId?: string | null;
  quantity: string;
  unit: string;
  unitRate: string;
  rateOverrideReason: string | null;
  lineDiscountAmount?: string;
  taxRatePercent: string;
  lineTotalAmount: string;
}

interface QuotationVersion {
  id: string;
  versionNumber: number;
  status: string;
  isLocked: boolean;
  subtotalAmount: string;
  discountPercent: string;
  discountAmount: string;
  taxAmount: string;
  totalAmount: string;
  requiresInternalApproval: boolean;
  updatedAt?: string;
  lines: QuotationVersionLine[];
}

interface QuotationListRow {
  id: string;
  quotationNumber: string;
  status: string;
  currentVersionNumber: number;
  currency: string;
  customer: { fullName: string } | null;
  site: { label: string } | null;
  versions: Array<{ versionNumber: number; totalAmount: string }>;
}

interface QuotationDetail extends QuotationListRow {
  versions: QuotationVersion[];
}

interface InspectionOption {
  id: string;
  status: string;
  customer: { fullName: string } | null;
  appointment: { appointmentNumber: string };
}

const TONE: Record<string, ChipTone> = {
  DRAFT: 'slate',
  PENDING_APPROVAL: 'purple',
  APPROVED_INTERNALLY: 'blue',
  SENT: 'orange',
  CUSTOMER_APPROVED: 'green',
  CUSTOMER_REJECTED: 'red',
  REVISION_REQUESTED: 'purple',
};

export function QuotationsScreen() {
  const { activeTenant, hasPermission } = useAuth();
  const canWrite = hasPermission('quotations.write');
  const canApproveException = hasPermission('quotations.approve_exception');
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [inspectionId, setInspectionId] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [draftValidDays, setDraftValidDays] = useState('15');
  const [draftDiscount, setDraftDiscount] = useState('');
  const [shareLinks, setShareLinks] = useState<Record<string, { versionNumber: number; publicPath: string }>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listQuery = useInfiniteQuery({
    queryKey: ['quotations', activeTenant?.id],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      apiRequestWithMeta<QuotationListRow[]>(
        pageParam ? `/quotations?limit=50&cursor=${encodeURIComponent(pageParam)}` : '/quotations?limit=50',
      ),
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.nextCursor ?? undefined : undefined),
  });

  const rows = (listQuery.data?.pages ?? []).flatMap((p) => p.data);
  const activeId = selectedId ?? rows[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ['quotation', activeTenant?.id, activeId],
    queryFn: () => apiRequest<QuotationDetail>(`/quotations/${activeId}`),
    enabled: Boolean(activeId),
  });

  const inspectionsQuery = useQuery({
    queryKey: ['inspections-for-quote', activeTenant?.id],
    queryFn: () => apiRequest<InspectionOption[]>('/inspections?limit=50'),
    enabled: showCreate,
  });

  const detail = detailQuery.data;
  const activeVersion =
    detail?.versions?.find((v) => v.versionNumber === detail.currentVersionNumber) ?? detail?.versions?.[0] ?? null;

  useEffect(() => {
    setDraftValidDays('15');
    setDraftDiscount(activeVersion?.discountPercent ?? '');
  }, [detail?.id, activeVersion?.id, activeVersion?.discountPercent]);

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest<QuotationDetail>('/quotations', {
        method: 'POST',
        body: {
          inspectionId: inspectionId || inspectionsQuery.data?.[0]?.id,
          ...(discountPercent.trim() ? { discountPercent: discountPercent.trim() } : {}),
        },
      }),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['quotations'] });
      setSelectedId(created.id);
      setShowCreate(false);
      setNotice('Draft quotation generated.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create quotation'),
  });

  const updateDraftMut = useMutation({
    mutationFn: () =>
      apiRequest(`/quotations/${activeId}/draft`, {
        method: 'PATCH',
        body: {
          validDays: Math.max(1, Math.min(365, Number(draftValidDays) || 15)),
          ...(draftDiscount.trim() ? { discountPercent: draftDiscount.trim() } : {}),
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['quotations'] });
      void qc.invalidateQueries({ queryKey: ['quotation', activeTenant?.id, activeId] });
      setNotice('Draft updated.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Failed to update draft'),
  });

  const approveInternalMut = useMutation({
    mutationFn: () =>
      apiRequest(`/quotations/${activeId}/approve-internal`, {
        method: 'POST',
        body: {
          expectedVersion: activeVersion?.versionNumber,
          expectedUpdatedAt: activeVersion?.updatedAt,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['quotations'] });
      void qc.invalidateQueries({ queryKey: ['quotation', activeTenant?.id, activeId] });
      setNotice('Internal exception approved.');
      setErrorMsg(null);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        void qc.invalidateQueries({ queryKey: ['quotation', activeTenant?.id, activeId] });
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to approve');
    },
  });

  const sendMut = useMutation({
    mutationFn: () =>
      apiRequest<{ quotationId: string; versionNumber: number; publicPath: string; dispatchNotice: string }>(
        `/quotations/${detail!.id}/send`,
        {
          method: 'POST',
          body: {
            expectedVersion: activeVersion?.versionNumber,
            expectedUpdatedAt: activeVersion?.updatedAt,
          },
        },
      ),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['quotations'] });
      void qc.invalidateQueries({ queryKey: ['quotation', activeTenant?.id, res.quotationId] });
      setShareLinks((prev) => ({
        ...prev,
        [res.quotationId]: { versionNumber: res.versionNumber, publicPath: res.publicPath },
      }));
      setNotice(`Locked & queued: ${res.publicPath}`);
      setErrorMsg(null);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        void qc.invalidateQueries({ queryKey: ['quotation', activeTenant?.id, detail?.id] });
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send quotation');
    },
  });

  const reissueMut = useMutation({
    mutationFn: () =>
      apiRequest<{ quotationId: string; versionNumber: number; publicPath: string }>(
        `/quotations/${detail!.id}/reissue-link`,
        { method: 'POST' },
      ),
    onSuccess: (res) => {
      setShareLinks((prev) => ({
        ...prev,
        [res.quotationId]: { versionNumber: res.versionNumber, publicPath: res.publicPath },
      }));
      setNotice(`Customer link reissued: ${res.publicPath}`);
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to reissue link'),
  });

  const reviseMut = useMutation({
    mutationFn: () => apiRequest(`/quotations/${activeId}/revisions`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['quotations'] });
      void qc.invalidateQueries({ queryKey: ['quotation', activeTenant?.id, activeId] });
      setNotice('New editable draft revision created.');
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create revision'),
  });

  const shareTarget = detail && shareLinks[detail.id] ? shareLinks[detail.id] : null;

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
          <Text style={styles.title}>Quotations &amp; Approvals</Text>
          <Text style={styles.sub}>Deterministic pricing with immutable sent versions.</Text>
        </View>
        {canWrite ? (
          <AppButton
            title="New Quote"
            onPress={() => setShowCreate(true)}
            icon={<FilePlus2 size={15} color="#FFFFFF" />}
          />
        ) : null}
      </View>

      <Banner message={notice} tone="notice" />
      <Banner message={errorMsg} tone="error" />

      {rows.map((q) => (
        <Pressable key={q.id} onPress={() => setSelectedId(q.id)}>
          <Card style={[styles.card, activeId === q.id && styles.selectedCard]}>
            <View style={styles.rowBetween}>
              <Text style={styles.code}>
                {q.quotationNumber} • v{q.currentVersionNumber}
              </Text>
              <StatusChip label={q.status} tone={TONE[q.status] ?? 'slate'} />
            </View>
            <Text style={styles.customer}>{q.customer?.fullName ?? 'Customer'}</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.meta}>{q.site?.label ?? 'Site'}</Text>
              <Text style={styles.amount}>
                {q.currency} {q.versions[0]?.totalAmount ?? '0.00'}
              </Text>
            </View>
          </Card>
        </Pressable>
      ))}

      {listQuery.hasNextPage ? (
        <AppButton
          title={listQuery.isFetchingNextPage ? 'Loading...' : 'Load More Quotations'}
          variant="secondary"
          loading={listQuery.isFetchingNextPage}
          onPress={() => void listQuery.fetchNextPage()}
        />
      ) : null}

      {detail && activeVersion ? (
        <Card style={styles.detailCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.detailTitle}>
              {detail.quotationNumber} (v{activeVersion.versionNumber})
            </Text>
            <StatusChip label={detail.status} tone={TONE[detail.status] ?? 'slate'} />
          </View>

          {canWrite && !activeVersion.isLocked ? (
            <View style={styles.draftBox}>
              <Text style={styles.label}>Draft Validity (Days) &amp; Discount %</Text>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, styles.flex]}
                  keyboardType="number-pad"
                  value={draftValidDays}
                  onChangeText={setDraftValidDays}
                  placeholder="Valid days"
                />
                <TextInput
                  style={[styles.input, styles.flex]}
                  keyboardType="decimal-pad"
                  value={draftDiscount}
                  onChangeText={setDraftDiscount}
                  placeholder="Discount %"
                />
                <AppButton
                  title="Update"
                  variant="secondary"
                  loading={updateDraftMut.isPending}
                  onPress={() => updateDraftMut.mutate()}
                />
              </View>
            </View>
          ) : null}

          <View style={styles.actions}>
            {canApproveException && activeVersion.requiresInternalApproval ? (
              <AppButton
                title="Approve Exception"
                loading={approveInternalMut.isPending}
                onPress={() => approveInternalMut.mutate()}
                icon={<ShieldAlert size={14} color="#FFFFFF" />}
              />
            ) : null}
            {canWrite && !activeVersion.isLocked ? (
              <AppButton
                title="Lock & Send"
                loading={sendMut.isPending}
                onPress={() => sendMut.mutate()}
                icon={<Send size={14} color="#FFFFFF" />}
              />
            ) : null}
            {canWrite &&
            activeVersion.isLocked &&
            activeVersion.status === 'SENT' &&
            (!shareTarget || shareTarget.versionNumber !== activeVersion.versionNumber) ? (
              <AppButton
                title="Re-issue Link"
                variant="secondary"
                loading={reissueMut.isPending}
                onPress={() => reissueMut.mutate()}
                icon={<Share2 size={14} color={COLORS.brandPressed} />}
              />
            ) : null}
            {canWrite && activeVersion.isLocked ? (
              <AppButton
                title={`Revise v${activeVersion.versionNumber + 1}`}
                variant="ghost"
                loading={reviseMut.isPending}
                onPress={() => reviseMut.mutate()}
                icon={<GitBranch size={14} color={COLORS.inkSecondary} />}
              />
            ) : null}
          </View>

          {shareTarget && shareTarget.versionNumber === activeVersion.versionNumber ? (
            <Card style={styles.shareBox}>
              <Text style={styles.shareTitle}>Customer Approval Link Ready</Text>
              <Text style={styles.sharePath}>{shareTarget.publicPath}</Text>
              <AppButton
                title="Share Link"
                variant="secondary"
                onPress={() =>
                  void Share.share({
                    message: `Quotation ${detail.quotationNumber}: ${shareTarget.publicPath}`,
                  })
                }
                icon={<Share2 size={14} color={COLORS.brandPressed} />}
              />
            </Card>
          ) : null}

          {activeVersion.lines.map((l) => (
            <View key={l.id} style={styles.lineRow}>
              <View style={styles.flex}>
                <Text style={styles.lineTitle}>{l.serviceName}</Text>
                <Text style={styles.meta}>
                  {l.quantity} {l.unit} @ {detail.currency} {l.unitRate}
                </Text>
              </View>
              <Text style={styles.amount}>
                {detail.currency} {l.lineTotalAmount}
              </Text>
            </View>
          ))}

          <View style={styles.totalsBox}>
            <Text style={styles.meta}>
              Subtotal: {detail.currency} {activeVersion.subtotalAmount} • Tax: {detail.currency}{' '}
              {activeVersion.taxAmount}
            </Text>
            <Text style={styles.grandTotal}>
              Total: {detail.currency} {activeVersion.totalAmount}
            </Text>
          </View>
        </Card>
      ) : null}

      <FormModal visible={showCreate} title="Generate from Site Inspection" onClose={() => setShowCreate(false)}>
        <Text style={styles.label}>Select Inspection</Text>
        <View style={styles.chipWrap}>
          {(inspectionsQuery.data ?? []).slice(0, 6).map((ins) => (
            <AppButton
              key={ins.id}
              title={`${ins.appointment.appointmentNumber} (${ins.status})`}
              variant={(inspectionId || inspectionsQuery.data?.[0]?.id) === ins.id ? 'primary' : 'ghost'}
              onPress={() => setInspectionId(ins.id)}
              style={styles.smallBtn}
            />
          ))}
        </View>
        <Text style={styles.label}>Document Discount %</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={discountPercent}
          onChangeText={setDiscountPercent}
        />
        <AppButton
          title="Create Draft Quotation"
          loading={createMut.isPending}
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
  card: { gap: 6 },
  selectedCard: { borderColor: COLORS.brand, borderWidth: 1.5, backgroundColor: '#FCF9F6' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  amount: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
  detailCard: { gap: 10 },
  detailTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  draftBox: { gap: 6, backgroundColor: COLORS.canvas, padding: 10, borderRadius: RADII.button },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shareBox: { backgroundColor: COLORS.greenBg, borderColor: '#C9F0D8', gap: 6 },
  shareTitle: { fontSize: 12, fontWeight: '700', color: COLORS.greenText },
  sharePath: { fontSize: 12, color: COLORS.ink },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  lineTitle: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  totalsBox: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, alignItems: 'flex-end', gap: 4 },
  grandTotal: { fontSize: 16, fontWeight: '800', color: COLORS.brand },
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
