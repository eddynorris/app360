import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  TextInput, 
  ActivityIndicator, 
  ScrollView, 
  Platform 
} from 'react-native';
import { 
  ArrowLeft, 
  Sparkles, 
  Send, 
  Mic, 
  Check, 
  AlertTriangle 
} from 'lucide-react-native';
import { useAppStore } from '../state/useAppStore';
import { geminiClient } from '../ai-edit';
import { useVideoPlayer, VideoView } from 'expo-video';

// Sibling subcomponent to play the video using SDK 54 expo-video APIs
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

interface AIEditScreenProps {
  onNavigateToPreview: () => void;
}

export const AIEditScreen: React.FC<AIEditScreenProps> = ({ onNavigateToPreview }) => {
  const store = useAppStore();
  const clip = store.currentClip;
  
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiVideoUrl, setAiVideoUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyPrompts, setHistoryPrompts] = useState<string[]>([]);

  // Detected AI effects
  const [aiFilterId, setAiFilterId] = useState<string | null>(clip ? clip.appliedFilterId : null);
  const [aiOverlayId, setAiOverlayId] = useState<string | null>(clip ? clip.appliedOverlayId : null);
  const [aiBackgroundId, setAiBackgroundId] = useState<string | null>(clip ? clip.appliedBackgroundId : null);

  if (!clip) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>No hay video activo para editar.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onNavigateToPreview}>
          <ArrowLeft size={16} color="#fff" />
          <Text style={styles.btnText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleEditRequest = async () => {
    if (prompt.trim() === '') return;
    
    setLoading(true);
    setErrorMessage(null);
    
    const originalPath = clip.processedVideoPath || clip.originalVideoPath;
    const apiKey = store.geminiConfig.apiKey;

    try {
      const response = await geminiClient.editVideo(originalPath, prompt, apiKey);
      
      if (response.success && response.videoUrl) {
        setAiVideoUrl(response.videoUrl);
        setAiFilterId(response.detectedFilterId !== undefined ? response.detectedFilterId : clip.appliedFilterId);
        setAiOverlayId(response.detectedOverlayId !== undefined ? response.detectedOverlayId : clip.appliedOverlayId);
        setAiBackgroundId(response.detectedBackgroundId !== undefined ? response.detectedBackgroundId : clip.appliedBackgroundId);
        setHistoryPrompts([prompt, ...historyPrompts]);
        setPrompt('');
      } else {
        setErrorMessage(response.error || 'Ocurrió un error al procesar la edición.');
      }
    } catch (err) {
      setErrorMessage('Fallo en la comunicación con el motor de IA.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVersion = () => {
    if (aiVideoUrl) {
      // Create a new clip entry in the session based on the AI result
      const newClip = {
        ...clip,
        id: `clip-ai-${Date.now()}`,
        processedVideoPath: aiVideoUrl,
        appliedFilterId: aiFilterId,
        appliedOverlayId: aiOverlayId,
        appliedBackgroundId: aiBackgroundId,
        geminiPrompts: [...clip.geminiPrompts, ...historyPrompts]
      };
      
      store.addClipToActiveSession(newClip);
      store.setCurrentClip(newClip);
      onNavigateToPreview();
    }
  };

  const suggestionPrompts = [
    'Cambia el fondo a una playa al atardecer',
    'Pon el fondo del espacio exterior',
    'Agrega efecto de confeti cayendo',
    'Ilumina la escena con luz cálida y vintage',
  ];

  const getFilterColorTint = () => {
    switch (aiFilterId) {
      case 'bw': return 'rgba(0, 0, 0, 0.4)';
      case 'warm': return 'rgba(255, 140, 0, 0.15)';
      case 'cyber': return 'rgba(139, 92, 246, 0.15)';
      case 'vignette': return 'rgba(0, 100, 80, 0.08)';
      default: return 'transparent';
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBackBtn} onPress={onNavigateToPreview}>
          <ArrowLeft size={20} color="#a1a1aa" />
          <Text style={styles.headerBackText}>Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cabina IA Gemini</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        {/* VIDEO DISPLAY */}
        <View style={styles.videoContainer}>
          <View style={styles.videoPlayer}>
            {loading ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#8b5cf6" />
                <Text style={styles.loaderText}>Gemini Omni está rediseñando tu video...</Text>
                <Text style={styles.loaderSubtext}>Esto puede tardar unos segundos</Text>
              </View>
            ) : aiVideoUrl ? (
              Platform.OS === 'web' ? (
                <video 
                  src={aiVideoUrl} 
                  style={styles.webVideo} 
                  controls 
                  autoPlay 
                  loop
                />
              ) : (
                <NativeVideoPlayer 
                  key={aiVideoUrl} 
                  videoUrl={aiVideoUrl} 
                  filterId={aiFilterId}
                />
              )
            ) : (
              Platform.OS === 'web' ? (
                <video 
                  src={clip.processedVideoPath || clip.originalVideoPath} 
                  style={styles.webVideo} 
                  controls 
                  autoPlay 
                  loop
                />
              ) : (
                <NativeVideoPlayer 
                  key={clip.processedVideoPath || clip.originalVideoPath} 
                  videoUrl={clip.processedVideoPath || clip.originalVideoPath} 
                  filterId={clip.appliedFilterId}
                />
              )
            )}

            {/* Filter overlay */}
            {!loading && (
              <View style={[styles.filterTint, { backgroundColor: getFilterColorTint() }]} pointerEvents="none" />
            )}

            {/* Vignette */}
            {!loading && aiFilterId === 'vignette' && (
              <View style={styles.vignetteOverlay} pointerEvents="none" />
            )}

            {/* Frame overlay */}
            {!loading && aiOverlayId && aiOverlayId !== 'none' && (
              <View style={styles.borderOverlay} pointerEvents="none">
                <View style={[styles.frameBorder, aiOverlayId === 'gold' ? styles.frameGold : (aiOverlayId === 'neon' ? styles.frameNeon : styles.frameMinimal)]} />
                <Text style={[styles.frameText, aiOverlayId === 'gold' ? styles.textGold : (aiOverlayId === 'neon' ? styles.textNeon : (aiOverlayId === 'minimal' ? styles.textMinimal : {}))]}>
                  ★ CABINA 360 ★
                </Text>
              </View>
            )}
          </View>
          
          {/* SynthID invisible watermark disclosure */}
          <Text style={styles.watermarkNotice}>
            Contiene marca de agua digital invisible de procedencia (SynthID)
          </Text>
        </View>

        {/* ERROR WARNING */}
        {errorMessage && (
          <View style={styles.errorBanner}>
            <AlertTriangle size={18} color="#ef4444" />
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        )}

        {/* DEMO ADVISORY */}
        {!store.geminiConfig.apiKey && (
          <View style={styles.apiNoticeBanner}>
            <Sparkles size={16} color="#c084fc" />
            <Text style={styles.apiNoticeText}>
              Modo simulación inteligente activo. Las peticiones a Gemini usarán plantillas de video predeterminadas. Configura tu API key en Ajustes.
            </Text>
          </View>
        )}

        {/* ACTIONS */}
        {aiVideoUrl && !loading && (
          <View style={styles.saveContainer}>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveVersion}>
              <Check size={18} color="#09090b" />
              <Text style={styles.saveBtnText}>Guardar Versión IA</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* INPUT PROMPT DECK */}
        <View style={styles.promptInputDeck}>
          <Text style={styles.sectionTitle}>Edición Conversacional</Text>
          
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Indica qué cambios hacer en el video..."
              placeholderTextColor="#71717a"
              value={prompt}
              onChangeText={setPrompt}
              onSubmitEditing={handleEditRequest}
              editable={!loading}
            />
            <TouchableOpacity style={styles.micBtn}>
              <Mic size={18} color="#a1a1aa" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.sendBtn, prompt.trim() === '' && styles.sendBtnDisabled]} 
              onPress={handleEditRequest}
              disabled={prompt.trim() === '' || loading}
            >
              <Send size={16} color={prompt.trim() === '' ? '#71717a' : '#fff'} />
            </TouchableOpacity>
          </View>

          {/* Quick suggestions */}
          <Text style={styles.suggestionTitle}>Sugerencias rápidas:</Text>
          <View style={styles.suggestionGroup}>
            {suggestionPrompts.map((s, idx) => (
              <TouchableOpacity 
                key={idx} 
                style={styles.suggestionChip}
                onPress={() => setPrompt(s)}
                disabled={loading}
              >
                <Text style={styles.suggestionChipText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Prompt History list */}
          {historyPrompts.length > 0 && (
            <View style={styles.historyContainer}>
              <Text style={styles.historyTitle}>Prompts aplicados:</Text>
              {historyPrompts.map((hp, idx) => (
                <View key={idx} style={styles.historyItem}>
                  <Sparkles size={12} color="#a78bfa" />
                  <Text style={styles.historyText}>{hp}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  header: {
    height: 60,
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
  scrollContainer: {
    padding: 16,
    gap: 16,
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
  videoContainer: {
    gap: 8,
  },
  videoPlayer: {
    width: '100%',
    height: 320,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#18181b',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  webVideo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  mockVideoResult: {
    alignItems: 'center',
    gap: 12,
  },
  resultText: {
    color: '#e4e4e7',
    fontSize: 16,
    fontWeight: '600',
  },
  resultSubtext: {
    color: '#71717a',
    fontSize: 13,
  },
  watermarkNotice: {
    fontSize: 10,
    color: '#3f3f46',
    textAlign: 'center',
  },
  loaderContainer: {
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  loaderText: {
    color: '#e4e4e7',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  loaderSubtext: {
    color: '#71717a',
    fontSize: 12,
  },
  saveContainer: {
    width: '100%',
  },
  saveBtn: {
    flexDirection: 'row',
    backgroundColor: '#a78bfa', // purple-400
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  saveBtnText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: 'bold',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: '#ef4444',
    padding: 12,
    borderRadius: 10,
  },
  errorBannerText: {
    color: '#fca5a5',
    fontSize: 12,
    flex: 1,
  },
  apiNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
    padding: 12,
    borderRadius: 10,
  },
  apiNoticeText: {
    color: '#c084fc',
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
  promptInputDeck: {
    backgroundColor: '#18181b',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  sectionTitle: {
    color: '#f4f4f5',
    fontSize: 14,
    fontWeight: 'bold',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#09090b',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  input: {
    flex: 1,
    color: '#f4f4f5',
    fontSize: 13,
    paddingVertical: 8,
  },
  micBtn: {
    padding: 8,
  },
  sendBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#8b5cf6', // violet-500
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#27272a',
  },
  suggestionTitle: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
    marginTop: 4,
  },
  suggestionGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#27272a',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  suggestionChipText: {
    color: '#d4d4d8',
    fontSize: 11,
  },
  historyContainer: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#27272a',
    paddingTop: 12,
    gap: 8,
  },
  historyTitle: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
  },
  historyText: {
    color: '#a1a1aa',
    fontSize: 12,
  },
  nativeVideoPlayer: {
    width: '100%',
    height: '100%',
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
    borderRadius: 16,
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
export default AIEditScreen;
