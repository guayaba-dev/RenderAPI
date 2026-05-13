import * as THREE from 'three';
import { ThreeViewer } from './ThreeViewer';
import { SceneData, type Light, type Material } from './SceneData';

/**
 * WebClient actúa como controlador principal.
 * Orquesta la UI, ThreeViewer y SceneData, y se comunica con el backend.
 */
export class WebClient {
    sceneData: SceneData;
    threeRenderer: ThreeViewer;

    // Archivo de modelo activo
    private modelFileData: File | null = null;

    // ─── Referencias DOM ────────────────────────────────────────────────────────
    private readonly modelInput       = document.getElementById('modelFileInput')    as HTMLInputElement;
    private readonly replaceModelBtn  = document.getElementById('replaceModelBtn')   as HTMLButtonElement;
    private readonly modelInfoDiv     = document.getElementById('modelInfo')         as HTMLElement;
    private readonly materialSection  = document.getElementById('materialSection')   as HTMLElement;
    private readonly renderBtn        = document.getElementById('renderBtn')         as HTMLButtonElement;
    private readonly renderStatusDiv  = document.getElementById('renderStatus')      as HTMLElement;
    private readonly downloadArea     = document.getElementById('downloadArea')      as HTMLElement;
    private readonly downloadBtn      = document.getElementById('downloadBtn')       as HTMLButtonElement;
    private readonly downloadFormat   = document.getElementById('downloadFormat')    as HTMLSelectElement;
    private readonly bgColorInput     = document.getElementById('bgColor')           as HTMLInputElement;
    private readonly hdrFileInput     = document.getElementById('hdrFileInput')      as HTMLInputElement;
    private readonly radioColor       = document.querySelector<HTMLInputElement>('input[value="color"]')!;
    private readonly radioHdr         = document.querySelector<HTMLInputElement>('input[value="hdr"]')!;
    private readonly colorBgDiv       = document.getElementById('colorBgControl')   as HTMLElement;
    private readonly hdrBgDiv         = document.getElementById('hdrBgControl')     as HTMLElement;
    private readonly materialColorInput  = document.getElementById('materialColor')  as HTMLInputElement;
    private readonly metalnessInput      = document.getElementById('metalness')      as HTMLInputElement;
    private readonly roughnessInput      = document.getElementById('roughness')      as HTMLInputElement;
    private readonly materialTypeSelect  = document.getElementById('materialType')   as HTMLSelectElement;
    private readonly lightsContainer     = document.getElementById('lightsContainer') as HTMLElement;
    private readonly addLightBtn         = document.getElementById('addLightBtn')    as HTMLButtonElement;

    constructor(canvas: HTMLCanvasElement) {
        this.sceneData    = new SceneData();
        this.threeRenderer = new ThreeViewer(canvas);

        this.threeRenderer.initDefaultLights();
        this.updateMaterialSectionEnabled(false);
        this.bindEvents();
        this.createLightControls();
    }

    // ─── Carga de modelo ────────────────────────────────────────────────────────

    async uploadModel(file: File): Promise<void> {
        const ok = await this.threeRenderer.loadModel(file);
        if (!ok) return;

        this.modelFileData = file;
        this.sceneData.modelUrl = file.name;

        const polygons = this.threeRenderer.countPolygons();
        const sizeMB   = (file.size / 1024 / 1024).toFixed(2);
        this.modelInfoDiv.innerHTML =
            `✅ ${file.name}<br>Polígonos estimados: ~${polygons}<br>Tamaño: ${sizeMB} MB`;

        this.updateMaterialSectionEnabled(true);
        this.renderBtn.disabled    = false;
        this.replaceModelBtn.disabled = false;

        // Sincronizar material por defecto con sceneData
        this.syncMaterialToSceneData();
    }

    // ─── Configuración de escena ─────────────────────────────────────────────────

    configureScene(config: { background: 'color' | 'hdr'; colorValue?: string; hdrFile?: File }): void {
        if (config.background === 'color' && config.colorValue) {
            this.threeRenderer.setBackgroundColor(config.colorValue);
            this.sceneData.environment = { type: 'color', value: config.colorValue };
        } else if (config.background === 'hdr' && config.hdrFile) {
            this.threeRenderer.loadHDRI(config.hdrFile).catch(() => {
                alert('No se pudo cargar HDRI');
            });
            this.sceneData.environment = { type: 'hdr', hdrFile: config.hdrFile };
        }
    }

