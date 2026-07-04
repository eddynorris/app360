export type CaptureMode = 'auto' | 'manual' | 'jog';

export interface HardwareState {
  bleConnected: boolean;
  bleDeviceName: string | null;
  bleDeviceAddress: string | null;
  motorSpeed: number; // 0 to 100
  isRotating: boolean;
  
  goproConnected: boolean;
  goproIp: string | null;
  goproBattery: number; // percentage
  goproRecording: boolean;
}

export interface VideoFilter {
  id: string;
  name: string;
  type: 'lut' | 'shader' | 'standard';
  lutPath?: string;
  params?: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    vignette?: number;
  };
}

export interface VideoOverlay {
  id: string;
  name: string;
  uri: string; // local URI or require() asset
  previewUri?: string;
}

export interface VideoBackground {
  id: string;
  name: string;
  type: 'image' | 'video';
  uri: string;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

export interface MediaClip {
  id: string;
  timestamp: number;
  originalVideoPath: string;
  processedVideoPath: string | null;
  thumbnailPath: string | null;
  durationSeconds: number;
  mode: CaptureMode;
  appliedFilterId: string | null;
  appliedOverlayId: string | null;
  appliedBackgroundId: string | null;
  geminiPrompts: string[];
}

export interface Session {
  id: string;
  name: string;
  timestamp: number;
  clips: MediaClip[];
}
