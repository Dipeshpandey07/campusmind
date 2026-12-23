import { createApp } from "./app.js";
import { createLlm } from "./llm.js";
import { createMemoryStore } from "./memoryStore.js";
import { createMongoStore } from "./mongoStore.js";
import { sampleData } from "./seed.js";

const { GEMINI_API_KEY, GEMINI_MODEL, MONGODB_URI, PORT = 4000 } = process.env;

const store = MONGODB_URI ? await createMongoStore(MONGODB_URI, sampleData()) : createMemoryStore(sampleData());
const llm = GEMINI_API_KEY ? createLlm(GEMINI_API_KEY, GEMINI_MODEL || undefined) : null;

createApp({ store, llm }).listen(PORT, () => {
  console.log(`CampusMind API on http://localhost:${PORT} (${MONGODB_URI ? "MongoDB" : "sample data in memory"})`);
});
