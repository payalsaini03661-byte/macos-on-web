import { useEffect, useRef, useState } from 'react'
import startupChime from '../../../mac-startup-chime-t2.mp3'
import './MacStartup.css'

interface MacStartupProps {
  onComplete: () => void
}

export function MacStartup({ onComplete }: MacStartupProps) {
  const [logoVisible, setLogoVisible] = useState(false)
  const [barVisible, setBarVisible] = useState(false)
  const [progress, setProgress] = useState(0)
  const [unlocking, setUnlocking] = useState(false)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    const audio = new Audio(startupChime)
    audio.volume = 0.85
    let chimePlayed = false

    const tryPlayChime = () => {
      if (chimePlayed) return
      audio
        .play()
        .then(() => {
          chimePlayed = true
        })
        .catch(() => {
          // Browser blocked autoplay before user gesture; fallback listener will play it
        })
    }

    const onGesture = () => {
      if (!chimePlayed) {
        tryPlayChime()
      }
      if (chimePlayed) {
        window.removeEventListener('pointerdown', onGesture)
        window.removeEventListener('keydown', onGesture)
      }
    }

    window.addEventListener('pointerdown', onGesture)
    window.addEventListener('keydown', onGesture)

    let rafId = 0
    const logoTimer = window.setTimeout(() => {
      setLogoVisible(true)
      tryPlayChime()
    }, 180)

    const barTimer = window.setTimeout(() => {
      setBarVisible(true)
      const start = performance.now()
      const duration = 2600

      const tick = (now: number) => {
        const t = Math.min((now - start) / duration, 1)
        // Natural macOS-style non-linear progress curve
        const eased =
          t < 0.25
            ? t * 1.4
            : t < 0.7
              ? 0.35 + ((t - 0.25) / 0.45) * 0.42
              : 0.77 + ((t - 0.7) / 0.3) * 0.23
        setProgress(Math.min(eased * 100, 100))

        if (t < 1) {
          rafId = requestAnimationFrame(tick)
        } else {
          setProgress(100)
          window.setTimeout(() => {
            setUnlocking(true)
            window.setTimeout(() => {
              onCompleteRef.current()
            }, 560)
          }, 220)
        }
      }

      rafId = requestAnimationFrame(tick)
    }, 700)

    return () => {
      window.clearTimeout(logoTimer)
      window.clearTimeout(barTimer)
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
      audio.pause()
    }
  }, [])

  return (
    <div className={`mac-startup-overlay${unlocking ? ' is-unlocking' : ''}`} aria-hidden={unlocking}>
      <div className="mac-startup-center">
        <div className={`mac-startup-logo${logoVisible ? ' is-visible' : ''}`}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-label="Apple">
            <path d="M16.365 12.695c-.022-2.297 1.874-3.404 1.96-3.457-1.07-1.563-2.73-1.777-3.317-1.801-1.396-.146-2.749.835-3.461.835-.724 0-1.817-.819-2.995-.796-1.518.023-2.937.899-3.715 2.262-1.606 2.782-.409 6.872 1.132 9.122.771 1.103 1.672 2.337 2.851 2.293 1.153-.047 1.584-.736 2.976-.736 1.38 0 1.784.736 2.987.709 1.238-.02 2.017-1.106 2.758-2.217.887-1.279 1.242-2.536 1.258-2.6-.028-.011-2.404-.919-2.434-3.614zM14.093 5.953c.623-.771 1.049-1.825.932-2.893-.902.039-2.025.612-2.671 1.366-.571.663-1.08 1.749-.948 2.779 1.013.077 2.05-.503 2.687-1.252z" />
          </svg>
        </div>

        <div className={`mac-startup-progress-track${barVisible ? ' is-visible' : ''}`}>
          <div className="mac-startup-progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  )
}
