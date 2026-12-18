const imageInput = document.querySelector('#imageInput');
const dropzone = document.querySelector('#dropzone');
const dropzoneEmpty = document.querySelector('#dropzoneEmpty');
const previewWrap = document.querySelector('#previewWrap');
const previewImage = document.querySelector('#previewImage');
const analyzeButton = document.querySelector('#analyzeButton');
const colorCount = document.querySelector('#colorCount');
const countOutput = document.querySelector('#countOutput');
const status = document.querySelector('#status');
const emptyState = document.querySelector('#emptyState');
const paletteView = document.querySelector('#paletteView');
const paletteStrip = document.querySelector('#paletteStrip');
const colorList = document.querySelector('#colorList');
const exportButton = document.querySelector('#exportButton');
const toast = document.querySelector('#toast');
const savePaletteButton = document.querySelector('#savePaletteButton');
const saveDialog = document.querySelector('#saveDialog');
const paletteNameInput = document.querySelector('#paletteNameInput');
const confirmSaveButton = document.querySelector('#confirmSaveButton');
const cancelSaveButton = document.querySelector('#cancelSaveButton');
const libraryButton = document.querySelector('#libraryButton');
const libraryDialog = document.querySelector('#libraryDialog');
const closeLibraryButton = document.querySelector('#closeLibraryButton');
const libraryGrid = document.querySelector('#libraryGrid');
const eyedropperButton = document.querySelector('#eyedropperButton');
const customColorValue = document.querySelector('#customColorValue');
const pickedColorsList = document.querySelector('#pickedColorsList');
const clearPickedColors = document.querySelector('#clearPickedColors');
const universalEyedropperButton = document.querySelector('#universalEyedropperButton');
const universalColorValue = document.querySelector('#universalColorValue');
const universalPickedColorsList = document.querySelector('#universalPickedColorsList');
const clearUniversalColors = document.querySelector('#clearUniversalColors');
const previewModes = document.querySelector('#previewModes');
const previewGradientOverlay = document.querySelector('#previewGradientOverlay');

let selectedFile = null;
let currentData = null;
let displayedNaturalWidth = null;
let displayedNaturalHeight = null;
let eyedropperActive = false;
let pickedColors = [];
let eyedropperMode = null;
let universalPickedColors = [];
let customGradientSource = 'normal';
let customGradientColors = [];

colorCount.addEventListener('input', () => {
  countOutput.value = String(colorCount.value).padStart(2, '0');
  countOutput.textContent = String(colorCount.value).padStart(2, '0');
});

imageInput.addEventListener('change', event => chooseFile(event.target.files[0]));

dropzone.addEventListener('click', event => {
  if (!previewWrap.hidden && event.target !== previewImage && !event.target.closest('.replace-button')) return;
  if (previewWrap.hidden || event.target.closest('.replace-button')) imageInput.click();
});

