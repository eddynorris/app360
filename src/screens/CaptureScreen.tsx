import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator, 
  Dimensions, 
  Animated,
  Platform,
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions, CameraType } from 'expo-camera';
import { 
  Camera, 
  Menu, 
  RotateCw, 
  Sparkles, 
  Layers, 
  Image as ImageIcon,
  Calendar,
  Grid,
  Settings as SettingsIcon,
  Aperture,
  Battery,
  Zap,
  Film,
  X,
} from 'lucide-react-native';
import { useAppStore } from '../state/useAppStore';

const { width } = Dimensions.get('window');

interface CaptureScreenProps {
  onNavigateToSettings: () => void;
  onNavigateToPreview: () => void;
}

export const CaptureScreen: React.FC<CaptureScreenProps> = ({ 
  onNavigateToSettings, 
  onNavigateToPreview 
}) => {
  const store = useAppStore();
  const [activeSheet, setActiveSheet] = useState<'filters' | 'overlays' | 'backgrounds' | null>(null);
  
  // Camera & Mic Permissions
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [cameraFacing, setCameraFacing] = useState<CameraType>('back');
  const [exposure, setExposure] = useState<number>(0); // Mock exposure slider state

  const cameraRef = useRef<any>(null);

  // Pulsating animation for capture button
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!store.isRecording && !store.isProcessingVideo) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.06, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [store.isRecording, store.isProcessingVideo]);

  // Track whether we have actually started recording to avoid stopping on mount
  const wasRecording = useRef(false);

  // Stop recording natively when store.isRecording transitions from true → false
  useEffect(() => {
    if (store.isRecording) {
      wasRecording.current = true;
    } else if (wasRecording.current && cameraRef.current) {
      console.log('[CaptureScreen] Stopping native video recording...');
      cameraRef.current.stopRecording();
      wasRecording.current = false;
    }
  }, [store.isRecording]);

  const startRealRecording = async (): Promise<string> => {
    if (!cameraRef.current) {
      throw new Error('Camera ref is not ready');
    }
    console.log('[CaptureScreen] Starting native video recording...');
    const result = await cameraRef.current.recordAsync({
      maxDuration: store.recordingDuration,
      quality: '720p',
    });
    return result.uri;
  };

  const [isStarting, setIsStarting] = useState(false);

  const handleCapturePress = async () => {
    if (isStarting || store.isProcessingVideo) return;
    if (store.isRecording) {
      store.resetCaptureState();
      return;
    }

    setIsStarting(true);
    // Hide active settings sheet during recording
    setActiveSheet(null);
    try {
      await store.startCaptureSequence(startRealRecording);
      // Retrieve fresh state from store to ensure we got a clip
      const currentClip = useAppStore.getState().currentClip;
      if (currentClip) {
        onNavigateToPreview();
      }
    } catch (err) {
      console.error('[CaptureScreen] Capture sequence error:', err);
    } finally {
      setIsStarting(false);
    }
  };

  const flipCamera = () => {
    setCameraFacing(prev => prev === 'back' ? 'front' : 'back');
  };

  const getFilterColorTint = () => {
    switch (store.selectedFilterId) {
      case 'bw': return 'rgba(0, 0, 0, 0.4)';
      case 'warm': return 'rgba(255, 140, 0, 0.15)';
      case 'cyber': return 'rgba(139, 92, 246, 0.15)';
      case 'vignette': return 'rgba(0, 100, 80, 0.08)';
      default: return 'transparent';
    }
  };

  const getBackgroundEmoji = (id: string) => {
    const map: Record<string, string> = {
      none: '🚫', beach: '🏖️', ocean: '🌊', disco: '🪩',
      space: '🌌', forest: '🌿', city: '🌃', confetti: '🎊', fire: '🔥',
    };
    return map[id] || '🎬';
  };

  const handleSheetToggle = (sheet: 'filters' | 'overlays' | 'backgrounds') => {
    setActiveSheet(prev => prev === sheet ? null : sheet);
  };

  return (
    <View style={styles.container}>
      {/* HEADER: Inspired by EventPro Capture UI */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuButton}>
          <Menu size={22} color="#fff" />
        </TouchableOpacity>
        
        <View style={styles.titleContainer}>
          <Text style={styles.headerTitleLine1}>EventPro</Text>
          <Text style={styles.headerTitleLine2}>Capture</Text>
        </View>
        
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.cameraStatusBadge}
            onPress={onNavigateToSettings}
          >
            <Camera size={14} color="#06b6d4" />
            <Text style={styles.cameraStatusText}>
              {store.hardwareState.goproConnected ? 'GOPRO MAX' : 'CAM LOCAL'}
            </Text>
          </TouchableOpacity>
          
          <View style={styles.batteryContainer}>
            <Battery size={14} color="#fff" />
            <View style={styles.batteryChargingIcon}>
              <Zap size={8} color="#fff" fill="#fff" />
            </View>
            <Text style={styles.batteryText}>
              {store.hardwareState.goproConnected ? `${store.hardwareState.goproBattery}%` : '85%'}
            </Text>
          </View>
        </View>
      </View>

      {/* VIEWPORT CONTAINER */}
      <View style={styles.viewportContainer}>
        <View style={styles.cameraViewport}>
          {!permission || !micPermission ? (
            <View style={styles.cameraPermissionBox}>
              <ActivityIndicator color="#06b6d4" />
            </View>
          ) : !permission.granted || !micPermission.granted ? (
            <View style={styles.cameraPermissionBox}>
              <Camera size={48} color="#06b6d4" />
              <Text style={styles.permissionTitle}>Permisos Requeridos</Text>
              <Text style={styles.permissionText}>Se necesitan permisos de Cámara y Micrófono para capturar y grabar videos 360°.</Text>
              <TouchableOpacity style={styles.permissionBtn} onPress={async () => {
                await requestPermission();
                await requestMicPermission();
              }}>
                <Text style={styles.permissionBtnText}>Conceder permisos</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <CameraView 
                ref={cameraRef}
                style={StyleSheet.absoluteFill} 
                facing={cameraFacing}
                mode="video"
              />

              <View style={styles.cameraFeed} pointerEvents="box-none">
                {/* Precision Dotted Grid Frame */}
                <View style={styles.precisionFrame} pointerEvents="none" />

                {/* Filter overlay */}
                <View style={[styles.filterTint, { backgroundColor: getFilterColorTint() }]} pointerEvents="none" />

                {/* Vignette */}
                {store.selectedFilterId === 'vignette' && (
                  <View style={styles.vignetteOverlay} pointerEvents="none" />
                )}

                {/* Frame overlay */}
                {store.selectedOverlayId && store.selectedOverlayId !== 'none' && (
                  <View style={styles.borderOverlay} pointerEvents="none">
                    <View style={[styles.frameBorder, store.selectedOverlayId === 'gold' ? styles.frameGold : store.selectedOverlayId === 'neon' ? styles.frameNeon : styles.frameMinimal]} />
                    <Text style={[styles.frameText, store.selectedOverlayId === 'gold' ? styles.textGold : store.selectedOverlayId === 'neon' ? styles.textNeon : styles.textMinimal]}>
                      ★ CABINA 360 ★
                    </Text>
                  </View>
                )}

                {/* Background selection indicator */}
                {store.selectedBackgroundId && store.selectedBackgroundId !== 'none' && (
                  <View style={styles.bgIndicator} pointerEvents="none">
                    <Text style={styles.bgIndicatorText}>
                      {getBackgroundEmoji(store.selectedBackgroundId)} Fondo activo
                    </Text>
                  </View>
                )}

                {/* Countdown */}
                {store.countdown > 0 && (
                  <View style={styles.countdownContainer}>
                    <Text style={styles.countdownText}>{store.countdown}</Text>
                  </View>
                )}

                {/* Processing overlay */}
                {store.isProcessingVideo && (
                  <View style={styles.processingContainer}>
                    <ActivityIndicator size="large" color="#06b6d4" />
                    <Text style={styles.processingText}>{store.videoProcessingMessage}</Text>
                  </View>
                )}

                {/* Recording indicator */}
                {store.isRecording && (
                  <View style={styles.recordingOverlay}>
                    <View style={styles.recordingHeader}>
                      <View style={styles.redDot} />
                      <Text style={styles.recordingText}>GRABANDO {store.recordingProgress}%</Text>
                    </View>
                    <View style={styles.progressBarContainer}>
                      <View style={[styles.progressBar, { width: `${store.recordingProgress}%` }]} />
                    </View>
                  </View>
                )}

                {/* --- FLOATING SHEETS (Glassmorphic Option Selectors inside viewport) --- */}
                {activeSheet && (
                  <View style={styles.floatingSheetContainer}>
                    <View style={styles.floatingSheetHeader}>
                      <Text style={styles.floatingSheetTitle}>
                        {activeSheet === 'filters' ? 'Seleccionar Filtro' : activeSheet === 'overlays' ? 'Seleccionar Marco' : 'Seleccionar Fondo'}
                      </Text>
                      <TouchableOpacity onPress={() => setActiveSheet(null)} style={styles.closeSheetBtn}>
                        <X size={16} color="#fff" />
                      </TouchableOpacity>
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carouselScroll}>
                      {activeSheet === 'filters' && store.filters.map((filter) => (
                        <TouchableOpacity 
                          key={filter.id}
                          style={[styles.carouselCard, store.selectedFilterId === filter.id && styles.carouselCardActive]}
                          onPress={() => store.selectFilter(filter.id)}
                        >
                          <View style={[styles.filterThumb, { backgroundColor: filter.id === 'bw' ? '#555' : filter.id === 'warm' ? '#b45309' : filter.id === 'cyber' ? '#6d28d9' : '#18181b' }]} />
                          <Text style={styles.carouselCardText}>{filter.name}</Text>
                        </TouchableOpacity>
                      ))}

                      {activeSheet === 'overlays' && store.overlays.map((overlay) => (
                        <TouchableOpacity 
                          key={overlay.id}
                          style={[styles.carouselCard, store.selectedOverlayId === overlay.id && styles.carouselCardActive]}
                          onPress={() => store.selectOverlay(overlay.id)}
                        >
                          <View style={[styles.overlayThumb, overlay.id === 'gold' ? styles.frameGold : overlay.id === 'neon' ? styles.frameNeon : overlay.id === 'minimal' ? styles.frameMinimal : null]} />
                          <Text style={styles.carouselCardText}>{overlay.name}</Text>
                        </TouchableOpacity>
                      ))}

                      {activeSheet === 'backgrounds' && store.backgrounds.map((bg) => (
                        <TouchableOpacity 
                          key={bg.id}
                          style={[styles.carouselCard, store.selectedBackgroundId === bg.id && styles.carouselCardActive]}
                          onPress={() => store.selectBackground(bg.id)}
                        >
                          <View style={styles.bgThumb}>
                            <Text style={styles.bgThumbEmoji}>{getBackgroundEmoji(bg.id)}</Text>
                          </View>
                          <Text style={styles.carouselCardText} numberOfLines={2}>{bg.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* --- OVERLAY CONTROL DECK: Grid of Circles --- */}
                {!store.isRecording && !store.isProcessingVideo && !activeSheet && (
                  <View style={styles.overlaySettingsDeck}>
                    <TouchableOpacity 
                      style={styles.circleControlBtn} 
                      onPress={() => handleSheetToggle('overlays')}
                    >
                      <View style={styles.circleIconWrapper}>
                        <Layers size={18} color="#fff" />
                      </View>
                      <Text style={styles.circleControlLabel}>MARCOS</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={styles.circleControlBtn} 
                      onPress={() => handleSheetToggle('filters')}
                    >
                      <View style={styles.circleIconWrapper}>
                        <Film size={18} color="#fff" />
                      </View>
                      <Text style={styles.circleControlLabel}>FILTROS</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={styles.circleControlBtn} 
                      onPress={() => handleSheetToggle('backgrounds')}
                    >
                      <View style={styles.circleIconWrapper}>
                        <ImageIcon size={18} color="#fff" />
                      </View>
                      <Text style={styles.circleControlLabel}>FONDOS</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* --- MODE SELECTOR PILL --- */}
                {!store.isRecording && !store.isProcessingVideo && (
                  <View style={styles.modeSelectorPillContainer}>
                    <View style={styles.modeSelectorPill}>
                      <TouchableOpacity style={styles.modePillBtn}>
                        <Text style={styles.modePillBtnText}>PHOTO</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.modePillBtn, styles.modePillBtnActive]}>
                        <Text style={[styles.modePillBtnText, styles.modePillBtnTextActive]}>360 VIDEO</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.modePillBtn}>
                        <Text style={styles.modePillBtnText}>BOOMERANG</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* --- ACTION ROW: Capture actions inside viewport --- */}
                <View style={styles.captureActionDeck}>
                  {/* Gallery last clip preview */}
                  <TouchableOpacity 
                    style={styles.galleryPreviewBtn}
                    onPress={() => {
                      if (store.currentClip) onNavigateToPreview();
                    }}
                  >
                    {store.currentClip ? (
                      <View style={styles.galleryPreviewThumb}>
                        <Text style={{ fontSize: 12 }}>🎬</Text>
                      </View>
                    ) : (
                      <View style={styles.galleryPreviewThumbEmpty} />
                    )}
                  </TouchableOpacity>

                  {/* Giant orange-red capture button */}
                  <Animated.View style={{ transform: [{ scale: store.isRecording ? 0.92 : pulseAnim }] }}>
                    <TouchableOpacity 
                      style={[styles.mainTriggerOuterCircle, store.isRecording && styles.mainTriggerOuterCircleActive]}
                      onPress={handleCapturePress}
                      disabled={store.isProcessingVideo || isStarting}
                      activeOpacity={0.9}
                    >
                      <View style={styles.mainTriggerInnerCircle} />
                    </TouchableOpacity>
                  </Animated.View>

                  {/* Flip camera button */}
                  <TouchableOpacity style={styles.circleFlipBtn} onPress={flipCamera}>
                    <RotateCw size={18} color="#fff" />
                  </TouchableOpacity>
                </View>

                {/* --- EXPOSURE SLIDER --- */}
                {!store.isRecording && !store.isProcessingVideo && (
                  <View style={styles.exposureSliderContainer}>
                    <Text style={styles.exposureLabel}>-1</Text>
                    <View style={styles.exposureTrack}>
                      <View style={styles.exposureThumb} />
                    </View>
                    <Text style={styles.exposureLabel}>+1</Text>
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      </View>

      {/* BOTTOM TAB NAVIGATION BAR */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabBarItem}>
          <Calendar size={18} color="#71717a" />
          <Text style={styles.tabBarItemText}>Events</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.tabBarItem, styles.tabBarItemActive]}>
          <Aperture size={20} color="#ff7e67" />
          <Text style={[styles.tabBarItemText, styles.tabBarItemTextActive]}>Capture</Text>
          <View style={styles.activeTabDot} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.tabBarItem}
          onPress={() => {
            if (store.currentClip) onNavigateToPreview();
          }}
        >
          <Grid size={18} color="#71717a" />
          <Text style={styles.tabBarItemText}>Gallery</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabBarItem} onPress={onNavigateToSettings}>
          <SettingsIcon size={18} color="#71717a" />
          <Text style={styles.tabBarItemText}>Settings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  header: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#18181b',
  },
  menuButton: {
    padding: 6,
  },
  titleContainer: {
    alignItems: 'center',
  },
  headerTitleLine1: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ff7e67', // Peach color
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  headerTitleLine2: {
    fontSize: 16,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginTop: -2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cameraStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(6, 182, 212, 0.05)',
  },
  cameraStatusText: {
    fontSize: 9,
    color: '#06b6d4',
    fontWeight: '800',
  },
  batteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    position: 'relative',
  },
  batteryChargingIcon: {
    position: 'absolute',
    left: 4,
    top: 4,
  },
  batteryText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: 'bold',
  },
  viewportContainer: {
    flex: 1,
    padding: 0,
  },
  cameraViewport: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000',
  },
  cameraPermissionBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    padding: 32,
  },
  permissionTitle: {
    color: '#f4f4f5',
    fontSize: 18,
    fontWeight: '700',
  },
  permissionText: {
    color: '#71717a',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  permissionBtn: {
    backgroundColor: '#ff7e67',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  permissionBtnText: {
    color: '#09090b',
    fontWeight: '700',
    fontSize: 14,
  },
  cameraFeed: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  precisionFrame: {
    position: 'absolute',
    top: 30,
    bottom: 30,
    left: 30,
    right: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  filterTint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  vignetteOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 40,
    borderColor: 'rgba(0, 0, 0, 0.75)',
  },
  borderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    padding: 20,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  frameBorder: {
    position: 'absolute',
    top: 15,
    bottom: 15,
    left: 15,
    right: 15,
    borderWidth: 3,
    borderRadius: 12,
  },
  frameGold: {
    borderColor: '#eab308',
  },
  frameNeon: {
    borderColor: '#d946ef',
  },
  frameMinimal: {
    borderColor: '#e4e4e7',
  },
  frameText: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 'auto',
    marginBottom: 20,
    letterSpacing: 2,
  },
  textGold: {
    color: '#eab308',
  },
  textNeon: {
    color: '#d946ef',
  },
  textMinimal: {
    color: '#e4e4e7',
  },
  bgIndicator: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(9, 9, 11, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  bgIndicatorText: {
    color: '#e4e4e7',
    fontSize: 11,
    fontWeight: '600',
  },
  countdownContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 9, 11, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  countdownText: {
    fontSize: 96,
    fontWeight: '900',
    color: '#ff7e67',
  },
  processingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 9, 11, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    zIndex: 20,
  },
  processingText: {
    color: '#e4e4e7',
    fontSize: 14,
    fontWeight: '600',
  },
  recordingOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(9, 9, 11, 0.75)',
    padding: 10,
    borderRadius: 10,
    zIndex: 10,
  },
  recordingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: '#ef4444',
  },
  recordingText: {
    color: '#ef4444',
    fontWeight: 'bold',
    fontSize: 12,
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: '#27272a',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#ef4444',
    borderRadius: 99,
  },
  overlaySettingsDeck: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    alignItems: 'center',
    marginTop: 'auto',
    marginBottom: 16,
  },
  circleControlBtn: {
    alignItems: 'center',
    gap: 4,
  },
  circleIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(24, 24, 27, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleControlLabel: {
    color: '#ff7e67',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  modeSelectorPillContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  modeSelectorPill: {
    flexDirection: 'row',
    backgroundColor: 'rgba(24, 24, 27, 0.7)',
    borderRadius: 99,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 4,
  },
  modePillBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 99,
  },
  modePillBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 126, 103, 0.4)',
  },
  modePillBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#a1a1aa',
    letterSpacing: 1,
  },
  modePillBtnTextActive: {
    color: '#fff',
  },
  captureActionDeck: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 32,
    marginBottom: 16,
  },
  galleryPreviewBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(24, 24, 27, 0.6)',
  },
  galleryPreviewThumb: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryPreviewThumbEmpty: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  mainTriggerOuterCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  mainTriggerOuterCircleActive: {
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  mainTriggerInnerCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#ff3b30', // Vibrant camera trigger orange-red
  },
  circleFlipBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(24, 24, 27, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exposureSliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
    marginTop: 8,
  },
  exposureLabel: {
    color: '#a1a1aa',
    fontSize: 10,
    fontWeight: 'bold',
  },
  exposureTrack: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    position: 'relative',
    justifyContent: 'center',
  },
  exposureThumb: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff7e67',
    left: '50%',
    marginLeft: -4,
  },
  bottomTabBar: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#09090b',
    borderTopWidth: 1,
    borderTopColor: '#18181b',
  },
  tabBarItem: {
    alignItems: 'center',
    gap: 4,
    position: 'relative',
    paddingVertical: 6,
  },
  tabBarItemActive: {
    justifyContent: 'center',
  },
  tabBarItemText: {
    fontSize: 10,
    color: '#71717a',
    fontWeight: '600',
  },
  tabBarItemTextActive: {
    color: '#fff',
    fontWeight: 'bold',
  },
  activeTabDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#ff7e67',
    position: 'absolute',
    bottom: -2,
  },
  floatingSheetContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(18, 18, 18, 0.95)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    zIndex: 15,
  },
  floatingSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  floatingSheetTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  closeSheetBtn: {
    padding: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 99,
  },
  carouselScroll: {
    gap: 12,
    paddingVertical: 4,
  },
  carouselCard: {
    width: 85,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  carouselCardActive: {
    borderColor: '#ff7e67',
    backgroundColor: 'rgba(255, 126, 103, 0.1)',
  },
  carouselCardText: {
    fontSize: 9,
    color: '#e4e4e7',
    fontWeight: '600',
    textAlign: 'center',
  },
  filterThumb: {
    width: 56,
    height: 40,
    borderRadius: 8,
  },
  overlayThumb: {
    width: 56,
    height: 40,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#18181b',
  },
  bgThumb: {
    width: 56,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bgThumbEmoji: {
    fontSize: 22,
  },
});
export default CaptureScreen;
