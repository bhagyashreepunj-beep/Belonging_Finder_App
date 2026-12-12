import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Mail, Lock, ArrowLeft, AlertCircle, CheckCircle2, UserCheck } from 'lucide-react-native';
import { ScreenContainer } from '../../components/layout/ScreenContainer';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Theme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../config/supabase';
import { AuthStackParamList } from '../../types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const { getLocalAccounts, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savedAccounts, setSavedAccounts] = useState<{ email: string; fullName: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      getLocalAccounts().then(setSavedAccounts);
    }
  }, []);

  const handleRecover = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const cleanEmail = email.trim();

    if (!cleanEmail || !/\S+@\S+\.\S+/.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (!isSupabaseConfigured && newPassword.length < 6) {
      setErrorMessage('Please enter a new password (at least 6 characters).');
      return;
    }

    setLoading(true);
    const { error, message } = await resetPassword(cleanEmail, newPassword);
    setLoading(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    const doneMsg = message || 'Account recovered! You can now sign in.';
    setSuccessMessage(doneMsg);
    if (Platform.OS !== 'web') {
      Alert.alert('Success', doneMsg, [
        { text: 'Go to Sign In', onPress: () => navigation.navigate('Login') },
      ]);
    }
  };

  return (
    <ScreenContainer scrollable>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <ArrowLeft size={22} color={Theme.colors.textPrimary} />
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.title}>Recover Account</Text>
        <Text style={styles.subtitle}>
          {isSupabaseConfigured
            ? 'Enter your email address to receive a password reset link.'
            : 'Find accounts saved on this device or reset your local password.'}
        </Text>
      </View>

      {!isSupabaseConfigured && (
        <Card style={styles.accountsCard}>
          <View style={styles.accountsHeader}>
            <UserCheck size={18} color={Theme.colors.primary} />
            <Text style={styles.accountsTitle}>
              Saved Accounts on This Device ({savedAccounts.length})
            </Text>
          </View>
          {savedAccounts.length > 0 ? (
            <View style={styles.accountsList}>
              {savedAccounts.map((acc) => (
                <TouchableOpacity
                  key={acc.email}
                  onPress={() => setEmail(acc.email)}
                  style={[
                    styles.accountPill,
                    email.trim().toLowerCase() === acc.email.toLowerCase() &&
                      styles.accountPillSelected,
                  ]}
                >
                  <Text style={styles.accountName}>{acc.fullName}</Text>
                  <Text style={styles.accountEmail}>{acc.email}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={styles.noAccountsText}>
              No personal accounts have been created on this device yet. If you signed up on another device (like your laptop browser), tap "Create New Account" below.
            </Text>
          )}
        </Card>
      )}

      {errorMessage && (
        <View style={styles.errorBanner}>
          <AlertCircle size={18} color={Theme.colors.danger} />
          <Text style={styles.errorBannerText}>{errorMessage}</Text>
        </View>
      )}

      {successMessage && (
        <View style={styles.successBanner}>
          <CheckCircle2 size={18} color={Theme.colors.success} />
          <Text style={styles.successBannerText}>{successMessage}</Text>
        </View>
      )}

      <Card style={styles.formCard}>
        <Input
          label="Email Address"
          placeholder="name@example.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          leftIcon={<Mail size={20} color={Theme.colors.textMuted} />}
        />

        {!isSupabaseConfigured && (
          <Input
            label="New Password"
            placeholder="At least 6 characters"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            leftIcon={<Lock size={20} color={Theme.colors.textMuted} />}
          />
        )}

        <Button
          title={isSupabaseConfigured ? 'Send Reset Email' : 'Reset Password'}
          onPress={handleRecover}
          loading={loading}
          style={styles.actionButton}
        />

        <Button
          title="Create New Account"
          variant="outline"
          onPress={() => navigation.navigate('Register')}
          style={styles.secondaryButton}
        />
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  backButton: {
    paddingVertical: Theme.spacing.md,
    alignSelf: 'flex-start',
  },
  header: {
    marginBottom: Theme.spacing.lg,
  },
  title: {
    ...Theme.typography.h1,
    color: Theme.colors.textPrimary,
  },
  subtitle: {
    ...Theme.typography.subtext,
    color: Theme.colors.textSecondary,
    marginTop: Theme.spacing.xs,
  },
  accountsCard: {
    marginBottom: Theme.spacing.lg,
    backgroundColor: Theme.colors.primaryLight,
    borderColor: Theme.colors.primary + '30',
  },
  accountsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Theme.spacing.sm,
  },
  accountsTitle: {
    ...Theme.typography.subtext,
    fontWeight: '700',
    color: Theme.colors.primaryDark,
  },
  accountsList: {
    gap: Theme.spacing.xs,
  },
  accountPill: {
    backgroundColor: Theme.colors.surface,
    padding: Theme.spacing.sm,
    borderRadius: Theme.borderRadius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
  },
  accountPillSelected: {
    borderColor: Theme.colors.primary,
    borderWidth: 1.5,
  },
  accountName: {
    ...Theme.typography.subtext,
    fontWeight: '700',
    color: Theme.colors.textPrimary,
  },
  accountEmail: {
    ...Theme.typography.caption,
    color: Theme.colors.primary,
  },
  noAccountsText: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    lineHeight: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.colors.dangerLight,
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.md,
  },
  errorBannerText: {
    ...Theme.typography.caption,
    color: Theme.colors.danger,
    fontWeight: '600',
    flex: 1,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.colors.successLight,
    padding: Theme.spacing.md,
    borderRadius: Theme.borderRadius.md,
    marginBottom: Theme.spacing.md,
  },
  successBannerText: {
    ...Theme.typography.caption,
    color: '#065F46',
    fontWeight: '600',
    flex: 1,
  },
  formCard: {
    marginBottom: Theme.spacing.xl,
  },
  actionButton: {
    marginTop: Theme.spacing.sm,
  },
  secondaryButton: {
    marginTop: Theme.spacing.md,
  },
});
