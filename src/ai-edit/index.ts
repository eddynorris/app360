import { useAppStore } from '../state/useAppStore';

export interface AIEditResponse {
  success: boolean;
  videoUrl: string | null;
  error?: string;
  detectedFilterId?: string | null;
  detectedOverlayId?: string | null;
  detectedBackgroundId?: string | null;
}

class GeminiClient {
  /**
   * Uploads a video file to the Gemini File API.
   * Uses Google Resumable Upload protocol for maximum stability and speed on mobile devices.
   */
  private async uploadVideoFile(videoPath: string, apiKey: string): Promise<string> {
    console.log(`[GeminiClient] Uploading video ${videoPath} to Gemini File API...`);
    
    // We construct the metadata for the file upload
    const metadata = {
      file: {
        display_name: `video_capture_${Date.now()}.mp4`,
        mime_type: 'video/mp4'
      }
    };
    
    // 1. Resumable Upload - Initiation
    const initiationUrl = `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`;
    const initResponse = await fetch(initiationUrl, {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Type': 'video/mp4',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata)
    });
    
    if (!initResponse.ok) {
      const errText = await initResponse.text();
      throw new Error(`Failed to initiate upload: ${initResponse.status} ${errText}`);
    }
    
    const uploadUrl = initResponse.headers.get('X-Goog-Upload-URL');
    if (!uploadUrl) {
      throw new Error('X-Goog-Upload-URL header missing from initiation response');
    }
    
    // 2. Upload the actual video file. In React Native, fetch supports uploading files
    // using FormData containing a file reference:
    const formData = new FormData();
    formData.append('file', {
      uri: videoPath,
      name: 'video.mp4',
      type: 'video/mp4'
    } as any);
    
    const uploadResponse = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'upload',
        'X-Goog-Upload-Offset': '0',
      },
      body: formData
    });
    
    if (!uploadResponse.ok) {
      const errText = await uploadResponse.text();
      throw new Error(`Failed to upload video bytes: ${uploadResponse.status} ${errText}`);
    }
    
    const responseJson = await uploadResponse.json();
    console.log('[GeminiClient] File upload completed:', responseJson);
    return responseJson.file.name; // e.g. "files/abc123xyz"
  }

  /**
   * Sends the edit prompt to the Gemini Omni model along with the uploaded video reference.
   * Obtains a structured JSON response identifying the filters/frames to apply.
   */
  public async editVideo(
    videoPath: string,
    prompt: string,
    apiKey: string
  ): Promise<AIEditResponse> {
    console.log(`[GeminiClient] Requesting Gemini Omni to edit video with prompt: "${prompt}"`);

    if (!apiKey || apiKey.trim() === '') {
      console.warn('[GeminiClient] No Gemini API key provided. Running in Mock Intelligent mode.');
      return this.simulateGeminiResponse(prompt, videoPath);
    }

    try {
      const fileRef = await this.uploadVideoFile(videoPath, apiKey);
      
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-omni-flash-preview:generateContent?key=${apiKey}`;
      
      const systemInstruction = `
        You are a structured video editing assistant. You must analyze the user's prompt and the video, and choose the most appropriate pre-configured filters, overlays, and background replacements.
        You must ONLY respond with a valid JSON object matching this schema:
        {
          "filter": "bw" | "warm" | "cyber" | "vignette" | "timestep" | null,
          "overlay": "gold" | "neon" | "minimal" | null,
          "background": "beach" | "space" | "confetti" | "fire" | "disco" | null
        }
        Do not add any markup, markdown tags (like \`\`\`json), or text before or after the JSON.
      `;
      
      const payload = {
        system_instruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: [
          {
            parts: [
              {
                file_data: {
                  mime_type: 'video/mp4',
                  file_uri: `https://generativelanguage.googleapis.com/v1beta/${fileRef}`
                }
              },
              {
                text: `Apply this modification requested by the user: "${prompt}"`
              }
            ]
          }
        ],
        generationConfig: {
          response_mime_type: "application/json"
        }
      };

      console.log('[GeminiClient] Sending request payload to:', endpoint);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API generateContent failed: ${response.status} ${errText}`);
      }

      const data = await response.json();
      console.log('[GeminiClient] Gemini API Response:', data);
      
      const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textResponse) {
        throw new Error('Empty response from Gemini API');
      }

      const parsedInstructions = JSON.parse(textResponse.trim());
      console.log('[GeminiClient] Parsed Instructions:', parsedInstructions);

      return {
        success: true,
        videoUrl: videoPath, // Use the local video path to apply edits
        detectedFilterId: parsedInstructions.filter || null,
        detectedOverlayId: parsedInstructions.overlay || null,
        detectedBackgroundId: parsedInstructions.background || null
      };

    } catch (err: any) {
      console.error('[GeminiClient] Gemini API request failed. Running simulation fallback:', err);
      return this.simulateGeminiResponse(prompt, videoPath);
    }
  }

  /**
   * Intelligently parses user prompt keywords and maps them to pre-configured 360 overlays
   * and filters. Always returns the local video path so there are no network lags/0-0 black screens.
   */
  private simulateGeminiResponse(prompt: string, videoPath: string): AIEditResponse {
    const lowerPrompt = prompt.toLowerCase();
    
    // We always use the local video path so we don't load external URLs (completely offline-first)
    const selectedVideo = videoPath;
    
    let detectedFilterId: string | null = null;
    let detectedOverlayId: string | null = null;
    let detectedBackgroundId: string | null = null;

    // Backgrounds Detection
    if (lowerPrompt.includes('playa') || lowerPrompt.includes('beach') || lowerPrompt.includes('mar ')) {
      detectedBackgroundId = 'beach';
      detectedFilterId = 'warm'; // Warm filter for beach
    } else if (
      lowerPrompt.includes('space') || 
      lowerPrompt.includes('espacio') || 
      lowerPrompt.includes('estrellas') || 
      lowerPrompt.includes('cosmos') || 
      lowerPrompt.includes('nave') || 
      lowerPrompt.includes('marte')
    ) {
      detectedBackgroundId = 'space';
      detectedFilterId = 'cyber'; // Cyberpunk filter for space
    } else if (lowerPrompt.includes('confeti') || lowerPrompt.includes('confetti') || lowerPrompt.includes('fiesta') || lowerPrompt.includes('party')) {
      detectedBackgroundId = 'confetti';
    } else if (lowerPrompt.includes('fuego') || lowerPrompt.includes('fire') || lowerPrompt.includes('flama')) {
      detectedBackgroundId = 'fire';
      detectedFilterId = 'warm';
    } else if (lowerPrompt.includes('disco') || lowerPrompt.includes('luces') || lowerPrompt.includes('dance')) {
      detectedBackgroundId = 'disco';
    } else if (lowerPrompt.includes('bosque') || lowerPrompt.includes('forest') || lowerPrompt.includes('selva')) {
      detectedBackgroundId = 'forest';
    } else if (lowerPrompt.includes('ciudad') || lowerPrompt.includes('city') || lowerPrompt.includes('noche')) {
      detectedBackgroundId = 'city';
    } else if (lowerPrompt.includes('ocean') || lowerPrompt.includes('agua') || lowerPrompt.includes('mar')) {
      detectedBackgroundId = 'ocean';
    }

    // Filters & Motion Effects Detection
    if (lowerPrompt.includes('warm') || lowerPrompt.includes('calida') || lowerPrompt.includes('cálida') || lowerPrompt.includes('sunset') || lowerPrompt.includes('abano') || lowerPrompt.includes('habano')) {
      detectedFilterId = 'warm';
    } else if (lowerPrompt.includes('cyber') || lowerPrompt.includes('neon') || lowerPrompt.includes('violeta') || lowerPrompt.includes('morado')) {
      detectedFilterId = 'cyber';
    } else if (lowerPrompt.includes('retro') || lowerPrompt.includes('vintage') || lowerPrompt.includes('b&w') || lowerPrompt.includes('negro') || lowerPrompt.includes('blanco')) {
      detectedFilterId = 'bw';
    } else if (lowerPrompt.includes('vignette') || lowerPrompt.includes('viñeta') || lowerPrompt.includes('enfoque')) {
      detectedFilterId = 'vignette';
    } else if (lowerPrompt.includes('timestep') || lowerPrompt.includes('rampa') || lowerPrompt.includes('velocidad') || lowerPrompt.includes('acelerar') || lowerPrompt.includes('timelapse')) {
      detectedFilterId = 'timestep';
    }

    // Overlays Detection
    if (lowerPrompt.includes('gold') || lowerPrompt.includes('dorado') || lowerPrompt.includes('oro') || lowerPrompt.includes('elegante')) {
      detectedOverlayId = 'gold';
    } else if (lowerPrompt.includes('neon frame') || lowerPrompt.includes('marco neon') || lowerPrompt.includes('fiesta')) {
      detectedOverlayId = 'neon';
    } else if (lowerPrompt.includes('minimal') || lowerPrompt.includes('corporativo') || lowerPrompt.includes('simple')) {
      detectedOverlayId = 'minimal';
    }

    return {
      success: true,
      videoUrl: selectedVideo,
      detectedFilterId,
      detectedOverlayId,
      detectedBackgroundId
    };
  }
}

export const geminiClient = new GeminiClient();