dropzone.addEventListener('dragover', event => {
  event.preventDefault();
  dropzone.classList.add('dragging');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragging'));
dropzone.addEventListener('drop', event => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
  chooseFile(event.dataTransfer.files[0]);
});

function resizeImagePanel() {
  if (!displayedNaturalWidth || !displayedNaturalHeight) return;

  const panelWidth = dropzone.clientWidth;
  if (!panelWidth) return;

  const exactHeight = panelWidth * (displayedNaturalHeight / displayedNaturalWidth);
  const minimumHeight = window.innerWidth <= 760 ? 220 : 180;
  dropzone.style.height = `${Math.round(Math.max(minimumHeight, exactHeight))}px`;
}

window.addEventListener('resize', resizeImagePanel);

function greatestCommonDivisor(a, b) {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

function chooseFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  selectedFile = file;
  pickedColors = [];
  renderPickedColors();
  if (typeof syncCustomGradientColors === 'function') syncCustomGradientColors();

  const objectUrl = URL.createObjectURL(file);
  previewImage.onload = () => {
    const naturalWidth = previewImage.naturalWidth;
    const naturalHeight = previewImage.naturalHeight;
    const divisor = greatestCommonDivisor(naturalWidth, naturalHeight);
    const ratioWidth = naturalWidth / divisor;
    const ratioHeight = naturalHeight / divisor;

    const gcd = greatestCommonDivisor(naturalWidth, naturalHeight);
    const exactRatioWidth = naturalWidth / gcd;
    const exactRatioHeight = naturalHeight / gcd;
    const aspectValue = (naturalWidth / naturalHeight).toFixed(4);
    imageMeta.textContent = `${naturalWidth} × ${naturalHeight} px  ·  ${exactRatioWidth}:${exactRatioHeight}  ·  ${aspectValue}`;
    imageMeta.hidden = false;
    previewModes.hidden = false;
    setImagePreviewMode('original');
    analyzeImageCharacter(previewImage);

    displayedNaturalWidth = naturalWidth;
    displayedNaturalHeight = naturalHeight;
    resizeImagePanel();
  };

  previewImage.src = objectUrl;
  document.querySelector('#resultImage')?.setAttribute('src', previewImage.src);
  dropzoneEmpty.hidden = true;
  previewWrap.hidden = false;
  analyzeButton.disabled = false;
  eyedropperButton.disabled = false;
  universalEyedropperButton.disabled = false;
}

analyzeButton.addEventListener('click', async () => {
  if (!selectedFile) return;
  const form = new FormData();
  form.append('image', selectedFile);
  form.append('count', colorCount.value);

  status.className = 'status loading';
  status.innerHTML = '<i></i> Analyzing';
  analyzeButton.disabled = true;

  try {
    const response = await fetch('/api/analyze', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Analysis failed');
    currentData = data;
    renderPalette(data);
  } catch (error) {
    showToast(error.message);
  } finally {
    analyzeButton.disabled = false;
    status.className = 'status';
    status.innerHTML = '<i></i> Complete';
  }
});

function renderPalette(data) {
  emptyState.hidden = true;
  paletteView.hidden = false;
  exportButton.disabled = false;
  document.querySelector('#savePaletteButton')?.removeAttribute('disabled');

  paletteStrip.innerHTML = '';
  colorList.innerHTML = '';
  data.colors.forEach((color, index) => {
    const swatch = document.createElement('button');
    swatch.className = 'palette-swatch';
    swatch.style.background = color.hex;
    swatch.title = `Copy ${color.hex}`;
    swatch.addEventListener('click', () => copyText(color.hex));
    paletteStrip.appendChild(swatch);

    const item = document.createElement('article');
    item.className = 'color-item';
    item.innerHTML = `<strong>${color.hex.toUpperCase()}</strong><span>RGB ${color.rgb.join(', ')} · ${color.percentage}% · ${color.name}</span>`;
    item.addEventListener('click', () => copyText(color.hex));
    colorList.appendChild(item);
  });

  // Adjust list to palette size on wide screens; CSS grid can handle extras.
  document.querySelectorAll('.color-item').forEach((item, index) => {
    item.style.borderRight = index === data.colors.length - 1 ? '0' : '';
  });

  const hueList = data.analysis.hueFamilies.slice(0, 5);
  document.querySelector('#dominantHue').textContent = data.analysis.dominantHue;
  document.querySelector('#hueBars').innerHTML = hueList.map(hue => `
    <div class="hue-row"><span>${hue.name}</span><i style="width:${hue.percentage}%"></i><b>${hue.percentage}%</b></div>
  `).join('');

  const warm = data.analysis.temperature.warm;
  const cool = data.analysis.temperature.cool;
  document.querySelector('#temperatureLabel').textContent = warm >= cool ? 'Warm' : 'Cool';
  document.querySelector('#warmBar').style.width = `${warm}%`;
  document.querySelector('#coolBar').style.width = `${cool}%`;

  document.querySelector('#contrastHint').textContent = data.analysis.contrastHint;
  const values = data.analysis.value;
  document.querySelector('#valueBars').innerHTML = `
    <i class="value-bar" title="Dark ${values.dark}%" style="height:${Math.max(8, values.dark)}%"></i>
    <i class="value-bar" title="Midtone ${values.midtone}%" style="height:${Math.max(8, values.midtone)}%"></i>
    <i class="value-bar" title="Light ${values.light}%" style="height:${Math.max(8, values.light)}%"></i>`;

  const colors = data.colors.map(color => color.hex);
  const gradient = `linear-gradient(135deg, ${colors.join(', ')})`;
  document.querySelector('#gradientPreview').style.background = gradient;
  document.querySelector('#gradientCode').textContent = gradient;
  document.querySelector('#copyGradient').onclick = () => copyText(`background: ${gradient};`);
  document.querySelector('#copySuggestedGradientPng').onclick = () => copyLinearGradientPng(colors, '135deg');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied ${text}`);
  } catch (_) {
    showToast('Copy unavailable');
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 1800);
}

exportButton.addEventListener('click', () => {
  if (!currentData) return;
  const exportData = { ...currentData, pickedColors: [...pickedColors] };
  delete exportData.universalPickedColors;
  const payload = JSON.stringify(exportData, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bonks-hues-palette.json';
  link.click();
  URL.revokeObjectURL(url);
});

savePaletteButton?.addEventListener('click', () => {
  if (!currentData || !selectedFile) return;
  paletteNameInput.value = '';
  saveDialog.showModal();
  paletteNameInput.focus();
});

cancelSaveButton?.addEventListener('click', event => {
  event.preventDefault();
  saveDialog.close();
});

confirmSaveButton?.addEventListener('click', async event => {
  event.preventDefault();
  const name = paletteNameInput.value.trim();
  if (!name) {
    paletteNameInput.focus();
    return;
  }

  const paletteToSave = { ...currentData, pickedColors: [...pickedColors] };
  delete paletteToSave.universalPickedColors;
  const form = new FormData();
  form.append('image', selectedFile);
  form.append('palette', JSON.stringify(paletteToSave));
  form.append('name', name);

  try {
    const response = await fetch('/api/palettes/save', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not save palette');
    saveDialog.close();
    showToast('Palette and image saved');
  } catch (error) {
    showToast(error.message);
  }
});

libraryButton?.addEventListener('click', openLibrary);
closeLibraryButton?.addEventListener('click', () => libraryDialog.close());

async function openLibrary() {
  libraryGrid.innerHTML = '<p>Loading…</p>';
  libraryDialog.showModal();
  try {
    const response = await fetch('/api/palettes');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load library');

    if (!data.palettes.length) {
      libraryGrid.innerHTML = '<p>No saved palettes yet.</p>';
      return;
    }

    libraryGrid.innerHTML = data.palettes.map(item => {
      const palette = JSON.parse(item.palette_json);
      const colors = palette.colors.map(color => `<i style="flex:1;background:${color.hex}"></i>`).join('');
      return `
        <article class="library-card" data-id="${item.id}">
          <img class="library-card-image" src="/static/uploads/${item.image_filename}" alt="${item.name}">
          <div class="library-card-body">
            <strong>${escapeHtml(item.name)}</strong>
            <div class="library-card-colors">${colors}</div>
            <div class="library-card-actions">
              <button type="button" data-action="load">More</button>
              <button type="button" data-action="delete">Delete</button>
            </div>
          </div>
        </article>`;
    }).join('');

    libraryGrid.querySelectorAll('.library-card').forEach(card => {
      card.querySelector('[data-action="load"]').addEventListener('click', () => loadSavedPalette(card.dataset.id));
      card.querySelector('[data-action="delete"]').addEventListener('click', () => deleteSavedPalette(card.dataset.id));
    });
  } catch (error) {
    libraryGrid.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
  }
}

async function loadSavedPalette(id) {
  try {
    const response = await fetch(`/api/palettes/${id}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not open palette');

    const imageResponse = await fetch(data.image_url);
    const imageBlob = await imageResponse.blob();
    const imageFile = new File([imageBlob], data.image_filename, { type: imageBlob.type });
    chooseFile(imageFile);
    pickedColors = Array.isArray(data.palette.pickedColors) ? [...data.palette.pickedColors] : [];
    renderPickedColors();
    syncCustomGradientColors();
    currentData = data.palette;
    renderPalette(data.palette);
    document.querySelector('#savePaletteButton')?.removeAttribute('disabled');
    libraryDialog.close();
    showToast('Analyzing saved image…');

    requestAnimationFrame(() => analyzeButton.click());
  } catch (error) {
    showToast(error.message);
  }
}

async function deleteSavedPalette(id) {
  try {
    const response = await fetch(`/api/palettes/${id}/delete`, { method: 'POST' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not delete palette');
    openLibrary();
  } catch (error) {
    showToast(error.message);
  }
}

function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value;
  return element.innerHTML;
}

document.querySelector('#themeButton').addEventListener('click', () => {
  document.body.classList.toggle('dark');
});

function toggleEyedropperMode(mode) {
  if (mode === 'z' && eyedropperButton.disabled) return;
  if (mode === 'x' && universalEyedropperButton.disabled) return;

  const nextMode = eyedropperMode === mode ? null : mode;
  eyedropperMode = nextMode;
  eyedropperActive = nextMode !== null;

  eyedropperButton.classList.toggle('active', nextMode === 'z');
  universalEyedropperButton.classList.toggle('active', nextMode === 'x');
  previewWrap.classList.toggle('eyedropper-active', eyedropperActive);

  if (nextMode === 'z') showToast('Z eyedropper: click this image');
  else if (nextMode === 'x') showToast('X universal eyedropper: click any image');
  else showToast('Eyedropper off');
}

function toggleEyedropper() { toggleEyedropperMode('z'); }
eyedropperButton?.addEventListener('click', () => toggleEyedropperMode('z'));
universalEyedropperButton?.addEventListener('click', () => toggleEyedropperMode('x'));

document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (!['z', 'x'].includes(key) || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  toggleEyedropperMode(key);
});

previewImage.addEventListener('click', async event => {
  event.preventDefault();
  event.stopPropagation();
  if (!eyedropperActive || !selectedFile) return;

  const rect = previewImage.getBoundingClientRect();
  const scale = Math.min(rect.width / previewImage.naturalWidth, rect.height / previewImage.naturalHeight);
  const renderedWidth = previewImage.naturalWidth * scale;
  const renderedHeight = previewImage.naturalHeight * scale;
  const offsetX = (rect.width - renderedWidth) / 2;
  const offsetY = (rect.height - renderedHeight) / 2;
  const localX = event.clientX - rect.left - offsetX;
  const localY = event.clientY - rect.top - offsetY;

  if (localX < 0 || localY < 0 || localX > renderedWidth || localY > renderedHeight) return;

  const sourceX = Math.max(0, Math.min(previewImage.naturalWidth - 1, Math.floor(localX / scale)));
  const sourceY = Math.max(0, Math.min(previewImage.naturalHeight - 1, Math.floor(localY / scale)));

  const canvas = document.createElement('canvas');
  canvas.width = previewImage.naturalWidth;
  canvas.height = previewImage.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(previewImage, 0, 0);
  const [r, g, b] = context.getImageData(sourceX, sourceY, 1, 1).data;
  const hex = rgbToHex(r, g, b);

  if (eyedropperMode === 'z') addPickedColor(hex);
  if (eyedropperMode === 'x') addUniversalPickedColor(hex);

  eyedropperMode = null;
  eyedropperActive = false;
  eyedropperButton.classList.remove('active');
  universalEyedropperButton.classList.remove('active');
  previewWrap.classList.remove('eyedropper-active');
});

function rgbToHex(r, g, b) {
  const toHex = value => value.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function renderPickedColors(lastPicked) {
  if (!pickedColors.length) {
    pickedColorsList.innerHTML = '<p>Use the eyedropper on the image to add colors.</p>';
    customColorValue.textContent = 'Select from image';
    return;
  }

  pickedColorsList.innerHTML = pickedColors.map((color, index) => `
    <div class="picked-color" data-index="${index}">
      <button class="picked-color-copy" type="button" data-color="${color}" title="Copy ${color}">
        <i style="background:${color}"></i><code>${color}</code>
      </button>
      <button class="picked-color-remove" type="button" data-index="${index}" aria-label="Remove ${color}" title="Remove ${color}">×</button>
    </div>
  `).join('');

  pickedColorsList.querySelectorAll('.picked-color-copy').forEach(item => {
    item.addEventListener('click', () => copyText(item.dataset.color));
  });
  pickedColorsList.querySelectorAll('.picked-color-remove').forEach(item => {
    item.addEventListener('click', () => {
      pickedColors.splice(Number(item.dataset.index), 1);
      renderPickedColors();
      syncCustomGradientColors();
    });
  });
  customColorValue.textContent = lastPicked || pickedColors[pickedColors.length - 1];
}

function addPickedColor(hex) {
  if (!pickedColors.includes(hex)) pickedColors.push(hex);
  renderPickedColors(hex);
  syncCustomGradientColors();
  showToast(`Picked ${hex}`);
}

clearPickedColors.addEventListener('click', () => {
  pickedColors = [];
  renderPickedColors();
  syncCustomGradientColors();
});

function renderUniversalPickedColors(lastPicked) {
  if (!universalPickedColors.length) {
    universalPickedColorsList.innerHTML = '<p>Use the eyedropper on the image to add universal colors.</p>';
    universalColorValue.textContent = 'Select from image';
    return;
  }

  universalPickedColorsList.innerHTML = universalPickedColors.map((color, index) => `
    <div class="picked-color" data-index="${index}">
      <button class="picked-color-copy" type="button" data-color="${color}" title="Copy ${color}">
        <i style="background:${color}"></i><code>${color}</code>
      </button>
      <button class="picked-color-remove" type="button" data-index="${index}" aria-label="Remove ${color}" title="Remove ${color}">×</button>
    </div>
  `).join('');

  universalPickedColorsList.querySelectorAll('.picked-color-copy').forEach(item => {
    item.addEventListener('click', () => copyText(item.dataset.color));
  });
  universalPickedColorsList.querySelectorAll('.picked-color-remove').forEach(item => {
    item.addEventListener('click', () => {
      universalPickedColors.splice(Number(item.dataset.index), 1);
      renderUniversalPickedColors();
      syncCustomGradientColors();
    });
  });
  universalColorValue.textContent = lastPicked || universalPickedColors[universalPickedColors.length - 1];
}

function addUniversalPickedColor(hex) {
  if (!universalPickedColors.includes(hex)) universalPickedColors.push(hex);
  renderUniversalPickedColors(hex);
  syncCustomGradientColors();
  showToast(`Picked ${hex}`);
}

clearUniversalColors.addEventListener('click', () => {
  universalPickedColors = [];
  renderUniversalPickedColors();
  syncCustomGradientColors();
});

eyedropperButton?.addEventListener('click', () => {
  if (eyedropperButton.disabled) return;
  eyedropperActive = !eyedropperActive;
  eyedropperButton.classList.toggle('active', eyedropperActive);
  previewWrap.classList.toggle('eyedropper-active', eyedropperActive);
  showToast(eyedropperActive ? 'Click the image to pick a color (Z to turn off)' : 'Eyedropper off');
});

document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'z' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable) return;

  event.preventDefault();
  toggleEyedropper();
});

