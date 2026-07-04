import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  Share, 
  Platform,
  Linking,
} from 'react-native';
import { 
  ArrowLeft, 
  Share2, 
  Sparkles, 
  QrCode, 
  MessageCircle,
  Film,
  Layers,
  Image as ImageIcon,
} from 'lucide-react-native';
import { useAppStore } from '../state/useAppStore';
import { sharingServer } from '../sharing';
import { useVideoPlayer, VideoView } from 'expo-video';

// Native video player using SDK 54 expo-video APIs
const NativeVideoPlayer: React.FC<{ videoUrl: string; filterId: string | null }> = ({ videoUrl, filterId }) => {
  const player = useVideoPlayer({ uri: videoUrl }, (p) => {
    p.loop = true;
    p.play();
  });

  const hasReversed = React.useRef(false);

  React.useEffect(() => {
    if (filterId !== 'timestep' && filterId !== 'timestep_b') {
      player.playbackRate = 1.0;
      return;
    }

    const interval = setInterval(() => {
      try {
        const time = player.currentTime;
        const D = player.duration || 10;

        // Reset the reverse flag on loop
        if (time < 0.2) {
          hasReversed.current = false;
        }

        if (filterId === 'timestep') {
          const t1 = 0.15 * D;
          const t2 = 0.50 * D;
          const t3 = 0.75 * D;
          const t4 = 0.90 * D;

          // Option A: Normal -> Lento -> Rapido -> Reversa Rapido -> Lento -> Normal
          if (time < t1) {
            player.playbackRate = 1.0;
          } else if (time >= t1 && time < t2) {
            player.playbackRate = 0.3;
          } else if (time >= t2 && time < t3) {
            player.playbackRate = 2.0;
          } else if (time >= t3 && time < t3 + 0.15 && !hasReversed.current) {
            player.currentTime = t2;
            hasReversed.current = true;
            player.playbackRate = 2.0;
          } else if (time >= t3 && time < t4) {
            player.playbackRate = 0.3;
          } else if (time >= t4) {
            player.playbackRate = 1.0;
          }
        } else if (filterId === 'timestep_b') {
          const t1 = 0.50 * D;
          const t2 = 0.75 * D;

          // Option B: Normal -> Lento -> Reversa Rapido -> Normal -> Lento
          if (time < t1) {
            player.playbackRate = 1.0;
          } else if (time >= t1 && time < D && !hasReversed.current) {
            player.playbackRate = 0.3;
          } else if (time >= D - 0.15 && !hasReversed.current) {
            player.currentTime = t1;
            hasReversed.current = true;
            player.playbackRate = 2.0;
          } else if (time >= t1 && time < t2 && hasReversed.current) {
            player.playbackRate = 1.0;
          } else if (time >= t2 && time < D && hasReversed.current) {
            player.playbackRate = 0.3;
          }
        }
      } catch (err) {
        // Safe check
      }
    }, 100);

    return () => clearInterval(interval);
  }, [filterId, player]);

  return (
    <VideoView 
      style={styles.nativeVideoPlayer} 
      player={player} 
      allowsFullscreen={false}
      nativeControls={true}
    />
  );
};

interface PreviewScreenProps {
  onNavigateToCapture: () => void;
  onNavigateToAIEdit: () => void;
}

