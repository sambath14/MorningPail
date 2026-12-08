import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { DarkTheme, Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';

interface BottomSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  dark?: boolean;
}

const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  title,
  onClose,
  children,
  dark = false,
}) => {
  const theme = dark ? DarkTheme : LightTheme;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.overlay} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.onSurface }]}>
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Icon name="close" size={MS(22)} color={theme.onSurfaceVariant} />
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  overlay: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: MS(20),
    borderTopRightRadius: MS(20),
    paddingHorizontal: HS(20),
    paddingTop: VS(16),
    paddingBottom: VS(28),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: VS(14),
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(17),
    fontWeight: '700',
  },
});

export default BottomSheet;
