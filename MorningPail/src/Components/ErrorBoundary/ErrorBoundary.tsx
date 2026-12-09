import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import CommonButton from '../CommonButton/CommonButton';
import { Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>{this.state.errorMessage}</Text>
          <CommonButton
            title="Retry"
            onPress={this.handleRetry}
            style={styles.btn}
          />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LightTheme.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HS(24),
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(20),
    fontWeight: '700',
    color: LightTheme.onBackground,
  },
  message: {
    marginTop: VS(8),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
    textAlign: 'center',
  },
  btn: {
    marginTop: VS(20),
    minWidth: HS(140),
  },
});

export default ErrorBoundary;
