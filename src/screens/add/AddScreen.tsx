import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  Image,
  TextInput,
  Animated,
} from 'react-native';
import {
  Edit3,
  Mic,
  Camera,
  MapPin,
  Sparkles,
  CheckCircle2,
  Check,
  ArrowRight,
  Upload,
  X,
  Image as ImageIcon,
  Send,
  Volume2,
} from 'lucide-react-native';
import { ScreenContainer } from '../../components/layout/ScreenContainer';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Theme } from '../../constants/theme';
import { DEFAULT_CATEGORIES } from '../../constants/categories';
import { useBelongings } from '../../context/BelongingsContext';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppTabParamList } from '../../types';
import { parseNaturalSpeech } from '../../utils/nlpParser';
import { capturePhotoFromCamera, pickPhotoFromLibrary } from '../../utils/imagePicker';

type EntryMode = 'manual' | 'voice' | 'camera';

export const AddScreen: React.FC = () => {
  const { addItem } = useBelongings();
  const navigation = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const [mode, setMode] = useState<EntryMode>('manual');

  // Form States
  const [name, setName] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0].name);
  const [locationPath, setLocationPath] = useState('Home → Master Bedroom → Godrej Cupboard → Second Drawer');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [successItem, setSuccessItem] = useState<{ name: string; path: string } | null>(null);

  // Voice Assistant States
  const [spokenSentence, setSpokenSentence] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceParsedNotice, setVoiceParsedNotice] = useState<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recognitionRef = useRef<any>(null);

  // Mic breathing pulse animation
  useEffect(() => {
    let animation: Animated.CompositeAnimation;
    if (isListening) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 750,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 750,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => animation?.stop();
  }, [isListening]);

  // Voice speech trigger
  const handleToggleVoice = () => {
    if (isListening) {
      stopVoice();
    } else {
      startVoice();
    }
  };

  const startVoice = () => {
    setIsListening(true);
    setVoiceParsedNotice(null);

    // If Web Speech API is available (browser on mobile or desktop)
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = false;
          recognition.interimResults = true;
          recognition.lang = 'en-IN';

          recognition.onresult = (event: any) => {
            const transcript = Array.from(event.results)
              .map((result: any) => result[0].transcript)
              .join('');
            setSpokenSentence(transcript);
          };

          recognition.onend = () => {
            setIsListening(false);
            if (spokenSentence) {
              applyParsedSpeech(spokenSentence);
            }
          };

          recognition.onerror = () => {
            setIsListening(false);
          };

          recognitionRef.current = recognition;
          recognition.start();
          return;
        } catch (err) {
          console.warn('SpeechRecognition failed:', err);
        }
      }
    }

    // Mobile fallback: prompt user to speak or select
    setTimeout(() => {
      setIsListening(false);
    }, 4000);
  };

  const stopVoice = () => {
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (spokenSentence.trim()) {
      applyParsedSpeech(spokenSentence);
    }
  };

  const applyParsedSpeech = (sentence: string) => {
    const parsed = parseNaturalSpeech(sentence);
    setName(parsed.name);
    setCategory(parsed.category);
    setLocationPath(parsed.locationPath);
    setDescription(parsed.description);
    setTags(parsed.tags.join(', '));
    setVoiceParsedNotice(`Extracted: "${parsed.name}" → "${parsed.locationPath}"`);
  };

  // Sample voice sentences for immediate testing
  const sampleVoicePhrases = [
    'I put my passport in the bedroom cupboard second drawer inside blue folder',
    'Kept spare car keys in the hallway entrance wooden box',
    'Stored property registry papers in office cabin filing cabinet',
    'Put gold ring in master bedroom cupboard locker',
    'Dell laptop charger is in the study room desk first drawer',
  ];

  // Camera & Image Picker Handlers
  const handleTakePhoto = async () => {
    const result = await capturePhotoFromCamera();
    if (!result.canceled && result.uri) {
      setPhotoUri(result.uri);
      if (!name.trim() && mode === 'camera') {
        setName('Captured Belonging Photo');
        setTags('photo-verified, personal-item');
      }
    }
  };

  const handlePickImage = async () => {
    const result = await pickPhotoFromLibrary();
    if (!result.canceled && result.uri) {
      setPhotoUri(result.uri);
      if (!name.trim() && mode === 'camera') {
        setName('Stored Belonging Photo');
        setTags('photo-verified, personal-item');
      }
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      if (Platform.OS === 'web') {
        window.alert('Please enter an item name (e.g. Passport, Car Keys, Laptop Charger).');
      } else {
        Alert.alert('Validation Error', 'Please enter the item name.');
      }
      return;
    }

    if (!locationPath.trim()) {
      if (Platform.OS === 'web') {
        window.alert('Please specify where this item is stored.');
      } else {
        Alert.alert('Validation Error', 'Please enter the storage location path.');
      }
      return;
    }

    setLoading(true);
    try {
      const parsedTags = tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0);

      const savedItem = await addItem({
        name: name.trim(),
        category,
        locationPath: locationPath.trim(),
        description: description.trim(),
        tags: parsedTags,
        photos: photoUri ? [photoUri] : [],
      });

      setSuccessItem({ name: savedItem.name, path: savedItem.locationPath || '' });
      setName('');
      setDescription('');
      setTags('');
      setPhotoUri(null);
      setSpokenSentence('');
      setVoiceParsedNotice(null);

      if (Platform.OS === 'web') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      if (Platform.OS === 'web') {
        window.alert(`Save Error: ${err?.message || 'Failed to save item.'}`);
      } else {
        Alert.alert('Save Error', err?.message || 'Failed to save item.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.title}>Add Belonging</Text>
        <Text style={styles.subtitle}>
          Record where you keep your physical belongings so you can find them anytime.
        </Text>
      </View>

      {/* Success Notification Banner */}
      {successItem && (
        <View style={styles.successCard}>
          <View style={styles.successIconWrapper}>
            <Check size={20} color={Theme.colors.success} strokeWidth={3} />
          </View>
          <View style={styles.successContent}>
            <Text style={styles.successTitle}>Memory Saved Successfully!</Text>
            <Text style={styles.successSubtext}>
              "{successItem.name}" recorded at "{successItem.path}"
            </Text>
            <View style={styles.successActions}>
              <TouchableOpacity
                style={styles.viewInSearchBtn}
                onPress={() => navigation.navigate('SearchTab')}
              >
                <Text style={styles.viewInSearchText}>View in Search</Text>
                <ArrowRight size={14} color={Theme.colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.viewInHomeBtn}
                onPress={() => navigation.navigate('HomeTab')}
              >
                <Text style={styles.viewInHomeText}>Go to Home</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Mode Selector Tabs */}
      <View style={styles.modeTabs}>
        <TouchableOpacity
          onPress={() => setMode('manual')}
          style={[styles.modeTab, mode === 'manual' && styles.modeTabActive]}
        >
          <Edit3
            size={16}
            color={mode === 'manual' ? Theme.colors.primary : Theme.colors.textMuted}
          />
          <Text
            style={[
              styles.modeTabText,
              mode === 'manual' && styles.modeTabTextActive,
            ]}
          >
            Manual Form
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setMode('voice')}
          style={[styles.modeTab, mode === 'voice' && styles.modeTabActive]}
        >
          <Mic
            size={16}
            color={mode === 'voice' ? Theme.colors.primary : Theme.colors.textMuted}
          />
          <Text
            style={[
              styles.modeTabText,
              mode === 'voice' && styles.modeTabTextActive,
            ]}
          >
            Voice Note
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setMode('camera')}
          style={[styles.modeTab, mode === 'camera' && styles.modeTabActive]}
        >
          <Camera
            size={16}
            color={mode === 'camera' ? Theme.colors.primary : Theme.colors.textMuted}
          />
          <Text
            style={[
              styles.modeTabText,
              mode === 'camera' && styles.modeTabTextActive,
            ]}
          >
            Camera Snap
          </Text>
        </TouchableOpacity>
      </View>

      {/* Voice Mode Card */}
      {mode === 'voice' && (
        <Card style={styles.voiceCard}>
          <View style={styles.voiceHeader}>
            <Sparkles size={22} color={Theme.colors.primary} />
            <Text style={styles.voiceTitle}>Speech-to-Memory Assistant</Text>
          </View>
          <Text style={styles.voicePrompt}>
            Speak or dictate naturally where you kept your item. The AI will extract the item name and nested storage location automatically.
          </Text>

          {/* Animated Mic Button */}
          <View style={styles.micWrapper}>
            <Animated.View
              style={[
                styles.micPulseRing,
                {
                  transform: [{ scale: pulseAnim }],
                  opacity: isListening ? 0.35 : 0,
                },
              ]}
            />
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleToggleVoice}
              style={[
                styles.micBigButton,
                isListening && styles.micBigButtonRecording,
              ]}
            >
              <Mic size={38} color={Theme.colors.textInverse} />
            </TouchableOpacity>
          </View>

          <Text style={styles.recordingStatus}>
            {isListening
              ? '🎙️ Listening... Speak your sentence now'
              : 'Tap microphone to speak or type in the box below'}
          </Text>

          {/* Natural speech input box */}
          <View style={styles.speechInputContainer}>
            <TextInput
              placeholder="e.g. I stored my property papers in the office cupboard bottom shelf"
              placeholderTextColor={Theme.colors.textMuted}
              value={spokenSentence}
              onChangeText={setSpokenSentence}
              style={styles.speechTextInput}
              multiline
            />
            {spokenSentence.trim().length > 0 && (
              <TouchableOpacity
                onPress={() => applyParsedSpeech(spokenSentence)}
                style={styles.parseBtn}
              >
                <Sparkles size={16} color={Theme.colors.textInverse} />
                <Text style={styles.parseBtnText}>Extract Details</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Voice Extraction Success Notice */}
          {voiceParsedNotice && (
            <View style={styles.voiceParsedBanner}>
              <CheckCircle2 size={18} color="#059669" />
              <Text style={styles.voiceParsedBannerText}>{voiceParsedNotice}</Text>
            </View>
          )}

          {/* Quick Speak Pills */}
          <View style={styles.phrasesSection}>
            <Text style={styles.phrasesTitle}>Or test with sample spoken sentences:</Text>
            <View style={styles.phrasesList}>
              {sampleVoicePhrases.map((phrase, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => {
                    setSpokenSentence(phrase);
                    applyParsedSpeech(phrase);
                  }}
                  style={styles.phrasePill}
                >
                  <Volume2 size={13} color={Theme.colors.primary} />
                  <Text style={styles.phrasePillText} numberOfLines={1}>
                    {phrase}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Card>
      )}

      {/* Camera Mode Card */}
      {mode === 'camera' && (
        <Card style={styles.cameraCard}>
          <View style={styles.cameraActionRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleTakePhoto}
              style={styles.cameraActionButton}
            >
              <View style={styles.cameraIconCircle}>
                <Camera size={26} color={Theme.colors.primary} />
              </View>
              <Text style={styles.cameraActionTitle}>
                {Platform.OS === 'web' ? 'Use Webcam' : 'Take Photo'}
              </Text>
              <Text style={styles.cameraActionSubtext}>
                {Platform.OS === 'web' ? 'Snap directly with laptop camera' : 'Open device camera'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handlePickImage}
              style={styles.cameraActionButton}
            >
              <View style={[styles.cameraIconCircle, { backgroundColor: '#F3E8FF' }]}>
                <Upload size={26} color="#7C3AED" />
              </View>
              <Text style={styles.cameraActionTitle}>Upload File</Text>
              <Text style={styles.cameraActionSubtext}>
                Select photo from your phone gallery or files
              </Text>
            </TouchableOpacity>
          </View>
        </Card>
      )}

      {/* Attached Photo Preview */}
      {photoUri && (
        <Card style={styles.photoPreviewCard}>
          <View style={styles.photoPreviewHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <ImageIcon size={18} color={Theme.colors.primary} />
              <Text style={styles.photoPreviewTitle}>Attached Photograph</Text>
            </View>
            <TouchableOpacity
              onPress={() => setPhotoUri(null)}
              style={styles.removePhotoBtn}
            >
              <X size={16} color={Theme.colors.danger} />
              <Text style={styles.removePhotoText}>Remove</Text>
            </TouchableOpacity>
          </View>
          <Image source={{ uri: photoUri }} style={styles.photoThumbnail} resizeMode="cover" />
        </Card>
      )}

      {/* Belonging Input Form */}
      <Card style={styles.formCard}>
        <Input
          label="Item Name *"
          placeholder="e.g. Passport, House Deed, Sony Headphones, Jewellery Box"
          value={name}
          onChangeText={setName}
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.categoryPills}>
            {DEFAULT_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setCategory(cat.name)}
                style={[
                  styles.pill,
                  category === cat.name && styles.pillSelected,
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    category === cat.name && styles.pillTextSelected,
                  ]}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <Input
          label="Storage Location Path *"
          placeholder="e.g. Home → Master Bedroom → Godrej Cupboard → Second Drawer"
          value={locationPath}
          onChangeText={setLocationPath}
          leftIcon={<MapPin size={18} color={Theme.colors.primary} />}
          helperText="Tip: Chain nested locations like Room → Cupboard → Shelf → Box"
        />

        <Input
          label="Description / Context Notes"
          placeholder="e.g. Kept inside the blue pouch alongside international travel cards"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          style={{ height: 72 }}
        />

        <Input
          label="Keywords / Tags (comma separated)"
          placeholder="e.g. travel, id, urgent, government"
          value={tags}
          onChangeText={setTags}
          helperText="Helps you quickly find this item using multiple keywords"
        />

        {mode !== 'camera' && !photoUri && (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Photograph (Optional — can also add later)</Text>
            <View style={styles.inlinePhotoRow}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleTakePhoto}
                style={styles.inlinePhotoBtn}
              >
                <Camera size={16} color={Theme.colors.primary} />
                <Text style={styles.inlinePhotoBtnText}>Click Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handlePickImage}
                style={styles.inlinePhotoBtn}
              >
                <Upload size={16} color="#7C3AED" />
                <Text style={[styles.inlinePhotoBtnText, { color: '#7C3AED' }]}>
                  Choose Photo
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Button
          title="Save to Memory"
          onPress={handleSave}
          loading={loading}
          icon={<CheckCircle2 size={18} color={Theme.colors.textInverse} />}
          style={styles.saveButton}
        />
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingVertical: Theme.spacing.md,
  },
  title: {
    ...Theme.typography.h2,
    color: Theme.colors.textPrimary,
  },
  subtitle: {
    ...Theme.typography.subtext,
    color: Theme.colors.textSecondary,
    marginTop: 2,
  },
  successCard: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#10B981',
    borderRadius: Theme.borderRadius.lg,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.lg,
    gap: Theme.spacing.md,
  },
  successIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successContent: {
    flex: 1,
  },
  successTitle: {
    ...Theme.typography.bodyBold,
    color: '#065F46',
  },
  successSubtext: {
    ...Theme.typography.subtext,
    color: '#047857',
    marginTop: 2,
  },
  successActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.md,
    marginTop: Theme.spacing.sm,
  },
  viewInSearchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.colors.surface,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: 6,
    borderRadius: Theme.borderRadius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
  },
  viewInSearchText: {
    ...Theme.typography.caption,
    color: Theme.colors.primary,
    fontWeight: '700',
  },
  viewInHomeBtn: {
    paddingHorizontal: Theme.spacing.sm,
    paddingVertical: 6,
  },
  viewInHomeText: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    fontWeight: '600',
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.borderRadius.lg,
    padding: 4,
    marginBottom: Theme.spacing.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Theme.spacing.sm + 2,
    borderRadius: Theme.borderRadius.md,
  },
  modeTabActive: {
    backgroundColor: Theme.colors.primaryLight,
  },
  modeTabText: {
    ...Theme.typography.subtext,
    color: Theme.colors.textMuted,
    fontWeight: '600',
  },
  modeTabTextActive: {
    color: Theme.colors.primary,
  },
  voiceCard: {
    alignItems: 'center',
    padding: Theme.spacing.xl,
    marginBottom: Theme.spacing.lg,
    backgroundColor: Theme.colors.primaryLight,
    borderColor: Theme.colors.primary + '30',
  },
  voiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Theme.spacing.xs,
  },
  voiceTitle: {
    ...Theme.typography.bodyBold,
    color: Theme.colors.primaryDark,
  },
  voicePrompt: {
    ...Theme.typography.subtext,
    color: Theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: Theme.spacing.lg,
    paddingHorizontal: Theme.spacing.md,
  },
  micWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 100,
    height: 100,
    marginBottom: Theme.spacing.sm,
  },
  micPulseRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Theme.colors.primary,
  },
  micBigButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Theme.shadows.md,
  },
  micBigButtonRecording: {
    backgroundColor: Theme.colors.danger,
  },
  recordingStatus: {
    ...Theme.typography.caption,
    color: Theme.colors.primaryDark,
    marginTop: Theme.spacing.xs,
    marginBottom: Theme.spacing.md,
    fontWeight: '600',
    textAlign: 'center',
  },
  speechInputContainer: {
    width: '100%',
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.md,
  },
  speechTextInput: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    minHeight: 50,
  },
  parseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Theme.colors.primary,
    paddingVertical: 8,
    borderRadius: Theme.borderRadius.md,
    marginTop: Theme.spacing.sm,
  },
  parseBtnText: {
    ...Theme.typography.caption,
    color: Theme.colors.textInverse,
    fontWeight: '700',
  },
  voiceParsedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.md,
    width: '100%',
  },
  voiceParsedBannerText: {
    ...Theme.typography.caption,
    color: '#065F46',
    fontWeight: '600',
    flex: 1,
  },
  phrasesSection: {
    width: '100%',
    marginTop: Theme.spacing.xs,
  },
  phrasesTitle: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    fontWeight: '600',
    marginBottom: Theme.spacing.xs,
  },
  phrasesList: {
    gap: 6,
  },
  phrasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.colors.surface,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: 8,
    borderRadius: Theme.borderRadius.md,
    borderWidth: 1,
    borderColor: Theme.colors.borderLight,
  },
  phrasePillText: {
    ...Theme.typography.caption,
    color: Theme.colors.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  cameraCard: {
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.lg,
  },
  cameraActionRow: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
  },
  cameraActionButton: {
    flex: 1,
    alignItems: 'center',
    padding: Theme.spacing.md,
    backgroundColor: Theme.colors.background,
    borderRadius: Theme.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: Theme.colors.border,
  },
  cameraIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.spacing.sm,
  },
  cameraActionTitle: {
    ...Theme.typography.bodyBold,
    color: Theme.colors.textPrimary,
  },
  cameraActionSubtext: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  photoPreviewCard: {
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.lg,
  },
  photoPreviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.spacing.sm,
  },
  photoPreviewTitle: {
    ...Theme.typography.subtext,
    fontWeight: '700',
    color: Theme.colors.textPrimary,
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
  },
  removePhotoText: {
    ...Theme.typography.caption,
    color: Theme.colors.danger,
    fontWeight: '600',
  },
  photoThumbnail: {
    width: '100%',
    height: 180,
    borderRadius: Theme.borderRadius.md,
    backgroundColor: Theme.colors.borderLight,
  },
  formCard: {
    padding: Theme.spacing.lg,
    marginBottom: 120,
  },
  fieldGroup: {
    marginBottom: Theme.spacing.md,
  },
  fieldLabel: {
    ...Theme.typography.subtext,
    fontWeight: '600',
    color: Theme.colors.textPrimary,
    marginBottom: Theme.spacing.xs,
  },
  categoryPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.xs,
  },
  pill: {
    backgroundColor: Theme.colors.borderLight,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Theme.spacing.xs + 2,
    borderRadius: Theme.borderRadius.full,
  },
  pillSelected: {
    backgroundColor: Theme.colors.primary,
  },
  pillText: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    fontWeight: '500',
  },
  pillTextSelected: {
    color: Theme.colors.textInverse,
    fontWeight: '700',
  },
  saveButton: {
    marginTop: Theme.spacing.md,
  },
  inlinePhotoRow: {
    flexDirection: 'row',
    gap: Theme.spacing.sm,
  },
  inlinePhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Theme.colors.background,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.borderRadius.md,
    paddingVertical: Theme.spacing.sm + 2,
  },
  inlinePhotoBtnText: {
    ...Theme.typography.caption,
    fontWeight: '700',
    color: Theme.colors.primary,
  },
});
