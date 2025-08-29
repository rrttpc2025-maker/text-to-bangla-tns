import { GoogleGenAI } from "@google/genai";

// Ensure the API key is available from environment variables
if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set.");
}
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Translates a single string of text from English to Bengali.
 * @param text The English text to translate.
 * @returns A promise that resolves to the translated Bengali text.
 */
export const translateText = async (text: string): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash';
    const prompt = `Translate the following English text to Bengali. Provide only the translated text, without any additional explanations or context.\n\nEnglish Text: "${text}"\n\nBengali Translation:`;
    
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });

    return response.text;
  } catch (error) {
    console.error("Error in translateText:", error);
    throw new Error("Failed to translate text due to an API error.");
  }
};
