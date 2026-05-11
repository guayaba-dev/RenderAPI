import * as THREE from 'three';

export type Material = {
    color: string;
    metalness: number;
    roughness: number;
    type: string;
};

export type Light = {
    type: 'directional' | 'point';
    color: string;
    intensity: number;
    position: [number, number, number];
};

export type Environment = {
    type: 'color' | 'hdr';
    value?: string;      // hex color si type === 'color'
    hdrFile?: File | null;
};

export class SceneData {
    modelUrl: string = '';
    materials: Material[] = [];
    lights: Light[] = [];
    environment: Environment = { type: 'color', value: '#111122' };
    cameraPosition: THREE.Vector3 = new THREE.Vector3(3, 2, 5);

    /**
     * Serializa el estado de la escena como payload listo para enviar al backend.
     */
    toPayload(modelFile: File): FormData {
        const config = {
            model: {
                name: modelFile.name,
                size: modelFile.size,
            },
            background: this.environment,
            lights: this.lights,
            material: this.materials[0] ?? null,
            camera: {
                position: [
                    this.cameraPosition.x,
                    this.cameraPosition.y,
                    this.cameraPosition.z,
                ],
                target: [0, 0, 0],
            },
        };

        const formData = new FormData();
        formData.append('model', modelFile);
        formData.append('config', JSON.stringify(config));
        return formData;
    }
}
