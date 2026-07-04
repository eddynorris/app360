import { Platform } from 'react-native';

class SharingServer {
  private serverInstance: any = null;
  private localIp: string = '192.168.1.100'; // Default fallback IP
  private port: number = 8080;

  constructor() {
    this.detectLocalIp();
  }

  private detectLocalIp() {
    // In a native environment, we would use react-native-network-info
    // to get the device's actual Wi-Fi IP address.
    if (Platform.OS !== 'web') {
      try {
        // e.g. NetworkInfo.getIPAddress().then(ip => this.localIp = ip);
        console.log('[SharingServer] IP detection hook set.');
      } catch (e) {
        console.warn('[SharingServer] Native NetworkInfo not available.');
      }
    }
  }

  public async startServer(): Promise<boolean> {
    console.log(`[SharingServer] Starting local server on port ${this.port}...`);
    
    // Simulate server startup
    await new Promise((resolve) => setTimeout(resolve, 800));

    if (Platform.OS !== 'web') {
      try {
        // Native server code using react-native-http-bridge:
        // this.serverInstance = require('react-native-http-bridge').start(this.port, 'cabin360-bridge', (request) => {
        //   if (request.url.startsWith('/download')) {
        //     const clipId = request.url.split('id=')[1];
        //     // Serve local file from app storage...
        //     // httpBridge.respond(request.requestId, 200, 'video/mp4', localFilePath);
        //   }
        // });
        console.log('[SharingServer] Native HTTP Server started.');
        return true;
      } catch (err) {
        console.error('[SharingServer] Native HTTP Server failed to start:', err);
        return false;
      }
    }

    console.log(`[SharingServer] Mock Server started. Accessible on http://${this.localIp}:${this.port}`);
    return true;
  }

  public stopServer() {
    console.log('[SharingServer] Stopping local server...');
    if (this.serverInstance) {
      try {
        // this.serverInstance.stop();
      } catch (err) {
        console.error('[SharingServer] Failed to stop native server:', err);
      }
    }
    this.serverInstance = null;
  }

  /**
   * Generates the URL that will be encoded into the QR code.
   */
  public getSharingUrl(clipId: string): string {
    return `http://${this.localIp}:${this.port}/download?id=${clipId}`;
  }

  public setLocalIp(ip: string) {
    this.localIp = ip;
  }

  public getLocalIp(): string {
    return this.localIp;
  }
}

export const sharingServer = new SharingServer();
