import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from '../Icon/Icon';
import RiderHome from '../../Screens/Rider/Home/RiderHome';
import RiderDelivery from '../../Screens/Rider/Delivery/RiderDelivery';
import RiderProgress from '../../Screens/Rider/Progress/RiderProgress';
import RiderProfile from '../../Screens/Rider/Profile/RiderProfile';
import { DarkTheme, Fonts } from '../../Screens/Utils/ColorFonts';
import { MS } from '../../Screens/Utils/Constants';
import { RiderTabParamList } from '../../Screens/Utils/Types';

const Tab = createBottomTabNavigator<RiderTabParamList>();

const RiderBottomNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: DarkTheme.primary,
        tabBarInactiveTintColor: DarkTheme.outline,
        tabBarStyle: {
          backgroundColor: DarkTheme.surface,
          borderTopColor: DarkTheme.outlineVariant,
        },
        tabBarLabelStyle: {
          fontFamily: Fonts.semiBold,
          fontSize: MS(11),
        },
        tabBarIcon: ({ color, size }) => {
          const iconMap: Record<keyof RiderTabParamList, string> = {
            Home: 'home',
            Delivery: 'local_shipping',
            Progress: 'trending_up',
            Profile: 'person',
          };
          return <Icon name={iconMap[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={RiderHome} />
      <Tab.Screen name="Delivery" component={RiderDelivery} />
      <Tab.Screen name="Progress" component={RiderProgress} />
      <Tab.Screen name="Profile" component={RiderProfile} />
    </Tab.Navigator>
  );
};

export default RiderBottomNavigator;
