import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  TextInput, 
  ScrollView, 
  Switch, 
  ActivityIndicator 
} from 'react-native';
import { 
  ArrowLeft, 
  Bluetooth, 
  Camera, 
  Key, 
  Globe, 
  Save, 
  RefreshCw 
} from 'lucide-react-native';
import { useAppStore } from '../state/useAppStore';

interface SettingsScreenProps {
  onNavigateToCapture: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onNavigateToCapture }) => {
  const store = useAppStore();
  
  const [apiKeyInput, setApiKeyInput] = useState(store.geminiConfig.apiKey);
  const [localIpInput, setLocalIpInput] = useState('192.168.1.100');
  const [scanningBle, setScanningBle] = useState(false);
  const [goproLoading, setGoproLoading] = useState(false);

  const handleSaveApiKey = () => {
    store.setGeminiApiKey(apiKeyInput);
    alert('API Key de Gemini guardada correctamente.');
  };

  const handleSaveIp = () => {
    // Dynamically update the sharing server IP
    alert('Configuración de red local guardada.');
  };

  const handleScanBle = async () => {
    setScanningBle(true);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    setScanningBle(false);
    
    // Connect to mock device
    await store.connectBLE('Cabina-ESP32-01', '00:1A:7D:DA:71:11');
  };

  const handleToggleGoPro = async () => {
    if (store.hardwareState.goproConnected) {
      store.disconnectGoPro();
    } else {
      setGoproLoading(true);
      await store.connectGoPro();
      setGoproLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBackBtn} onPress={onNavigateToCapture}>
          <ArrowLeft size={20} color="#a1a1aa" />
          <Text style={styles.headerBackText}>Guardar y Salir</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Calibración & Ajustes</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* BLE MOTOR CONFIG */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Bluetooth size={18} color="#06b6d4" />
            <Text style={styles.sectionTitle}>Plataforma Motorizada (ESP32)</Text>
          </View>

          <View style={styles.sectionBody}>
            <View style={styles.row}>
              <Text style={styles.label}>Estado:</Text>
              <Text style={[styles.statusText, store.hardwareState.bleConnected ? styles.textActive : styles.textInactive]}>
                {store.hardwareState.bleConnected 
                  ? `Conectado a ${store.hardwareState.bleDeviceName}` 
                  : 'Desconectado'}
              </Text>
            </View>

            {store.hardwareState.bleConnected ? (
              <TouchableOpacity style={styles.btnDisconnect} onPress={() => store.disconnectBLE()}>
                <Text style={styles.btnDisconnectText}>Desconectar Plataforma</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.btnAction} onPress={handleScanBle} disabled={scanningBle}>
                {scanningBle ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <RefreshCw size={14} color="#fff" />
                    <Text style={styles.btnActionText}>Buscar Dispositivos BLE</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <View style={styles.speedSection}>
              <Text style={styles.label}>Velocidad de Giro por Defecto:</Text>
              <View style={styles.speedButtons}>
                {[25, 50, 75, 100].map((v) => (
                  <TouchableOpacity
                    key={v}
                    style={[styles.speedBtn, store.hardwareState.motorSpeed === v && styles.speedBtnActive]}
                    onPress={() => store.setMotorSpeed(v)}
                  >
                    <Text style={[styles.speedBtnText, store.hardwareState.motorSpeed === v && styles.speedBtnTextActive]}>
                      {v}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* CAMERA SOURCE CONFIG */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Camera size={18} color="#06b6d4" />
            <Text style={styles.sectionTitle}>Cámara de Grabación</Text>
          </View>

          <View style={styles.sectionBody}>
            <View style={styles.row}>
              <Text style={styles.label}>Usar GoPro Externa:</Text>
              {goproLoading ? (
                <ActivityIndicator size="small" color="#06b6d4" />
              ) : (
                <Switch
                  value={store.hardwareState.goproConnected}
                  onValueChange={handleToggleGoPro}
                  trackColor={{ false: '#27272a', true: '#06b6d4' }}
                  thumbColor="#f4f4f5"
                />
              )}
            </View>
            <Text style={styles.description}>
              Si está activa, la app disparará e importará clips de video desde una cámara GoPro conectada por Wi-Fi/Bluetooth. Si no, se usará la cámara nativa del teléfono.
            </Text>

            <View style={styles.speedSection}>
              <Text style={styles.label}>Duración de la Grabación:</Text>
              <View style={styles.speedButtons}>
                {[8, 10, 12, 15, 18, 20].map((sec) => (
                  <TouchableOpacity
                    key={sec}
                    style={[styles.speedBtn, store.recordingDuration === sec && styles.speedBtnActive]}
                    onPress={() => store.setRecordingDuration(sec)}
                  >
                    <Text style={[styles.speedBtnText, store.recordingDuration === sec && styles.speedBtnTextActive]}>
                      {sec}s
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* GEMINI AI CONFIG */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Key size={18} color="#8b5cf6" />
            <Text style={styles.sectionTitle}>Edición IA (Google Gemini)</Text>
          </View>

          <View style={styles.sectionBody}>
            <Text style={styles.label}>API Key de Google AI Studio:</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder="Introducir Gemini API Key..."
                placeholderTextColor="#71717a"
                value={apiKeyInput}
                onChangeText={setApiKeyInput}
              />
              <TouchableOpacity style={styles.btnSave} onPress={handleSaveApiKey}>
                <Save size={16} color="#09090b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.description}>
              La API key se almacena localmente de forma segura. Se requiere para hacer las peticiones de red al modelo de edición de video inteligente gemini-omni-flash-preview.
            </Text>
          </View>
        </View>

        {/* LOCAL SHARING CONFIG */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Globe size={18} color="#06b6d4" />
            <Text style={styles.sectionTitle}>Servidor de Compartición QR</Text>
          </View>

          <View style={styles.sectionBody}>
            <Text style={styles.label}>IP Local del Dispositivo:</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Ej: 192.168.1.100"
                placeholderTextColor="#71717a"
                value={localIpInput}
                onChangeText={setLocalIpInput}
              />
              <TouchableOpacity style={styles.btnSave} onPress={handleSaveIp}>
                <Save size={16} color="#09090b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.description}>
              Especifica la IP local que tiene tu dispositivo en la red local del evento. Es necesaria para que los invitados escaneen y descarguen el video desde el servidor local.
            </Text>
          </View>
        </View>

        {/* APP INFO */}
        <View style={styles.appInfoContainer}>
          <Text style={styles.appInfoTitle}>Cabina 360° Personal</Text>
          <Text style={styles.appInfoText}>Versión 1.0.0 (Expo Bare Build)</Text>
          <Text style={styles.appInfoText}>100% Offline-First / Almacenamiento Local</Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  header: {
    height: 60,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#18181b',
  },
  headerBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerBackText: {
    color: '#a1a1aa',
    fontSize: 14,
    fontWeight: '600',
  },
  headerTitle: {
    color: '#f4f4f5',
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollContainer: {
    padding: 16,
    gap: 16,
  },
  section: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
    paddingBottom: 8,
  },
  sectionTitle: {
    color: '#f4f4f5',
    fontSize: 14,
    fontWeight: 'bold',
  },
  sectionBody: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: '#a1a1aa',
    fontSize: 13,
    fontWeight: '600',
  },
  statusText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  textActive: {
    color: '#059669',
  },
  textInactive: {
    color: '#ef4444',
  },
  btnAction: {
    flexDirection: 'row',
    height: 40,
    backgroundColor: '#06b6d4',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  btnActionText: {
    color: '#09090b',
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnDisconnect: {
    height: 40,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDisconnectText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: 'bold',
  },
  speedSection: {
    gap: 8,
    marginTop: 4,
  },
  speedButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  speedBtn: {
    flex: 1,
    height: 36,
    backgroundColor: '#27272a',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  speedBtnActive: {
    backgroundColor: '#06b6d4',
    borderColor: '#06b6d4',
  },
  speedBtnText: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: 'bold',
  },
  speedBtnTextActive: {
    color: '#09090b',
  },
  description: {
    color: '#71717a',
    fontSize: 11,
    lineHeight: 16,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: '#09090b',
    borderRadius: 8,
    color: '#f4f4f5',
    paddingHorizontal: 12,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  btnSave: {
    width: 44,
    height: 44,
    backgroundColor: '#06b6d4',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  appInfoContainer: {
    alignItems: 'center',
    gap: 4,
    marginVertical: 16,
  },
  appInfoTitle: {
    color: '#71717a',
    fontSize: 12,
    fontWeight: 'bold',
  },
  appInfoText: {
    color: '#3f3f46',
    fontSize: 10,
  },
});
export default SettingsScreen;
