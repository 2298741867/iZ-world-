import type { GoogleGenAI } from '@google/genai';

export interface SearchableItem {
  id: string;
  sourceType: 'live_channel' | 'curated_playlist';
  title: string;
  subtitle: string;
  genre: string;
  platform: string;
  description: string;
  textForEmbedding: string;
  payload: Record<string, any>;
}

export interface RankedMatchResult {
  id: string;
  sourceType: 'live_channel' | 'curated_playlist';
  title: string;
  subtitle: string;
  genre: string;
  platform: string;
  description: string;
  similarityScore: number; // 0 to 100
  payload: Record<string, any>;
}

const embeddingCache = new Map<string, number[]>();

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function embedSingleContent(ai: GoogleGenAI, contents: any): Promise<number[]> {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents,
  });
  const values = response.embeddings?.[0]?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error('gemini-embedding-2 returned an empty embedding vector.');
  }
  return values;
}

export async function rankItemsMultimodal(
  ai: GoogleGenAI,
  query: {
    queryText?: string;
    imageBase64?: string;
    imageMimeType?: string;
    audioBase64?: string;
    audioMimeType?: string;
  },
  items: SearchableItem[]
): Promise<{ results: RankedMatchResult[]; modalDimensions: number }> {
  const queryParts: any[] = [];
  if (query.queryText && query.queryText.trim()) {
    queryParts.push({ text: query.queryText.trim() });
  }
  if (query.imageBase64 && query.imageMimeType) {
    queryParts.push({
      inlineData: {
        data: query.imageBase64,
        mimeType: query.imageMimeType,
      },
    });
  }
  if (query.audioBase64 && query.audioMimeType) {
    queryParts.push({
      inlineData: {
        data: query.audioBase64,
        mimeType: query.audioMimeType,
      },
    });
  }

  if (queryParts.length === 0) {
    throw new Error('Provide text, an album cover image, or an audio clip to search.');
  }

  const queryVec = await embedSingleContent(ai, { parts: queryParts });

  const scored: RankedMatchResult[] = await Promise.all(
    items.map(async (item) => {
      const cacheKey = `${item.id}:${item.textForEmbedding}`;
      let itemVec = embeddingCache.get(cacheKey);
      if (!itemVec) {
        itemVec = await embedSingleContent(ai, item.textForEmbedding);
        embeddingCache.set(cacheKey, itemVec);
      }
      const sim = cosineSimilarity(queryVec, itemVec);
      const normalizedPct = Math.max(0, Math.min(100, Math.round(((sim + 1) / 2) * 100)));
      return {
        id: item.id,
        sourceType: item.sourceType,
        title: item.title,
        subtitle: item.subtitle,
        genre: item.genre,
        platform: item.platform,
        description: item.description,
        similarityScore: normalizedPct,
        payload: item.payload,
      };
    })
  );

  scored.sort((a, b) => b.similarityScore - a.similarityScore);
  return {
    results: scored,
    modalDimensions: queryVec.length,
  };
}