    // ─── Render (backend) ────────────────────────────────────────────────────────

    async requestRender(): Promise<void> {
        if (!this.modelFileData || !this.threeRenderer.hasModel()) {
            this.renderStatusDiv.innerText = '❌ No hay modelo cargado.';
            return;
        }

        this.renderBtn.disabled = true;
        this.renderStatusDiv.innerText = '📤 Enviando al servidor...';

        // Sincronizar cámara y luces antes de serializar
        this.sceneData.cameraPosition = this.threeRenderer.getCameraPosition();
        this.sceneData.lights = this.threeRenderer.getLightsList().map(l => ({
            type: l.type === 'DirectionalLight' ? 'directional' : 'point',
            color: '#' + (l as THREE.DirectionalLight).color.getHexString(),
            intensity: l.intensity,
            position: [l.position.x, l.position.y, l.position.z] as [number, number, number],
        }));

        const formData = this.sceneData.toPayload(this.modelFileData);

        try {
            const response = await fetch('http://localhost:8080/api/render', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) throw new Error(`Servidor respondió ${response.status}`);
            
            const {jobId} = await response.json();

            this.renderStatusDiv.innerText = '⏳ Procesando...';

            const imageUrl = await this.pollJobResult(jobId);

            this.downloadArea.style.display = 'flex';
            this.downloadBtn.onclick = () => {
                const a      = document.createElement('a');
                a.href       = imageUrl;
                a.download   = `render_${Date.now()}.${this.downloadFormat.value}`;
                a.click();
            };
            this.renderStatusDiv.innerText = '✅ Renderizado listo. Descarga la imagen.';
        } catch (error) {
            console.error(error);
            this.renderStatusDiv.innerText = '⚠️ Error de conexión o timeout. Intente más tarde.';
        } finally {
            this.renderBtn.disabled = false;
        }
    }



private async pollJobResult(jobId: string): Promise<string> {
    const maxAttempts = 30;
    const intervalMs = 1000;

    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(r => setTimeout(r, intervalMs));

        const statusRes = await fetch(`http://localhost:8080/api/status/${jobId}`);
        const { status } = await statusRes.json();

        if (status === 'COMPLETED') {
            const resultRes = await fetch(`http://localhost:8080/api/result/${jobId}`);
            const blob = await resultRes.blob();
            return URL.createObjectURL(blob);
        }

        if (status === 'FAILED') {
            throw new Error('El render falló en el servidor');
        }
    }
    throw new Error('Timeout esperando el render');
}




    // ─── Descarga local (modo offline/demo) ──────────────────────────────────────

    downloadImage(url: string): void {
        const a      = document.createElement('a');
        a.href       = url;
        a.download   = `render_${Date.now()}.png`;
        a.click();
    }

    // ─── UI helpers ──────────────────────────────────────────────────────────────

    private updateMaterialSectionEnabled(enabled: boolean): void {
        this.materialSection.style.opacity       = enabled ? '1' : '0.5';
        this.materialSection.style.pointerEvents = enabled ? 'auto' : 'none';
    }

    private syncMaterialToSceneData(): void {
        const mat: Material = {
            color:     this.materialColorInput.value,
            metalness: parseFloat(this.metalnessInput.value),
            roughness: parseFloat(this.roughnessInput.value),
            type:      this.materialTypeSelect.value,
        };
        this.sceneData.materials = [mat];
        this.threeRenderer.updateMaterial(mat);
    }

    // ─── Gestión de luces (UI dinámica) ──────────────────────────────────────────

    private createLightControls(): void {
        this.lightsContainer.innerHTML = '';
        this.threeRenderer.getLightsList().forEach((light, idx) => {
            const lightDiv = document.createElement('div');
            lightDiv.className = 'light-control';
            Object.assign(lightDiv.style, {
                background: '#2a2a36', padding: '0.5rem',
                borderRadius: '8px', marginBottom: '0.5rem',
            });

            const typeLabel = light.type === 'DirectionalLight' ? 'selected' : '';
            const pointLabel = light.type === 'PointLight' ? 'selected' : '';

            lightDiv.innerHTML = `
                <strong>Luz ${idx + 1}</strong>
                <button class="removeLightBtn" data-idx="${idx}">✖</button>
                <label>Tipo:
                    <select class="lightType" data-idx="${idx}">
                        <option value="directional" ${typeLabel}>Direccional</option>
                        <option value="point" ${pointLabel}>Puntual</option>
                    </select>
                </label>
                <label>Color: <input type="color" class="lightColor" value="#ffffff"></label>
                <label>Intensidad: <input type="range" class="lightIntensity" min="0" max="2" step="0.01" value="${light.intensity}"></label>
                <label>X: <input type="number" class="lightPosX" value="${light.position.x}"></label>
                <label>Y: <input type="number" class="lightPosY" value="${light.position.y}"></label>
                <label>Z: <input type="number" class="lightPosZ" value="${light.position.z}"></label>
            `;

            const dl = light as THREE.DirectionalLight;
            lightDiv.querySelector<HTMLInputElement>('.lightColor')!.value =
                '#' + dl.color.getHexString();

            lightDiv.querySelector('.lightColor')!.addEventListener('input', (e) => {
                dl.color.set((e.target as HTMLInputElement).value);
            });
            lightDiv.querySelector('.lightIntensity')!.addEventListener('input', (e) => {
                light.intensity = parseFloat((e.target as HTMLInputElement).value);
            });
            lightDiv.querySelector('.lightPosX')!.addEventListener('input', (e) => {
                light.position.x = parseFloat((e.target as HTMLInputElement).value);
            });
            lightDiv.querySelector('.lightPosY')!.addEventListener('input', (e) => {
                light.position.y = parseFloat((e.target as HTMLInputElement).value);
            });
            lightDiv.querySelector('.lightPosZ')!.addEventListener('input', (e) => {
                light.position.z = parseFloat((e.target as HTMLInputElement).value);
            });
            lightDiv.querySelector('.lightType')!.addEventListener('change', (e) => {
                const newType = (e.target as HTMLSelectElement).value;
                const newLight = newType === 'directional'
                    ? new THREE.DirectionalLight(dl.color, light.intensity)
                    : new THREE.PointLight(dl.color, light.intensity);
                newLight.position.copy(light.position);
                this.threeRenderer.replaceRawLight(light, newLight);
                this.createLightControls();
            });
            lightDiv.querySelector('.removeLightBtn')!.addEventListener('click', () => {
                this.threeRenderer.removeRawLight(light);
                this.createLightControls();
            });

            this.lightsContainer.appendChild(lightDiv);
        });
    }

    // ─── Binding de eventos UI ────────────────────────────────────────────────────

    private bindEvents(): void {
        // Modelo
        this.modelInput.addEventListener('change', (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) this.uploadModel(file);
        });
        this.replaceModelBtn.addEventListener('click', () => this.modelInput.click());

        // Fondo
        this.bgColorInput.addEventListener('input', () => {
            if (this.radioColor.checked) this.configureScene({ background: 'color', colorValue: this.bgColorInput.value });
        });
        this.radioColor.addEventListener('change', () => {
            this.colorBgDiv.style.display = 'block';
            this.hdrBgDiv.style.display   = 'none';
            this.configureScene({ background: 'color', colorValue: this.bgColorInput.value });
        });
        this.radioHdr.addEventListener('change', () => {
            this.colorBgDiv.style.display = 'none';
            this.hdrBgDiv.style.display   = 'block';
            const file = this.hdrFileInput.files?.[0];
            if (file) {
                this.configureScene({ background: 'hdr', hdrFile: file });
            } else {
                alert('Selecciona una imagen HDRI');
                this.radioColor.checked    = true;
                this.colorBgDiv.style.display = 'block';
                this.hdrBgDiv.style.display   = 'none';
            }
        });
        this.hdrFileInput.addEventListener('change', (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file && this.radioHdr.checked) this.configureScene({ background: 'hdr', hdrFile: file });
        });

        // Material
        [this.materialColorInput, this.metalnessInput, this.roughnessInput].forEach(
            el => el.addEventListener('input', () => this.syncMaterialToSceneData())
        );
        this.materialTypeSelect.addEventListener('change', () => this.syncMaterialToSceneData());

        // Luces
        this.addLightBtn.addEventListener('click', () => {
            if (this.threeRenderer.getLightsList().length >= this.threeRenderer.getMaxLights()) {
                alert(`Máximo ${this.threeRenderer.getMaxLights()} luces`);
                return;
            }
            const newLight = new THREE.DirectionalLight(0xffffff, 1);
            newLight.position.set(2, 3, 4);
            this.threeRenderer.addRawLight(newLight);
            this.createLightControls();
        });

        // Render
        this.renderBtn.addEventListener('click', () => this.requestRender());
    }
}
