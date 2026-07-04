---
name: gemini-omni-video-edit
description: Guidelines for calling the Gemini API (specifically gemini-omni-flash-preview) from React Native for conversational video editing, secure API key storage, and handling multi-turn prompts.
---

# Gemini Omni Video Editing API Integration

This skill defines the data contracts, prompting models, and caching strategies for invoking Google Gemini API models (specifically `gemini-omni-flash-preview` or `gemini-2.0-flash-exp`) for post-capture video modifications.

## 1. Secure API Key Management
- Never hardcode the Gemini API key in source files or bundle it directly into the release binary.
- Load the default API key at startup using Expo Environment Variables (`process.env.EXPO_PUBLIC_GOOGLE_API_KEY`).
- Allow the operator to override this key in the settings panel, storing it securely in the Android Keystore / iOS Keychain.

## 2. API Endpoint and Models
- **Preferred Model**: `gemini-omni-flash-preview` (high-performance audio/video/text multimodal capabilities) or latest `gemini-2.0-flash-exp`.
- **Base URL**: `https://generativelanguage.googleapis.com/v1beta`
- **Method**: POST
- **Generate Content Endpoint**: `https://generativelanguage.googleapis.com/v1beta/models/gemini-omni-flash-preview:generateContent?key=${API_KEY}`

## 3. Optimizing for Gemini Omni (Token & Cost Reduction)

### A. Context Caching (Crucial for Video Editing)
Videos are token-heavy (each second of video at 1 fps uses ~250–300 tokens). If a user makes multiple sequential requests on the same video (e.g. "make it warm", then "now add beach background", then "now slow it down"), uploading the video multiple times is slow and expensive.
1. **Create a Cache**: Use the File API + Context Cache API to cache the uploaded video reference.
   - Cache Create Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/cachedContents?key=${API_KEY}`
   - Request Body:
     ```json
     {
       "model": "models/gemini-omni-flash-preview",
       "contents": [
         {
           "role": "user",
           "parts": [
             {
               "file_data": {
                 "mime_type": "video/mp4",
                 "file_uri": "https://generativelanguage.googleapis.com/v1beta/files/file-id-here"
               }
             }
           ]
         }
       ],
       "ttl": "300s"
     }
     ```
2. **Reuse the Cache**: Send subsequent prompts with the `"cachedContent": "cachedContents/cache-id-here"` attribute to drastically reduce latency and cost.

### B. Prompt Structure and Guidelines
- **Describe Output Video Structure**: Explicitly ask Gemini to describe the frame transformation, bounding regions, and color tones.
- **SynthID and Authenticity**: Gemini generated outputs include SynthID digital watermarks. Keep these metadata watermarks intact.
- **Instructing Video Composition**:
  - Always specify the target aspect ratio, duration, and output format.
  - Instruct the model to focus on preserving the foreground human silhouette when editing backgrounds.
  - *Example prompt*: `"Act as an expert video editor. Preserve the foreground person exactly. Replace the background with a high-fidelity sunset beach with crystal-clear waves. Keep the output length at 12 seconds."`
