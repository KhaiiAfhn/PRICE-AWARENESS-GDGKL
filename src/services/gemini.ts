import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export interface ProductAnalysis {
  productName: string;
  estimatedPrice: number;
  currency: string;
  description: string;
}

export async function analyzeProductImage(base64Image: string): Promise<ProductAnalysis> {
  const model = "gemini-3-flash-preview";
  
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image,
            },
          },
          {
            text: "Identify this product and estimate its typical retail price in Malaysia (MYR). Return the result in JSON format.",
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          productName: { type: Type.STRING },
          estimatedPrice: { type: Type.NUMBER },
          currency: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ["productName", "estimatedPrice", "currency", "description"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
}

export async function findAlternatives(productName: string) {
  const model = "gemini-3-flash-preview";
  
  const response = await ai.models.generateContent({
    model,
    contents: `Find cheaper alternatives for "${productName}" on Malaysian e-commerce platforms like Shopee, Lazada, or Facebook Marketplace. Provide specific links if possible and compare prices.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  return response.text;
}
