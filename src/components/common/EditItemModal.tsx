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
} from 'react-native';
import {
  X,
  MapPin,
  Clock,
  CheckCircle2,
  History,
  ArrowRight,
  Layers,
} from 'lucide-react-native';
import { Input } from './Input';
import { Button } from './Button';
import { Card } from './Card';
import { Theme } from '../../constants/theme';
import { DEFAULT_CATEGORIES } from '../../constants/categories';
import { BelongingItem, ItemLocationHistory } from '../../types';
import { useBelongings } from '../../context/BelongingsContext';

interface EditItemModalProps {
  item: BelongingItem | null;
  visible: boolean;
  onClose: () => void;
}

export const EditItemModal: React.FC<EditItemModalProps> = ({
  item,
  visible,
  onClose,
}) => {
  const { updateItem } = useBelongings();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [locationPath, setLocationPath] = useState('');
  const [moveReason, setMoveReason] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'move' | 'history'>('move');

  useEffect(() => {
    if (item) {
      setName(item.name);
      setCategory(item.category);
      setLocationPath(item.locationPath || '');
      setDescription(item.description || '');
      setTags(item.tags ? item.tags.join(', ') : '');
      setMoveReason('');
      setActiveTab('move');
    }
  }, [item, visible]);

  if (!item) return null;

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

      const hasLocationChanged = item.locationPath !== locationPath.trim();

      const existingHistory: ItemLocationHistory[] = item.history || [];
      const updatedHistory: ItemLocationHistory[] = [...existingHistory];

      if (hasLocationChanged) {
        updatedHistory.unshift({
          id: 'hist_' + Date.now().toString(),
          itemId: item.id,
          userId: item.userId,
          fromLocationId: null,
          toLocationId: null,
          fromPath: item.locationPath || 'Initial Location',
          toPath: locationPath.trim(),
          notes: moveReason.trim() || 'Location updated by owner',
          movedAt: new Date().toISOString(),
        });
      }

      await updateItem(item.id, {
        name: name.trim(),
        category,
        locationPath: locationPath.trim(),
        description: description.trim(),
        tags: parsedTags,
        history: updatedHistory,
      });

      if (Platform.OS === 'web') {
        window.alert(`Updated! "${name.trim()}" is now recorded at "${locationPath.trim()}".`);
      } else {
        Alert.alert(
          'Location Updated',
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
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Move / Edit Belonging</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={22} color={Theme.colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Sub Tabs: Move vs History */}
          <View style={styles.subTabs}>
            <TouchableOpacity
              onPress={() => setActiveTab('move')}
              style={[styles.subTab, activeTab === 'move' && styles.subTabActive]}
            >
              <MapPin
                size={16}
                color={activeTab === 'move' ? Theme.colors.primary : Theme.colors.textMuted}
              />
              <Text
                style={[
                  styles.subTabText,
                  activeTab === 'move' && styles.subTabTextActive,
                ]}
              >
                Change Location
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('history')}
              style={[styles.subTab, activeTab === 'history' && styles.subTabActive]}
            >
              <History
                size={16}
                color={activeTab === 'history' ? Theme.colors.primary : Theme.colors.textMuted}
              />
              <Text
                style={[
                  styles.subTabText,
                  activeTab === 'history' && styles.subTabTextActive,
                ]}
              >
                Move History ({item.history ? item.history.length : 0})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {activeTab === 'move' ? (
              <View>
                {/* Current Location Badge */}
                <View style={styles.currentLocCard}>
                  <Text style={styles.currentLocLabel}>CURRENT STORAGE LOCATION:</Text>
                  <View style={styles.currentLocRow}>
                    <MapPin size={16} color={Theme.colors.primary} />
                    <Text style={styles.currentLocText}>
                      {item.locationPath || 'Not set'}
                    </Text>
                  </View>
                </View>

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
            ) : (
              /* Location History Timeline */
              <View style={styles.historyContainer}>
                {item.history && item.history.length > 0 ? (
                  item.history.map((h, idx) => (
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
      </View>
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
    gap: 6,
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
    paddingBottom: 60,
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
