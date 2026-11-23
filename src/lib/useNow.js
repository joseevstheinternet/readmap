import { useEffect, useState } from 'react'

// 현재 시각. 1분마다 갱신해서 운영 상태 배지가 화면 켜 둔 채로도 바뀌게 함
export function useNow(intervalMs = 60 * 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
