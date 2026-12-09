import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Login from '../../Screens/Auth/Login';
import RoleSelect from '../../Screens/Auth/RoleSelect';
import Cart from '../../Screens/Consumer/Cart/Cart';
import Notifications from '../../Screens/Consumer/Notifications/Notifications';
import ProductDetails from '../../Screens/Consumer/ProductDetails/ProductDetails';
import Profile from '../../Screens/Consumer/Profile/Profile';
import Rewards from '../../Screens/Consumer/Rewards/Rewards';
import SkipPause from '../../Screens/Consumer/SkipPause/SkipPause';
import SubscriptionDetails from '../../Screens/Consumer/SubscriptionDetails/SubscriptionDetails';
import PhotoConfirm from '../../Screens/Rider/PhotoConfirm/PhotoConfirm';
import StopDetails from '../../Screens/Rider/StopDetails/StopDetails';
import SplashScreen from '../../Screens/SplashScreen/SplashScreen';
import IconGallery from '../../Screens/Dev/IconGallery';
import { RootStackParamList } from '../../Screens/Utils/Types';
import BottomNavigator from './BottomNavigator';
import RiderBottomNavigator from './RiderBottomNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

const StackNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="SplashScreen"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="SplashScreen" component={SplashScreen} />
      <Stack.Screen name="RoleSelect" component={RoleSelect} />
      <Stack.Screen name="Login" component={Login} />

      {/* Consumer */}
      <Stack.Screen name="ConsumerTabs" component={BottomNavigator} />
      <Stack.Screen name="ProductDetails" component={ProductDetails} />
      <Stack.Screen name="Cart" component={Cart} />
      <Stack.Screen name="SubscriptionDetails" component={SubscriptionDetails} />
      <Stack.Screen name="SkipPause" component={SkipPause} />
      <Stack.Screen name="Profile" component={Profile} />
      <Stack.Screen name="Notifications" component={Notifications} />
      <Stack.Screen name="Rewards" component={Rewards} />

      {/* Rider */}
      <Stack.Screen name="RiderRoute" component={RiderBottomNavigator} />
      <Stack.Screen name="StopDetails" component={StopDetails} />
      <Stack.Screen name="PhotoConfirm" component={PhotoConfirm} />

      {__DEV__ ? (
        <Stack.Screen name="IconGallery" component={IconGallery} />
      ) : null}
    </Stack.Navigator>
  );
};

export default StackNavigator;
