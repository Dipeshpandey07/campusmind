import { GoogleGenAI } from "@google/genai";

const GRADE_SCHEMA = {
  type: "OBJECT",
  properties: { marks: { type: "NUMBER" }, feedback: { type: "STRING" } },
  required: ["marks", "feedback"],
};

export function createLlm(apiKey, model = "gemini-3.8-flash") {
  const ai = new GoogleGenAI({ apiKey });

  async function generate({ system, prompt }, extra = {}) {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { systemInstruction: system, temperature: 0.2, abortSignal: AbortSignal.timeout(30_000), ...extra },
    });
    if (!response.text) throw new Error("Empty model response");
    return response.text;
  }

  return {
    answer: (messages) => generate(messages),
    suggestGrade: async (messages) =>
      JSON.parse(await generate(messages, { responseMimeType: "application/json", responseSchema: GRADE_SCHEMA })),
  };
}
