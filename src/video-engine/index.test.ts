import { videoEngine } from './index';

describe('FFmpeg Video Engine Command Builder', () => {
  // We want to capture console.log calls to verify that the generated FFmpeg command 
  // is built correctly based on our filter and overlay configurations
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'log').mockImplementation();
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  test('should generate a simple command with slow-motion PTS remapping', async () => {
    await videoEngine.processVideo({
      inputPath: 'raw.mp4',
      filterId: 'none',
      overlayId: 'none',
      backgroundId: 'none',
      slowMo: true,
      mode: 'auto'
    });

    const calls = consoleSpy.mock.calls.map(args => args[0]).join('\n');
    expect(calls).toContain('setpts=2.0*PTS');
    expect(calls).not.toContain('eq=');
    expect(calls).not.toContain('overlay=');
  });

  test('should generate B&W eq filter and overlay settings', async () => {
    await videoEngine.processVideo({
      inputPath: 'raw.mp4',
      filterId: 'bw',
      overlayId: 'gold',
      backgroundId: 'none',
      slowMo: false,
      mode: 'manual'
    });

    const calls = consoleSpy.mock.calls.map(args => args[0]).join('\n');
    expect(calls).toContain('eq=saturation=0:contrast=1.2');
    expect(calls).toContain('assets/overlays/gold_border.png');
    expect(calls).not.toContain('setpts=2.0*PTS');
  });

  test('should generate cyberpunk eq and vignette shader filters', async () => {
    await videoEngine.processVideo({
      inputPath: 'raw.mp4',
      filterId: 'cyber',
      overlayId: 'none',
      backgroundId: 'none',
      slowMo: false,
      mode: 'jog'
    });

    const calls = consoleSpy.mock.calls.map(args => args[0]).join('\n');
    expect(calls).toContain('eq=brightness=-0.05:contrast=1.3:saturation=1.4');
  });
});
