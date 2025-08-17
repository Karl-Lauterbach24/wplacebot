/**
 * @class WPlaceBot
 * @description Ein Bot zum Automatisieren von Zeichnungen auf wplace.live.
 *
 * Anweisungen:
 * 1. Öffnen Sie die Website wplace.live in Ihrem Browser.
 * 2. Öffnen Sie die Entwicklerkonsole (normalerweise mit F12 > Tab "Konsole").
 * 3. Fügen Sie dieses gesamte Skript in die Konsole ein und drücken Sie Enter.
 * 4. Konfigurieren Sie Ihr Bild und die Startposition über das Bedienfeld.
 * 5. Starten Sie den Bot.
 */
class WPlaceBot {
    constructor() {
        /** @type {boolean} - Zeigt an, ob der Bot gerade läuft. */
        this.isRunning = false;
        /** @type {number} - Die Verzögerung zwischen den Klicks in Millisekunden. */
        this.delay = 1000;
        /** @type {number} - Der Index des aktuell zu zeichnenden Pixels. */
        this.currentPixelIndex = 0;
        /** @type {Array<{x: number, y: number, color: string}>} - Die Liste der Pixel, die gezeichnet werden sollen. */
        this.pixels = [];
        /** @type {number} - Die X-Koordinate für den Startpunkt der Zeichnung. */
        this.startX = 0;
        /** @type {number} - Die Y-Koordinate für den Startpunkt der Zeichnung. */
        this.startY = 0;
        /** @type {HTMLCanvasElement | null} - Das Canvas-Element der Webseite. */
        this.canvas = null;
        /** @type {Array<{element: HTMLElement, color: string}>} - Die auf der Seite verfügbare Farbpalette. */
        this.colorPalette = [];
    }

    // --- Initialisierung und DOM-Interaktion ---

    /**
     * Initialisiert den Bot, findet die notwendigen Elemente und erstellt das Bedienfeld.
     */
    init() {
        console.log('🎨 WPlace Bot wird initialisiert...');
        this.findCanvas();
        this.findColorPalette();
        this.createControlPanel();
        console.log('✅ WPlace Bot ist bereit!');
    }

    /**
     * Sucht das Canvas-Element auf der Seite mit verschiedenen Selektoren.
     */
    findCanvas() {
        const possibleSelectors = [
            'canvas', '#canvas', '.canvas', '[data-testid="canvas"]',
            'canvas[width]', 'canvas[height]'
        ];

        for (const selector of possibleSelectors) {
            const element = document.querySelector(selector);
            if (element instanceof HTMLCanvasElement) {
                this.canvas = element;
                console.log(`✅ Canvas gefunden mit Selektor: "${selector}"`);
                return;
            }
        }
        console.error('❌ Canvas konnte nicht gefunden werden. Stellen Sie sicher, dass Sie auf wplace.live sind.');
    }

    /**
     * Sucht nach klickbaren Farbelementen auf der Seite, um die Farbpalette zu erstellen.
     */
    findColorPalette() {
        const colorElements = document.querySelectorAll('[style*="background-color"], .color, [data-color], .palette-color');
        
        colorElements.forEach(element => {
            const bgColor = window.getComputedStyle(element).backgroundColor;
            // Ignoriert transparente oder nicht-farbige Elemente
            if (bgColor && bgColor !== 'rgba(0, 0, 0, 0)') {
                this.colorPalette.push({
                    element: element,
                    color: bgColor
                });
            }
        });

        if (this.colorPalette.length > 0) {
            console.log(`✅ ${this.colorPalette.length} Farben in der Palette gefunden.`);
        } else {
            console.warn('⚠️ Keine Farbpalette gefunden. Die Farbauswahl funktioniert möglicherweise nicht.');
        }
    }

    // --- Farb-Management ---

    /**
     * Konvertiert eine RGB-Farbzeichenkette in ein RGB-Objekt.
     * @param {string} rgb - Die RGB-Zeichenkette (z.B. "rgb(255, 0, 0)").
     * @returns {{r: number, g: number, b: number} | null} Ein Objekt mit R-, G-, B-Werten oder null bei einem Fehler.
     */
    rgbStringToObject(rgb) {
        const result = rgb.match(/\d+/g);
        if (!result || result.length < 3) return null;
        return {
            r: parseInt(result[0], 10),
            g: parseInt(result[1], 10),
            b: parseInt(result[2], 10)
        };
    }

