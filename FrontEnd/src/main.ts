/**
 * main.ts — punto de entrada
 * Instancia WebClient y arranca la aplicación.
 */
import { WebClient } from './WebClient';
import './style.css';

const canvas = document.getElementById('threeCanvas') as HTMLCanvasElement;
const client = new WebClient(canvas);

// Exportar para debugging en consola si se necesita
(window as any).__client = client;
