// Server-side provider selection. Never import this module into a client component.
export type AIProvider='gemini'|'openai';
export function aiProvider():AIProvider|null {
 const requested=process.env.AI_PROVIDER?.trim().toLowerCase();
 const gemini=Boolean(process.env.GEMINI_API_KEY?.trim()||process.env.GOOGLE_API_KEY?.trim());
 const openai=Boolean(process.env.OPENAI_API_KEY?.trim());
 if(requested&&requested!=='auto')return requested==='gemini'&&gemini?'gemini':requested==='openai'&&openai?'openai':null;
 return gemini?'gemini':openai?'openai':null;
}
export const aiConfigurationMessage='Configure GEMINI_API_KEY (or OPENAI_API_KEY for the existing provider). Manual bill entry and deterministic calculations remain available.';
