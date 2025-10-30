// Variables para MediaPipe Hands
let hands;
let camera;
let videoElement;
let canvasElement;
let canvasCtx;

// Variables para el sonido
let oscillator;
let isPlaying = false;
let volume = 0;
let frequency = 440; // Frecuencia inicial en Hz (La4)
let minFreq = 220; // A3 (La3)
let maxFreq = 1760; // A6 (La6) - Aproximadamente 3 octavas

// Variables para el seguimiento de manos
let rightHandY = 0;
let leftHandY = 0;
let handDetected = { left: false, right: false };

function setup() {
  // No crear canvas de p5.js, usaremos el canvas HTML para MediaPipe
  noCanvas();
  
  // Configurar el oscilador para el sonido
  oscillator = new p5.Oscillator('sine');
  oscillator.amp(0); // Iniciar con volumen 0
  
  // Configurar elementos HTML
  videoElement = document.getElementById('webcam');
  canvasElement = document.getElementById('output-canvas');
  canvasCtx = canvasElement.getContext('2d');
  
  // Configurar botón de encendido
  const powerButton = document.getElementById('power-button');
  powerButton.addEventListener('click', toggleSound);
  
  // Inicializar MediaPipe Hands con configuración optimizada
  hands = new Hands({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
  });
  
  hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 0, // Usar modelo más ligero para mejor rendimiento
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.5
  });
  
  hands.onResults(onResults);
  
  // Configurar la cámara con resolución más baja para mejor rendimiento
const camera = new Camera(videoElement, {
  onFrame: async () => {
    await hands.send({image: videoElement});
  },
  width: 320,  // Resolución más baja para mejor rendimiento
  height: 240, // Resolución más baja para mejor rendimiento
  facingMode: "user"
});
camera.start();
  
  // Ajustar tamaño del canvas
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
}

function resizeCanvas() {
  canvasElement.width = videoElement.offsetWidth;
  canvasElement.height = videoElement.offsetHeight;
}

function onResults(results) {
  try {
    // Limpiar el canvas
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Dibujar la imagen de video
    canvasCtx.drawImage(
      results.image, 0, 0, canvasElement.width, canvasElement.height);
    
    // Resetear detección de manos
    handDetected.left = false;
    handDetected.right = false;
    
    // Verificar si hay manos detectadas
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      // Limitar a procesar máximo 2 manos para mejor rendimiento
      const maxHands = Math.min(results.multiHandLandmarks.length, 2);
      
      for (let i = 0; i < maxHands; i++) {
        const landmarks = results.multiHandLandmarks[i];
        const handedness = results.multiHandedness[i].label;
        
        // Dibujar solo los puntos principales para mejor rendimiento con estilo más sutil
        drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS,
                      {color: handedness === 'Left' ? 'rgba(255, 152, 0, 0.4)' : 'rgba(0, 188, 212, 0.4)',
                       lineWidth: 1.5});
        
        // Simplificar el dibujo de landmarks para mejor rendimiento y hacerlo más sutil
        drawLandmarks(canvasCtx, [landmarks[0], landmarks[4], landmarks[8], landmarks[12], landmarks[16], landmarks[20]],
                     {color: handedness === 'Left' ? 'rgba(255, 87, 34, 0.5)' : 'rgba(63, 81, 181, 0.5)',
                      fillColor: handedness === 'Left' ? 'rgba(255, 152, 0, 0.3)' : 'rgba(0, 188, 212, 0.3)',
                      radius: 3});
        
        // Obtener posición de la palma (punto 0)
        const palmY = landmarks[0].y * canvasElement.height;
        
        // Actualizar posición de la mano según sea izquierda o derecha
        // Intercambiando las funciones de las manos
        if (handedness === 'Left') { // Mano derecha del usuario ahora controla frecuencia
          rightHandY = palmY;
          handDetected.right = true;
          updateFrequency(rightHandY);
        } else { // Mano izquierda del usuario ahora controla volumen
          leftHandY = palmY;
          handDetected.left = true;
          updateVolume(leftHandY);
        }
      }
    }
    
    canvasCtx.restore();
  } catch (error) {
    console.error("Error en onResults:", error);
    // Continuar sin bloquear la aplicación
  }
}

function updateVolume(handY) {
  // Calcular volumen basado en la posición vertical de la mano
  // Más arriba = más volumen (100%), más abajo = menos volumen (0%)
  // Cambio gradual en todo el rango
  
  // Normalizar la posición de la mano al rango 0-1
  const normalizedHandY = constrain(handY / canvasElement.height, 0, 1);
  
  // Invertir el valor para que arriba sea 1 (volumen máximo) y abajo sea 0 (volumen mínimo)
  volume = 1 - normalizedHandY;
  
  if (isPlaying) {
    oscillator.amp(volume, 0.1); // Suavizar cambios de volumen
  }
  
  // Actualizar indicador visual de manera más eficiente
  const percentage = Math.round(volume * 100);
  document.getElementById('volume-meter').style.background = 
    `linear-gradient(90deg, #00bcd4, #3f51b5 ${percentage}%, #333 ${percentage}%)`;
  document.getElementById('volume-value').textContent = `${percentage}%`;
}

function updateFrequency(handY) {
  // Convertir posición de la mano a frecuencia (invertido: arriba = más agudo)
  const normalizedY = 1 - constrain(handY / canvasElement.height, 0, 1);
  frequency = minFreq + normalizedY * (maxFreq - minFreq);
  
  if (isPlaying) {
    oscillator.freq(frequency, 0.1); // Suavizar cambios de frecuencia
  }
  
  // Actualizar indicador visual de manera más eficiente
  const percentage = Math.round(normalizedY * 100);
  document.getElementById('frequency-meter').style.background = 
    `linear-gradient(90deg, #ff9800, #f44336 ${percentage}%, #333 ${percentage}%)`;
  document.getElementById('frequency-value').textContent = `${Math.round(frequency)} Hz`;
}

function toggleSound() {
  const powerButton = document.getElementById('power-button');
  
  if (!isPlaying) {
    // Iniciar sonido
    oscillator.start();
    oscillator.amp(volume);
    oscillator.freq(frequency);
    isPlaying = true;
    powerButton.textContent = 'Apagar';
    powerButton.classList.add('active');
  } else {
    // Detener sonido
    oscillator.amp(0, 0.1);
    setTimeout(() => {
      oscillator.stop();
    }, 100);
    isPlaying = false;
    powerButton.textContent = 'Encender';
    powerButton.classList.remove('active');
  }
}

// Función auxiliar para limitar valores
function constrain(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

// Función auxiliar para interpolación lineal
function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Simplificar la actualización de la interfaz
document.addEventListener('DOMContentLoaded', function() {
  // Configurar MediaPipe con opciones más ligeras
  hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 0, // Usar modelo más ligero
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.5
  });
  
  // Eliminar la actualización continua que podría causar bloqueos
  // y simplificar el código para mejorar el rendimiento
});