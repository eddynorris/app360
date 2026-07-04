import { geminiClient } from './index';

describe('Gemini AI Client', () => {
  test('should return input video path and detect beach background + warm filter', async () => {
    const response = await geminiClient.editVideo('raw.mp4', 'cambia el fondo a una playa al atardecer', '');
    expect(response.success).toBe(true);
    expect(response.videoUrl).toBe('raw.mp4');
    expect(response.detectedBackgroundId).toBe('beach');
    expect(response.detectedFilterId).toBe('warm');
  });

  test('should return input video path and detect space background + cyber filter', async () => {
    const response = await geminiClient.editVideo('raw.mp4', 'pon el fondo del espacio exterior en marte', '');
    expect(response.success).toBe(true);
    expect(response.videoUrl).toBe('raw.mp4');
    expect(response.detectedBackgroundId).toBe('space');
    expect(response.detectedFilterId).toBe('cyber');
  });

  test('should return input video path and detect confetti background', async () => {
    const response = await geminiClient.editVideo('raw.mp4', 'quiero confeti cayendo en cámara lenta', '');
    expect(response.success).toBe(true);
    expect(response.videoUrl).toBe('raw.mp4');
    expect(response.detectedBackgroundId).toBe('confetti');
  });

  test('should return input video path and detect timestep ramp filter', async () => {
    const response = await geminiClient.editVideo('raw.mp4', 'crea una rampa de velocidad timestep', '');
    expect(response.success).toBe(true);
    expect(response.videoUrl).toBe('raw.mp4');
    expect(response.detectedFilterId).toBe('timestep');
  });

  test('should return input video path and no detected effects for generic prompts', async () => {
    const response = await geminiClient.editVideo('raw.mp4', 'has que el video se vea muy cool', '');
    expect(response.success).toBe(true);
    expect(response.videoUrl).toBe('raw.mp4');
    expect(response.detectedBackgroundId).toBeNull();
    expect(response.detectedFilterId).toBeNull();
  });
});
