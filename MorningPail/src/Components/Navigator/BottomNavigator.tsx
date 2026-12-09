import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from '../Icon/Icon';
import Account from '../../Screens/Consumer/Account/Account';
import Home from '../../Screens/Consumer/Home/Home';
import Orders from '../../Screens/Consumer/Orders/Orders';
import Subscriptions from '../../Screens/Consumer/Subscriptions/Subscriptions';
import Wallet from '../../Screens/Consumer/Wallet/Wallet';
import { Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { MS } from '../../Screens/Utils/Constants';
import { ConsumerTabParamList } from '../../Screens/Utils/Types';

const Tab = createBottomTabNavigator<ConsumerTabParamList>();

const BottomNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: LightTheme.primary,
        tabBarInactiveTintColor: LightTheme.outline,
        tabBarStyle: {
          backgroundColor: LightTheme.surface,
          borderTopColor: LightTheme.outlineVariant,
        },
        tabBarLabelStyle: {
          fontFamily: Fonts.semiBold,
          fontSize: MS(11),
        },
        tabBarIcon: ({ color, size }) => {
          const iconMap: Record<keyof ConsumerTabParamList, string> = {
            Home: 'home',
            Subscriptions: 'event_repeat',
            Orders: 'receipt_long',
            Wallet: 'account_balance_wallet',
            Account: 'person',
          };
          return <Icon name={iconMap[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={Home} />
      <Tab.Screen name="Subscriptions" component={Subscriptions} />
      <Tab.Screen name="Orders" component={Orders} />
      <Tab.Screen name="Wallet" component={Wallet} />
      <Tab.Screen name="Account" component={Account} />
    </Tab.Navigator>
  );
};

export default BottomNavigator;
