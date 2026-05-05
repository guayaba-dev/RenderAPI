import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// --- Configuración inicial de la escena ---
const canvas = document.getElementById('threeCanvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111122);
scene.environment = null; // Para HDRI luego

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
camera.position.set(3, 2, 5);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); // preserveDrawingBuffer para capturar imagen
renderer.setSize(canvas.clientWidth, canvas.clientHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true; // sombras
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.autoRotate = false;
controls.enableZoom = true;
controls.enablePan = true;

// --- Variables globales ---
let currentModel = null;        // Grupo/malla principal
let modelFileData = null;       // Para guardar el archivo original (blob) y enviar al backend
let modelFileName = null;
let modelValidated = false;

// Contenedor de luces dinámicas
let lightsList = [];            // objetos THREE.Light
const maxLights = 3;

// Elementos DOM
const modelInput = document.getElementById('modelFileInput');
const replaceModelBtn = document.getElementById('replaceModelBtn');
const modelInfoDiv = document.getElementById('modelInfo');
const materialSection = document.getElementById('materialSection');
const renderBtn = document.getElementById('renderBtn');
const renderStatusDiv = document.getElementById('renderStatus');
const downloadArea = document.getElementById('downloadArea');
const downloadBtn = document.getElementById('downloadBtn');
const downloadFormat = document.getElementById('downloadFormat');
const bgColorInput = document.getElementById('bgColor');
const hdrFileInput = document.getElementById('hdrFileInput');
const radioColor = document.querySelector('input[value="color"]');
const radioHdr = document.querySelector('input[value="hdr"]');
const colorBgDiv = document.getElementById('colorBgControl');
const hdrBgDiv = document.getElementById('hdrBgControl');

// Controles de material
const materialColorInput = document.getElementById('materialColor');
const metalnessInput = document.getElementById('metalness');
const roughnessInput = document.getElementById('roughness');
const materialTypeSelect = document.getElementById('materialType');

// --- Funciones auxiliares para UI ---
function updateMaterialSectionEnabled(enabled) {
    if (enabled) {
        materialSection.style.opacity = '1';
        materialSection.style.pointerEvents = 'auto';
    } else {
        materialSection.style.opacity = '0.5';
        materialSection.style.pointerEvents = 'none';
    }
}

// --- Carga de modelo con validación (simula ResourceManager) ---
async function validateAndLoadModel(file) {
    // Validación de extensión
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['obj', 'gltf', 'glb'].includes(ext)) {
        alert('Formato no soportado. Use .obj, .gltf o .glb');
        return false;
    }
    // Validación tamaño (10 MB advertencia, máximo 50 MB)
    const maxSizeAdvertencia = 10 * 1024 * 1024;
    const maxSizeTotal = 50 * 1024 * 1024;
    if (file.size > maxSizeTotal) {
        alert('Archivo demasiado grande (>50 MB). No se puede cargar.');
        return false;
    }
    if (file.size > maxSizeAdvertencia) {
        const confirmLoad = confirm('El modelo pesa más de 10 MB. Puede causar lentitud. ¿Desea continuar?');
        if (!confirmLoad) return false;
    }
    
    // Cargar el modelo según extensión
    return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        let loader;
        if (ext === 'obj') {
            loader = new OBJLoader();
            loader.load(url, (obj) => {
                URL.revokeObjectURL(url);
                processLoadedModel(obj, file);
                resolve(true);
            }, undefined, (error) => {
                console.error(error);
                alert('Error al cargar OBJ: archivo corrupto o incompatible');
                URL.revokeObjectURL(url);
                resolve(false);
            });
        } else { // gltf / glb
            loader = new GLTFLoader();
            loader.load(url, (gltf) => {
                URL.revokeObjectURL(url);
                processLoadedModel(gltf.scene, file);
                resolve(true);
            }, undefined, (error) => {
                console.error(error);
                alert('Error al cargar GLTF/GLB: formato inválido o faltan texturas');
                URL.revokeObjectURL(url);
                resolve(false);
            });
        }
    });
}

