import React from 'react';
import {
  KeyboardTypeOptions,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { C } from '../../Screens/Utils/ColorFonts';
import { MS, VS } from '../../Screens/Utils/Constants';

type InputComponentProps = {
  title?: string;
  value: string;
  PlaceHolder:string,
  onChangeText: (text: string) => void;
  errorText?: string | boolean;
  keyboardType?: KeyboardTypeOptions;
  type?: 'text' | 'password';
};

const InputComponent = ({
  title,
  value,
  onChangeText,
  errorText,
  keyboardType = 'default',
  PlaceHolder,
  type = 'text',
}: InputComponentProps) => {
  return (
    <View style={styles.container}>
      {title && <Text style={styles.title}>{title}</Text>}

      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        secureTextEntry={type === 'password'}
        placeholder={PlaceHolder}
        style={[
          styles.input,
          errorText && styles.errorInput,
        ]}
      />

      {errorText && errorText && (
        <Text style={styles.errorText}>{errorText}</Text>
      )}
    </View>
  );
};

export default InputComponent;

const styles = StyleSheet.create({
  container: {
    marginBottom:MS(10)
  },
  title: {
    fontSize: 16,
    color: C.BLACK,
    textAlign: 'left',
    marginBottom: VS(8),
  },
  input: {
    borderWidth: 1,
    borderColor: C.GRAY,
    borderRadius: 10,
    height: VS(40),
    width: '100%',
    fontSize: 16,
    color: C.BLACK,
    backgroundColor: C.WHITE,
    paddingHorizontal: VS(12),
  },
  errorInput: {
    borderColor: C.RED,
  },
  errorText: {
    color: C.RED,
    fontSize: 12,
    marginTop: VS(4),
  },
});