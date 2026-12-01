import { removeBackground } from '@imgly/background-removal';
import './style.css';

const $ = (selector) => document.querySelector(selector);
const fileInput = $('#file-input');
const dropZone = $('#drop-zone');
const uploadSection = $('.hero');
const editorSection = $('#editor-section');
const originalImg = $('#original-img');
const resultImg = $('#result-img');
const originalLayer = $('#original-image');
const resultLayer = $('#result-image');
const compareRange = $('#compare-range');
const stage = $('#preview-stage');
const overlay = $('#processing-overlay');
const progressBar = $('#progress-bar');
const progressTitle = $('#progress-title');
const progressDetail = $('#progress-detail');
const statusPill = $('#status-pill');
const statusText = $('#status-text');
const downloadButton = $('#download-button');
const errorMessage = $('#error-message');
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
let originalUrl = '';
let resultUrl = '';
let currentFile = null;
let processId = 0;
let zoom = 100;
let offsetX = 0;
let offsetY = 0;

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function clearError() {
  errorMessage.hidden = true;
  errorMessage.textContent = '';
}

function setProcessing(isProcessing, message = '') {
  overlay.hidden = !isProcessing;
  statusPill.classList.toggle('is-processing', isProcessing);
  statusPill.classList.toggle('is-ready', !isProcessing && Boolean(resultUrl));
  statusText.textContent = isProcessing ? 'Working on it' : (resultUrl ? 'Ready to download' : 'Needs attention');
  downloadButton.disabled = isProcessing || !resultUrl;
  if (message) progressDetail.textContent = message;
  compareRange.disabled = isProcessing || !resultUrl;
}

function setZoom(nextZoom) {
  zoom = Math.max(70, Math.min(150, nextZoom));
  $('#zoom-range').value = zoom;
  $('#zoom-value').textContent = `${zoom}%`;
  updateImageTransform();
}

function updateImageTransform() {
  const transform = `translate(${offsetX}px, ${offsetY}px) scale(${zoom / 100})`;
  originalLayer.style.transform = transform;
  resultLayer.style.transform = transform;
}

function openEditor(file) {
  if (!file) return;
  clearError();
  if (!ACCEPTED_TYPES.includes(file.type)) {
    showError('Please choose a PNG, JPG, WEBP, or AVIF image.');
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    showError('This image is larger than 20 MB. Choose a smaller file to continue.');
    return;
  }
  if (file.size === 0) {
    showError('This file appears to be empty. Choose another image.');
    return;
  }

  processId += 1;
  const thisProcess = processId;
  currentFile = file;
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  originalUrl = URL.createObjectURL(file);
  resultUrl = '';
  originalImg.src = originalUrl;
  resultImg.removeAttribute('src');
  resultLayer.style.clipPath = 'inset(0 0 0 100%)';
  originalLayer.style.clipPath = 'none';
  compareRange.value = 0;
  compareRange.disabled = true;
  $('#file-name').textContent = file.name;
  $('#file-size').textContent = formatBytes(file.size);
  $('#zoom-range').value = '100';
  offsetX = 0;
  offsetY = 0;
  setZoom(100);
  uploadSection.hidden = true;
  editorSection.hidden = false;
  editorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  progressTitle.textContent = 'Removing background…';
  progressDetail.textContent = 'Preparing your image';
  progressBar.style.width = '4%';
  setProcessing(true);

  removeBackground(file, {
    model: 'medium',
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => {
      if (thisProcess !== processId || !total) return;
      const percent = Math.max(5, Math.min(92, Math.round((current / total) * 100)));
      progressBar.style.width = `${percent}%`;
      progressDetail.textContent = key.toLowerCase().includes('fetch') ? 'Getting the cutout ready' : 'Finding the edges';
    },
  }).then((blob) => {
    if (thisProcess !== processId) return;
    if (!(blob instanceof Blob) || !blob.size) throw new Error('The image could not be processed.');
    resultUrl = URL.createObjectURL(blob);
    resultImg.src = resultUrl;
    resultImg.onload = () => {
      if (thisProcess !== processId) return;
      progressBar.style.width = '100%';
      setProcessing(false);
      compareRange.disabled = false;
      $('#status-text').textContent = 'Ready to download';
      updateComparison();
    };
    resultImg.onerror = () => {
      if (thisProcess === processId) showProcessingError('The result could not be displayed. Please try another image.');
    };
  }).catch((error) => {
    if (thisProcess !== processId) return;
    console.error('Background removal failed:', error);
    const detail = /fetch|network|load/i.test(error?.message || '')
      ? 'Could not load the processing files. Check your internet connection and try again.'
      : 'We couldn’t process this image. Try a different image or a smaller file.';
    showProcessingError(detail);
  });
}

