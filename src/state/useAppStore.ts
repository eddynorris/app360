import { create } from 'zustand';
import { 
  CaptureMode, 
  HardwareState, 
  VideoFilter, 
  VideoOverlay, 
  VideoBackground, 
  GeminiConfig, 
  Session, 
  MediaClip 
} from '../types';
import { videoEngine } from '../video-engine';
import { hardwareController } from '../hardware';

interface AppStore {
  // State
  captureMode: CaptureMode;
  hardwareState: HardwareState;
  
  filters: VideoFilter[];
  selectedFilterId: string | null;
  
  overlays: VideoOverlay[];
  selectedOverlayId: string | null;
  
  backgrounds: VideoBackground[];
  selectedBackgroundId: string | null;
  
  sessions: Session[];
  activeSessionId: string | null;
  currentClip: MediaClip | null;
  
  geminiConfig: GeminiConfig;
  
  isRecording: boolean;
  countdown: number;
  recordingProgress: number; // 0 to 100
  isProcessingVideo: boolean;
  videoProcessingMessage: string;
  recordingDuration: number; // Configurable duration in seconds

  // Actions
  setCaptureMode: (mode: CaptureMode) => void;
  updateHardwareState: (state: Partial<HardwareState>) => void;
  connectBLE: (name: string, address: string) => Promise<boolean>;
  disconnectBLE: () => void;
  setMotorSpeed: (speed: number) => void;
  startRotation: () => Promise<void>;
  stopRotation: () => Promise<void>;
  connectGoPro: () => Promise<boolean>;
  disconnectGoPro: () => void;
  
  selectFilter: (id: string | null) => void;
  selectOverlay: (id: string | null) => void;
  selectBackground: (id: string | null) => void;
  
  setGeminiApiKey: (key: string) => void;
  setRecordingDuration: (duration: number) => void;
  
  startCaptureSequence: (recordCallback?: () => Promise<string>) => Promise<void>;
  resetCaptureState: () => void;
  
  addClipToActiveSession: (clip: MediaClip) => void;
  setCurrentClip: (clip: MediaClip | null) => void;
  updateCurrentClip: (clip: MediaClip) => void;
}

const DEFAULT_FILTERS: VideoFilter[] = [
  { id: 'none', name: 'Original', type: 'standard' },
  { id: 'timestep', name: 'Timestep Opción A ⚡', type: 'standard' },
  { id: 'timestep_b', name: 'Timestep Opción B ⏱️', type: 'standard' },
  { id: 'bw', name: 'Cinematic B&W', type: 'standard', params: { brightness: 0, contrast: 1.2, saturation: 0 } },
  { id: 'warm', name: 'Warm Sunset', type: 'standard', params: { brightness: 0.1, contrast: 1.1, saturation: 1.3 } },
  { id: 'cyber', name: 'Cool Cyberpunk', type: 'standard', params: { brightness: -0.1, contrast: 1.3, saturation: 1.4 } },
  { id: 'vignette', name: 'Vignette Retro', type: 'standard', params: { vignette: 0.5, contrast: 1.1 } },
];

const DEFAULT_OVERLAYS: VideoOverlay[] = [
  { id: 'none', name: 'No Overlay', uri: '' },
  { id: 'gold', name: 'Elegant Gold Frame', uri: 'assets/overlays/gold_border.png' },
  { id: 'neon', name: 'Neon Party Frame', uri: 'assets/overlays/neon_border.png' },
  { id: 'minimal', name: 'Minimal Corporate', uri: 'assets/overlays/minimal_border.png' },
];

