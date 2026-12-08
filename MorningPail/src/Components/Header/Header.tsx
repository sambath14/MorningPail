import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSelector } from 'react-redux';
import { DarkTheme, Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';
import { RootStackParamList } from '../../Screens/Utils/Types';
import { RootState } from '../../Hooks/Redux/Store';

interface HeaderProps {
  title: string;
  showBack?: boolean;
  showConsumerActions?: boolean;
  unreadNotifications?: number;
  dark?: boolean;
  rightElement?: React.ReactNode;
}

const Header: React.FC<HeaderProps> = ({
  title,
  showBack = false,
  showConsumerActions = false,
  unreadNotifications = 0,
  dark = false,
  rightElement,
}) => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const cartCount = useSelector((state: RootState) =>
    state.cart.items.reduce((sum, item) => sum + item.quantity, 0),
  );
  const theme = dark ? DarkTheme : LightTheme;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderBottomColor: theme.outlineVariant,
        },
      ]}
    >
      <View style={styles.left}>
        {showBack ? (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.iconBtn}
            hitSlop={10}
          >
            <Icon name="arrow-left" size={MS(24)} color={theme.onSurface} />
          </TouchableOpacity>
        ) : null}
        <Text style={[styles.title, { color: theme.onSurface }]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.right}>
        {rightElement}
        {showConsumerActions ? (
          <>
            <TouchableOpacity
              onPress={() => navigation.navigate('Notifications')}
              style={styles.iconBtn}
              hitSlop={8}
            >
              <Icon
                name="bell-outline"
                size={MS(23)}
                color={theme.onSurface}
              />
              {unreadNotifications > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              style={styles.iconBtn}
              hitSlop={8}
            >
              <Icon
                name="cart-outline"
                size={MS(23)}
                color={theme.onSurface}
              />
              {cartCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {cartCount > 9 ? '9+' : cartCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: VS(56),
    paddingHorizontal: HS(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
  },
  iconBtn: {
    padding: MS(4),
    marginRight: HS(6),
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(18),
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: MS(16),
    height: MS(16),
    borderRadius: MS(8),
    backgroundColor: LightTheme.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HS(3),
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: MS(10),
    fontWeight: '700',
  },
});

export default Header;
