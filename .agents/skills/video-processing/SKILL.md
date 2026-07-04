---
name: mobile-video-processing-ffmpeg
description: Guidelines for high-performance offline-first video processing in React Native using FFmpeg Kit, including slow-motion time-remapping, time-lapses, overlays, and LUT filters.
---

# Mobile Video Processing with FFmpeg Kit

This skill defines the technical details for utilizing `ffmpeg-kit-react-native` to edit and compile clips locally on iOS and Android.

## 1. Thread Management
- FFmpeg commands are CPU and I/O intensive. Never run them on the main thread (UI thread) or the standard JS bridge thread.
- Always execute FFmpeg commands asynchronously using `FFmpegKit.executeAsync(command, callback, logCallback)`.
- Show progress bar or indicator to the user during computation.

## 2. Hardcoded / Acelerated Encoders
- Leverage platform-specific hardware acceleration for encoding/decoding to save battery and speed up processing:
  - **iOS:** Use VideoToolbox (`-c:v h264_videotoolbox` or `h265_videotoolbox`).
  - **Android:** Use MediaCodec (`-c:v h264_mediacodec` or `hevc_mediacodec`).
- Provide fallback to software encoders (`-c:v libx264`) if hardware acceleration fails or is unavailable.

## 3. Video Filters (LUTs, Overlays, Slow-motion)
- **Time-Remapping (Slow-motion):** Use the `setpts` filter.
  - To slow down video (e.g. 0.5x speed): `setpts=2.0*PTS`.
  - For variable speeds (e.g., fast at start/end, slow in the middle): Use conditional expressions inside `setpts` (e.g., `setpts='if(lt(N,100),0.5*PTS,if(lt(N,200),2.0*PTS,0.5*PTS))'`).
  - Make sure to match audio speed using the `atempo` filter: `atempo=0.5` (Note: `atempo` only supports values between 0.5 and 2.0. Chain multiple filters if necessary, e.g. `atempo=0.5,atempo=0.5` for 0.25x speed).
- **Overlays (Watermarks/Frames):** Use the `overlay` filter.
  - `ffmpeg -i input.mp4 -i overlay.png -filter_complex "[0:v][1:v]overlay=0:0" -c:a copy output.mp4`
- **LUTs (.cube files):** Use the `lut3d` filter.
  - `ffmpeg -i input.mp4 -i lut.cube -filter_complex "[0:v][1:v]lut3d" output.mp4` (Requires compiling FFmpeg with 3D LUT support, check availability).