previewImage.addEventListener('click', async event => {
  event.preventDefault();
  event.stopPropagation();
  if (!eyedropperActive || !selectedFile) return;

  const rect = previewImage.getBoundingClientRect();
  const scale = Math.min(rect.width / previewImage.naturalWidth, rect.height / previewImage.naturalHeight);
  const renderedWidth = previewImage.naturalWidth * scale;
  const renderedHeight = previewImage.naturalHeight * scale;
  const offsetX = (rect.width - renderedWidth) / 2;
  const offsetY = (rect.height - renderedHeight) / 2;
  const localX = event.clientX - rect.left - offsetX;
  const localY = event.clientY - rect.top - offsetY;

  if (localX < 0 || localY < 0 || localX > renderedWidth || localY > renderedHeight) return;

  const sourceX = Math.max(0, Math.min(previewImage.naturalWidth - 1, Math.floor(localX / scale)));
  const sourceY = Math.max(0, Math.min(previewImage.naturalHeight - 1, Math.floor(localY / scale)));

  const canvas = document.createElement('canvas');
  canvas.width = previewImage.naturalWidth;
  canvas.height = previewImage.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(previewImage, 0, 0);
  const [r, g, b] = context.getImageData(sourceX, sourceY, 1, 1).data;
  const hex = rgbToHex(r, g, b);

  if (eyedropperMode === 'z') addPickedColor(hex);
  if (eyedropperMode === 'x') addUniversalPickedColor(hex);

  eyedropperMode = null;
  eyedropperActive = false;
  eyedropperButton.classList.remove('active');
  universalEyedropperButton.classList.remove('active');
  previewWrap.classList.remove('eyedropper-active');
});

