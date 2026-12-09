import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { navigationRef } from './src/ApiClient/ApiClient';
import ErrorBoundary from './src/Components/ErrorBoundary/ErrorBoundary';
import StackNavigator from './src/Components/Navigator/StackNavigator';
import { store } from './src/Hooks/Redux/Store';

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <Provider store={store}>
        <SafeAreaProvider>
          <NavigationContainer ref={navigationRef}>
            <StackNavigator />
          </NavigationContainer>
        </SafeAreaProvider>
      </Provider>
    </ErrorBoundary>
  );
};

export default App;