    /**
     * Konvertiert einen HEX-Farbcode in ein RGB-Objekt.
     * @param {string} hex - Der HEX-Farbcode (z.B. "#FF0000").
     * @returns {{r: number, g: number, b: number} | null} Ein Objekt mit R-, G-, B-Werten oder null bei einem Fehler.
     */
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    /**
     * Findet die ähnlichste Farbe in der Palette zu einer gegebenen Zielfarbe.
     * @param {string} targetColorHex - Die Zielfarbe im HEX-Format.
     * @returns {{element: HTMLElement, color: string} | null} Das ähnlichste Farbobjekt aus der Palette oder null.
     */
    findClosestColor(targetColorHex) {
        if (this.colorPalette.length === 0) return null;

        const targetRgb = this.hexToRgb(targetColorHex);
        if (!targetRgb) return this.colorPalette[0];

        let closestColor = null;
        let minDistance = Infinity;

        this.colorPalette.forEach(paletteColor => {
            const currentRgb = this.rgbStringToObject(paletteColor.color);
            if (currentRgb) {
                const distance = Math.sqrt(
                    Math.pow(targetRgb.r - currentRgb.r, 2) +
                    Math.pow(targetRgb.g - currentRgb.g, 2) +
                    Math.pow(targetRgb.b - currentRgb.b, 2)
                );

                if (distance < minDistance) {
                    minDistance = distance;
                    closestColor = paletteColor;
                }
            }
        });

        return closestColor;
    }

    /**
     * Wählt eine Farbe aus, indem auf das entsprechende Element in der Palette geklickt wird.
     * @param {string} colorHex - Die zu wählende Farbe im HEX-Format.
     * @returns {boolean} True, wenn die Farbe erfolgreich ausgewählt wurde, sonst false.
     */
    selectColor(colorHex) {
        const closestMatch = this.findClosestColor(colorHex);
        if (closestMatch && closestMatch.element) {
            closestMatch.element.click();
            console.log(`🎨 Farbe ausgewählt: ${colorHex} (ähnlichste: ${closestMatch.color})`);
            return true;
        }
        console.warn(`⚠️ Konnte keine passende Farbe für ${colorHex} finden.`);
        return false;
    }

    // --- Bot-Steuerung ---