const featureTabs = document.querySelectorAll('.feature-tab');
const studioFeature = document.querySelector('#studioFeature');
const harmonyFeature = document.querySelector('#harmonyFeature');
const communityFeature = document.querySelector('#communityFeature');

featureTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const feature = tab.dataset.feature;
    featureTabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle('active', active);
      item.setAttribute('aria-selected', String(active));
    });
    studioFeature.hidden = feature !== 'studio';
    harmonyFeature.hidden = feature !== 'harmony';
    communityFeature.hidden = feature !== 'community';
    if (feature === 'community') loadCommunityPosts();
  });
});

let harmonyHue = 8;
let harmonySaturation = 82;
let harmonyLightness = 64;
let harmonyType = 'complementary';

const colorWheel = document.querySelector('#colorWheel');
const wheelSelector = document.querySelector('#wheelSelector');
const baseColorInput = document.querySelector('#baseColorInput');
const baseColorValue = document.querySelector('#baseColorValue');
const saturationInput = document.querySelector('#saturationInput');
const saturationOutput = document.querySelector('#saturationOutput');
const lightnessInput = document.querySelector('#lightnessInput');
const lightnessOutput = document.querySelector('#lightnessOutput');
const harmonicTriangle = document.querySelector('#harmonicTriangle');
const triangleRule = document.querySelector('#triangleRule');

function normalizeHue(hue) {
  return ((hue % 360) + 360) % 360;
}

function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  const delta = max - min;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }

  return [normalizeHue(Math.round(h)), Math.round(s * 100), Math.round(l * 100)];
}

