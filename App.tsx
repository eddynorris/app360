import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

import { CaptureScreen } from './src/screens/CaptureScreen';
import { PreviewScreen } from './src/screens/PreviewScreen';
import { AIEditScreen } from './src/screens/AIEditScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type ScreenName = 'capture' | 'preview' | 'ai-edit' | 'settings';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('capture');

  const renderScreen = () => {
    switch (currentScreen) {
      case 'capture':
        return (
          <CaptureScreen 
            onNavigateToSettings={() => setCurrentScreen('settings')} 
            onNavigateToPreview={() => setCurrentScreen('preview')} 
          />
        );
      case 'preview':
        return (
          <PreviewScreen 
            onNavigateToCapture={() => setCurrentScreen('capture')} 
            onNavigateToAIEdit={() => setCurrentScreen('ai-edit')} 
          />
        );
      case 'ai-edit':
        return (
          <AIEditScreen 
            onNavigateToPreview={() => setCurrentScreen('preview')} 
          />
        );
      case 'settings':
        return (
          <SettingsScreen 
            onNavigateToCapture={() => setCurrentScreen('capture')} 
          />
        );
      default:
        return (
          <CaptureScreen 
            onNavigateToSettings={() => setCurrentScreen('settings')} 
            onNavigateToPreview={() => setCurrentScreen('preview')} 
          />
        );
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <ExpoStatusBar style="light" />
        {renderScreen()}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#09090b',
  },
});