function processLoadedModel(modelGroup, file) {
    // Eliminar modelo anterior si existe
    if (currentModel) {
        scene.remove(currentModel);
        // liberar recursos (texturas, geometrías) a nivel simple
        if (currentModel.isGroup) {
            currentModel.traverse((child) => {
                if (child.isMesh) {
                    child.geometry.dispose();
                    if (child.material) child.material.dispose();
                }
            });
        }
    }
    
    // Ajustar escala/posición para que encuadre bien
    const box = new THREE.Box3().setFromObject(modelGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 2.0 / maxDim;
    modelGroup.scale.set(scale, scale, scale);
    modelGroup.position.sub(center.multiplyScalar(scale));
    
    // Aplicar material por defecto (permitir edición)
    modelGroup.traverse((child) => {
        if (child.isMesh) {
            // Si el material ya existe, reemplazar por uno estándar MeshStandardMaterial
            const newMat = new THREE.MeshStandardMaterial({
                color: materialColorInput.value,
                metalness: parseFloat(metalnessInput.value),
                roughness: parseFloat(roughnessInput.value),
                emissive: 0x000000
            });
            child.material = newMat;
        }
    });
    
    scene.add(modelGroup);
    currentModel = modelGroup;
    modelFileData = file;
    modelFileName = file.name;
    modelValidated = true;
    modelInfoDiv.innerHTML = `✅ ${file.name}<br>Polígonos estimados: ~${countPolygons(modelGroup)}<br>Tamaño: ${(file.size/1024/1024).toFixed(2)} MB`;
    updateMaterialSectionEnabled(true);
    renderBtn.disabled = false;
    replaceModelBtn.disabled = false;
}

function countPolygons(model) {
    let count = 0;
    model.traverse(child => {
        if (child.isMesh && child.geometry) {
            if (child.geometry.index) count += child.geometry.index.count / 3;
            else count += child.geometry.attributes.position.count / 3;
        }
    });
    return count;
}

// --- Configuración de fondo (color o HDRI) ---
function setBackgroundColor(colorHex) {
    scene.background = new THREE.Color(colorHex);
    // Si tenemos HDRI activo, al cambiar a color debemos eliminar environment
    if (radioColor.checked) {
        scene.environment = null;
    }
}

function loadHDRI(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const rgbeLoader = new RGBELoader();
    rgbeLoader.load(url, (texture) => {
        texture.mapping = THREE.EquirectangularMapping;
        scene.environment = texture;
        scene.background = texture;
        URL.revokeObjectURL(url);
        // Marcar el radio HDRI como activo
        radioHdr.checked = true;
        radioColor.checked = false;
        colorBgDiv.style.display = 'none';
        hdrBgDiv.style.display = 'block';
    }, undefined, (err) => {
        console.error('Error HDRI', err);
        alert('No se pudo cargar HDRI o imagen');
        URL.revokeObjectURL(url);
    });
}

// --- Gestión de luces dinámicas ---
function createLightControls() {
    const container = document.getElementById('lightsContainer');
    container.innerHTML = '';
    lightsList.forEach((light, idx) => {
        const lightDiv = document.createElement('div');
        lightDiv.className = 'light-control';
        lightDiv.style.background = '#2a2a36';
        lightDiv.style.padding = '0.5rem';
        lightDiv.style.borderRadius = '8px';
        lightDiv.style.marginBottom = '0.5rem';
        lightDiv.innerHTML = `
            <strong>Luz ${idx+1}</strong> <button class="removeLightBtn" data-idx="${idx}">✖</button>
            <label>Tipo: 
                <select class="lightType" data-idx="${idx}">
                    <option value="directional" ${light.type === 'DirectionalLight' ? 'selected' : ''}>Direccional</option>
                    <option value="point" ${light.type === 'PointLight' ? 'selected' : ''}>Puntual</option>
                </select>
            </label>
            <label>Color: <input type="color" class="lightColor" data-idx="${idx}" value="#ffffff"></label>
            <label>Intensidad: <input type="range" class="lightIntensity" data-idx="${idx}" min="0" max="2" step="0.01" value="1"></label>
            <label>Posición X: <input type="range" class="lightPosX" data-idx="${idx}" min="-5" max="5" step="0.1" value="${light.position.x}"></label>
            <label>Posición Y: <input type="range" class="lightPosY" data-idx="${idx}" min="-5" max="5" step="0.1" value="${light.position.y}"></label>
            <label>Posición Z: <input type="range" class="lightPosZ" data-idx="${idx}" min="-5" max="5" step="0.1" value="${light.position.z}"></label>
        `;
        container.appendChild(lightDiv);
        
        // Eventos de actualización
        lightDiv.querySelector('.lightColor').addEventListener('input', (e) => {
            light.color.set(e.target.value);
        });
        lightDiv.querySelector('.lightIntensity').addEventListener('input', (e) => {
            light.intensity = parseFloat(e.target.value);
        });
        lightDiv.querySelector('.lightPosX').addEventListener('input', (e) => {
            light.position.x = parseFloat(e.target.value);
        });
        lightDiv.querySelector('.lightPosY').addEventListener('input', (e) => {
            light.position.y = parseFloat(e.target.value);
        });
        lightDiv.querySelector('.lightPosZ').addEventListener('input', (e) => {
            light.position.z = parseFloat(e.target.value);
        });
        lightDiv.querySelector('.lightType').addEventListener('change', (e) => {
            const newType = e.target.value;
            const oldLight = light;
            let newLight;
            if (newType === 'directional') {
                newLight = new THREE.DirectionalLight(oldLight.color, oldLight.intensity);
                newLight.position.copy(oldLight.position);
            } else {
                newLight = new THREE.PointLight(oldLight.color, oldLight.intensity);
                newLight.position.copy(oldLight.position);
            }
            scene.remove(oldLight);
            scene.add(newLight);
            lightsList[idx] = newLight;
            createLightControls(); // recrear UI para reflejar el cambio
        });
        lightDiv.querySelector('.removeLightBtn').addEventListener('click', () => {
            scene.remove(light);
            lightsList.splice(idx, 1);
            createLightControls();
        });
    });
}

function addLight() {
    if (lightsList.length >= maxLights) {
        alert(`Máximo ${maxLights} luces`);
        return;
    }
    const newLight = new THREE.DirectionalLight(0xffffff, 1);
    newLight.position.set(2, 3, 4);
    scene.add(newLight);
    lightsList.push(newLight);
    createLightControls();
}

// Inicializar luces por defecto
function initDefaultLights() {
    const ambient = new THREE.AmbientLight(0x404060);
    scene.add(ambient);
    // Guardamos la ambiental aparte, no en lightsList.
    const mainLight = new THREE.DirectionalLight(0xfff5e6, 1.2);
    mainLight.position.set(3, 5, 2);
    mainLight.castShadow = true;
    mainLight.receiveShadow = false;
    scene.add(mainLight);
    lightsList.push(mainLight);
    createLightControls();
}

// --- Aplicar material al modelo actual ---
function updateModelMaterial() {
    if (!currentModel) return;
    const color = materialColorInput.value;
    const metalness = parseFloat(metalnessInput.value);
    const roughness = parseFloat(roughnessInput.value);
    const type = materialTypeSelect.value;
    // Ajustes predefinidos por tipo (esto es solo una guía)
    let finalMetalness = metalness;
    let finalRoughness = roughness;
    switch(type) {
        case 'metal': finalMetalness = 0.9; finalRoughness = 0.3; break;
        case 'plastic': finalMetalness = 0.1; finalRoughness = 0.4; break;
        case 'rubber': finalMetalness = 0.0; finalRoughness = 0.8; break;
        case 'wood': finalMetalness = 0.0; finalRoughness = 0.7; break;
        default: break;
    }
    currentModel.traverse(child => {
        if (child.isMesh) {
            if (child.material) child.material.dispose();
            const newMat = new THREE.MeshStandardMaterial({
                color: color,
                metalness: finalMetalness,
                roughness: finalRoughness
            });
            child.material = newMat;
        }
    });
}

// --- Renderizar imagen (enviar al servidor) ---
async function renderImage() {
    if (!currentModel) {
        renderStatusDiv.innerText = '❌ No hay modelo cargado.';
        return;
    }
    renderBtn.disabled = true;
    renderStatusDiv.innerText = '📤 Enviando al servidor...';
    
    // Capturar estado de la escena para enviar
    const sceneConfig = {
        model: {
            name: modelFileName,
            size: modelFileData.size,
            // Podríamos enviar el archivo en base64, pero es mejor enviar el blob directamente con FormData
        },
        background: radioColor.checked ? { type: 'color', value: bgColorInput.value } : { type: 'hdr', hdrFile: null }, // no enviamos el archivo HDRI fácilmente
        lights: lightsList.map(l => ({
            type: l.type === 'DirectionalLight' ? 'directional' : 'point',
            color: '#' + l.color.getHexString(),
            intensity: l.intensity,
            position: [l.position.x, l.position.y, l.position.z]
        })),
        material: {
            color: materialColorInput.value,
            metalness: parseFloat(metalnessInput.value),
            roughness: parseFloat(roughnessInput.value),
            type: materialTypeSelect.value
        },
        camera: {
            position: [camera.position.x, camera.position.y, camera.position.z],
            target: [0,0,0]
        }
    };
    
    // Construimos FormData para enviar archivo modelo + configuración JSON
    const formData = new FormData();
    formData.append('model', modelFileData);
    formData.append('config', JSON.stringify(sceneConfig));
    
    try {
        // Cambiar URL por la de tu backend real
        const response = await fetch('http://localhost:8080/api/render', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`Servidor respondió ${response.status}`);
        }
        
        const blob = await response.blob();
        const imageUrl = URL.createObjectURL(blob);
        // Guardar para descarga
        downloadArea.style.display = 'flex';
        // Evento descarga
        downloadBtn.onclick = () => {
            const a = document.createElement('a');
            const format = downloadFormat.value;
            a.href = imageUrl;
            a.download = `render_${Date.now()}.${format}`;
            a.click();
        };
        renderStatusDiv.innerText = '✅ Renderizado listo. Descarga la imagen.';
        renderBtn.disabled = false;
    } catch (error) {
        console.error(error);
        renderStatusDiv.innerText = '⚠️ Error de conexión o timeout. Intente más tarde.';
        renderBtn.disabled = false;
        // Modo simulado para pruebas (opcional)
        // SimularRenderLocal();
    }
}

