import * as faceapi from '@vladmandic/face-api'

const MODEL_URL = '/models'

let loadPromise: Promise<void> | null = null

export function loadModels(): Promise<void> {
  if (!loadPromise) {
    loadPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]).then(() => undefined)
  }

  return loadPromise
}
