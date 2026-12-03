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
  const streamRef = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [errorCode, setErrorCode] = useState<CameraErrorCode | null>(null)

  useEffect(() => {
    if (!enabled) return

    let cancelled = false
    let attachTimer: number | null = null

    function attachStream(stream: MediaStream) {
      const video = videoRef.current
      if (!video) return false
      if (video.srcObject !== stream) {
        video.srcObject = stream
      }
      void video.play().catch(() => {
        // Autoplay can reject briefly while the element remounts.
      })
      return true
    }

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
        })

        if (cancelled) {
          stopStream(stream)
          return
        }

        streamRef.current = stream

        const tryAttach = () => {
          if (cancelled || !streamRef.current) return
          if (attachStream(streamRef.current)) {
            setReady(true)
          }
        }

        tryAttach()
        attachTimer = window.setInterval(tryAttach, 250)
      } catch (err) {
        stopStream(streamRef.current)
        streamRef.current = null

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

    const videoElement = videoRef.current

    return () => {
      cancelled = true
      if (attachTimer !== null) {
        window.clearInterval(attachTimer)
      }

      if (videoElement) {
        videoElement.srcObject = null
      }

      stopStream(streamRef.current)
      streamRef.current = null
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
