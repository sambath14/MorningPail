import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { navigationRef } from './src/ApiClient/ApiClient';
import ErrorBoundary from './src/Components/ErrorBoundary/ErrorBoundary';
import StackNavigator from './src/Components/Navigator/StackNavigator';
import NotificationProvider from './src/Components/NotificationProvider/NotificationProvider';
import { store } from './src/Hooks/Redux/Store';
import { onNotificationNavigationReady } from './src/Services/NotificationService';

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <Provider store={store}>
        <SafeAreaProvider>
          <NotificationProvider>
            <NavigationContainer
              ref={navigationRef}
              onReady={onNotificationNavigationReady}
            >
              <StackNavigator />
            </NavigationContainer>
          </NotificationProvider>
        </SafeAreaProvider>
      </Provider>
    </ErrorBoundary>
  );
};

export default App;