function hslToHex(h, s, l) {
  h = normalizeHue(h);
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = value => Math.round((value + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function generateHarmonyColors() {
  const h = harmonyHue;
  const s = harmonySaturation;
  const l = harmonyLightness;

  if (harmonyType === 'analogous') {
    return [-60, -30, 0, 30, 60].map(offset => hslToHex(h + offset, s, l));
  }
  if (harmonyType === 'triadic' || harmonyType === 'triangle') {
    return [0, 120, 240].map(offset => hslToHex(h + offset, s, l));
  }
  if (harmonyType === 'split') {
    return [0, 150, 210, 150, 210].map((offset, index) => hslToHex(h + offset, s, index > 2 ? Math.max(20, l - 12) : l));
  }
  if (harmonyType === 'tetradic') {
    return [0, 60, 180, 240, 300].map(offset => hslToHex(h + offset, s, l));
  }
  if (harmonyType === 'monochromatic') {
    return [l - 28, l - 14, l, l + 14, l + 28].map(light => hslToHex(h, s, light));
  }
  return [0, 180, 0, 180, 0].map((offset, index) => hslToHex(h + offset, s, index === 2 || index === 4 ? Math.max(20, l - 14) : l));
}

function updateHarmonyWheelPosition() {
  const angle = harmonyHue * Math.PI / 180;
  const radius = harmonySaturation / 100 * 47;
  const left = 50 + Math.sin(angle) * radius;
  const top = 50 - Math.cos(angle) * radius;
  wheelSelector.style.left = `${left}%`;
  wheelSelector.style.top = `${top}%`;
}

function renderHarmony() {
  const baseHex = hslToHex(harmonyHue, harmonySaturation, harmonyLightness);
  baseColorInput.value = baseHex.toLowerCase();
  baseColorValue.textContent = baseHex;
  saturationInput.value = String(harmonySaturation);
  saturationOutput.textContent = `${harmonySaturation}%`;
  lightnessInput.value = String(harmonyLightness);
  lightnessOutput.textContent = `${harmonyLightness}%`;
  wheelSelector.style.setProperty('--wheel-base', baseHex);
  wheelSelector.style.background = baseHex;
  updateHarmonyWheelPosition();

  const triangleActive = harmonyType === 'triangle';
  harmonicTriangle.classList.toggle('active', triangleActive);
  triangleRule.hidden = !triangleActive;
  if (triangleActive) harmonicTriangle.style.transform = `rotate(${harmonyHue}deg)`;

  const colors = generateHarmonyColors();
  const preview = document.querySelector('#harmonyPalettePreview');
  preview.innerHTML = colors.map(color => `<button class="harmony-swatch" type="button" data-color="${color}" style="background:${color}" title="Copy ${color}" aria-label="Copy ${color}"></button>`).join('');
  preview.querySelectorAll('.harmony-swatch').forEach(item => item.addEventListener('click', () => copyText(item.dataset.color)));

  document.querySelector('#harmonyColorList').innerHTML = colors.map(color => `
    <button class="harmony-color-item" type="button" data-color="${color}" title="Copy ${color}">
      <i style="background:${color}"></i><code>${color}</code>
    </button>
  `).join('');
  document.querySelector('#harmonyColorList').querySelectorAll('.harmony-color-item').forEach(item => item.addEventListener('click', () => copyText(item.dataset.color)));

  const gradient = `linear-gradient(135deg, ${colors.join(', ')})`;
  document.querySelector('#harmonyGradientPreview').style.background = gradient;
  document.querySelector('#harmonyGradientCode').textContent = gradient;
  document.querySelector('#copyHarmonyPalette').onclick = () => copyText(colors.join(', '));
  document.querySelector('#copyHarmonyGradient').onclick = () => copyText(`background: ${gradient};`);
  document.querySelector('#copyHarmonyGradientPng').onclick = () => copyLinearGradientPng(colors, '135deg');
}

function pickFromWheel(event) {
  const rect = colorWheel.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const radius = rect.width / 2 - 8;
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (distance < 2) {
    harmonySaturation = 0;
  } else {
    harmonyHue = normalizeHue(Math.round(Math.atan2(dx, -dy) * 180 / Math.PI));
    harmonySaturation = Math.round(Math.min(1, distance / radius) * 100);
  }
  renderHarmony();
}

let wheelDragging = false;
colorWheel.addEventListener('pointerdown', event => {
  wheelDragging = true;
  try { colorWheel.setPointerCapture(event.pointerId); } catch (_) {}
  pickFromWheel(event);
});
colorWheel.addEventListener('pointermove', event => { if (wheelDragging) pickFromWheel(event); });
colorWheel.addEventListener('pointerup', () => { wheelDragging = false; });
colorWheel.addEventListener('pointercancel', () => { wheelDragging = false; });

baseColorInput.addEventListener('input', () => {
  [harmonyHue, harmonySaturation, harmonyLightness] = hexToHsl(baseColorInput.value);
  renderHarmony();
});
saturationInput.addEventListener('input', () => { harmonySaturation = Number(saturationInput.value); renderHarmony(); });
lightnessInput.addEventListener('input', () => { harmonyLightness = Number(lightnessInput.value); renderHarmony(); });

colorWheel.addEventListener('keydown', event => {
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'ArrowLeft') harmonyHue = normalizeHue(harmonyHue - 2);
  if (event.key === 'ArrowRight') harmonyHue = normalizeHue(harmonyHue + 2);
  if (event.key === 'ArrowUp') harmonySaturation = Math.min(100, harmonySaturation + 2);
  if (event.key === 'ArrowDown') harmonySaturation = Math.max(0, harmonySaturation - 2);
  renderHarmony();
});

document.querySelectorAll('.harmony-type').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.harmony-type').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    harmonyType = button.dataset.harmony;
    renderHarmony();
  });
});

renderHarmony();

function hslCss(hue, saturation = 72, lightness = 58) {
  return `hsla(${hue}, ${saturation}%, ${lightness}%, 1)`;
}

function updateColorGrade() {
  const hue = Number(document.querySelector('#gradeHueInput').value);
  const saturation = Number(document.querySelector('#gradeSaturationInput').value);
  const brightness = Number(document.querySelector('#gradeBrightnessInput').value);
  const contrast = Number(document.querySelector('#gradeContrastInput').value);
  const overlay = Number(document.querySelector('#gradeOverlayInput').value);
  const overlayHue = Number(document.querySelector('#gradeOverlayHueInput').value);
  const direction = document.querySelector('#gradeDirectionInput').value;

  document.querySelector('#gradeHueOutput').textContent = `${hue > 0 ? '+' : ''}${hue}°`;
  document.querySelector('#gradeSaturationOutput').textContent = `${saturation}%`;
  document.querySelector('#gradeBrightnessOutput').textContent = `${brightness}%`;
  document.querySelector('#gradeContrastOutput').textContent = `${contrast}%`;
  document.querySelector('#gradeOverlayOutput').textContent = `${overlay}%`;
  document.querySelector('#gradeOverlayHueOutput').textContent = `${overlayHue}°`;

  previewImage.style.filter = `hue-rotate(${hue}deg) saturate(${saturation}%) brightness(${brightness}%) contrast(${contrast}%)`;
  const startHue = overlayHue;
  const endHue = (overlayHue + 150) % 360;
  previewGradientOverlay.style.opacity = String(overlay / 100);
  previewGradientOverlay.style.background = `linear-gradient(${direction}, ${hslCss(startHue, 75, 58)}, ${hslCss(endHue, 65, 48)})`;
}

