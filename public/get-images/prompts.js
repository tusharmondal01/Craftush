export const PROMPT_LIMITS = Object.freeze({ count: 200, promptCharacters: 20000, textBytes: 1024 * 1024 });

export function parsePromptText(value, format = 'paragraphs') {
  if (typeof value !== 'string') throw new Error('Add your image prompts as plain text.');
  if (new TextEncoder().encode(value).length > PROMPT_LIMITS.textBytes) throw new Error('Use a TXT file or pasted text of 1 MB or less.');
  if (value.includes('\0')) throw new Error('This does not look like a plain-text prompt file. Save it as UTF-8 TXT.');
  const text = value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) throw new Error('Add at least one image prompt.');
  let prompts;
  if (format === 'whole') prompts = [text];
  else if (format === 'lines') prompts = text.split('\n').map(line => line.trim()).filter(Boolean);
  else if (format === 'paragraphs') prompts = text.split(/\n[\t ]*\n+/).map(block => block.trim()).filter(Boolean);
  else if (format === 'numbered') {
    const pattern = /^[\t ]*(?:(?:prompt|image)[\t ]+)?(\d{1,3})[.)\]:-][\t ]*/gim;
    const markers = [...text.matchAll(pattern)];
    if (!markers.length || text.slice(0, markers[0].index).trim()) throw new Error('Start each numbered prompt with 1., 2., or Prompt 1:. Or choose another text format.');
    const numbers = markers.map(marker => marker[1]);
    if (new Set(numbers).size !== numbers.length) throw new Error('A prompt number is repeated. Use one distinct number for each prompt.');
    prompts = markers.map((marker, index) => text.slice(marker.index + marker[0].length, markers[index + 1]?.index ?? text.length).trim());
  } else throw new Error('Choose how your prompts are separated.');
  if (!prompts.length || prompts.some(prompt => !prompt)) throw new Error('Each image needs a non-empty prompt.');
  if (prompts.length > PROMPT_LIMITS.count) throw new Error('Use up to 200 image prompts per project. Divide this file into smaller projects.');
  if (prompts.some(prompt => prompt.length > PROMPT_LIMITS.promptCharacters)) throw new Error('Each image prompt must contain 20,000 characters or fewer.');
  const items = prompts.map((prompt, index) => ({ title: 'Image ' + String(index + 1).padStart(3, '0'), prompt }));
  if (new TextEncoder().encode(JSON.stringify(items)).length > PROMPT_LIMITS.textBytes) throw new Error('This prompt collection is too large. Divide it into smaller projects.');
  return items;
}

export async function readPromptFile(file) {
  if (!file || !/\.txt$/i.test(file.name || '')) throw new Error('Choose a plain-text .txt file.');
  if (!file.size || file.size > PROMPT_LIMITS.textBytes) throw new Error('Choose a non-empty TXT file of 1 MB or less.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
  catch { throw new Error('This TXT file could not be read as UTF-8. Save it as UTF-8 text and try again.'); }
}
