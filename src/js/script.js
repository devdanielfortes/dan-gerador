const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const loadingArea = document.getElementById('loading-area');
const resultsArea = document.getElementById('results-area');
const imagePreview = document.getElementById('image-preview');
const imageNameDisplay = document.getElementById('image-name');
const imageCanvas = document.getElementById('image-canvas');
const colorPalette = document.getElementById('color-palette');
const errorMessage = document.getElementById('error-message');
const ctx = imageCanvas.getContext('2d');
const root = document.documentElement;

const NUM_COLORS_TO_EXTRACT = 5;
const PIXEL_SAMPLE_RATE = 10;


function rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
}

function colorDistance(c1, c2) {
    return Math.sqrt(
        Math.pow(c1[0] - c2[0], 2) +
        Math.pow(c1[1] - c2[1], 2) +
        Math.pow(c1[2] - c2[2], 2)
    );
}


function extractDominantColors(imageData, numColors) {
    const pixelData = imageData.data;
    const colorCounts = {}; 

    for (let i = 0; i < pixelData.length; i += 4 * PIXEL_SAMPLE_RATE) {
        const r = pixelData[i];
        const g = pixelData[i + 1];
        const b = pixelData[i + 2];
        const rgb = `${r},${g},${b}`;
        colorCounts[rgb] = (colorCounts[rgb] || 0) + 1;
    }

    const sortedColors = Object.entries(colorCounts)
        .map(([rgbStr, count]) => ({
            color: rgbStr.split(',').map(Number),
            count: count
        }))
        .sort((a, b) => b.count - a.count);

    const palette = [];
    const processedColors = new Set(); 

    for (const { color } of sortedColors) {
        if (palette.length >= numColors) break; 

        let isTooClose = false;
        for (const existingColor of palette) {
            if (colorDistance(color, existingColor.color) < 50) {
                isTooClose = true;
                break;
            }
        }

        if (!isTooClose) {
            palette.push({ color: color });
        }
    }

    while (palette.length < numColors && sortedColors.length > palette.length) {
        const nextColor = sortedColors[palette.length].color;
        palette.push({color: nextColor});
    }

    if (palette.length === 0 && sortedColors.length > 0) {
            palette.push(sortedColors[0]);
    }

    return palette.slice(0, numColors);
}

function processImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
        showError('Formato de arquivo inválido. Por favor, carregue uma imagem.');
        return;
    }

    hideAllSections();
    loadingArea.style.display = 'flex';
    errorMessage.style.display = 'none';

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            imagePreview.src = img.src;
            imagePreview.style.display = 'block';
            imageNameDisplay.textContent = `ARQUIVO: ${file.name}`;

            const maxDim = 200;
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxDim) {
                    height *= maxDim / width;
                    width = maxDim;
                }
            } else {
                if (height > maxDim) {
                    width *= maxDim / height;
                    height = maxDim;
                }
            }
            imageCanvas.width = width;
            imageCanvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            const imageData = ctx.getImageData(0, 0, width, height);
            const palette = extractDominantColors(imageData, NUM_COLORS_TO_EXTRACT);

            renderPalette(palette);
            
            if (palette.length > 0) {
                const dominantRgb = palette[0].color;
                root.style.setProperty('--current-bg', `rgb(${dominantRgb[0]}, ${dominantRgb[1]}, ${dominantRgb[2]})`);
            }

            loadingArea.style.display = 'none';
            resultsArea.style.display = 'block';
        };
        img.onerror = () => {
            showError('Não foi possível carregar a imagem. Verifique o arquivo.');
            loadingArea.style.display = 'none';
        };
        img.src = e.target.result;
    };
    reader.onerror = () => {
        showError('Erro ao ler o arquivo.');
        loadingArea.style.display = 'none';
    };
    reader.readAsDataURL(file);
}

function renderPalette(palette) {
    colorPalette.innerHTML = '';
    if (palette.length === 0) {
        colorPalette.innerHTML = '<p class="message" style="width:100%;">Nenhuma cor dominante encontrada.</p>';
        return;
    }

    palette.forEach(({ color }) => {
        const hex = rgbToHex(color[0], color[1], color[2]);
        const colorDiv = document.createElement('div');
        colorDiv.className = 'color-item';
        colorDiv.style.backgroundColor = hex;
        colorDiv.innerHTML = `<span class="color-hex">${hex}</span>`;
        
        colorDiv.addEventListener('click', () => {
            navigator.clipboard.writeText(hex).then(() => {
                const originalText = colorDiv.querySelector('.color-hex').textContent;
                colorDiv.querySelector('.color-hex').textContent = 'COPIADO!';
                setTimeout(() => {
                    colorDiv.querySelector('.color-hex').textContent = originalText;
                }, 1000);
            }).catch(err => {
                console.error('Falha ao copiar:', err);
            });
        });
        colorPalette.appendChild(colorDiv);
    });
}

function hideAllSections() {
    loadingArea.style.display = 'none';
    resultsArea.style.display = 'none';
    errorMessage.style.display = 'none';
    imagePreview.style.display = 'none';
    root.style.setProperty('--current-bg', 'var(--bg-color-base)');
}

function showError(message) {
    errorMessage.textContent = `ERRO: ${message}`;
    errorMessage.style.display = 'block';
    hideAllSections();
}

dropZone.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        processImageFile(e.target.files[0]);
    }
});

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
        processImageFile(e.dataTransfer.files[0]);
    }
});

document.addEventListener('DOMContentLoaded', hideAllSections);