function setImagePreviewMode(mode) {
  document.querySelectorAll('.preview-mode').forEach(button => {
    button.classList.toggle('active', button.dataset.mode === mode);
  });

  previewWrap.classList.remove('preview-grayscale', 'preview-contrast', 'preview-sepia', 'preview-warm', 'preview-cool', 'preview-gradient');
  previewImage.style.filter = '';
  previewGradientOverlay.style.opacity = '0';
  document.querySelector('#colorGradeControls').hidden = mode !== 'gradient';

  if (mode !== 'original') previewWrap.classList.add(`preview-${mode}`);
  if (mode === 'gradient') updateColorGrade();
}

document.querySelectorAll('.preview-mode').forEach(button => {
  button.addEventListener('click', () => setImagePreviewMode(button.dataset.mode));
});

function analyzeImageCharacter(image) {
  if (!image.naturalWidth) return;
  const canvas = document.createElement('canvas');
  const size = 120;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);

  const pixels = context.getImageData(0, 0, size, size).data;
  let red = 0, green = 0, blue = 0, saturationTotal = 0, luminanceTotal = 0;
  let warm = 0, cool = 0, chromatic = 0;
  const luminanceValues = [];
  const count = pixels.length / 4;

  for (let index = 0; index < pixels.length; index += 4) {
    const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
    red += r; green += g; blue += b;
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    luminanceValues.push(luminance);
    luminanceTotal += luminance;

    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    saturationTotal += saturation;
    const hsl = rgbToHsl(r, g, b);
    if (hsl[1] > 12) chromatic++;
    if (hsl[0] <= 70 || hsl[0] >= 300) warm++; else cool++;
  }

  const averageRgb = [Math.round(red / count), Math.round(green / count), Math.round(blue / count)];
  const averageHex = rgbToHex(...averageRgb);
  const averageHsl = rgbToHsl(...averageRgb);
  const averageLuminance = luminanceTotal / count;
  const averageSaturation = Math.round((saturationTotal / count) * 100);
  let variance = 0;
  luminanceValues.forEach(value => { variance += (value - averageLuminance) ** 2; });
  const contrast = Math.max(0, Math.min(100, Math.round(Math.sqrt(variance / luminanceValues.length) * 200)));

  document.querySelector('#averageColorSwatch').style.background = averageHex;
  document.querySelector('#averageColorValue').textContent = averageHex;
  document.querySelector('#averageColorName').textContent = nameHslColor(...averageHsl);

  const chromaticPercent = Math.round(chromatic / count * 100);
  const warmPercent = Math.round(warm / (warm + cool) * 100);
  const characterLabel = averageSaturation >= 55 ? 'Vivid' : averageSaturation >= 25 ? 'Balanced' : 'Muted';
  document.querySelector('#imageCharacterLabel').textContent = characterLabel;
  document.querySelector('#characterBars').innerHTML = `
    <div class="character-row"><span>Saturation</span><i style="width:${averageSaturation}%"></i><b>${averageSaturation}%</b></div>
    <div class="character-row"><span>Chromatic</span><i style="width:${chromaticPercent}%"></i><b>${chromaticPercent}%</b></div>
    <div class="character-row"><span>Warmth</span><i style="width:${warmPercent}%"></i><b>${warmPercent}%</b></div>`;

  const contrastLabel = contrast >= 55 ? 'Striking' : contrast >= 35 ? 'Moderate' : 'Soft';
  document.querySelector('#contrastRangeLabel').textContent = `${contrastLabel} · ${contrast}%`;
  document.querySelectorAll('#contrastScale i').forEach((bar, index) => {
    bar.style.opacity = index <= Math.round(contrast / 20) ? '1' : '.18';
  });
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  const l = (max + min) / 2;
  const delta = max - min;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  if (delta !== 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return [((h + 360) % 360), Math.round(s * 100), Math.round(l * 100)];
}

function nameHslColor(h, s, l) {
  if (s < 12) return l < 20 ? 'Black' : l > 82 ? 'White' : 'Gray';
  if (h < 15 || h >= 345) return 'Red';
  if (h < 45) return 'Orange';
  if (h < 70) return 'Yellow';
  if (h < 165) return 'Green';
  if (h < 195) return 'Cyan';
  if (h < 255) return 'Blue';
  if (h < 290) return 'Purple';
  if (h < 345) return 'Pink';
  return 'Red';
}

// Attach live input/change listeners to all custom color-grade controls and restore reset behavior.
['gradeHueInput','gradeSaturationInput','gradeBrightnessInput','gradeContrastInput','gradeOverlayInput','gradeOverlayHueInput'].forEach(id => {
  document.querySelector(`#${id}`).addEventListener('input', updateColorGrade);
});
document.querySelector('#gradeDirectionInput').addEventListener('change', updateColorGrade);
document.querySelector('#resetColorGrade').addEventListener('click', () => {
  document.querySelector('#gradeHueInput').value = '0';
  document.querySelector('#gradeSaturationInput').value = '100';
  document.querySelector('#gradeBrightnessInput').value = '100';
  document.querySelector('#gradeContrastInput').value = '100';
  document.querySelector('#gradeOverlayInput').value = '35';
  document.querySelector('#gradeOverlayHueInput').value = '210';
  document.querySelector('#gradeDirectionInput').value = '135deg';
  updateColorGrade();
});

