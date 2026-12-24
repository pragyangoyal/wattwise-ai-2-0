import { ApiError } from './supabase';

export type GeminiPart={text?:string;thought?:boolean;thoughtSignature?:string;inlineData?:{mimeType:string;data:string};functionCall?:{name:string;args?:Record<string,unknown>;id?:string};functionResponse?:{name:string;response:Record<string,unknown>;id?:string}};
export type GeminiContent={role:'user'|'model';parts:GeminiPart[]};
type GeminiResponse={candidates?:{content?:GeminiContent;finishReason?:string}[];promptFeedback?:{blockReason?:string}};
export type CalculationTool={name:string;description:string;parameters:Record<string,unknown>};
export type AssistantOutput={type:string;name?:string;arguments?:string;call_id?:string;content?:{type:string;text:string}[]};

export async function generateGemini(input:{purpose:'chat'|'ocr';contents:GeminiContent[];system?:string;schema?:Record<string,unknown>;tool?:CalculationTool}):Promise<GeminiContent>{
 const key=process.env.GEMINI_API_KEY?.trim()||process.env.GOOGLE_API_KEY?.trim();
 if(!key)throw new ApiError(503,'Gemini is not configured. Set the server GEMINI_API_KEY.');
 const model=(input.purpose==='ocr'?process.env.GEMINI_OCR_MODEL:process.env.GEMINI_CHAT_MODEL)||process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,160}$/.test(model))throw new ApiError(503,'Invalid Gemini model configuration. Use a model ID from the authenticated model catalogue.');
 const body=JSON.stringify({contents:input.contents,...(input.system?{systemInstruction:{parts:[{text:input.system}]}}:{}),generationConfig:{maxOutputTokens:4096,temperature:.1,...(model.startsWith('gemini-2.5-flash')?{thinkingConfig:{thinkingBudget:0}}:model==='gemini-3.8-flash'?{thinkingConfig:{thinkingLevel:'low'}}:{}),...(input.schema?{responseMimeType:'application/json',responseJsonSchema:input.schema}:{})},...(input.tool?{tools:[{functionDeclarations:[{name:input.tool.name,description:input.tool.description,parametersJsonSchema:input.tool.parameters}]}]}:{})});
 if(Buffer.byteLength(body)>90*1024*1024)throw new ApiError(413,'This bill group exceeds the Gemini request limit. Split it into smaller groups; uploaded originals remain private.');
 let response:Response;
 try{response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},body,signal:AbortSignal.timeout(input.purpose==='ocr'?90000:45000)});}catch{throw new ApiError(502,'Gemini could not be reached or timed out. Retry later, or use manual bill entry.');}
 if(!response.ok)throw new ApiError(response.status===429?429:response.status===404?503:502,response.status===429?'Gemini quota is exhausted. Check your model quota or try later; manual controls still work.':response.status===404?'The configured Gemini model is unavailable for this account. Ask the administrator to select a supported model; manual controls still work.':'Gemini rejected the request. Check the server key, selected model and provider availability.');
 let result:GeminiResponse;try{result=await response.json();}catch{throw new ApiError(502,'Gemini returned an unreadable response.');}
 const candidate=result.candidates?.[0];
 if(result.promptFeedback?.blockReason||candidate?.finishReason!=='STOP'||!candidate.content?.parts?.length)throw new ApiError(502,'Gemini returned a blocked, incomplete or empty response. Review manually or retry.');
 return candidate.content;
}
export function geminiText(content:GeminiContent){return content.parts.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n');}

/** Keeps native model parts (including thought signatures) across tool rounds.
 * Only the caller's validated simulation tool is exposed; no saved-data mutation. */
export function geminiAssistant(system:string,user:string,tool:CalculationTool){
 const contents:GeminiContent[]=[{role:'user',parts:[{text:user}]}];
 let pending:{name:string;id?:string;callId:string}[]=[];
 return async(useTools:boolean,outputs:{call_id:string;output:string}[]=[]):Promise<{output:AssistantOutput[]}>=>{
  if(!useTools){
   if(pending.length!==outputs.length)throw new ApiError(502,'Incomplete Gemini calculation response.');
   contents.push({role:'user',parts:pending.map(call=>{const output=outputs.find(o=>o.call_id===call.callId);if(!output)throw new ApiError(502,'Missing Gemini calculation result.');return {functionResponse:{name:call.name,...(call.id?{id:call.id}:{}),response:{result:JSON.parse(output.output)}}};})});
  }
  const content=await generateGemini({purpose:'chat',contents,system,...(useTools?{tool}:{})});
  const calls=content.parts.flatMap(p=>p.functionCall?[p.functionCall]:[]);
  if(calls.length>1||calls.some(c=>c.name!==tool.name)||(!useTools&&calls.length))throw new ApiError(502,'Gemini requested an unsupported calculation. No saved data was changed.');
  contents.push({...content,role:'model'});
  pending=calls.map((c,i)=>({name:c.name,id:c.id,callId:c.id||`gemini-calculation-${i}`}));
  const output:AssistantOutput[]=calls.map((c,i)=>({type:'function_call',name:c.name,arguments:JSON.stringify(c.args||{}),call_id:pending[i].callId}));
  if(!calls.length)output.push({type:'message',content:[{type:'output_text',text:geminiText(content)}]});
  return {output};
 };
}