function showProcessingError(message) {
  setProcessing(false);
  statusPill.classList.remove('is-ready');
  statusPill.classList.add('has-error');
  statusText.textContent = 'Could not process';
  progressTitle.textContent = 'That didn’t work';
  progressDetail.textContent = message;
  progressBar.style.width = '0%';
  showError(message);
}

function updateComparison() {
  const amount = Number(compareRange.value);
  originalLayer.style.clipPath = amount <= 0 ? 'inset(0 0 0 100%)' : `inset(0 0 0 ${amount}%)`;
  resultLayer.style.clipPath = amount >= 100 ? 'inset(0 0 0 100%)' : `inset(0 ${100 - amount}% 0 0)`;
  stage.style.setProperty('--comparison-position', `${amount}%`);
}

function useFile(file) {
  if (file) openEditor(file);
}

$('#browse-button').addEventListener('click', (event) => { event.stopPropagation(); fileInput.click(); });
$('#upload-button').addEventListener('click', (event) => { event.stopPropagation(); fileInput.click(); });
$('#change-image').addEventListener('click', () => fileInput.click());
dropZone.addEventListener('click', (event) => {
  if (event.target.closest('button')) return;
  fileInput.click();
});
dropZone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.click(); }
});
fileInput.addEventListener('change', (event) => {
  useFile(event.target.files?.[0]);
  event.target.value = '';
});

['dragenter', 'dragover'].forEach((name) => dropZone.addEventListener(name, (event) => {
  event.preventDefault();
  dropZone.classList.add('is-dragging');
}));
['dragleave', 'drop'].forEach((name) => dropZone.addEventListener(name, (event) => {
  event.preventDefault();
  dropZone.classList.remove('is-dragging');
}));
dropZone.addEventListener('drop', (event) => useFile(event.dataTransfer?.files?.[0]));

document.addEventListener('paste', (event) => {
  const items = [...(event.clipboardData?.items || [])];
  const imageItem = items.find((item) => item.type.startsWith('image/'));
  if (!imageItem) return;
  event.preventDefault();
  const file = imageItem.getAsFile();
  if (file) {
    const extension = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
    useFile(new File([file], `pasted-image.${extension}`, { type: file.type }));
  }
});

compareRange.addEventListener('input', updateComparison);
$('#zoom-range').addEventListener('input', (event) => setZoom(Number(event.target.value)));
$('#zoom-out').addEventListener('click', () => setZoom(zoom - 10));
$('#zoom-in').addEventListener('click', () => setZoom(zoom + 10));
document.querySelectorAll('.move-button').forEach((button) => button.addEventListener('click', () => {
  const step = 16;
  if (button.dataset.move === 'up') offsetY -= step;
  if (button.dataset.move === 'down') offsetY += step;
  if (button.dataset.move === 'left') offsetX -= step;
  if (button.dataset.move === 'right') offsetX += step;
  updateImageTransform();
}));
$('#reset-view').addEventListener('click', () => { offsetX = 0; offsetY = 0; setZoom(100); });

document.querySelectorAll('.swatch[data-background]').forEach((button) => button.addEventListener('click', () => {
  stage.classList.toggle('checkerboard', button.dataset.background === 'checker');
  stage.style.backgroundColor = button.dataset.background === 'checker' ? '' : button.dataset.background;
  document.querySelectorAll('.swatch').forEach((swatch) => swatch.classList.remove('active'));
  document.querySelectorAll('.swatch').forEach((swatch) => swatch.setAttribute('aria-pressed', 'false'));
  button.classList.add('active');
  button.setAttribute('aria-pressed', 'true');
}));
$('#custom-color').addEventListener('input', (event) => {
  stage.classList.remove('checkerboard');
  stage.style.backgroundColor = event.target.value;
  document.querySelectorAll('.swatch').forEach((swatch) => { swatch.classList.remove('active'); swatch.setAttribute('aria-pressed', 'false'); });
  event.target.closest('.custom-swatch').classList.add('active');
});

downloadButton.addEventListener('click', () => {
  if (!resultUrl || !currentFile) return;
  const link = document.createElement('a');
  link.href = resultUrl;
  const baseName = currentFile.name.replace(/\.[^.]+$/, '') || 'image';
  link.download = `${baseName}-transparent.png`;
  document.body.append(link);
  link.click();
  link.remove();
});

window.addEventListener('beforeunload', () => {
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  if (resultUrl) URL.revokeObjectURL(resultUrl);
});
