import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  override state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected startup error.',
    };
  }

  override componentDidCatch(error: Error) {
    // Keep minimal diagnostic visibility without exposing patient data.
    if (__DEV__) {
      console.error('AppErrorBoundary caught error:', error);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Jiya One ran into a problem</Text>
          <Text style={styles.body}>
            Please tap Retry. If this keeps happening, share the message below with support.
          </Text>
          <View style={styles.codeBox}>
            <Text selectable style={styles.code}>
              {this.state.message}
            </Text>
          </View>
          <Pressable accessibilityRole="button" style={styles.button} onPress={this.handleRetry}>
            <Text style={styles.buttonText}>Retry</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#F6F7F9',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F1115',
  },
  body: {
    fontSize: 14.5,
    lineHeight: 21,
    color: '#4B5563',
  },
  codeBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 12,
  },
  code: {
    fontSize: 12.5,
    color: '#B91C1C',
  },
  button: {
    marginTop: 6,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#FF6B00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
