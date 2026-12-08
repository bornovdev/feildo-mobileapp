import React, { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CheckSquare, Pause, Play, Square } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { AppButton, Card, StatusChip } from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

interface JobRow {
  id: string;
  jobNumber: string;
  status: string;
  scheduledStart: string;
  customer: { fullName: string } | null;
  site: { label: string; city: string } | null;
  checklistResults: Array<{
    id: string;
    label: string;
    isRequired: boolean;
    requiresPhoto?: boolean;
    isCompleted: boolean;
  }>;
}

export function JobsScreen({ mode = 'active' }: { mode?: 'active' | 'completed' }) {
  const { activeTenant } = useAuth();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const jobsQuery = useQuery({
    queryKey: ['mobile-jobs', activeTenant?.id],
    queryFn: () => apiRequest<JobRow[]>('/jobs'),
  });

  const actionMut = useMutation({
    mutationFn: (params: { id: string; action: string; body?: unknown }) =>
      apiRequest(`/jobs/${params.id}/${params.action}`, {
        method: 'POST',
        body: params.body ?? {},
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void qc.invalidateQueries({ queryKey: ['mobile-jobs'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update job'),
  });

  const handleJobPhoto = async (jobId: string) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Camera permission is required for job photos.');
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

  const jobs = (jobsQuery.data ?? []).filter((j) =>
    mode === 'completed' ? j.status === 'COMPLETED' : j.status !== 'COMPLETED' && j.status !== 'CANCELLED',
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={jobsQuery.isRefetching}
          onRefresh={() => void jobsQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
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

      {jobs.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>
            {mode === 'completed' ? 'No completed jobs yet.' : 'No active service jobs assigned.'}
          </Text>
        </Card>
      ) : (
        jobs.map((job) => (
          <Card key={job.id} style={styles.jobCard}>
            <View style={styles.topRow}>
              <Text style={styles.code}>{job.jobNumber}</Text>
              <StatusChip
                label={job.status}
                tone={job.status === 'COMPLETED' ? 'green' : job.status === 'IN_PROGRESS' ? 'blue' : 'orange'}
              />
            </View>
            <Text style={styles.customer}>{job.customer?.fullName ?? 'Customer'}</Text>
            <Text style={styles.meta}>
              {job.site ? `${job.site.label} • ${job.site.city}` : 'Site'}
            </Text>

            {mode === 'active' ? (
              <View style={styles.actions}>
                {(job.status === 'SCHEDULED' || job.status === 'ASSIGNED') ? (
                  <AppButton
                    title="Start Job"
                    onPress={() => actionMut.mutate({ id: job.id, action: 'start' })}
                    icon={<Play size={15} color="#FFFFFF" />}
                    style={styles.flex}
                  />
                ) : null}
                {job.status === 'IN_PROGRESS' ? (
                  <>
                    <AppButton
                      title="Pause"
                      variant="ghost"
                      onPress={() => actionMut.mutate({ id: job.id, action: 'pause' })}
                      icon={<Pause size={15} color={COLORS.inkSecondary} />}
                    />
                    <AppButton
                      title="Photo"
                      variant="secondary"
                      onPress={() => void handleJobPhoto(job.id)}
                      icon={<Camera size={15} color={COLORS.brandPressed} />}
                    />
                    <AppButton
                      title="Complete"
                      onPress={() => actionMut.mutate({ id: job.id, action: 'complete' })}
                      icon={<CheckSquare size={15} color="#FFFFFF" />}
                      style={styles.flex}
                    />
                  </>
                ) : null}
                {job.status === 'ON_HOLD' ? (
                  <AppButton
                    title="Resume Job"
                    onPress={() => actionMut.mutate({ id: job.id, action: 'resume' })}
                    icon={<Play size={15} color="#FFFFFF" />}
                    style={styles.flex}
                  />
                ) : null}
              </View>
            ) : null}

            <View style={styles.checklist}>
              {job.checklistResults.map((item) => (
                <Pressable
                  key={item.id}
                  disabled={mode === 'completed'}
                  onPress={() =>
                    actionMut.mutate({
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
                  <Text style={[styles.checkLabel, item.isCompleted && styles.checkDone]}>
                    {item.label}
                  </Text>
                  {item.requiresPhoto ? <StatusChip label="Photo" tone="blue" /> : null}
                </Pressable>
              ))}
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  noticeCard: { backgroundColor: COLORS.warmSurface, borderColor: COLORS.warmBorder },
  noticeText: { color: COLORS.brandDark, fontSize: 12, fontWeight: '600' },
  errorCard: { backgroundColor: COLORS.redBg, borderColor: COLORS.redBorder },
  errorText: { color: COLORS.red, fontSize: 12, fontWeight: '600' },
  emptyText: { textAlign: 'center', color: COLORS.inkMuted, fontSize: 13 },
  jobCard: { gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flex: { flex: 1 },
  checklist: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, gap: 8 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkLabel: { flex: 1, fontSize: 13, color: COLORS.ink },
  checkDone: { textDecorationLine: 'line-through', color: COLORS.inkSubtle },
});
