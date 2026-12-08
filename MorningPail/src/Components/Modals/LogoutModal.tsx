import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React from 'react';
import { C } from '../../Screens/Utils/ColorFonts';

const LogoutModal = ({
  visible,
  onClose = () => {},
  OnPressYes = () => {},
}: {
  visible: boolean;
  onClose?: (value: boolean) => void;
  OnPressYes?: () => void;
}) => {
  return (
    <Modal
      visible={visible}
      onRequestClose={() => onClose(false)}
      transparent={true}
    >
      <View style={styles.container}>
        <View style={styles.viewBox}>
          <Text style={styles.title}>
            Are You Sure You Want to Logout?
          </Text>

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.btn}
              onPress={() => onClose(false)}
            >
              <Text style={styles.noText}>No</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: C.WHITE }]}
              onPress={() => {
                OnPressYes();
              }}
            >
              <Text style={styles.yesText}>Yes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default LogoutModal;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 20,
  },
  viewBox: {
    width: '98%',
    backgroundColor: C.WHITE,
    elevation: 3,
    shadowColor: C.BLACK,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    padding: 40,
    alignItems: 'center',
    borderRadius: 50,
  },
  title: {
    fontSize: 18,
    color: '#000',
    textAlign: 'center',
    width: 200,
    fontWeight: 'bold',
  },
  btn: {
    width: '40%',
    height: 65,
    borderWidth: 1,
    borderColor: C.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: C.PRIMARY,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginTop: 25,
  },
  noText: {
    fontSize: 22,
    color: C.WHITE,
    textAlign: 'center',
  },
  yesText: {
    fontSize: 22,
    color: C.PRIMARY,
    textAlign: 'center',
  },
});
