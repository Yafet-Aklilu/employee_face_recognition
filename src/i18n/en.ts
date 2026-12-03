import { buildKioskI18nEntries } from '../config/messages'

const base = {
  title: 'Attendance',
  subtitle: 'Look at the camera to clock in or out.',
  readyToScan: 'Ready to scan',
  startFaceScan: 'Start face scan',
  startingCamera: 'Starting camera',
  loadingModels: 'Loading face models',
  faceDetected: 'Face detected',
  noFace: 'No face',
  hint: 'Look directly at the camera',
  cameraPermissionDenied:
    'Camera permission denied. Allow access and try again.',
  cameraNotFound: 'No camera found on this device.',
  cameraGenericError: 'Unable to start the camera.',
  modelLoadFailed: 'Failed to load face models.',
  languageEnglish: 'English',
  languageAmharic: 'አማርኛ',
  cancel: 'Cancel',
  begin: 'Begin',
  cameraClosedTapAgain: 'Camera closed. Tap to scan again.',
  closingIn: 'Closing in {seconds}',
  registrationRequested: 'Register face for {name}',
  registrationBeginHint: 'Tap Begin to turn on the camera.',
  noFacesRegistered: 'No faces registered yet',
  moveCloser: 'Move closer',
  pleaseBlink: 'Please blink',
  notRecognized: 'Not recognized',
  accountInactive: 'Account inactive. Contact your manager.',
  welcomeName: 'Welcome, {name}',
  goodbyeName: 'Goodbye, {name}',
  clockedInAt: 'Clocked IN at {time}',
  clockedOutAt: 'Clocked OUT at {time}',
  alreadyClocked: 'Already clocked, {name}. Wait a moment.',
  couldNotRecord: 'Could not record. Try again.',
  couldNotVerify: 'Could not verify. Please try again.',
  registrationDuplicate:
    'Registration could not be completed. Please contact your manager.',
  recognizing: 'Recognizing',
} as const

export const en = {
  ...base,
  ...buildKioskI18nEntries(),
} as const

export type TranslationKeys = keyof typeof en
