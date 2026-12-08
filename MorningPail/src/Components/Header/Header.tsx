import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useState } from 'react';
import { HS, MMKVStorage, MS, VS } from '../../Screens/Utils/Constants';
import { Back_icon, Home_icon, Logout_icon } from '../../assets/Images/ImgIndex';
import { C } from '../../Screens/Utils/ColorFonts';
import LogoutModal from '../Modals/LogoutModal';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProps } from '../Navigator/StackNavigator';

const Header = ({ name, back }: { name: string; back?: boolean }) => {
  const { reset, goBack } = useNavigation<StackNavigationProps>();
  const [show, setshow] = useState<boolean>(false);

  const onLogout = () => {
    MMKVStorage.clearAll();
    setshow(false);
    reset({ index: 0, routes: [{ name: 'login' }] });
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: '5%',
        backgroundColor: C.LIGHTBLUE,
        borderBottomLeftRadius: MS(10),
        borderBottomRightRadius: MS(10),
        marginBottom: MS(10),
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'flex-start',
          alignItems: 'center',
          gap: MS(5),
        }}
      >
        {back && (
          <TouchableOpacity
            activeOpacity={0.6}
            style={{
              padding: MS(15),
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={() => goBack()}
          >
            <Image
              source={Back_icon}
              style={{
                height: VS(25),
                width: HS(25),
                tintColor: C.WHITE,
              }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )}

        <Text style={{ fontSize: MS(18), color: C.WHITE }}>{name}</Text>
      </View>
      <TouchableOpacity
        activeOpacity={0.6}
        style={{
          padding: MS(15),
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onPress={() => setshow(true)}
      >
        <Image
          source={Logout_icon}
          style={{
            height: VS(25),
            width: HS(25),
            tintColor: C.WHITE,
          }}
          resizeMode="contain"
        />
      </TouchableOpacity>
      <LogoutModal
        visible={show}
        OnPressYes={onLogout}
        onClose={() => setshow(false)}
      />
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({});
