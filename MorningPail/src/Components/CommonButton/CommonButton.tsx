import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { C } from '../../Screens/Utils/ColorFonts';
import { MS, VS } from '../../Screens/Utils/Constants';

type CommonButtonProps = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const CommonButton = ({
  title,
  onPress,
  loading = false,
  style,
}: CommonButtonProps) => {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      disabled={loading}
      style={[styles.button, style]}
    >
      {loading ? (
        <ActivityIndicator color={C.WHITE} />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

export default CommonButton;

const styles = StyleSheet.create({
  button: {
    height: VS(50),
    backgroundColor: C.PRIMARY,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: MS(20),
  },
  text: {
    fontSize: MS(16),
    color: C.WHITE,
    textAlign: 'center',
  },
});