// Simulación local (sin servidor) para pruebas
function SimularRenderLocal() {
    renderStatusDiv.innerText = '🎨 Generando captura local (demo) ...';
    setTimeout(() => {
        // Capturar canvas y descargar
        const canvas = renderer.domElement;
        const dataURL = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataURL;
        link.download = 'render_local.png';
        link.click();
        renderStatusDiv.innerText = '✅ Render local completado (modo offline)';
        renderBtn.disabled = false;
    }, 500);
}

// --- Eventos UI ---
modelInput.addEventListener('change', (e) => {
    if (e.target.files.length) {
        validateAndLoadModel(e.target.files[0]);
    }
});
replaceModelBtn.addEventListener('click', () => {
    modelInput.click();
});
bgColorInput.addEventListener('input', () => {
    if (radioColor.checked) setBackgroundColor(bgColorInput.value);
});
radioColor.addEventListener('change', () => {
    colorBgDiv.style.display = 'block';
    hdrBgDiv.style.display = 'none';
    setBackgroundColor(bgColorInput.value);
});
radioHdr.addEventListener('change', () => {
    colorBgDiv.style.display = 'none';
    hdrBgDiv.style.display = 'block';
    if (hdrFileInput.files.length) {
        loadHDRI(hdrFileInput.files[0]);
    } else {
        alert('Selecciona una imagen HDRI');
        radioColor.checked = true;
        colorBgDiv.style.display = 'block';
        hdrBgDiv.style.display = 'none';
    }
});
hdrFileInput.addEventListener('change', (e) => {
    if (e.target.files.length && radioHdr.checked) {
        loadHDRI(e.target.files[0]);
    }
});
materialColorInput.addEventListener('input', () => updateModelMaterial());
metalnessInput.addEventListener('input', () => updateModelMaterial());
roughnessInput.addEventListener('input', () => updateModelMaterial());
materialTypeSelect.addEventListener('change', () => updateModelMaterial());

document.getElementById('addLightBtn').addEventListener('click', addLight);

renderBtn.addEventListener('click', () => {
    // Si no hay backend, descomentar linea de simulación o mantener fetch real
    renderImage();
    // Para pruebas sin backend: SimularRenderLocal();
});

// --- Animación loop ---
function animate() {
    requestAnimationFrame(animate);
    controls.update(); // actualizar orbit
    renderer.render(scene, camera);
}
animate();

// Ajuste de tamaño de ventana
window.addEventListener('resize', onWindowResize, false);
function onWindowResize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

// Inicializar luces y ambiente
initDefaultLights();
// Añadir un suelo tipo grid opcional (no afecta render)
const gridHelper = new THREE.GridHelper(10, 20, 0x888888, 0x444444);
gridHelper.position.y = -1.2;
scene.add(gridHelper);