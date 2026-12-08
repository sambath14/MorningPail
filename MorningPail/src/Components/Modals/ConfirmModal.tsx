import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { DarkTheme, Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';
import CommonButton from '../CommonButton/CommonButton';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  dark?: boolean;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  danger = false,
  dark = false,
}) => {
  const theme = dark ? DarkTheme : LightTheme;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.surface }]}>
          <Text style={[styles.title, { color: theme.onSurface }]}>{title}</Text>
          <Text style={[styles.message, { color: theme.onSurfaceVariant }]}>
            {message}
          </Text>
          <View style={styles.actions}>
            <CommonButton
              title={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              style={styles.btn}
            />
            <CommonButton
              title={confirmLabel}
              variant={danger ? 'danger' : 'primary'}
              onPress={onConfirm}
              style={styles.btn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: HS(24),
  },
  card: {
    width: '100%',
    borderRadius: MS(16),
    padding: MS(20),
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(18),
    fontWeight: '700',
    marginBottom: VS(8),
  },
  message: {
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    lineHeight: MS(20),
    marginBottom: VS(20),
  },
  actions: {
    flexDirection: 'row',
    gap: HS(12),
  },
  btn: {
    flex: 1,
  },
});

export default ConfirmModal;
