import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { Mic, X, Sparkles, Volume2 } from 'lucide-react-native';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import { Theme } from '../../constants/theme';

interface VoiceSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onVoiceResult: (transcription: string) => void;
}

export const VoiceSearchModal: React.FC<VoiceSearchModalProps> = ({
  visible,
  onClose,
  onVoiceResult,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [statusText, setStatusText] = useState('Listening... Speak naturally');
  const [recognizedText, setRecognizedText] = useState('');
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recordingRef = useRef<Audio.Recording | null>(null);
  const recognitionRef = useRef<any>(null);

  // Pulse animation while listening
  useEffect(() => {
    let animation: Animated.CompositeAnimation;
    if (visible && isListening) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => animation?.stop();
  }, [visible, isListening]);

  // Start voice recognition when modal opens
  useEffect(() => {
    if (visible) {
      startListening();
    } else {
      stopListening();
    }
    return () => {
      stopListening();
    };
  }, [visible]);

  const startListening = async () => {
    setIsListening(true);
    setRecognizedText('');
    setStatusText('Listening... Speak now in English or Hindi');

    // 1. Try Web Speech API if in web/browser environment
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = false;
          recognition.interimResults = true;
          recognition.lang = 'en-IN'; // Multi-accent English/Hindi

          recognition.onresult = (event: any) => {
            const transcript = Array.from(event.results)
              .map((result: any) => result[0].transcript)
              .join('');
            setRecognizedText(transcript);
          };

          recognition.onerror = (event: any) => {
            console.warn('Speech recognition error:', event.error);
            setStatusText('Could not capture audio. Tap a phrase below or try again.');
            setIsListening(false);
          };

          recognition.onend = () => {
            setIsListening(false);
          };

          recognitionRef.current = recognition;
          recognition.start();
          return;
        } catch (err) {
          console.warn('Failed to start web speech recognition:', err);
        }
      }
    }

    // 2. Mobile audio recording fallback via Expo AV
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.granted) {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        recordingRef.current = recording;
      } else {
        setStatusText('Microphone permission required. Tap a sample query below:');
        setIsListening(false);
      }
    } catch (err) {
      console.warn('Audio record error:', err);
      setStatusText('Tap any example query below or speak:');
      setIsListening(false);
    }
  };

  const stopListening = async () => {
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (recordingRef.current) {
      try {
        await recordingRef.current.stopAndUnloadAsync();
      } catch {}
      recordingRef.current = null;
    }
  };

  const handleApplyResult = (text: string) => {
    stopListening();
    try {
      Speech.speak(`Searching for ${text}`, { language: 'en' });
    } catch {}
    onVoiceResult(text);
    onClose();
  };

  // Sample quick voice queries for testing
  const sampleVoiceQueries = [
    'Passport',
    'Spare car keys',
    'House deed documents',
    'Laptop charger',
    'Gold jewellery box',
    'Godrej cupboard',
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={20} color={Theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.headerRow}>
            <Sparkles size={22} color={Theme.colors.primary} />
            <Text style={styles.title}>Voice Search</Text>
          </View>

          {/* Animated Mic Ring */}
          <View style={styles.micContainer}>
            <Animated.View
              style={[
                styles.pulseCircle,
                {
                  transform: [{ scale: pulseAnim }],
                  opacity: isListening ? 0.35 : 0,
                },
              ]}
            />
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => (isListening ? stopListening() : startListening())}
              style={[
                styles.micButton,
                isListening ? styles.micButtonListening : styles.micButtonIdle,
              ]}
            >
              <Mic size={36} color={Theme.colors.textInverse} />
            </TouchableOpacity>
          </View>

          <Text style={styles.statusText}>{statusText}</Text>

          {/* Real-time transcribed text */}
          {recognizedText ? (
            <View style={styles.transcriptionCard}>
              <Text style={styles.transcriptionLabel}>Recognized:</Text>
              <Text style={styles.transcriptionText}>"{recognizedText}"</Text>
              <TouchableOpacity
                style={styles.searchNowBtn}
                onPress={() => handleApplyResult(recognizedText)}
              >
                <Text style={styles.searchNowBtnText}>Search for this</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Quick Voice Suggestions */}
          <View style={styles.suggestionsContainer}>
            <Text style={styles.suggestionsTitle}>Or tap a spoken query:</Text>
            <View style={styles.queryChips}>
              {sampleVoiceQueries.map((q, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => handleApplyResult(q)}
                  style={styles.queryChip}
                >
                  <Volume2 size={13} color={Theme.colors.primary} />
                  <Text style={styles.queryChipText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.borderRadius.xl,
    padding: Theme.spacing.xl,
    alignItems: 'center',
    ...Theme.shadows.lg,
  },
  closeBtn: {
    position: 'absolute',
    top: Theme.spacing.md,
    right: Theme.spacing.md,
    padding: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Theme.spacing.lg,
  },
  title: {
    ...Theme.typography.h3,
    color: Theme.colors.textPrimary,
  },
  micContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 120,
    height: 120,
    marginBottom: Theme.spacing.md,
  },
  pulseCircle: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: Theme.colors.primary,
  },
  micButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    ...Theme.shadows.md,
  },
  micButtonListening: {
    backgroundColor: Theme.colors.primary,
  },
  micButtonIdle: {
    backgroundColor: Theme.colors.textMuted,
  },
  statusText: {
    ...Theme.typography.subtext,
    color: Theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: Theme.spacing.md,
  },
  transcriptionCard: {
    width: '100%',
    backgroundColor: Theme.colors.primaryLight,
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.md,
    alignItems: 'center',
  },
  transcriptionLabel: {
    ...Theme.typography.caption,
    color: Theme.colors.primaryDark,
    fontWeight: '600',
  },
  transcriptionText: {
    ...Theme.typography.bodyBold,
    color: Theme.colors.primaryDark,
    marginVertical: 4,
    textAlign: 'center',
  },
  searchNowBtn: {
    backgroundColor: Theme.colors.primary,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: 6,
    borderRadius: Theme.borderRadius.full,
    marginTop: 6,
  },
  searchNowBtnText: {
    ...Theme.typography.caption,
    color: Theme.colors.textInverse,
    fontWeight: '700',
  },
  suggestionsContainer: {
    width: '100%',
    marginTop: Theme.spacing.sm,
  },
  suggestionsTitle: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    fontWeight: '600',
    marginBottom: Theme.spacing.xs,
  },
  queryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  queryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.colors.borderLight,
    paddingHorizontal: Theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: Theme.borderRadius.full,
  },
  queryChipText: {
    ...Theme.typography.caption,
    color: Theme.colors.textPrimary,
    fontWeight: '500',
  },
});