export const PreviewScreen: React.FC<PreviewScreenProps> = ({ 
  onNavigateToCapture, 
  onNavigateToAIEdit 
}) => {
  const store = useAppStore();
  const clip = store.currentClip;
  
  const [showQr, setShowQr] = useState(false);
  const [serverActive, setServerActive] = useState(false);
  const [sharingUrl, setSharingUrl] = useState('');

  const handleBack = () => {
    store.setCurrentClip(null);
    onNavigateToCapture();
  };

  const getFilterColorTint = () => {
    if (!clip) return 'transparent';
    switch (clip.appliedFilterId) {
      case 'bw': return 'rgba(0, 0, 0, 0.4)';
      case 'warm': return 'rgba(255, 140, 0, 0.15)';
      case 'cyber': return 'rgba(139, 92, 246, 0.15)';
      case 'vignette': return 'rgba(0, 100, 80, 0.08)';
      default: return 'transparent';
    }
  };

  useEffect(() => {
    if (clip) {
      // Start sharing server
      sharingServer.startServer().then((success) => {
        setServerActive(success);
        setSharingUrl(sharingServer.getSharingUrl(clip.id));
      });
    }
    
    return () => {
      sharingServer.stopServer();
    };
  }, [clip]);

  if (!clip) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>No hay video capturado en esta sesión.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
          <ArrowLeft size={16} color="#fff" />
          <Text style={styles.btnText}>Volver a Captura</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Determine the video to play — prefer processed, fall back to original
  const videoToPlay = clip.processedVideoPath || clip.originalVideoPath;

  // Helper to get display name for applied settings
  const getFilterName = () => {
    if (!clip.appliedFilterId || clip.appliedFilterId === 'none') return null;
    const filter = store.filters.find(f => f.id === clip.appliedFilterId);
    return filter?.name || clip.appliedFilterId;
  };
  
  const getOverlayName = () => {
    if (!clip.appliedOverlayId || clip.appliedOverlayId === 'none') return null;
    const overlay = store.overlays.find(o => o.id === clip.appliedOverlayId);
    return overlay?.name || clip.appliedOverlayId;
  };
  
  const getBackgroundName = () => {
    if (!clip.appliedBackgroundId || clip.appliedBackgroundId === 'none') return null;
    const bg = store.backgrounds.find(b => b.id === clip.appliedBackgroundId);
    return bg?.name || clip.appliedBackgroundId;
  };

  const handleNativeShare = async () => {
    try {
      await Share.share({
        message: `¡Mira mi video 360°! Descárgalo en: ${sharingUrl}`,
        url: videoToPlay,
      });
    } catch (error: any) {
      console.error('[PreviewScreen] Native share error:', error.message);
    }
  };

  const handleWhatsAppShare = async () => {
    const message = `¡Mira mi video de la Cabina 360°! Puedes descargarlo directamente en HD ingresando aquí desde el Wi-Fi local del evento: ${sharingUrl}`;
    const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
    const webUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      console.warn('[PreviewScreen] Failed to open WhatsApp, falling back to web link.');
      try {
        await Linking.openURL(webUrl);
      } catch (err) {
        console.error('[PreviewScreen] Failed to open web WhatsApp link:', err);
      }
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBackBtn} onPress={handleBack}>
          <ArrowLeft size={20} color="#a1a1aa" />
          <Text style={styles.headerBackText}>Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Vista Previa</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* VIDEO PLAYER VIEWPORT */}
      <View style={styles.viewportContainer}>
        <View style={styles.videoPlayer}>
          {Platform.OS === 'web' ? (
            <video 
              src={videoToPlay} 
              style={styles.webVideo} 
              controls 
              autoPlay 
              loop
            />
          ) : (
            <NativeVideoPlayer 
              key={videoToPlay} 
              videoUrl={videoToPlay} 
              filterId={clip.appliedFilterId}
            />
          )}

          {/* Filter overlay */}
          <View style={[styles.filterTint, { backgroundColor: getFilterColorTint() }]} pointerEvents="none" />

          {/* Vignette */}
          {clip.appliedFilterId === 'vignette' && (
            <View style={styles.vignetteOverlay} pointerEvents="none" />
          )}

          {/* Frame overlay */}
          {clip.appliedOverlayId && clip.appliedOverlayId !== 'none' && (
            <View style={styles.borderOverlay} pointerEvents="none">
              <View style={[styles.frameBorder, clip.appliedOverlayId === 'gold' ? styles.frameGold : clip.appliedOverlayId === 'neon' ? styles.frameNeon : styles.frameMinimal]} />
              <Text style={[styles.frameText, clip.appliedOverlayId === 'gold' ? styles.textGold : clip.appliedOverlayId === 'neon' ? styles.textNeon : styles.textMinimal]}>
                ★ CABINA 360 ★
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* PRE-CONFIGURED SETTINGS BADGES (read-only) */}
      {(getFilterName() || getOverlayName() || getBackgroundName()) && (
        <View style={styles.appliedBadgesRow}>
          {getFilterName() && (
            <View style={styles.appliedBadge}>
              <Film size={10} color="#06b6d4" />
              <Text style={styles.appliedBadgeText}>{getFilterName()}</Text>
            </View>
          )}
          {getOverlayName() && (
            <View style={styles.appliedBadge}>
              <Layers size={10} color="#eab308" />
              <Text style={styles.appliedBadgeText}>{getOverlayName()}</Text>
            </View>
          )}
          {getBackgroundName() && (
            <View style={styles.appliedBadge}>
              <ImageIcon size={10} color="#22c55e" />
              <Text style={styles.appliedBadgeText}>{getBackgroundName()}</Text>
            </View>
          )}
        </View>
      )}

      {/* ACTION PANEL */}
      <View style={styles.actionPanel}>
        {showQr ? (
          <View style={styles.qrContainer}>
            <Text style={styles.qrTitle}>Descarga Local Directa</Text>
            <View style={styles.qrPlaceholder}>
              <QrCode size={150} color="#06b6d4" />
              <View style={styles.qrCenterDot} />
            </View>
            
            <Text style={styles.qrInstructions}>
              1. Conecta tu teléfono a la red Wi-Fi del evento.{'\n'}
              2. Escanea este código QR para descargar tu video en HD.{'\n'}
            </Text>
            <Text style={styles.qrUrl}>{sharingUrl}</Text>

            <TouchableOpacity style={styles.qrCloseBtn} onPress={() => setShowQr(false)}>
              <Text style={styles.qrCloseBtnText}>Ocultar QR</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.btnGroup}>
            <TouchableOpacity style={styles.primaryActionBtn} onPress={() => setShowQr(true)}>
              <QrCode size={20} color="#09090b" />
              <Text style={styles.primaryActionText}>Compartir QR Invitado</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.whatsappActionBtn} onPress={handleWhatsAppShare}>
              <MessageCircle size={20} color="#fff" />
              <Text style={styles.whatsappActionText}>Compartir por WhatsApp</Text>
            </TouchableOpacity>

            <View style={styles.secondaryRow}>
              <TouchableOpacity style={styles.secondaryActionBtn} onPress={onNavigateToAIEdit}>
                <Sparkles size={18} color="#06b6d4" />
                <Text style={styles.secondaryActionText}>Editar con IA</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.secondaryActionBtn} onPress={handleNativeShare}>
                <Share2 size={18} color="#a1a1aa" />
                <Text style={styles.secondaryActionText}>Enviar Link</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.resetBtn} onPress={handleBack}>
              <Text style={styles.resetBtnText}>Capturar Nuevo Video</Text>
            </TouchableOpacity>
          </View>
        )}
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
    height: 56,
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
  errorContainer: {
    flex: 1,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  errorText: {
    color: '#71717a',
    fontSize: 15,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#18181b',
    borderRadius: 8,
  },
  btnText: {
    color: '#fff',
    fontWeight: '600',
  },
  viewportContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#18181b',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.15)',
  },
  webVideo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  nativeVideoPlayer: {
    width: '100%',
    height: '100%',
  },
  appliedBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  appliedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#18181b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  appliedBadgeText: {
    color: '#a1a1aa',
    fontSize: 10,
    fontWeight: '600',
  },
  actionPanel: {
    backgroundColor: '#18181b',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#27272a',
  },
  btnGroup: {
    gap: 12,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    backgroundColor: '#06b6d4',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  primaryActionText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: 'bold',
  },
  whatsappActionBtn: {
    flexDirection: 'row',
    backgroundColor: '#22c55e',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  whatsappActionText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#27272a',
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  secondaryActionText: {
    color: '#e4e4e7',
    fontSize: 12,
    fontWeight: '700',
  },
  resetBtn: {
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  resetBtnText: {
    color: '#71717a',
    fontSize: 12,
    fontWeight: '700',
  },
  qrContainer: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  qrTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#e4e4e7',
  },
  qrPlaceholder: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrCenterDot: {
    position: 'absolute',
    width: 24,
    height: 24,
    backgroundColor: '#09090b',
    borderRadius: 6,
  },
  qrInstructions: {
    fontSize: 12,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 18,
  },
  qrUrl: {
    fontSize: 11,
    color: '#06b6d4',
    fontWeight: 'bold',
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  qrCloseBtn: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: '#27272a',
    borderRadius: 8,
    marginTop: 8,
  },
  qrCloseBtnText: {
    color: '#e4e4e7',
    fontWeight: '600',
    fontSize: 12,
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
    borderRadius: 20,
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
});
export default PreviewScreen;
