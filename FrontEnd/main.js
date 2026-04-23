// Esto es como tu "main()" - se ejecuta al cargar la página
import * as THREE from 'three';

var thetha = 0.0;

// 1. Crear escena (como crear un mundo vacío)
const scene = new THREE.Scene();
        
// 2. Crear cámara (como definir la posición de la cámara en un motor 3D)
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 5;
        
// 3. Crear renderizador (el objeto que dibuja en pantalla)
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);  // Pegar el canvas en la página
        
// 4. Crear un cubo (como instanciar un objeto 3D)
const geometry = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });  // 0x00ff00 es verde en hex
const cube = new THREE.Mesh(geometry, material);
scene.add(cube);
        

// 5. Bucle de animación (como tu game loop)
function animate() {
    requestAnimationFrame(animate);  // Esto llama a animate() ~60 veces por segundo

    thetha += 0.01;

    camera.position.x = 5*Math.sin(thetha);
    camera.position.y = 5*Math.cos(thetha);

    // Actualizar objetos
    cube.rotation.x += 0.01;
    cube.rotation.y += 0.01;
    cube.rotation.z += 0.01;
    
    // Dibujar frame actual
    renderer.render(scene, camera);
}
        
animate();  // Iniciar el bucle
        
console.log("Three.js funcionando");  // Como System.out.println o cout