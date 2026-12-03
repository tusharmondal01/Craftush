import { parsePromptText, readPromptFile } from './prompts.js?v=20261202-get-images';

const $ = id => document.getElementById(id);
let preview = null;
let previewSource = '';
let previewFormat = '';
let locked = false;
let sourceRevision = 0;

function notice(text, error = false) {
  $('promptImportMessage').textContent = text;
  $('promptImportMessage').className = 'message' + (error ? ' error' : '');
}
function updateSubmit() { $('submitRequest').disabled = locked || !preview?.length; }
function clearPreview() {
  preview = null;
  previewSource = '';
  previewFormat = '';
  $('promptPreview').hidden = true;
  $('promptPreviewList').replaceChildren();
  $('promptPreviewCount').textContent = '';
  updateSubmit();
}
function reset() {
  sourceRevision++;
  $('promptFile').value = '';
  $('promptText').value = '';
  $('promptFileName').textContent = '';
  clearPreview();
  notice('');
}
function renderPreview() {
  clearPreview();
  try {
    const items = parsePromptText($('promptText').value, $('promptFormat').value);
    const list = $('promptPreviewList');
    for (const item of items) {
      const card = document.createElement('article'); card.className = 'item-card';
      const title = document.createElement('h3'); title.textContent = item.title;
      const aspect = document.createElement('p'); aspect.className = 'help prompt-aspect-note'; aspect.textContent = 'Uses the aspect ratio written in this image prompt.';
      const prompt = document.createElement('pre'); prompt.textContent = item.prompt;
      card.append(title, aspect, prompt); list.append(card);
    }
    preview = items;
    previewSource = $('promptText').value;
    previewFormat = $('promptFormat').value;
    $('promptPreviewCount').textContent = items.length + (items.length === 1 ? ' image prompt' : ' image prompts');
    $('promptPreview').hidden = false;
    notice('Check each image prompt below before submitting. Editing the text or format requires a fresh preview.');
    updateSubmit();
  } catch (error) { notice(error.message, true); }
}

$('promptText').addEventListener('input', () => { sourceRevision++; clearPreview(); notice('Preview your updated text before submitting.'); });
$('promptFormat').addEventListener('change', () => { clearPreview(); notice('Preview your prompts using the selected format.'); });
$('previewPrompts').addEventListener('click', renderPreview);
$('clearPrompts').addEventListener('click', reset);
$('promptFile').addEventListener('change', async () => {
  const file = $('promptFile').files[0];
  const revision = ++sourceRevision;
  clearPreview();
  if (!file) return;
  notice('Reading your TXT file…');
  try {
    const text = await readPromptFile(file);
    if (revision !== sourceRevision) return;
    $('promptText').value = text;
    $('promptFileName').textContent = file.name;
    notice('Text loaded. Choose its format and preview each image prompt.');
  } catch (error) {
    if (revision !== sourceRevision) return;
    $('promptFile').value = '';
    $('promptFileName').textContent = '';
    notice(error.message, true);
  }
});

window.craftushGetImagePrompts = Object.freeze({
  aspectPolicy: 'prompt',
  getItems() {
    if (!preview?.length || previewSource !== $('promptText').value || previewFormat !== $('promptFormat').value) throw new Error('Preview your current prompts before submitting.');
    return preview.map(item => ({ ...item }));
  },
  setLocked(value) {
    locked = value;
    for (const id of ['promptFile', 'promptText', 'promptFormat', 'previewPrompts', 'clearPrompts']) $(id).disabled = value;
    updateSubmit();
  },
  reset,
});
updateSubmit();
await import('../images/app.js?v=20261203-prompt-aspect');
