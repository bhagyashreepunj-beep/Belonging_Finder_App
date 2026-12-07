import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import {
  X,
  MapPin,
  Clock,
  CheckCircle2,
  History,
  ArrowRight,
  Camera,
  Upload,
  Image as ImageIcon,
} from 'lucide-react-native';
import { Input } from './Input';
import { Button } from './Button';
import { Theme } from '../../constants/theme';
import { BelongingItem, ItemLocationHistory } from '../../types';
import { useBelongings } from '../../context/BelongingsContext';
import { capturePhotoFromCamera, pickPhotoFromLibrary } from '../../utils/imagePicker';

export type EditModalTab = 'move' | 'photos' | 'history';

interface EditItemModalProps {
  item: BelongingItem | null;
  visible: boolean;
  initialTab?: EditModalTab;
  onClose: () => void;
}

const MAX_PHOTOS = 2;

export const EditItemModal: React.FC<EditItemModalProps> = ({
  item,
  visible,
  initialTab = 'move',
  onClose,
}) => {
  const { items, updateItem } = useBelongings();
  const currentItem = item ? items.find((i) => i.id === item.id) || item : null;

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [locationPath, setLocationPath] = useState('');
  const [moveReason, setMoveReason] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [photoSavedNotice, setPhotoSavedNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EditModalTab>(initialTab);

  useEffect(() => {
    if (visible && currentItem) {
      setName(currentItem.name);
      setCategory(currentItem.category);
      setLocationPath(currentItem.locationPath || '');
      setDescription(currentItem.description || '');
      setTags(currentItem.tags ? currentItem.tags.join(', ') : '');
      setPhotos(currentItem.photos || []);
      setMoveReason('');
      setPhotoSavedNotice(null);
      setActiveTab(initialTab);
    }
  }, [currentItem?.id, visible, initialTab]);

  if (!currentItem) return null;

  const persistPhotos = async (nextPhotos: string[], notice: string) => {
    setPhotos(nextPhotos);
    await updateItem(currentItem.id, { photos: nextPhotos });
    setPhotoSavedNotice(notice);
  };

  const handleAddPhotoFromCamera = async () => {
    if (photos.length >= MAX_PHOTOS) return;
    const result = await capturePhotoFromCamera();
    if (!result.canceled && result.uri) {
      await persistPhotos([...photos, result.uri], 'Photo captured and saved to this item.');
    }
  };

  const handleAddPhotoFromGallery = async () => {
    if (photos.length >= MAX_PHOTOS) return;
    const result = await pickPhotoFromLibrary();
    if (!result.canceled && result.uri) {
      await persistPhotos([...photos, result.uri], 'Photo uploaded and saved to this item.');
    }
  };

  const handleRemovePhoto = async (index: number) => {
    const nextPhotos = photos.filter((_, idx) => idx !== index);
    await persistPhotos(nextPhotos, 'Photo removed from this item.');
  };

  const handleUpdate = async () => {
    if (!name.trim()) {
      if (Platform.OS === 'web') {
        window.alert('Please enter an item name');
      } else {
        Alert.alert('Validation Error', 'Please enter an item name');
      }
      return;
    }

    if (!locationPath.trim()) {
      if (Platform.OS === 'web') {
        window.alert('Please enter a location path');
      } else {
        Alert.alert('Validation Error', 'Please enter a location path');
      }
      return;
    }

    setLoading(true);
    try {
      const parsedTags = tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0);

      const hasLocationChanged = currentItem.locationPath !== locationPath.trim();

      const existingHistory: ItemLocationHistory[] = currentItem.history || [];
      const updatedHistory: ItemLocationHistory[] = [...existingHistory];

      if (hasLocationChanged) {
        updatedHistory.unshift({
          id: 'hist_' + Date.now().toString(),
          itemId: currentItem.id,
          userId: currentItem.userId,
          fromLocationId: null,
          toLocationId: null,
          fromPath: currentItem.locationPath || 'Initial Location',
          toPath: locationPath.trim(),
          notes: moveReason.trim() || 'Location updated by owner',
          movedAt: new Date().toISOString(),
        });
      }

      await updateItem(currentItem.id, {
        name: name.trim(),
        category,
        locationPath: locationPath.trim(),
        description: description.trim(),
        tags: parsedTags,
        photos,
        history: updatedHistory,
      });

      if (Platform.OS === 'web') {
        window.alert(`Updated! "${name.trim()}" is now recorded at "${locationPath.trim()}".`);
      } else {
        Alert.alert(
          'Item Updated',
          `"${name.trim()}" is now recorded at "${locationPath.trim()}".`
        );
      }
      onClose();
    } catch (err: any) {
      console.error('Update error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Quick destination suggestions
  const quickLocations = [
    'Home → Master Bedroom → Godrej Cupboard → Second Drawer',
    'Home → Living Room → Entrance Table & Wooden Bowl',
    'Home → Study Room → Main Desk → Top Left Drawer',
    'Office → Personal Cabin → Filing Cabinet Drawer 2',
    'Car → Glove Compartment',
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Move / Edit Belonging</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {currentItem.name}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={22} color={Theme.colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Sub Tabs: Move vs Photos vs History */}
          <View style={styles.subTabs}>
            <TouchableOpacity
              onPress={() => setActiveTab('move')}
              style={[styles.subTab, activeTab === 'move' && styles.subTabActive]}
            >
              <MapPin
                size={15}
                color={activeTab === 'move' ? Theme.colors.primary : Theme.colors.textMuted}
              />
              <Text
                style={[
                  styles.subTabText,
                  activeTab === 'move' && styles.subTabTextActive,
                ]}
              >
                Edit / Move
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('photos')}
              style={[styles.subTab, activeTab === 'photos' && styles.subTabActive]}
            >
              <Camera
                size={15}
                color={activeTab === 'photos' ? Theme.colors.primary : Theme.colors.textMuted}
              />
              <Text
                style={[
                  styles.subTabText,
                  activeTab === 'photos' && styles.subTabTextActive,
                ]}
              >
                Photos ({photos.length}/{MAX_PHOTOS})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('history')}
              style={[styles.subTab, activeTab === 'history' && styles.subTabActive]}
            >
              <History
                size={15}
                color={activeTab === 'history' ? Theme.colors.primary : Theme.colors.textMuted}
              />
              <Text
                style={[
                  styles.subTabText,
                  activeTab === 'history' && styles.subTabTextActive,
                ]}
              >
                History ({currentItem.history ? currentItem.history.length : 0})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={true}
            contentContainerStyle={styles.scrollContent}
          >
            {activeTab === 'move' && (
              <View>
                {/* Current Location Badge */}
                <View style={styles.currentLocCard}>
                  <Text style={styles.currentLocLabel}>CURRENT STORAGE LOCATION:</Text>
                  <View style={styles.currentLocRow}>
                    <MapPin size={16} color={Theme.colors.primary} />
                    <Text style={styles.currentLocText}>
                      {currentItem.locationPath || 'Not set'}
                    </Text>
                  </View>
                </View>

                {/* Quick Photo Shortcut */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setActiveTab('photos')}
                  style={styles.photoShortcutRow}
                >
                  <View style={styles.photoShortcutLeft}>
                    <Camera size={18} color={Theme.colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.photoShortcutTitle}>
                        {photos.length > 0
                          ? `${photos.length} photo(s) attached`
                          : 'No photo added yet'}
                      </Text>
                      <Text style={styles.photoShortcutSubtext}>
                        {photos.length > 0
                          ? 'Tap to view, add another, or replace'
                          : 'Tap to snap a photo or upload from gallery'}
                      </Text>
                    </View>
                  </View>
                  <ArrowRight size={16} color={Theme.colors.primary} />
                </TouchableOpacity>

                {/* New Location Path Input */}
                <Input
                  label="New Location Path *"
                  placeholder="e.g. Home → Living Room → TV Unit Drawer"
                  value={locationPath}
                  onChangeText={setLocationPath}
                  leftIcon={<MapPin size={18} color={Theme.colors.primary} />}
                  helperText="Tip: You can select a preset below or type a custom path"
                />

                {/* Quick Presets */}
                <View style={styles.presetsContainer}>
                  <Text style={styles.presetsLabel}>Quick destination suggestions:</Text>
                  {quickLocations.map((loc, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => setLocationPath(loc)}
                      style={[
                        styles.presetPill,
                        locationPath === loc && styles.presetPillSelected,
                      ]}
                    >
                      <ArrowRight size={13} color={Theme.colors.primary} />
                      <Text
                        style={[
                          styles.presetPillText,
                          locationPath === loc && styles.presetPillTextSelected,
                        ]}
                        numberOfLines={1}
                      >
                        {loc}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Optional Reason */}
                <Input
                  label="Reason for Moving (Optional)"
                  placeholder="e.g. Moved for upcoming travel, or shifted to lower shelf"
                  value={moveReason}
                  onChangeText={setMoveReason}
                />

                {/* Details Section */}
                <View style={styles.divider} />
                <Text style={styles.sectionHeader}>Other Details</Text>

                <Input
                  label="Item Name"
                  value={name}
                  onChangeText={setName}
                />

                <Input
                  label="Description / Context Notes"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={2}
                />

                <Input
                  label="Keywords / Tags (comma separated)"
                  value={tags}
                  onChangeText={setTags}
                />

                <Button
                  title="Confirm & Save Changes"
                  onPress={handleUpdate}
                  loading={loading}
                  icon={<CheckCircle2 size={18} color={Theme.colors.textInverse} />}
                  style={{ marginTop: Theme.spacing.md }}
                />
              </View>
            )}

            {activeTab === 'photos' && (
              <View>
                {photoSavedNotice && (
                  <View style={styles.photoNoticeBanner}>
                    <CheckCircle2 size={16} color={Theme.colors.success} />
                    <Text style={styles.photoNoticeText}>{photoSavedNotice}</Text>
                  </View>
                )}

                <Text style={styles.photosHint}>
                  Attach up to {MAX_PHOTOS} photos (e.g., one of the item and one of the storage shelf or folder). Changes are saved automatically.
                </Text>

                {photos.length < MAX_PHOTOS && (
                  <View style={styles.cameraActionRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={handleAddPhotoFromCamera}
                      style={styles.cameraActionButton}
                    >
                      <View style={styles.cameraIconCircle}>
                        <Camera size={24} color={Theme.colors.primary} />
                      </View>
                      <Text style={styles.cameraActionTitle}>
                        {Platform.OS === 'web' ? 'Use Webcam' : 'Click Photo'}
                      </Text>
                      <Text style={styles.cameraActionSubtext}>
                        {Platform.OS === 'web' ? 'Snap with camera' : 'Open phone camera'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={handleAddPhotoFromGallery}
                      style={styles.cameraActionButton}
                    >
                      <View style={[styles.cameraIconCircle, { backgroundColor: '#F3E8FF' }]}>
                        <Upload size={24} color="#7C3AED" />
                      </View>
                      <Text style={styles.cameraActionTitle}>Choose Photo</Text>
                      <Text style={styles.cameraActionSubtext}>
                        Pick from gallery or files
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {photos.length > 0 ? (
                  <View style={styles.photoGallery}>
                    {photos.map((uri, idx) => (
                      <View key={uri + idx} style={styles.photoCard}>
                        <View style={styles.photoCardHeader}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <ImageIcon size={15} color={Theme.colors.primary} />
                            <Text style={styles.photoCardLabel}>Photo {idx + 1}</Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => handleRemovePhoto(idx)}
                            style={styles.removePhotoBtn}
                          >
                            <X size={15} color={Theme.colors.danger} />
                            <Text style={styles.removePhotoText}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                        <Image
                          source={{ uri }}
                          style={styles.photoImage}
                          resizeMode="cover"
                        />
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.emptyPhotos}>
                    <ImageIcon size={36} color={Theme.colors.textMuted} />
                    <Text style={styles.emptyHistoryTitle}>No photos attached yet</Text>
                    <Text style={styles.emptyHistorySubtext}>
                      Tap Click Photo or Choose Photo above to attach a visual reference for this belonging.
                    </Text>
                  </View>
                )}

                <Button
                  title="Done"
                  variant="secondary"
                  onPress={onClose}
                  style={{ marginTop: Theme.spacing.md }}
                />
              </View>
            )}

            {activeTab === 'history' && (
              /* Location History Timeline */
              <View style={styles.historyContainer}>
                {currentItem.history && currentItem.history.length > 0 ? (
                  currentItem.history.map((h, idx) => (
                    <View key={h.id || idx} style={styles.historyCard}>
                      <View style={styles.historyHeader}>
                        <Clock size={13} color={Theme.colors.textMuted} />
                        <Text style={styles.historyDate}>
                          {new Date(h.movedAt).toLocaleDateString()} at{' '}
                          {new Date(h.movedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                      </View>
                      <View style={styles.historyTransition}>
                        <Text style={styles.fromPath}>{h.fromPath}</Text>
                        <ArrowRight size={14} color={Theme.colors.primary} />
                        <Text style={styles.toPath}>{h.toPath}</Text>
                      </View>
                      {h.notes ? (
                        <Text style={styles.historyNotes}>Note: {h.notes}</Text>
                      ) : null}
                    </View>
                  ))
                ) : (
                  <View style={styles.emptyHistory}>
                    <History size={36} color={Theme.colors.textMuted} />
                    <Text style={styles.emptyHistoryTitle}>No movements recorded yet</Text>
                    <Text style={styles.emptyHistorySubtext}>
                      When you move this item to a new room or drawer, the complete history will be recorded here automatically.
                    </Text>
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Theme.colors.surface,
    borderTopLeftRadius: Theme.borderRadius.xl,
    borderTopRightRadius: Theme.borderRadius.xl,
    maxHeight: '90%',
    padding: Theme.spacing.lg,
    ...Theme.shadows.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.spacing.md,
  },
  title: {
    ...Theme.typography.h2,
    color: Theme.colors.textPrimary,
  },
  subtitle: {
    ...Theme.typography.subtext,
    color: Theme.colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  subTabs: {
    flexDirection: 'row',
    backgroundColor: Theme.colors.background,
    borderRadius: Theme.borderRadius.lg,
    padding: 4,
    marginBottom: Theme.spacing.md,
  },
  subTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: Theme.spacing.sm,
    borderRadius: Theme.borderRadius.md,
  },
  subTabActive: {
    backgroundColor: Theme.colors.surface,
    ...Theme.shadows.sm,
  },
  subTabText: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    fontWeight: '600',
  },
  subTabTextActive: {
    color: Theme.colors.primary,
  },
  scrollContent: {
    paddingBottom: 90,
  },
  currentLocCard: {
    backgroundColor: Theme.colors.primaryLight,
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.md,
    borderWidth: 1,
    borderColor: Theme.colors.primary + '30',
  },
  currentLocLabel: {
    ...Theme.typography.caption,
    color: Theme.colors.primaryDark,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  currentLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  currentLocText: {
    ...Theme.typography.bodyBold,
    color: Theme.colors.primaryDark,
    flex: 1,
  },
  photoShortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Theme.colors.background,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.borderRadius.md,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.md,
  },
  photoShortcutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
    flex: 1,
  },
  photoShortcutTitle: {
    ...Theme.typography.subtext,
    fontWeight: '700',
    color: Theme.colors.textPrimary,
  },
  photoShortcutSubtext: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    marginTop: 1,
  },
  presetsContainer: {
    marginBottom: Theme.spacing.md,
  },
  presetsLabel: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    fontWeight: '600',
    marginBottom: 6,
  },
  presetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.colors.background,
    paddingHorizontal: Theme.spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: Theme.borderRadius.md,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Theme.colors.borderLight,
  },
  presetPillSelected: {
    backgroundColor: Theme.colors.primaryLight,
    borderColor: Theme.colors.primary,
  },
  presetPillText: {
    ...Theme.typography.caption,
    color: Theme.colors.textPrimary,
    flex: 1,
  },
  presetPillTextSelected: {
    color: Theme.colors.primaryDark,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: Theme.colors.borderLight,
    marginVertical: Theme.spacing.md,
  },
  sectionHeader: {
    ...Theme.typography.bodyBold,
    color: Theme.colors.textPrimary,
    marginBottom: Theme.spacing.sm,
  },
  photoNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.colors.successLight,
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.md,
  },
  photoNoticeText: {
    ...Theme.typography.caption,
    color: '#065F46',
    fontWeight: '600',
    flex: 1,
  },
  photosHint: {
    ...Theme.typography.subtext,
    color: Theme.colors.textSecondary,
    marginBottom: Theme.spacing.md,
  },
  cameraActionRow: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
    marginBottom: Theme.spacing.lg,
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
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.spacing.xs,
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
  photoGallery: {
    gap: Theme.spacing.md,
  },
  photoCard: {
    backgroundColor: Theme.colors.background,
    borderRadius: Theme.borderRadius.md,
    padding: Theme.spacing.sm,
    borderWidth: 1,
    borderColor: Theme.colors.border,
  },
  photoCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.spacing.xs,
  },
  photoCardLabel: {
    ...Theme.typography.caption,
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
  photoImage: {
    width: '100%',
    height: 190,
    borderRadius: Theme.borderRadius.sm,
    backgroundColor: Theme.colors.borderLight,
  },
  emptyPhotos: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Theme.spacing.xl,
    paddingHorizontal: Theme.spacing.lg,
  },
  historyContainer: {
    paddingVertical: Theme.spacing.sm,
  },
  historyCard: {
    backgroundColor: Theme.colors.background,
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.primary,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  historyDate: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
  },
  historyTransition: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 4,
    flexWrap: 'wrap',
  },
  fromPath: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    textDecorationLine: 'line-through',
  },
  toPath: {
    ...Theme.typography.caption,
    color: Theme.colors.primaryDark,
    fontWeight: '700',
  },
  historyNotes: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    fontStyle: 'italic',
    marginTop: 4,
  },
  emptyHistory: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Theme.spacing.xxxl,
    paddingHorizontal: Theme.spacing.xl,
  },
  emptyHistoryTitle: {
    ...Theme.typography.bodyBold,
    color: Theme.colors.textPrimary,
    marginTop: Theme.spacing.sm,
  },
  emptyHistorySubtext: {
    ...Theme.typography.caption,
    color: Theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
});
