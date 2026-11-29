import { useState } from 'react';
import { Platform } from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';

interface UseVoiceRecorderOptions {
  onRecorded: (uri: string) => Promise<void> | void;
  onPermissionDenied?: () => void;
  onError?: (err: unknown) => void;
}

/**
 * Shared microphone recording hook backed by expo-audio.
 * Manages permission requests, native audio-mode configuration, and stop-to-URI handoff.
 */
export function useVoiceRecorder({
  onRecorded,
  onPermissionDenied,
  onError,
}: UseVoiceRecorderOptions) {
  const [recording, setRecording] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const toggleRecording = async () => {
    if (recording) {
      setRecording(false);
      try {
        await recorder.stop();
        if (recorder.uri) {
          await onRecorded(recorder.uri);
        }
      } catch (err) {
        onError?.(err);
      }
      return;
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        onPermissionDenied?.();
        return;
      }
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      }
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (err) {
      onError?.(err);
    }
  };

  return { recording, toggleRecording };
}