    /**
     * Simuliert einen Klick auf einer bestimmten Koordinate des Canvas.
     * @param {number} x - Die X-Koordinate auf dem Canvas.
     * @param {number} y - Die Y-Koordinate auf dem Canvas.
     */
    clickCanvas(x, y) {
        if (!this.canvas) return;

        const rect = this.canvas.getBoundingClientRect();
        const canvasX = x + rect.left;
        const canvasY = y + rect.top;

        ['mousedown', 'mouseup', 'click'].forEach(eventType => {
            const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                clientX: canvasX,
                clientY: canvasY,
                button: 0
            });
            this.canvas.dispatchEvent(event);
        });

        console.log(`🖱️ Klick auf (${x}, ${y})`);
    }
    
    /**
     * Startet den Zeichenprozess.
     */
    async start() {
        if (this.isRunning) {
            console.warn('⚠️ Bot läuft bereits!');
            return;
        }
        if (this.pixels.length === 0) {
            console.error('❌ Bitte laden Sie zuerst ein Bild!');
            this.updateStatus('Fehler: Kein Bild geladen', 'error');
            return;
        }

        this.isRunning = true;
        this.currentPixelIndex = 0;
        console.log('🚀 Bot gestartet!');
        this.updateStatus('Bot läuft...', 'running');

        while (this.isRunning && this.currentPixelIndex < this.pixels.length) {
            const pixel = this.pixels[this.currentPixelIndex];
            const targetX = this.startX + pixel.x;
            const targetY = this.startY + pixel.y;

            if (this.selectColor(pixel.color)) {
                await this.sleep(200); // Kurze Pause, damit die Farbauswahl registriert wird
                this.clickCanvas(targetX, targetY);
                
                const progress = `${this.currentPixelIndex + 1}/${this.pixels.length}`;
                console.log(`✅ Pixel ${progress} bei (${targetX}, ${targetY}) platziert.`);
                this.updateStatus(`Zeichne Pixel ${progress}...`, 'running');
            }

            this.currentPixelIndex++;
            await this.sleep(this.delay);
        }

        if (this.isRunning) {
            this.isRunning = false;
            console.log('✅ Bot hat die Arbeit beendet!');
            this.updateStatus('Fertig!', 'success');
        }
    }

    /**
     * Stoppt den Bot.
     */
    stop() {
        if (!this.isRunning) return;
        this.isRunning = false;
        console.log('⏹️ Bot angehalten!');
        this.updateStatus('Angehalten', 'idle');
    }

    /**
     * Eine Hilfsfunktion, um eine Pause einzulegen.
     * @param {number} ms - Die Dauer der Pause in Millisekunden.
     * @returns {Promise<void>}
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // --- Bildverarbeitung ---

    /**
     * Lädt Bilddaten aus einem Array von Pixelobjekten.
     * @param {Array<{x: number, y: number, color: string}>} pixelData - Die Pixeldaten.
     * @param {string} [name='Benutzerdefiniertes Bild'] - Der Name des Bildes.
     */
    loadImageFromData(pixelData, name = 'Benutzerdefiniertes Bild') {
        if (!Array.isArray(pixelData) || !pixelData.every(p => 'x' in p && 'y' in p && 'color' in p)) {
            console.error('❌ Ungültiges Datenformat. Jedes Pixel muss {x, y, color} enthalten.');
            this.updateStatus('Fehler: Ungültige Bilddaten', 'error');
            return;
        }

        this.pixels = [...pixelData];
        console.log(`✅ Bild "${name}" geladen: ${this.pixels.length} Pixel.`);
        this.updateStatus(`Bild "${name}" geladen`, 'success');
    }

    /**
     * Lädt und verarbeitet ein Bild von einer URL.
     * @param {string} imageUrl - Die URL des Bildes (kann auch eine Data-URL sein).
     * @param {number} [maxWidth=50] - Die maximale Breite des Bildes.
     * @param {number} [maxHeight=50] - Die maximale Höhe des Bildes.
     * @returns {Promise<boolean>} True bei Erfolg, false bei einem Fehler.
     */
    loadImageFromUrl(imageUrl, maxWidth = 50, maxHeight = 50) {
        return new Promise((resolve, reject) => {
            console.log('🔄 Lade Bild von URL...');
            this.updateStatus('Lade Bild...', 'running');
            const img = new Image();
            img.crossOrigin = 'anonymous'; // Wichtig für das Laden von Bildern von anderen Domains

            img.onload = () => {
                try {
                    const pixelData = this.processImageToPixels(img, maxWidth, maxHeight);
                    this.loadImageFromData(pixelData, 'Bild von URL');
                    resolve(true);
                } catch (error) {
                    console.error('❌ Fehler bei der Bildverarbeitung:', error);
                    this.updateStatus('Fehler bei Bildverarbeitung', 'error');
                    reject(error);
                }
            };

            img.onerror = () => {
                const errorMsg = 'Fehler beim Laden des Bildes von der URL. Mögliche Ursachen: CORS-Problem, ungültige URL.';
                console.error(`❌ ${errorMsg}`);
                this.updateStatus('Fehler beim Laden des Bildes', 'error');
                reject(new Error(errorMsg));
            };

            img.src = imageUrl;
        });
    }

    /**
     * Verarbeitet ein HTML-Image-Element in ein Array von Pixeldaten.
     * @param {HTMLImageElement} img - Das zu verarbeitende Bild.
     * @param {number} maxWidth - Die maximale Breite.
     * @param {number} maxHeight - Die maximale Höhe.
     * @returns {Array<{x: number, y: number, color: string}>} Die Pixeldaten.
     */
    processImageToPixels(img, maxWidth, maxHeight) {
        const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const width = Math.floor(img.width * scale);
        const height = Math.floor(img.height * scale);

        const tempCanvas = document.createElement('canvas');
        const ctx = tempCanvas.getContext('2d');
        tempCanvas.width = width;
        tempCanvas.height = height;

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, width, height);

        const imageData = ctx.getImageData(0, 0, width, height).data;
        const pixels = [];

        for (let i = 0; i < imageData.length; i += 4) {
            const r = imageData[i];
            const g = imageData[i + 1];
            const b = imageData[i + 2];
            const a = imageData[i + 3];

            // Ignoriere transparente Pixel
            if (a < 128) continue;

            const x = (i / 4) % width;
            const y = Math.floor((i / 4) / width);
            const color = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;

            pixels.push({ x, y, color });
        }
        return pixels;
    }

    // --- Beispielbilder ---

    loadHeartImage() {
        const heart = [
            '⬜️🟥🟥⬜️🟥🟥⬜️',
            '🟥🟥🟥🟥🟥🟥🟥',
            '🟥🟥🟥🟥🟥🟥🟥',
            '🟥🟥🟥🟥🟥🟥🟥',
            '⬜️🟥🟥🟥🟥🟥⬜️',
            '⬜️⬜️🟥🟥🟥⬜️⬜️',
            '⬜️⬜️⬜️🟥⬜️⬜️⬜️'
        ];
        const colorMap = { '🟥': '#FF0000', '⬜️': '#FFFFFF' };
        const imageData = heart.join('').split('').map(emoji => ({ color: colorMap[emoji] }));
        
        const pixels = imageData.map((p, i) => ({
            x: i % 7,
            y: Math.floor(i / 7),
            color: p.color
        })).filter(p => p.color !== '#FFFFFF'); // Ignoriere weiße Pixel

        this.loadImageFromData(pixels, 'Herz');
    }

    loadSmileyImage() {
        const smiley = [
            '⬜️🟨🟨🟨🟨⬜️',
            '🟨🟨⬛️🟨⬛️🟨',
            '🟨🟨🟨🟨🟨🟨',
            '🟨⬛️🟨🟨⬛️🟨',
            '⬜️🟨⬛️⬛️🟨⬜️'
        ].join('').replace(/ /g, '');
        const colorMap = { '🟨': '#FFFF00', '⬛️': '#000000', '⬜️': '#FFFFFF' };
        
        const pixels = smiley.split('').map((emoji, i) => ({
            x: i % 6,
            y: Math.floor(i / 6),
            color: colorMap[emoji]
        })).filter(p => p.color !== '#FFFFFF');

        this.loadImageFromData(pixels, 'Smiley');
    }

    // --- UI / Bedienfeld ---

    /**
     * Erstellt das Bedienfeld und fügt es der Seite hinzu.
     */
    createControlPanel() {
        document.getElementById('wplace-bot-panel')?.remove();

        const panel = document.createElement('div');
        panel.id = 'wplace-bot-panel';
        panel.style.cssText = `
            position: fixed; top: 10px; right: 10px; background: #282c34; color: #abb2bf;
            padding: 15px; border-radius: 8px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            font-size: 14px; z-index: 10000; width: 280px; box-shadow: 0 5px 15px rgba(0,0,0,0.4);
            border: 1px solid #3e4451;
        `;

        panel.innerHTML = `
            <h3 style="margin: 0 0 15px 0; color: #61afef; font-weight: 600;">🤖 WPlace Bot</h3>
            
            <div style="margin-bottom: 12px;">
                <label>Start X: <input type="number" id="wplace-bot-startX" value="100" style="width: 60px;"></label>
                <label>Start Y: <input type="number" id="wplace-bot-startY" value="100" style="width: 60px;"></label>
            </div>
            <div style="margin-bottom: 12px;">
                <label>Verzögerung (ms): <input type="number" id="wplace-bot-delay" value="1000" style="width: 80px;"></label>
            </div>
            
            <div style="margin-bottom: 12px; display: flex; gap: 5px;">
                <button id="wplace-bot-loadHeart">❤️ Herz</button>
                <button id="wplace-bot-loadSmiley">😊 Smiley</button>
            </div>

            <div style="margin-bottom: 15px;">
                <input type="file" id="wplace-bot-imageInput" accept="image/*" style="display: none;">
                <button id="wplace-bot-loadCustom" class="primary">📁 Bild hochladen</button>
            </div>

            <div style="display: flex; gap: 10px; margin-bottom: 10px;">
                <button id="wplace-bot-startBtn" class="success">▶️ Start</button>
                <button id="wplace-bot-stopBtn" class="danger">⏹️ Stopp</button>
            </div>
            
            <div id="wplace-bot-status" style="font-size: 12px; color: #98c379; transition: color 0.3s;">
                Status: Bereit
            </div>
            
            <style>
                #wplace-bot-panel input[type="number"] { 
                    background: #21252b; color: #abb2bf; border: 1px solid #3e4451; 
                    border-radius: 4px; padding: 5px; 
                }
                #wplace-bot-panel button {
                    background: #3e4451; color: #abb2bf; border: none; padding: 8px 12px;
                    border-radius: 4px; cursor: pointer; transition: background 0.2s;
                    font-size: 12px;
                }
                #wplace-bot-panel button:hover { background: #4f5663; }
                #wplace-bot-panel button.primary { background: #61afef; color: #282c34; font-weight: bold; }
                #wplace-bot-panel button.success { background: #98c379; color: #282c34; font-weight: bold; }
                #wplace-bot-panel button.danger { background: #e06c75; color: #282c34; font-weight: bold; }
            </style>
        `;

        document.body.appendChild(panel);
        this.addPanelEventListeners();
    }

    /**
     * Fügt die Event-Listener für die Steuerelemente des Bedienfelds hinzu.
     */
    addPanelEventListeners() {
        const getValue = (id) => parseInt(document.getElementById(id).value, 10) || 0;

        document.getElementById('wplace-bot-startX').oninput = (e) => this.startX = getValue(e.target.id);
        document.getElementById('wplace-bot-startY').oninput = (e) => this.startY = getValue(e.target.id);
        document.getElementById('wplace-bot-delay').oninput = (e) => this.delay = getValue(e.target.id) || 1000;

        document.getElementById('wplace-bot-loadHeart').onclick = () => this.loadHeartImage();
        document.getElementById('wplace-bot-loadSmiley').onclick = () => this.loadSmileyImage();
        
        document.getElementById('wplace-bot-startBtn').onclick = () => this.start();
        document.getElementById('wplace-bot-stopBtn').onclick = () => this.stop();

        document.getElementById('wplace-bot-loadCustom').onclick = () => {
            document.getElementById('wplace-bot-imageInput').click();
        };

        document.getElementById('wplace-bot-imageInput').onchange = (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                const reader = new FileReader();
                reader.onload = (event) => this.loadImageFromUrl(event.target.result);
                reader.readAsDataURL(file);
            }
        };
    }

    /**
     * Aktualisiert die Statusmeldung im Bedienfeld.
     * @param {string} message - Die anzuzeigende Nachricht.
     * @param {'idle'|'running'|'success'|'error'} type - Der Statustyp zur Farbkodierung.
     */
    updateStatus(message, type) {
        const statusEl = document.getElementById('wplace-bot-status');
        if (!statusEl) return;

        const colors = {
            idle: '#abb2bf',
            running: '#61afef',
            success: '#98c379',
            error: '#e06c75'
        };
        
        statusEl.textContent = `Status: ${message}`;
        statusEl.style.color = colors[type] || colors.idle;
    }
}

// --- Start des Skripts ---

// Verhindert mehrfache Instanziierung
if (typeof wplaceBot === 'undefined') {
    const wplaceBot = new WPlaceBot();
    wplaceBot.init();

    console.log(`
    🤖 WPlace Bot wurde geladen!

    Verfügbare Befehle in der Konsole:
    - wplaceBot.start()                  - Startet den Bot
    - wplaceBot.stop()                   - Stoppt den Bot
    - wplaceBot.startX = <Zahl>          - Setzt die X-Startposition
    - wplaceBot.startY = <Zahl>          - Setzt die Y-Startposition
    - wplaceBot.delay = <ms>             - Setzt die Verzögerung zwischen Klicks
    - wplaceBot.loadHeartImage()         - Lädt ein Beispiel-Herz
    - wplaceBot.loadImageFromUrl(url)    - Lädt ein Bild von einer URL

    -> Benutzen Sie das Bedienfeld oben rechts für eine einfache Steuerung.
    `);
} else {
    console.log('ℹ️ WPlace Bot ist bereits geladen. Erstelle das Bedienfeld neu.');
    wplaceBot.createControlPanel();
}
