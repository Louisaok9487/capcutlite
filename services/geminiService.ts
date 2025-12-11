import { GoogleGenAI } from "@google/genai";

// Helper to ensure API key is selected
export const ensureApiKey = async (): Promise<boolean> => {
  if (!window.aistudio) return false;
  const hasKey = await window.aistudio.hasSelectedApiKey();
  if (!hasKey) {
    // openSelectKey returns void, so we await it and assume success as per guidelines to avoid race condition
    await window.aistudio.openSelectKey();
    return true;
  }
  return true;
};

export const generateEndingScene = async (prompt: string): Promise<string> => {
  // Ensure we have a key
  await ensureApiKey();
  
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment.");
  }

  const ai = new GoogleGenAI({ apiKey });

  // Use the fast preview model for better interactivity
  const model = 'veo-3.1-fast-generate-preview';

  try {
    let operation = await ai.models.generateVideos({
      model: model,
      prompt: prompt,
      config: {
        numberOfVideos: 1,
        resolution: '1080p',
        aspectRatio: '16:9'
      }
    });

    // Poll for completion
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
    
    if (!videoUri) {
      throw new Error("No video URI returned from generation.");
    }

    // Fetch the actual video blob
    const response = await fetch(`${videoUri}&key=${apiKey}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);

  } catch (error) {
    console.error("Video generation failed:", error);
    throw error;
  }
};