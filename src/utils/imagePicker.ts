import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export interface PickPhotoResult {
  uri: string | null;
  canceled: boolean;
}

const showMessage = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export async function pickPhotoFromLibrary(): Promise<PickPhotoResult> {
  try {
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showMessage(
          'Permission Required',
          'Gallery access permission is required to select a photo.'
        );
        return { uri: null, canceled: true };
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return { uri: result.assets[0].uri, canceled: false };
    }
    return { uri: null, canceled: true };
  } catch (err: any) {
    showMessage('Photo Error', err?.message || 'Could not select image.');
    return { uri: null, canceled: true };
  }
}

export async function capturePhotoFromCamera(): Promise<PickPhotoResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showMessage(
        'Permission Required',
        'Camera permission is required to take photos.'
      );
      return { uri: null, canceled: true };
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return { uri: result.assets[0].uri, canceled: false };
    }
    return { uri: null, canceled: true };
  } catch (err: any) {
    console.warn('Camera capture error, falling back to gallery:', err);
    return pickPhotoFromLibrary();
  }
}
