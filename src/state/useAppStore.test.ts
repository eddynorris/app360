import { useAppStore } from './useAppStore';

describe('useAppStore Zustand Store', () => {
  beforeEach(() => {
    // Reset state before each test
    useAppStore.setState({
      captureMode: 'auto',
      selectedFilterId: 'none',
      selectedOverlayId: 'none',
      selectedBackgroundId: 'none',
      isRecording: false,
      countdown: 0,
      recordingProgress: 0,
      currentClip: null,
      hardwareState: {
        bleConnected: false,
        bleDeviceName: null,
        bleDeviceAddress: null,
        motorSpeed: 50,
        isRotating: false,
        goproConnected: false,
        goproIp: null,
        goproBattery: 100,
        goproRecording: false,
      }
    });
  });

  test('should return default initial state', () => {
    const state = useAppStore.getState();
    expect(state.captureMode).toBe('auto');
    expect(state.selectedFilterId).toBe('none');
    expect(state.selectedOverlayId).toBe('none');
    expect(state.selectedBackgroundId).toBe('none');
    expect(state.isRecording).toBe(false);
    expect(state.hardwareState.bleConnected).toBe(false);
    expect(state.hardwareState.motorSpeed).toBe(50);
  });

  test('should update selected filter', () => {
    useAppStore.getState().selectFilter('bw');
    expect(useAppStore.getState().selectedFilterId).toBe('bw');

    useAppStore.getState().selectFilter(null);
    expect(useAppStore.getState().selectedFilterId).toBeNull();
  });

  test('should update selected overlay', () => {
    useAppStore.getState().selectOverlay('gold');
    expect(useAppStore.getState().selectedOverlayId).toBe('gold');
  });

  test('should update selected background', () => {
    useAppStore.getState().selectBackground('space');
    expect(useAppStore.getState().selectedBackgroundId).toBe('space');
  });

  test('should update motor speed', () => {
    useAppStore.getState().setMotorSpeed(75);
    expect(useAppStore.getState().hardwareState.motorSpeed).toBe(75);
  });

  test('should connect and disconnect BLE motor', async () => {
    // connectBLE is async and connects to a mock platform
    const success = await useAppStore.getState().connectBLE('TestDevice', '00:11:22:33:44:55');
    
    expect(success).toBe(true);
    expect(useAppStore.getState().hardwareState.bleConnected).toBe(true);
    expect(useAppStore.getState().hardwareState.bleDeviceName).toBe('TestDevice');
    expect(useAppStore.getState().hardwareState.bleDeviceAddress).toBe('00:11:22:33:44:55');

    useAppStore.getState().disconnectBLE();
    expect(useAppStore.getState().hardwareState.bleConnected).toBe(false);
    expect(useAppStore.getState().hardwareState.bleDeviceName).toBeNull();
  });
});
