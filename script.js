document.addEventListener('DOMContentLoaded', () => {
    // --- Get all control elements ---
    const imageUpload = document.getElementById('image-upload');
    const subtitleInput = document.getElementById('subtitle-input');
    const fontColorInput = document.getElementById('font-color');
    const fontSizeInput = document.getElementById('font-size');
    const fontSizeValue = document.getElementById('font-size-value');
    const lineHeightInput = document.getElementById('line-height');
    const lineHeightValue = document.getElementById('line-height-value');
    const bgOpacityInput = document.getElementById('bg-opacity');
    const bgOpacityValue = document.getElementById('bg-opacity-value');
    const fontStyleInput = document.getElementById('font-style');
    const fontBoldInput = document.getElementById('font-bold');
    const watermarkInput = document.getElementById('watermark-input');
    const gradientEnableInput = document.getElementById('gradient-enable');
    const gradientColor2Input = document.getElementById('gradient-color2');
    const columnWidthFactorInput = document.getElementById('column-width-factor');
    const columnWidthValue = document.getElementById('column-width-value');
    const textOrientationInput = document.getElementById('text-orientation');
    // 新增控件：图片缩放、背景虚化、画中画、画布比例
    const imageZoomInput = document.getElementById('image-zoom');
    const imageZoomValue = document.getElementById('image-zoom-value');
    const blurEnableInput = document.getElementById('blur-enable');
    const blurAmountInput = document.getElementById('blur-amount');
    const blurAmountValue = document.getElementById('blur-amount-value');
    const pipEnableInput = document.getElementById('pip-enable');
    const pipSizeInput = document.getElementById('pip-size');
    const pipSizeValue = document.getElementById('pip-size-value');
    const pipPositionInput = document.getElementById('pip-position');
    const canvasAspectInput = document.getElementById('canvas-aspect');
    const generateBtn = document.getElementById('generate-btn');
    const downloadLink = document.getElementById('download-link');
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    const pipImageUpload = document.getElementById('pip-image-upload');
    const pipFeatherInput = document.getElementById('pip-feather');
    const pipFeatherValue = document.getElementById('pip-feather-value');

    // --- State Management ---
    let image = null;
    let imageX = 0; // Position of the image on the canvas
    let imageY = 0;
    let isDraggingImage = false;
    let isDraggingText = false;
    let dragStartX, dragStartY;
    let textOffsetX = 0;
    let textOffsetY = 0;
    let lastTextRect = null;
    let pipImage = null;
    let isDraggingPip = false;
    let pipOffsetX = 0;
    let pipOffsetY = 0;
    let pipLastRect = null;

    // --- Canvas & Image Setup (支持 9:16 / 16:9) ---
    let previewWidth = 405; // 默认 9:16 -> 405x720
    let previewHeight = 720;
    let canvasAspect = '9:16';
    const setAspect = (aspect) => {
        canvasAspect = aspect;
        if (aspect === '9:16') {
            previewHeight = 720;
            previewWidth = Math.round(previewHeight * (9 / 16));
        } else {
            previewWidth = 720;
            previewHeight = Math.round(previewWidth * (9 / 16));
        }
        canvas.width = previewWidth;
        canvas.height = previewHeight;
        ctx.fillStyle = '#ddd';
        ctx.fillRect(0, 0, previewWidth, previewHeight);
    };
    setAspect(canvasAspectInput ? canvasAspectInput.value : '9:16');

    // --- Event Listeners ---

    // Update display values for sliders and redraw
    const setupSlider = (input, valueDisplay, isMultiplier = false) => {
        if (!input || !valueDisplay) return;
        input.addEventListener('input', () => {
            valueDisplay.textContent = input.value + (isMultiplier ? 'x' : 'px');
            redraw();
        });
    };
    setupSlider(fontSizeInput, fontSizeValue);
    setupSlider(lineHeightInput, lineHeightValue, true);
    if (columnWidthFactorInput && columnWidthValue) {
        setupSlider(columnWidthFactorInput, columnWidthValue, true);
    }
    setupSlider(imageZoomInput, imageZoomValue, true);
    setupSlider(blurAmountInput, blurAmountValue, false);
    setupSlider(pipSizeInput, pipSizeValue, true);
    setupSlider(pipFeatherInput, pipFeatherValue, false);

    bgOpacityInput.addEventListener('input', () => {
        bgOpacityValue.textContent = bgOpacityInput.value;
        redraw();
    });

    // Redraw canvas when other controls change
    [subtitleInput, fontColorInput, fontStyleInput, fontBoldInput, watermarkInput, fontBoldInput, gradientEnableInput, gradientColor2Input, textOrientationInput, blurEnableInput, pipEnableInput, pipPositionInput, canvasAspectInput].forEach(input => {
        if (input) input.addEventListener('input', redraw);
    });
    if (canvasAspectInput) {
        canvasAspectInput.addEventListener('change', () => {
            setAspect(canvasAspectInput.value);
            redraw();
        });
    }

    // Image Upload
    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                image = new Image();
                image.onload = () => {
                    // Reset position on new image
                    imageX = 0;
                    imageY = 0;
                    redraw();
                };
                image.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    });

    // PIP Image Upload
    if (pipImageUpload) {
        pipImageUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    pipImage = new Image();
                    pipImage.onload = () => { redraw(); };
                    pipImage.src = event.target.result;
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // --- Drag and Drop Image Positioning ---
    canvas.addEventListener('mousedown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        // 优先判断命中层级：字幕 > 画中画 > 背景图
        if (lastTextRect && x >= lastTextRect.x && x <= lastTextRect.x + lastTextRect.w && y >= lastTextRect.y && y <= lastTextRect.y + lastTextRect.h) {
            isDraggingText = true;
        } else if (pipEnableInput && pipEnableInput.checked && pipLastRect && x >= pipLastRect.x && x <= pipLastRect.x + pipLastRect.w && y >= pipLastRect.y && y <= pipLastRect.y + pipLastRect.h) {
            isDraggingPip = true;
        } else if (image) {
            isDraggingImage = true;
        }
    });

    canvas.addEventListener('mousemove', (e) => {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (isDraggingText) {
            textOffsetX += dx;
            textOffsetY += dy;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            redraw();
        } else if (isDraggingPip) {
            pipOffsetX += dx;
            pipOffsetY += dy;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            redraw();
        } else if (isDraggingImage && image) {
            imageX += dx;
            imageY += dy;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            redraw();
        }
    });

    canvas.addEventListener('mouseup', () => { isDraggingText = false; isDraggingImage = false; isDraggingPip = false; });
    canvas.addEventListener('mouseleave', () => { isDraggingText = false; isDraggingImage = false; isDraggingPip = false; });

    // --- Generate Button ---
    generateBtn.addEventListener('click', () => {
        if (image) {
            // 输出 2K（长边约 2048 像素）
            const targetLong = 2048;
            const finalScale = targetLong / Math.max(previewWidth, previewHeight);
            drawCanvas(finalScale);
            const dataUrl = canvas.toDataURL('image/png');
            downloadLink.href = dataUrl;
            downloadLink.download = 'subtitle-2k.png';
            downloadLink.style.display = 'inline-block';
            // Redraw at preview resolution
            drawCanvas(1);
        }
    });

    // --- Core Drawing Function ---
    function redraw() {
        if (image) {
            drawCanvas(1); // Draw at preview resolution (scale=1)
        }
    }

    function drawCanvas(scale = 1) {
        const w = previewWidth * scale;
        const h = previewHeight * scale;
        canvas.width = w;
        canvas.height = h;

        // --- Draw Image (with constraints & zoom & blur) ---
        const coverScale = Math.max(w / image.width, h / image.height);
        const imageZoom = imageZoomInput ? parseFloat(imageZoomInput.value) : 1.0;
        const imgScale = coverScale * imageZoom;
        const imgW = image.width * imgScale;
        const imgH = image.height * imgScale;
        const max_X = 0;
        const min_X = Math.min(0, -(imgW - w));
        const max_Y = 0;
        const min_Y = Math.min(0, -(imgH - h));
        imageX = Math.max(min_X, Math.min(max_X, imageX));
        imageY = Math.max(min_Y, Math.min(max_Y, imageY));
        const blurEnabled = blurEnableInput && blurEnableInput.checked;
        const blurPx = blurAmountInput ? parseFloat(blurAmountInput.value) : 0;
        ctx.filter = blurEnabled ? `blur(${blurPx * scale}px)` : 'none';
        ctx.drawImage(image, imageX * scale, imageY * scale, imgW, imgH);
        ctx.filter = 'none';

        // --- Prepare for Subtitles ---
        const subtitles = subtitleInput.value.split('\n').filter(line => line.trim() !== '');

        const fontSize = parseInt(fontSizeInput.value) * scale;
        const fontColor = fontColorInput.value;
        const bgOpacity = parseFloat(bgOpacityInput.value);
        const fontStyle = fontStyleInput.value;
        const isBold = fontBoldInput.checked;
        const fontWeight = isBold ? 'bold' : 'normal';
        const lineHeight = parseFloat(lineHeightInput.value);
        const charHeight = fontSize * lineHeight;

        // --- Calculate Text Block Dimensions ---
        const orientation = textOrientationInput ? textOrientationInput.value : 'vertical';
        const columnWidthFactor = columnWidthFactorInput ? Math.max(1.0, Math.min(2.0, parseFloat(columnWidthFactorInput.value))) : 2.0;
        const columnWidth = fontSize * columnWidthFactor; // 竖向每列宽度
        const columnGap = Math.max(fontSize * 0.3, 8 * scale); // 列间距
        const paddingX = Math.max(6 * scale, fontSize * 0.25);
        const paddingY = Math.max(6 * scale, fontSize * 0.25);

        // 先设置字体，便于水平模式测量宽度
        ctx.font = `${fontWeight} ${fontSize}px ${fontStyle}`;

        let textBlockWidth = 0, textBlockHeight = 0;
        let startX = 0, startY = 0;
        let textFill = fontColor;

        if (subtitles.length > 0) {
            if (orientation === 'vertical') {
                const columnHeights = subtitles.map(line => line.length * charHeight);
                const maxColumnHeight = Math.max(...columnHeights, 0);
                textBlockWidth = subtitles.length * columnWidth + (subtitles.length - 1) * columnGap;
                textBlockHeight = maxColumnHeight;
            } else {
                const lineWidths = subtitles.map(line => ctx.measureText(line).width);
                const maxLineWidth = Math.max(...lineWidths, 0);
                textBlockWidth = Math.max(1, maxLineWidth + paddingX * 2);
                textBlockHeight = Math.max(1, subtitles.length * charHeight + paddingY * 2);
            }

            // --- Compute top-left start with user offset ---
            const baseLeft = 20 * scale; // 基础内边距
            const baseTop = 20 * scale;
            startX = baseLeft + (textOffsetX * scale);
            startY = baseTop + (textOffsetY * scale);
            // Clamp to keep inside canvas
            startX = Math.max(0, Math.min(w - textBlockWidth, startX));
            startY = Math.max(0, Math.min(h - textBlockHeight, startY));
            // Sync offsets back to preview units
            textOffsetX = (startX - baseLeft) / scale;
            textOffsetY = (startY - baseTop) / scale;
            // Save last rect for hit-testing
            lastTextRect = { x: startX, y: startY, w: textBlockWidth, h: textBlockHeight };

            // --- Prepare text Fill (solid or gradient) ---
            if (gradientEnableInput && gradientEnableInput.checked && gradientColor2Input) {
                const grad = ctx.createLinearGradient(startX, startY, startX, startY + textBlockHeight);
                grad.addColorStop(0, fontColor);
                grad.addColorStop(1, gradientColor2Input.value || fontColor);
                textFill = grad;
            }
        } else {
            lastTextRect = null;
        }

        // --- Draw PIP (if enabled) ---
        if (pipEnableInput && pipEnableInput.checked && pipImage) {
            const pipSize = pipSizeInput ? Math.max(0, Math.min(1, parseFloat(pipSizeInput.value))) : 0.3;
            const shortEdge = Math.min(w, h);
            const pipW = shortEdge * pipSize;
            const pipAR = (pipImage && pipImage.width > 0) ? (pipImage.height / pipImage.width) : 1;
            const pipH = pipW * pipAR;
            const margin = 12 * scale;
            const pos = pipPositionInput ? pipPositionInput.value : 'br';

            let pipX, pipY;
            if (pos === 'tr') { // 右上
                pipX = w - pipW - margin;
                pipY = margin;
            } else if (pos === 'tl') { // 左上
                pipX = margin;
                pipY = margin;
            } else if (pos === 'bl') { // 左下
                pipX = margin;
                pipY = h - pipH - margin;
            } else if (pos === 'center') { // 居中
                pipX = (w - pipW) / 2;
                pipY = (h - pipH) / 2;
            } else { // 默认右下
                pipX = w - pipW - margin;
                pipY = h - pipH - margin;
            }

            // 应用拖拽偏移（随当前绘制缩放）
            pipX += (pipOffsetX || 0) * scale;
            pipY += (pipOffsetY || 0) * scale;

            // 边界限制，保持画中画在画布内
            pipX = Math.max(0, Math.min(w - pipW, pipX));
            pipY = Math.max(0, Math.min(h - pipH, pipY));

            const feather = pipFeatherInput ? parseFloat(pipFeatherInput.value) * scale : 0;
            const f = Math.max(0, Math.min(feather, Math.min(pipW, pipH) / 2));

            const pCanvas = document.createElement('canvas');
            pCanvas.width = Math.max(1, Math.round(pipW));
            pCanvas.height = Math.max(1, Math.round(pipH));
            const pctx = pCanvas.getContext('2d');

            pctx.drawImage(pipImage, 0, 0, pCanvas.width, pCanvas.height);

            if (f > 0) {
                pctx.globalCompositeOperation = 'destination-in';
                pctx.fillStyle = 'white';
                pctx.fillRect(0, 0, pCanvas.width, pCanvas.height);
                // 顶部羽化
                const gTop = pctx.createLinearGradient(0, 0, 0, f);
                gTop.addColorStop(0, 'rgba(255,255,255,0)');
                gTop.addColorStop(1, 'rgba(255,255,255,1)');
                pctx.fillStyle = gTop;
                pctx.fillRect(0, 0, pCanvas.width, f);
                // 底部羽化
                const gBottom = pctx.createLinearGradient(0, pCanvas.height - f, 0, pCanvas.height);
                gBottom.addColorStop(0, 'rgba(255,255,255,1)');
                gBottom.addColorStop(1, 'rgba(255,255,255,0)');
                pctx.fillStyle = gBottom;
                pctx.fillRect(0, pCanvas.height - f, pCanvas.width, f);
                // 左侧羽化
                const gLeft = pctx.createLinearGradient(0, 0, f, 0);
                gLeft.addColorStop(0, 'rgba(255,255,255,0)');
                gLeft.addColorStop(1, 'rgba(255,255,255,1)');
                pctx.fillStyle = gLeft;
                pctx.fillRect(0, 0, f, pCanvas.height);
                // 右侧羽化
                const gRight = pctx.createLinearGradient(pCanvas.width - f, 0, pCanvas.width, 0);
                gRight.addColorStop(0, 'rgba(255,255,255,1)');
                gRight.addColorStop(1, 'rgba(255,255,255,0)');
                pctx.fillStyle = gRight;
                pctx.fillRect(pCanvas.width - f, 0, f, pCanvas.height);
            }

            ctx.drawImage(pCanvas, pipX, pipY);
            // 记录命中区域，支持拖拽
            pipLastRect = { x: pipX, y: pipY, w: pipW, h: pipH };
            // 无边框
        }

        // 重新绘制字幕背景与文字，保证文字在 PIP 之上
        if (subtitles.length > 0) {
            ctx.drawImage(canvas, startX, startY, textBlockWidth, textBlockHeight, startX, startY, textBlockWidth, textBlockHeight);
            ctx.fillStyle = `rgba(0, 0, 0, ${bgOpacity})`;
            ctx.fillRect(startX, startY, textBlockWidth, textBlockHeight);

            ctx.fillStyle = textFill;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';

            if (orientation === 'vertical') {
                for (let i = 0; i < subtitles.length; i++) {
                    const line = subtitles[i];
                    const colLeftX = startX + i * (columnWidth + columnGap) + Math.max(6 * scale, columnWidth * 0.1);
                    let y = startY; // 首字同线
                    for (const char of line) {
                        ctx.fillText(char, colLeftX, y);
                        y += charHeight;
                    }
                }
            } else {
                const textStartX = startX + paddingX;
                let y = startY + paddingY; // 每行起点同一水平线
                for (let i = 0; i < subtitles.length; i++) {
                    const line = subtitles[i];
                    ctx.fillText(line, textStartX, y);
                    y += charHeight;
                }
            }
        }

        // --- Draw Watermark ---
        const watermarkText = watermarkInput.value;
        if (watermarkText) {
            ctx.font = `${fontWeight} ${fontSize * 0.8}px ${fontStyle}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fillText(watermarkText, w - 15 * scale, h - 15 * scale);
        }
    }
});