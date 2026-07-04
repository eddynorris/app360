import { Platform } from 'react-native';

export interface ProcessVideoOptions {
  inputPath: string;
  filterId: string | null;
  overlayId: string | null;
  backgroundId: string | null;
  slowMo: boolean;
  mode: 'auto' | 'manual' | 'jog';
  duration?: number;
}

class VideoEngine {
  private ffmpegKit: any = null;
  private isNativeFFmpegAvailable: boolean = false;

  constructor() {
    this.initFFmpeg();
  }

  private initFFmpeg() {
    if (Platform.OS !== 'web') {
      try {
        // In a compiled native build with ffmpeg-kit, uncomment:
        // const { FFmpegKit } = require('ffmpeg-kit-react-native');
        // this.ffmpegKit = FFmpegKit;
        // this.isNativeFFmpegAvailable = true;
        console.log('[VideoEngine] FFmpeg Kit initialization attempted.');
      } catch (e) {
        console.warn('[VideoEngine] Native FFmpeg Kit not available. Will return raw video.');
      }
    } else {
      console.log('[VideoEngine] Web environment detected. FFmpeg not available.');
    }
  }

  /**
   * Builds the FFmpeg filter_complex string for the given options.
   * This is kept ready for when a native dev-build with ffmpeg-kit is compiled.
   */
  private buildFFmpegCommand(options: ProcessVideoOptions): { command: string; outputPath: string } {
    const { inputPath, filterId, overlayId, slowMo } = options;
    const timestamp = Date.now();
    const outputPath = inputPath.replace(/(\.\w+)$/, `_processed_${timestamp}$1`);
    
    let inputs = [`-i "${inputPath}"`];
    let filterChain = '[0:v]';
    let filterParts: string[] = [];

    const D = options.duration || 10;

    // Check if we are applying the Timestep Speed Ramping filters
    if (filterId === 'timestep') {
      const t1 = Number((0.15 * D).toFixed(2));
      const t2 = Number((0.50 * D).toFixed(2));
      const t3 = Number((0.75 * D).toFixed(2));
      const t4 = Number((0.90 * D).toFixed(2));
      const t5 = Number(D.toFixed(2));

      // Option A: Percentage-based Fast-Slow-Fast + Reverse Fast
      filterParts.push(`[0:v]trim=0:${t1},setpts=PTS[v1]`);
      filterParts.push(`[0:v]trim=${t1}:${t2},setpts=3.0*PTS[v2]`);
      filterParts.push(`[0:v]trim=${t2}:${t3},setpts=0.5*PTS[v3]`);
      filterParts.push(`[0:v]trim=${t2}:${t3},reverse,setpts=0.5*PTS[vr]`);
      filterParts.push(`[0:v]trim=${t3}:${t4},setpts=3.0*PTS[v4]`);
      filterParts.push(`[0:v]trim=${t4}:${t5},setpts=PTS[v5]`);
      filterParts.push(`[v1][v2][v3][vr][v4][v5]concat=n=6:v=1:a=0[ramped]`);
      filterChain = '[ramped]';
    } else if (filterId === 'timestep_b') {
      const t1 = Number((0.50 * D).toFixed(2));
      const t2 = Number((0.75 * D).toFixed(2));
      const t3 = Number(D.toFixed(2));

      // Option B: Forward normal/slow -> Fast Reverse -> Normal -> Slow
      filterParts.push(`[0:v]trim=0:${t1},setpts=PTS[v1]`);
      filterParts.push(`[0:v]trim=${t1}:${t3},setpts=3.0*PTS[v2]`);
      filterParts.push(`[0:v]trim=${t1}:${t3},reverse,setpts=0.5*PTS[vr]`);
      filterParts.push(`[0:v]trim=${t1}:${t2},setpts=PTS[v3]`);
      filterParts.push(`[0:v]trim=${t2}:${t3},setpts=3.0*PTS[v4]`);
      filterParts.push(`[v1][v2][vr][v3][v4]concat=n=5:v=1:a=0[ramped]`);
      filterChain = '[ramped]';
    } else {
      // Slow-motion: setpts=2.0*PTS (runs at half speed)
      if (slowMo) {
        filterParts.push(`${filterChain}setpts=2.0*PTS[slowed]`);
        filterChain = '[slowed]';
      }

      // Filter adjustments (brightness, saturation, contrast)
      if (filterId && filterId !== 'none') {
        let eqFilter = '';
        switch (filterId) {
          case 'bw':
            eqFilter = 'eq=saturation=0:contrast=1.2';
            break;
          case 'warm':
            eqFilter = 'eq=brightness=0.1:contrast=1.1:saturation=1.3';
            break;
          case 'cyber':
            eqFilter = 'eq=brightness=-0.05:contrast=1.3:saturation=1.4';
            break;
          case 'vignette':
            eqFilter = 'vignette=PI/4';
            break;
        }

        if (eqFilter) {
          filterParts.push(`${filterChain}${eqFilter}[filtered]`);
          filterChain = '[filtered]';
        }
      }
    }

    // Overlay (logo/frame)
    if (overlayId && overlayId !== 'none') {
      const overlayPath = `assets/overlays/${overlayId}_border.png`;
      inputs.push(`-i "${overlayPath}"`);
      const overlayIndex = inputs.length - 1;
      filterParts.push(`${filterChain}[${overlayIndex}:v]overlay=0:0[overlayed]`);
      filterChain = '[overlayed]';
    }

    // Build filter_complex string
    const filterComplex = filterParts.length > 0 ? filterParts.join(';') : '';

    // Hardware acceleration encoders
    const encoder = Platform.select({
      ios: '-c:v h264_videotoolbox',
      android: '-c:v h264_mediacodec',
      default: '-c:v libx264 -preset superfast',
    });

    const audioFilter = slowMo ? '-af "atempo=0.5"' : '';
    const filterArg = filterComplex
      ? `-filter_complex "${filterComplex}" -map "${filterChain}"`
      : '';

    const command = `${inputs.join(' ')} ${filterArg} ${encoder} ${audioFilter} "${outputPath}"`.trim();
    return { command, outputPath };
  }

