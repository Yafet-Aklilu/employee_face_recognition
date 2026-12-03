import { useEffect, useRef, useState } from 'react'

export type CameraErrorCode =
  | 'permission-denied'
  | 'not-found'
  | 'generic'

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}

export function useCamera(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [ready, setReady] = useState(false)
  const [errorCode, setErrorCode] = useState<CameraErrorCode | null>(null)

  useEffect(() => {
    if (!enabled) return

    let cancelled = false
    let stream: MediaStream | null = null
    const video = videoRef.current

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
        })

        if (cancelled) {
          stopStream(stream)
          stream = null
          return
        }

        if (!video) {
          stopStream(stream)
          stream = null
          return
        }

        video.srcObject = stream
        await video.play()

        if (cancelled) {
          video.srcObject = null
          stopStream(stream)
          stream = null
          return
        }

        setReady(true)
      } catch (err) {
        stopStream(stream)
        stream = null

        if (cancelled) return

        if (
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
        ) {
          setErrorCode('permission-denied')
        } else if (
          err instanceof DOMException &&
          err.name === 'NotFoundError'
        ) {
          setErrorCode('not-found')
        } else {
          setErrorCode('generic')
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true

      if (video) {
        video.srcObject = null
      }

      stopStream(stream)
      stream = null
      setReady(false)
      setErrorCode(null)
    }
  }, [enabled])

  return {
    videoRef,
    ready: enabled && ready,
    errorCode: enabled ? errorCode : null,
  }
}