async function renderEditedImage() {
  if (!previewImage.complete || !previewImage.naturalWidth) throw new Error('Upload an image first');

  const canvas = document.createElement('canvas');
  canvas.width = previewImage.naturalWidth;
  canvas.height = previewImage.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  const activeMode = document.querySelector('.preview-mode.active')?.dataset.mode || 'original';
  const filters = {
    original: 'none',
    grayscale: 'grayscale(1)',
    contrast: 'contrast(1.55)',
    sepia: 'sepia(.82) contrast(.95)',
    warm: 'sepia(.28) saturate(1.18) hue-rotate(-8deg)',
    cool: 'sepia(.15) saturate(1.12) hue-rotate(145deg)'
  };

  if (activeMode === 'gradient') {
    context.filter = `hue-rotate(${document.querySelector('#gradeHueInput').value}deg) saturate(${document.querySelector('#gradeSaturationInput').value}%) brightness(${document.querySelector('#gradeBrightnessInput').value}%) contrast(${document.querySelector('#gradeContrastInput').value}%)`;
  } else {
    context.filter = filters[activeMode] || 'none';
  }

  context.drawImage(previewImage, 0, 0, canvas.width, canvas.height);
  context.filter = 'none';

  if (activeMode === 'gradient') {
    const overlay = Number(document.querySelector('#gradeOverlayInput').value) / 100;
    if (overlay > 0) {
      const overlayHue = Number(document.querySelector('#gradeOverlayHueInput').value);
      const direction = document.querySelector('#gradeDirectionInput').value;
      let gradient;
      if (direction === '90deg') gradient = context.createLinearGradient(0, 0, canvas.width, 0);
      else if (direction === '0deg') gradient = context.createLinearGradient(0, 0, 0, canvas.height);
      else if (direction === '180deg') gradient = context.createLinearGradient(0, canvas.height, 0, 0);
      else gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);

      gradient.addColorStop(0, `hsl(${overlayHue} 75% 58%)`);
      gradient.addColorStop(1, `hsl(${(overlayHue + 150) % 360} 65% 48%)`);
      context.globalAlpha = overlay;
      context.fillStyle = gradient;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalAlpha = 1;
    }
  }

  return { canvas, activeMode };
}

async function downloadEditedImage() {
  try {
    const { canvas, activeMode } = await renderEditedImage();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bonks-hues-${activeMode}.png`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Edited image downloaded');
  } catch (error) {
    showToast(error.message);
  }
}

async function saveEditedImage() {
  try {
    const { canvas, activeMode } = await renderEditedImage();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
    const form = new FormData();
    form.append('image', blob, `bonks-hues-${activeMode}.png`);
    form.append('name', `${activeMode === 'gradient' ? 'Color graded' : activeMode} image`);
    form.append('metadata', JSON.stringify({ mode: activeMode, hue: document.querySelector('#gradeHueInput')?.value, saturation: document.querySelector('#gradeSaturationInput')?.value, brightness: document.querySelector('#gradeBrightnessInput')?.value, contrast: document.querySelector('#gradeContrastInput')?.value, overlay: document.querySelector('#gradeOverlayInput')?.value, overlayHue: document.querySelector('#gradeOverlayHueInput')?.value, direction: document.querySelector('#gradeDirectionInput')?.value }));

    const response = await fetch('/api/edited-images/save', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not save edited image');
    showToast('Edited image saved to your account');
  } catch (error) {
    showToast(error.message);
  }
}

document.querySelector('#downloadEditedImage')?.addEventListener('click', downloadEditedImage);
document.querySelector('#saveEditedImage')?.addEventListener('click', saveEditedImage);

let communityPosts = [];
let activeCommunityCategory = 'all';

async function loadCommunityPosts() {
  const feed = document.querySelector('#communityFeed');
  if (!feed) return;
  feed.innerHTML = '<p class="community-loading">Loading community posts…</p>';

  try {
    const response = await fetch('/api/community/posts');
    const posts = await response.json();
    if (!response.ok) throw new Error(posts.error || 'Could not load community posts');
    communityPosts = posts;
    document.querySelector('#communityPostCount').textContent = `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`;
    renderCommunityPosts();
  } catch (error) {
    feed.innerHTML = `<p class="community-empty">${escapeHtml(error.message)}</p>`;
  }
}

function formatCommunityDate(value) {
  const date = new Date(`${value}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderCommunityPosts() {
  const feed = document.querySelector('#communityFeed');
  const filtered = activeCommunityCategory === 'all'
    ? communityPosts
    : communityPosts.filter(post => post.category === activeCommunityCategory);

  if (!filtered.length) {
    feed.innerHTML = '<p class="community-empty">No posts in this category yet. Start the conversation!</p>';
    return;
  }

  const categoryLabels = {
    recommendation: 'Recommendation',
    palette: 'Palette idea',
    feedback: 'Website feedback',
    artist: 'Artist note'
  };

  feed.innerHTML = filtered.map(post => `
    <article class="community-post">
      <header>
        <div>
          <span class="community-post-category">${categoryLabels[post.category] || post.category}</span>
          <strong>${escapeHtml(post.title)}</strong>
        </div>
        <small>${escapeHtml(post.author)} · ${formatCommunityDate(post.createdAt)}</small>
      </header>
      <p>${escapeHtml(post.body).replace(/\n/g, '<br>')}</p>
      <footer>
        <button class="community-like ${post.liked ? 'active' : ''}" type="button" data-post-id="${post.id}" title="Like post">
          <span>${post.liked ? '♥' : '♡'}</span> <b>${post.likes || 0}</b>
        </button>
      </footer>
    </article>
  `).join('');

  feed.querySelectorAll('.community-like').forEach(button => {
    button.addEventListener('click', () => toggleCommunityLike(button.dataset.postId, button));
  });
}

document.querySelectorAll('.community-category').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.community-category').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    activeCommunityCategory = button.dataset.category;
    renderCommunityPosts();
  });
});

