// 숫자가 0(또는 이전 값)부터 목표까지 올라감
import { useEffect, useRef, useState } from 'react'

export function useCountUp(target, { duration = 700, decimals = 0 } = {}) {
  const to = Number(target) || 0
  const [val, setVal] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return void setVal((from.current = to))
    const start = performance.now()
    const a = from.current
    let raf
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const v = a + (to - a) * (1 - (1 - t) ** 3) // ease-out
      from.current = v
      setVal(v)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, duration])
  return decimals ? val.toFixed(decimals) : Math.round(val)
}

export function CountUp({ value, decimals = 0, format }) {
  const v = useCountUp(value, { decimals })
  return format ? format(Number(v)) : v
}