const DEFAULT_BACKGROUNDS: VideoBackground[] = [
  { id: 'none', name: 'Sin Fondo', type: 'image', uri: '' },
  { id: 'beach', name: '🏖️ Playa Tropical', type: 'image', uri: 'assets/backgrounds/beach.jpg' },
  { id: 'ocean', name: '🌊 Mar Cristalino', type: 'image', uri: 'assets/backgrounds/ocean.jpg' },
  { id: 'disco', name: '🪩 Disco Lights', type: 'video', uri: 'assets/backgrounds/disco.mp4' },
  { id: 'space', name: '🌌 Espacio Exterior', type: 'image', uri: 'assets/backgrounds/space.jpg' },
  { id: 'forest', name: '🌿 Bosque Encantado', type: 'image', uri: 'assets/backgrounds/forest.jpg' },
  { id: 'city', name: '🌃 Ciudad Nocturna', type: 'image', uri: 'assets/backgrounds/city.jpg' },
  { id: 'confetti', name: '🎊 Lluvia de Confeti', type: 'video', uri: 'assets/backgrounds/confetti.mp4' },
  { id: 'fire', name: '🔥 Llamas Épicas', type: 'video', uri: 'assets/backgrounds/fire.mp4' },
];

export const useAppStore = create<AppStore>((set, get) => ({
  // Initial State
  captureMode: 'auto',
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
  },
  filters: DEFAULT_FILTERS,
  selectedFilterId: 'none',
  
  overlays: DEFAULT_OVERLAYS,
  selectedOverlayId: 'none',
  
  backgrounds: DEFAULT_BACKGROUNDS,
  selectedBackgroundId: 'none',
  
  sessions: [
    {
      id: 'default-session',
      name: 'Cabina 360 - Evento Principal',
      timestamp: Date.now(),
      clips: []
    }
  ],
  activeSessionId: 'default-session',
  currentClip: null,
  
  geminiConfig: {
    apiKey: process.env.EXPO_PUBLIC_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || '',
    model: 'gemini-omni-flash-preview',
  },
  
  isRecording: false,
  countdown: 0,
  recordingProgress: 0,
  isProcessingVideo: false,
  videoProcessingMessage: '',
  recordingDuration: 10,

  // Actions
  setCaptureMode: (mode) => set({ captureMode: mode }),
  
  updateHardwareState: (state) => set((prev) => ({
    hardwareState: { ...prev.hardwareState, ...state }
  })),

  connectBLE: async (name, address) => {
    set({ videoProcessingMessage: 'Conectando a plataforma giratoria...' });
    const success = await hardwareController.connectBLE(address);
    if (success) {
      set((prev) => ({
        hardwareState: {
          ...prev.hardwareState,
          bleConnected: true,
          bleDeviceName: name,
          bleDeviceAddress: address
        }
      }));
    }
    return success;
  },

  disconnectBLE: () => {
    hardwareController.disconnectBLE();
    set((prev) => ({
      hardwareState: {
        ...prev.hardwareState,
        bleConnected: false,
        bleDeviceName: null,
        bleDeviceAddress: null,
        isRotating: false
      }
    }));
  },

  setMotorSpeed: (speed) => {
    hardwareController.setMotorSpeed(speed);
    set((prev) => ({
      hardwareState: { ...prev.hardwareState, motorSpeed: speed }
    }));
  },

  startRotation: async () => {
    await hardwareController.sendRotationCommand(true, get().hardwareState.motorSpeed);
    set((prev) => ({
      hardwareState: { ...prev.hardwareState, isRotating: true }
    }));
  },

  stopRotation: async () => {
    await hardwareController.sendRotationCommand(false, 0);
    set((prev) => ({
      hardwareState: { ...prev.hardwareState, isRotating: false }
    }));
  },

  connectGoPro: async () => {
    const success = await hardwareController.connectGoPro();
    if (success) {
      set((prev) => ({
        hardwareState: {
          ...prev.hardwareState,
          goproConnected: true,
          goproIp: '10.5.5.9',
          goproBattery: 92
        }
      }));
    }
    return success;
  },

  disconnectGoPro: () => {
    hardwareController.disconnectGoPro();
    set((prev) => ({
      hardwareState: {
        ...prev.hardwareState,
        goproConnected: false,
        goproIp: null,
        goproBattery: 0,
        goproRecording: false
      }
    }));
  },

  selectFilter: (id) => set({ selectedFilterId: id }),
  selectOverlay: (id) => set({ selectedOverlayId: id }),
  selectBackground: (id) => set({ selectedBackgroundId: id }),
  
  setGeminiApiKey: (key) => set((prev) => ({
    geminiConfig: { ...prev.geminiConfig, apiKey: key }
  })),

  setRecordingDuration: (duration) => set({ recordingDuration: duration }),

  startCaptureSequence: async (recordCallback) => {
    const { captureMode, startRotation, stopRotation, activeSessionId, selectedFilterId, selectedOverlayId, selectedBackgroundId } = get();
    
    // 1. Countdown Phase (if auto)
    if (captureMode === 'auto') {
      for (let i = 3; i > 0; i--) {
        set({ countdown: i });
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      set({ countdown: 0 });
    }

    // 2. Start Hardware Rotation
    await startRotation();

    // 3. Start Recording
    set({ isRecording: true, recordingProgress: 0 });
    
    // Trigger real camera recording if callback is provided
    let recordingPromise: Promise<string> | null = null;
    if (recordCallback) {
      recordingPromise = recordCallback();
    }

    const recordDurationMs = get().recordingDuration * 1000;
    const intervalMs = 100;
    const steps = recordDurationMs / intervalMs;
    
    for (let step = 0; step <= steps; step++) {
      if (!get().isRecording) break; // Allow manual abort
      set({ recordingProgress: Math.min(100, Math.round((step / steps) * 100)) });
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    // 4. Stop Recording & Rotation
    set({ isRecording: false });
    await stopRotation();

    let rawVideoPath = 'file:///dummy/path/raw_capture.mp4';
    if (recordingPromise) {
      try {
        rawVideoPath = await recordingPromise;
        console.log('[useAppStore] Real video recorded to:', rawVideoPath);
      } catch (err) {
        console.error('[useAppStore] Real recording failed, falling back to mock path:', err);
      }
    }

    // 5. Video Processing Phase
    set({ isProcessingVideo: true, videoProcessingMessage: 'Procesando video local con FFmpeg...' });
    
    try {
      // Process clip via FFmpeg wrapper
      const processedVideoPath = await videoEngine.processVideo({
        inputPath: rawVideoPath,
        filterId: selectedFilterId,
        overlayId: selectedOverlayId,
        backgroundId: selectedBackgroundId,
        slowMo: true,
        mode: captureMode,
        duration: get().recordingDuration
      });

      const newClip: MediaClip = {
        id: `clip-${Date.now()}`,
        timestamp: Date.now(),
        originalVideoPath: rawVideoPath,
        processedVideoPath: processedVideoPath,
        thumbnailPath: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500', // Mock preview thumbnail
        durationSeconds: 12, // slow-mo expands 6s to 12s
        mode: captureMode,
        appliedFilterId: selectedFilterId,
        appliedOverlayId: selectedOverlayId,
        appliedBackgroundId: selectedBackgroundId,
        geminiPrompts: []
      };

      if (activeSessionId) {
        get().addClipToActiveSession(newClip);
      }
      set({ currentClip: newClip });
    } catch (err: any) {
      console.error('Video processing failed:', err);
    } finally {
      set({ isProcessingVideo: false, videoProcessingMessage: '' });
    }
  },

  resetCaptureState: () => set({
    isRecording: false,
    countdown: 0,
    recordingProgress: 0,
    isProcessingVideo: false,
    videoProcessingMessage: ''
  }),

  addClipToActiveSession: (clip) => set((prev) => {
    const updatedSessions = prev.sessions.map((session) => {
      if (session.id === prev.activeSessionId) {
        return {
          ...session,
          clips: [clip, ...session.clips] // Newest first
        };
      }
      return session;
    });
    return { sessions: updatedSessions };
  }),

  setCurrentClip: (clip) => set({ currentClip: clip }),

  updateCurrentClip: (updatedClip) => set((prev) => {
    const updatedSessions = prev.sessions.map((session) => {
      if (session.id === prev.activeSessionId) {
        return {
          ...session,
          clips: session.clips.map(c => c.id === updatedClip.id ? updatedClip : c)
        };
      }
      return session;
    });
    return {
      currentClip: updatedClip,
      sessions: updatedSessions
    };
  })
}));
export default useAppStore;
