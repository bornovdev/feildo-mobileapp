import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import NetInfo from '@react-native-community/netinfo';
import { CheckCircle2, Camera, Plus, Ruler, Send } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { AppButton, Card, StatusChip } from '@/components/UiPrimitives';
import { enqueueInspectionSync } from '@/offline/sync-queue';
import { COLORS, RADII } from '@/theme/tokens';

type MeasurementType = 'AREA' | 'VOLUME' | 'PERIMETER' | 'COUNT' | 'DIRECT_AREA';

interface MeasurementRow {
  id: string;
  label: string | null;
  measurementType: string;
  calculatedQuantity: string;
  calculatedUnit: string;
}

interface InspectionDetail {
  id: string;
  version: number;
  status: string;
  customer: { fullName: string } | null;
  site: { label: string; addressLine1: string; city: string } | null;
  rooms: Array<{
    id: string;
    name: string;
    measurements: MeasurementRow[];
  }>;
  measurements: MeasurementRow[];
}

export function InspectionCaptureScreen({ inspectionId }: { inspectionId: string }) {
  const { hasPermission } = useAuth();
  const canApprove = hasPermission('inspections.approve');
  const qc = useQueryClient();
  const [newRoomName, setNewRoomName] = useState('');
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [mType, setMType] = useState<MeasurementType>('AREA');
  const [inputUnit, setInputUnit] = useState('ft');
  const [length, setLength] = useState('');
  const [breadth, setBreadth] = useState('');
  const [height, setHeight] = useState('');
  const [count, setCount] = useState('');
  const [directValue, setDirectValue] = useState('');
  const [label, setLabel] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['mobile-inspection', inspectionId],
    queryFn: () => apiRequest<InspectionDetail>(`/inspections/${inspectionId}`),
  });

  const detail = detailQuery.data;
  const selectedRoomId = activeRoomId || detail?.rooms?.[0]?.id || '';

  const previewText = useMemo(() => {
    const l = Number(length);
    const b = Number(breadth);
    const h = Number(height);
    const c = Number(count);
    const d = Number(directValue);
    if (mType === 'AREA' && l > 0 && b > 0) return `${(l * b).toFixed(2)} sq_${inputUnit}`;
    if (mType === 'VOLUME' && l > 0 && b > 0 && h > 0) return `${(l * b * h).toFixed(2)} cu_${inputUnit}`;
    if (mType === 'PERIMETER' && l > 0 && b > 0) return `${(2 * (l + b)).toFixed(2)} ${inputUnit}`;
    if (mType === 'COUNT' && c > 0) return `${c} unit(s)`;
    if (mType === 'DIRECT_AREA' && d > 0) return `${d} ${inputUnit}`;
    return 'Enter dimensions for live preview';
  }, [breadth, count, directValue, height, inputUnit, length, mType]);

  const addRoomMut = useMutation({
    mutationFn: () =>
      apiRequest(`/inspections/${inspectionId}/rooms`, {
        method: 'POST',
        body: { name: newRoomName.trim() },
      }),
    onSuccess: () => {
      setNewRoomName('');
      setErrorMsg(null);
      void qc.invalidateQueries({ queryKey: ['mobile-inspection', inspectionId] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to add room'),
  });

  const addMeasMut = useMutation({
    mutationFn: async () => {
      const clientRefId = `mob-meas-${Date.now()}`;
      const body: Record<string, unknown> = {
        ...(selectedRoomId ? { roomId: selectedRoomId } : {}),
        label: label.trim() || undefined,
        measurementType: mType,
        inputUnit,
        clientRefId,
        capturedOffline: false,
      };
      if (mType === 'AREA' || mType === 'PERIMETER') {
        body.length = Number(length);
        body.breadth = Number(breadth);
      } else if (mType === 'VOLUME') {
        body.length = Number(length);
        body.breadth = Number(breadth);
        body.height = Number(height);
      } else if (mType === 'COUNT') {
        body.count = Number(count);
      } else if (mType === 'DIRECT_AREA') {
        body.directValue = Number(directValue);
      }

      const net = await NetInfo.fetch();
      if (!net.isConnected) {
        enqueueInspectionSync(inspectionId, {
          expectedVersion: detail?.version,
          rooms: [],
          measurements: [{ ...body, capturedOffline: true }],
        });
        return { offlineQueued: true };
      }

      return apiRequest(`/inspections/${inspectionId}/measurements`, {
        method: 'POST',
        body,
      });
    },
    onSuccess: (res) => {
      setLength('');
      setBreadth('');
      setHeight('');
      setCount('');
      setDirectValue('');
      setLabel('');
      setErrorMsg(null);
      if ((res as { offlineQueued?: boolean })?.offlineQueued) {
        setNotice('Saved offline to local queue. Will sync when online.');
      } else {
        setNotice('Measurement saved.');
        void qc.invalidateQueries({ queryKey: ['mobile-inspection', inspectionId] });
      }
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Invalid measurement values'),
  });

  const submitMut = useMutation({
    mutationFn: () =>
      apiRequest(`/inspections/${inspectionId}/submit`, { method: 'POST' }),
    onSuccess: () => {
      setNotice('Inspection submitted for quotation!');
      setErrorMsg(null);
      void qc.invalidateQueries({ queryKey: ['mobile-inspection', inspectionId] });
      void qc.invalidateQueries({ queryKey: ['inspections'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to submit inspection'),
  });

  const approveMut = useMutation({
    mutationFn: () =>
      apiRequest(`/inspections/${inspectionId}/approve`, { method: 'POST', body: {} }),
    onSuccess: () => {
      setNotice('Inspection approved for quotation!');
      setErrorMsg(null);
      void qc.invalidateQueries({ queryKey: ['mobile-inspection', inspectionId] });
      void qc.invalidateQueries({ queryKey: ['inspections'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to approve inspection'),
  });

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Camera permission is required to capture site photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    try {
      await apiRequest('/media/presign-upload', {
        method: 'POST',
        body: {
          entityType: 'INSPECTION',
          entityId: inspectionId,
          ...(selectedRoomId ? { roomId: selectedRoomId } : {}),
          mimeType: asset.mimeType ?? 'image/jpeg',
          extension: 'jpg',
          caption: 'Field inspection photo',
        },
      });
      setNotice('Inspection photo presigned for upload.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to register photo');
    }
  };

  if (!detail) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>Loading inspection...</Text>
      </View>
    );
  }

  const isLocked = detail.status === 'SUBMITTED' || detail.status === 'APPROVED';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={styles.headerCard}>
        <View style={styles.headerTop}>
          <Text style={styles.customerName}>{detail.customer?.fullName ?? 'Inspection'}</Text>
          <StatusChip label={detail.status} tone={isLocked ? 'green' : 'orange'} />
        </View>
        <Text style={styles.siteText}>
          {detail.site?.label} • {detail.site?.city}
        </Text>
      </Card>

      {notice ? (
        <Card style={styles.noticeCard}>
          <Text style={styles.noticeText}>{notice}</Text>
        </Card>
      ) : null}
      {errorMsg ? (
        <Card style={styles.errorCard}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </Card>
      ) : null}

      {!isLocked ? (
        <>
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Add Room</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Room name (e.g. Living Room)"
                placeholderTextColor={COLORS.inkSubtle}
                value={newRoomName}
                onChangeText={setNewRoomName}
              />
              <AppButton
                title="Add"
                loading={addRoomMut.isPending}
                onPress={() => newRoomName.trim() && addRoomMut.mutate()}
                icon={<Plus size={15} color="#FFFFFF" />}
              />
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Capture Measurement</Text>
            <View style={styles.typeRow}>
              {(['AREA', 'VOLUME', 'PERIMETER', 'COUNT', 'DIRECT_AREA'] as const).map((t) => (
                <AppButton
                  key={t}
                  title={t.replace('_', ' ')}
                  variant={mType === t ? 'primary' : 'ghost'}
                  onPress={() => {
                    setMType(t);
                    setInputUnit(t === 'COUNT' ? 'unit' : t === 'DIRECT_AREA' ? 'sq_ft' : 'ft');
                  }}
                  style={styles.typeChip}
                />
              ))}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Label (optional)"
              placeholderTextColor={COLORS.inkSubtle}
              value={label}
              onChangeText={setLabel}
            />

            {(mType === 'AREA' || mType === 'VOLUME' || mType === 'PERIMETER') ? (
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder="Length"
                  placeholderTextColor={COLORS.inkSubtle}
                  keyboardType="decimal-pad"
                  value={length}
                  onChangeText={setLength}
                />
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder="Breadth"
                  placeholderTextColor={COLORS.inkSubtle}
                  keyboardType="decimal-pad"
                  value={breadth}
                  onChangeText={setBreadth}
                />
                {mType === 'VOLUME' ? (
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Height"
                    placeholderTextColor={COLORS.inkSubtle}
                    keyboardType="decimal-pad"
                    value={height}
                    onChangeText={setHeight}
                  />
                ) : null}
              </View>
            ) : null}

            {mType === 'COUNT' ? (
              <TextInput
                style={styles.input}
                placeholder="Count (e.g. 4)"
                placeholderTextColor={COLORS.inkSubtle}
                keyboardType="decimal-pad"
                value={count}
                onChangeText={setCount}
              />
            ) : null}

            {mType === 'DIRECT_AREA' ? (
              <TextInput
                style={styles.input}
                placeholder="Direct Area (sq ft)"
                placeholderTextColor={COLORS.inkSubtle}
                keyboardType="decimal-pad"
                value={directValue}
                onChangeText={setDirectValue}
              />
            ) : null}

            <View style={styles.previewBox}>
              <Ruler size={16} color={COLORS.brandPressed} />
              <Text style={styles.previewText}>Preview: {previewText}</Text>
            </View>

            <View style={styles.row}>
              <AppButton
                title="Save Measurement"
                loading={addMeasMut.isPending}
                onPress={() => addMeasMut.mutate()}
                style={styles.flex}
              />
              <AppButton
                title="Photo"
                variant="secondary"
                onPress={handlePickPhoto}
                icon={<Camera size={16} color={COLORS.brandPressed} />}
              />
            </View>
          </Card>
        </>
      ) : null}

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Rooms &amp; Measurements</Text>
        {detail.rooms.map((rm) => (
          <View key={rm.id} style={styles.roomBlock}>
            <View style={styles.headerTop}>
              <Text style={styles.roomTitle}>{rm.name}</Text>
              {!isLocked ? (
                <AppButton
                  title={selectedRoomId === rm.id ? 'Selected' : 'Select'}
                  variant={selectedRoomId === rm.id ? 'secondary' : 'ghost'}
                  onPress={() => setActiveRoomId(rm.id)}
                  style={styles.selectBtn}
                />
              ) : null}
            </View>
            {rm.measurements.map((m) => (
              <Text key={m.id} style={styles.measRow}>
                • {m.label ?? m.measurementType}: {m.calculatedQuantity} {m.calculatedUnit}
              </Text>
            ))}
          </View>
        ))}
      </Card>

      {!isLocked ? (
        <AppButton
          title="Submit Inspection"
          loading={submitMut.isPending}
          onPress={() => submitMut.mutate()}
          icon={<Send size={16} color="#FFFFFF" />}
        />
      ) : null}
      {canApprove && detail.status === 'SUBMITTED' ? (
        <AppButton
          title="Approve for Quotation"
          loading={approveMut.isPending}
          onPress={() => approveMut.mutate()}
          icon={<CheckCircle2 size={16} color="#FFFFFF" />}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.canvas },
  loadingText: { color: COLORS.inkMuted, fontSize: 14 },
  headerCard: { gap: 4 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerName: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  siteText: { fontSize: 13, color: COLORS.inkMuted },
  noticeCard: { backgroundColor: COLORS.warmSurface, borderColor: COLORS.warmBorder },
  noticeText: { color: COLORS.brandDark, fontSize: 12, fontWeight: '600' },
  errorCard: { backgroundColor: COLORS.redBg, borderColor: COLORS.redBorder },
  errorText: { color: COLORS.red, fontSize: 12, fontWeight: '600' },
  sectionCard: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  flex: { flex: 1 },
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
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: { paddingVertical: 6, paddingHorizontal: 10 },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warmSurface,
    borderRadius: RADII.button,
    padding: 10,
  },
  previewText: { fontSize: 13, fontWeight: '700', color: COLORS.brandDark },
  roomBlock: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 6,
  },
  roomTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  selectBtn: { paddingVertical: 4, paddingHorizontal: 10 },
  measRow: { fontSize: 13, color: COLORS.inkSecondary },
});
