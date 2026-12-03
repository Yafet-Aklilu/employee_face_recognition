export const en = {
  brandSubtitle: 'Workplace Systems',
  title: 'Employee Attendance',
  subtitle: 'Position your face in front of the camera to clock in or out.',
  readyToScan: 'Ready to scan.',
  startFaceScan: 'Start Face Scan',
  startingCamera: 'Starting camera...',
  loadingModels: 'Loading face models...',
  ready: 'Ready',
  faceDetected: 'Face detected',
  noFace: 'No face',
  hint: 'Please look directly at the camera.',
  terminalPrefix: 'Aether Kiosk',
  cameraPermissionDenied:
    'Camera permission denied. Allow camera access and try again.',
  cameraNotFound: 'No camera was found on this device.',
  cameraGenericError: 'Unable to start the camera.',
  modelLoadFailed: 'Failed to load face models.',
  languageEnglish: 'English',
  languageAmharic: 'አማርኛ',
} as const

export type TranslationKeys = keyof typeof en