  /**
   * Processes a video with the given options.
   * 
   * - If native FFmpeg Kit is compiled in: runs the real FFmpeg pipeline and returns the output path.
   * - If FFmpeg Kit is NOT available (Expo Go / dev): returns the raw inputPath so the user
   *   always sees their real recorded video. No mock URLs.
   */
  public async processVideo(options: ProcessVideoOptions): Promise<string> {
    const { inputPath } = options;
    console.log('[VideoEngine] Processing video with settings:', JSON.stringify(options));

    // Build the command (for logging / future native use)
    const { command, outputPath } = this.buildFFmpegCommand(options);
    console.log(`[VideoEngine] Generated FFmpeg Command:\n${command}`);

    // If native FFmpeg Kit is available, execute the real pipeline
    if (this.isNativeFFmpegAvailable && this.ffmpegKit) {
      try {
        console.log('[VideoEngine] Executing native FFmpeg pipeline...');
        const session = await this.ffmpegKit.execute(command);
        const returnCode = await session.getReturnCode();
        if (returnCode.isValueSuccess()) {
          console.log('[VideoEngine] Native FFmpeg processing succeeded.');
          return outputPath;
        } else {
          console.error('[VideoEngine] Native FFmpeg returned non-success code:', returnCode);
          // Fall through to return raw input
        }
      } catch (err) {
        console.error('[VideoEngine] Native FFmpeg execution failed:', err);
        // Fall through to return raw input
      }
    }

    // No native FFmpeg available — return the real recorded video as-is.
    // The pre-configured overlays (frames, filter tints) are rendered as
    // React Native View overlays on top of the camera during recording,
    // giving the user a WYSIWYG experience without post-processing.
    console.log('[VideoEngine] FFmpeg not available. Returning raw recorded video.');
    return inputPath;
  }
}

export const videoEngine = new VideoEngine();