async function toggleCommunityLike(postId, button) {
  const post = communityPosts.find(item => item.id === Number(postId));
  if (!post) return;
  const endpoint = post.liked ? 'unlike' : 'like';

  try {
    const response = await fetch(`/api/community/posts/${postId}/${endpoint}`, { method: 'POST' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not update like');
    post.liked = !post.liked;
    post.likes = Math.max(0, (post.likes || 0) + (post.liked ? 1 : -1));
    renderCommunityPosts();
  } catch (error) {
    showToast(error.message);
  }
}

document.querySelector('#communityPostForm')?.addEventListener('submit', async event => {
  event.preventEvent?.();
  event.preventDefault();
  const form = new FormData();
  form.append('title', document.querySelector('#communityPostTitle').value.trim());
  form.append('body', document.querySelector('#communityPostBody').value.trim());
  form.append('category', document.querySelector('#communityPostCategory').value);

  try {
    const response = await fetch('/api/community/posts', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not publish post');
    event.target.reset();
    showToast('Post published');
    await loadCommunityPosts();
  } catch (error) {
    showToast(error.message);
  }
});

function getCustomGradientSourceColors() {
  if (customGradientSource === 'universal') return [...universalPickedColors];
  if (customGradientSource === 'combined') {
    return [...new Set([...pickedColors, ...universalPickedColors])];
  }
  return [...pickedColors];
}

function syncCustomGradientColors() {
  const sourceColors = getCustomGradientSourceColors();
  customGradientColors = sourceColors.filter(color => customGradientColors.includes(color)).concat(
    sourceColors.filter(color => !customGradientColors.includes(color))
  );
  renderCustomGradient();
}

function renderCustomGradient() {
  const preview = document.querySelector('#customGradientPreview');
  const code = document.querySelector('#customGradientCode');
  const colorList = document.querySelector('#customGradientColors');
  const direction = document.querySelector('#customGradientDirection').value;

  if (!customGradientColors.length) {
    preview.innerHTML = '<span>Select picked colors to begin</span>';
    preview.style.background = '';
    code.textContent = `linear-gradient(${direction}, transparent)`;
    colorList.innerHTML = '';
    return;
  }

  const gradient = `linear-gradient(${direction}, ${customGradientColors.join(', ')})`;
  preview.innerHTML = '';
  preview.style.background = gradient;
  code.textContent = gradient;

  colorList.innerHTML = customGradientColors.map((color, index) => `
    <div class="custom-gradient-color" data-index="${index}">
      <button class="custom-gradient-color-copy" type="button" data-color="${color}" title="Copy ${color}">
        <i style="background:${color}"></i><code>${color}</code>
      </button>
      <button class="custom-gradient-color-up" type="button" data-index="${index}" title="Move earlier" aria-label="Move ${color} earlier">↑</button>
      <button class="custom-gradient-color-down" type="button" data-index="${index}" title="Move later" aria-label="Move ${color} later">↓</button>
      <button class="custom-gradient-color-remove" type="button" data-index="${index}" title="Remove ${color}" aria-label="Remove ${color}">×</button>
    </div>
  `).join('');

  colorList.querySelectorAll('.custom-gradient-color-copy').forEach(button => {
    button.addEventListener('click', () => copyText(button.dataset.color));
  });
  colorList.querySelectorAll('.custom-gradient-color-up').forEach(button => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.index);
      if (index === 0) return;
      [customGradientColors[index - 1], customGradientColors[index]] = [customGradientColors[index], customGradientColors[index - 1]];
      renderCustomGradient();
    });
  });
  colorList.querySelectorAll('.custom-gradient-color-down').forEach(button => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.index);
      if (index >= customGradientColors.length - 1) return;
      [customGradientColors[index], customGradientColors[index + 1]] = [customGradientColors[index + 1], customGradientColors[index]];
      renderCustomGradient();
    });
  });
  colorList.querySelectorAll('.custom-gradient-color-remove').forEach(button => {
    button.addEventListener('click', () => {
      customGradientColors.splice(Number(button.dataset.index), 1);
      renderCustomGradient();
      showToast('Color removed from gradient');
    });
  });
}

document.querySelectorAll('.custom-gradient-source').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.custom-gradient-source').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    customGradientSource = button.dataset.source;
    customGradientColors = getCustomGradientSourceColors();
    renderCustomGradient();
  });
});

document.querySelector('#customGradientDirection').addEventListener('change', renderCustomGradient);
document.querySelector('#copyCustomGradient').addEventListener('click', () => {
  if (!customGradientColors.length) {
    showToast('Add picked colors first');
    return;
  }
  const direction = document.querySelector('#customGradientDirection').value;
  copyLinearGradientPng(customGradientColors, direction);
});
document.querySelector('#clearCustomGradient').addEventListener('click', () => {
  customGradientColors = [];
  renderCustomGradient();
  showToast('Gradient builder cleared');
});

renderCustomGradient();

async function copyLinearGradientPng(colors, direction = '135deg') {
  if (!colors?.length) {
    showToast('Add at least one color first');
    return;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 900;
    const context = canvas.getContext('2d');

    let gradient;
    if (direction === '90deg') gradient = context.createLinearGradient(0, 0, canvas.width, 0);
    else if (direction === '0deg') gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    else if (direction === '180deg') gradient = context.createLinearGradient(0, canvas.height, 0, 0);
    else gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);

    colors.forEach((color, index) => {
      gradient.addColorStop(colors.length === 1 ? 0 : index / (colors.length - 1), color);
    });
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
    if (!blob) throw new Error('Could not create PNG');

    if (navigator.clipboard?.write && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('Gradient PNG copied');
    } else {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'bonks-hues-gradient.png';
      link.click();
      URL.revokeObjectURL(url);
      showToast('PNG download started');
    }
  } catch (_) {
    showToast('PNG copy unavailable here');
  }
}
