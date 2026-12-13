import { useEffect, useRef, useState } from 'react'

// Counts a value like "50K+" or "4.9" up from 0 when it scrolls into view.
export default function CountUp({ value, duration = 1600 }) {
  const match = String(value).match(/^([\d.]+)(.*)$/)
  const target = match ? parseFloat(match[1]) : 0
  const suffix = match ? match[2] : ''
  const decimals = match && match[1].includes('.') ? match[1].split('.')[1].length : 0
  const ref = useRef(null)
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!match) return
    const el = ref.current
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setN(target); return }
    let raf
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration)
        setN(target * (1 - Math.pow(1 - t, 3))) // ease-out cubic
        if (t < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [target, duration]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!match) return value
  return <span ref={ref}>{n.toFixed(decimals)}{suffix}</span>
}
