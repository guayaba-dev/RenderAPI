import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import type { Light, Material } from './SceneData';

export class ThreeViewer {
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer;
    private controls: OrbitControls;

    private currentModel: THREE.Object3D | null = null;
    private lightsList: THREE.Light[] = [];
    private readonly maxLights = 3;

    constructor(canvas: HTMLCanvasElement) {
        // Escena
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x111122);

        // Cámara
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
        this.camera.position.set(3, 2, 5);
        this.camera.lookAt(0, 0, 0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
        this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;

        // Controles
        this.controls = new OrbitControls(this.camera, canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.enableZoom = true;
        this.controls.enablePan = true;

        // Grid helper visual
        const gridHelper = new THREE.GridHelper(10, 20, 0x888888, 0x444444);
        gridHelper.position.y = -1.2;
        this.scene.add(gridHelper);

        // Resize
        window.addEventListener('resize', () => this.onWindowResize(canvas), false);

        // Arrancar loop
        this.animate();
    }

    // ─── Carga de modelo ────────────────────────────────────────────────────────

    async loadModel(file: File): Promise<boolean> {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (!ext || !['obj', 'gltf', 'glb'].includes(ext)) {
            alert('Formato no soportado. Use .obj, .gltf o .glb');
            return false;
        }
        if (file.size > 50 * 1024 * 1024) {
            alert('Archivo demasiado grande (>50 MB). No se puede cargar.');
            return false;
        }
        if (file.size > 10 * 1024 * 1024) {
            if (!confirm('El modelo pesa más de 10 MB. Puede causar lentitud. ¿Desea continuar?')) return false;
        }

        return new Promise((resolve) => {
            const url = URL.createObjectURL(file);

            const onLoad = (modelGroup: THREE.Object3D) => {
                URL.revokeObjectURL(url);
                this.processLoadedModel(modelGroup);
                resolve(true);
            };
            const onError = (error: unknown) => {
                console.error(error);
                alert('Error al cargar el modelo.');
                URL.revokeObjectURL(url);
                resolve(false);
            };

            if (ext === 'obj') {
                new OBJLoader().load(url, onLoad, undefined, onError);
            } else {
                new GLTFLoader().load(url, (gltf) => onLoad(gltf.scene), undefined, onError);
            }
        });
    }

    private processLoadedModel(modelGroup: THREE.Object3D): void {
        // Eliminar modelo anterior
        if (this.currentModel) {
            this.scene.remove(this.currentModel);
            this.currentModel.traverse((child) => {
                const mesh = child as THREE.Mesh;
                if (mesh.isMesh) {
                    mesh.geometry?.dispose();
                    if (Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose());
                    else mesh.material?.dispose();
                }
            });
        }

        // Centrar y escalar
        const box = new THREE.Box3().setFromObject(modelGroup);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const scale = 2.0 / Math.max(size.x, size.y, size.z);
        modelGroup.scale.setScalar(scale);
        modelGroup.position.sub(center.multiplyScalar(scale));

        // Material por defecto
        modelGroup.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (mesh.isMesh) {
                mesh.material = new THREE.MeshStandardMaterial({
                    color: '#cccccc',
                    metalness: 0.1,
                    roughness: 0.5,
                });
            }
        });

        this.scene.add(modelGroup);
        this.currentModel = modelGroup;
    }

    /** Devuelve el recuento estimado de polígonos del modelo cargado. */
    countPolygons(): number {
        let count = 0;
        this.currentModel?.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (mesh.isMesh && mesh.geometry) {
                count += mesh.geometry.index
                    ? mesh.geometry.index.count / 3
                    : mesh.geometry.attributes.position.count / 3;
            }
        });
        return count;
    }

    // ─── Luces ──────────────────────────────────────────────────────────────────

    updateLighting(lights: Light[]): void {
        // Eliminar luces dinámicas anteriores
        this.lightsList.forEach(l => this.scene.remove(l));
        this.lightsList = [];

        lights.forEach(cfg => {
            let light: THREE.Light;
            if (cfg.type === 'directional') {
                light = new THREE.DirectionalLight(cfg.color, cfg.intensity);
            } else {
                light = new THREE.PointLight(cfg.color, cfg.intensity);
            }
            light.position.set(...cfg.position);
            this.scene.add(light);
            this.lightsList.push(light);
        });
    }

    initDefaultLights(): void {
        this.scene.add(new THREE.AmbientLight(0x404060));
        const main = new THREE.DirectionalLight(0xfff5e6, 1.2);
        main.position.set(3, 5, 2);
        main.castShadow = true;
        this.scene.add(main);
        this.lightsList.push(main);
    }

    getLightsList(): THREE.Light[] {
        return this.lightsList;
    }

    getMaxLights(): number {
        return this.maxLights;
    }

    addRawLight(light: THREE.Light): void {
        this.scene.add(light);
        this.lightsList.push(light);
    }

    removeRawLight(light: THREE.Light): void {
        this.scene.remove(light);
        this.lightsList = this.lightsList.filter(l => l !== light);
    }

    replaceRawLight(oldLight: THREE.Light, newLight: THREE.Light): void {
        this.scene.remove(oldLight);
        this.scene.add(newLight);
        const idx = this.lightsList.indexOf(oldLight);
        if (idx !== -1) this.lightsList[idx] = newLight;
    }

    // ─── Material ────────────────────────────────────────────────────────────────

    updateMaterial(mat: Material): void {
        if (!this.currentModel) return;

        let metalness = mat.metalness;
        let roughness = mat.roughness;
        switch (mat.type) {
            case 'metal':   metalness = 0.9; roughness = 0.3; break;
            case 'plastic': metalness = 0.1; roughness = 0.4; break;
            case 'rubber':  metalness = 0.0; roughness = 0.8; break;
            case 'wood':    metalness = 0.0; roughness = 0.7; break;
        }

        this.currentModel.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (mesh.isMesh) {
                (mesh.material as THREE.Material)?.dispose?.();
                mesh.material = new THREE.MeshStandardMaterial({
                    color: mat.color,
                    metalness,
                    roughness,
                });
            }
        });
    }

    // ─── Fondo ───────────────────────────────────────────────────────────────────

    setBackgroundColor(colorHex: string): void {
        this.scene.background = new THREE.Color(colorHex);
        this.scene.environment = null;
    }

    loadHDRI(file: File): Promise<void> {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            new RGBELoader().load(
                url,
                (texture) => {
                    texture.mapping = THREE.EquirectangularReflectionMapping;
                    this.scene.environment = texture;
                    this.scene.background = texture;
                    URL.revokeObjectURL(url);
                    resolve();
                },
                undefined,
                (err) => {
                    URL.revokeObjectURL(url);
                    reject(err);
                }
            );
        });
    }

    // ─── Preview / captura local ─────────────────────────────────────────────────

    preview(): string {
        return this.renderer.domElement.toDataURL('image/png');
    }

    getCameraPosition(): THREE.Vector3 {
        return this.camera.position.clone();
    }

    hasModel(): boolean {
        return this.currentModel !== null;
    }

    // ─── Loop interno ────────────────────────────────────────────────────────────

    private animate(): void {
        requestAnimationFrame(() => this.animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    private onWindowResize(canvas: HTMLCanvasElement): void {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        this.renderer.setSize(width, height);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }
}
