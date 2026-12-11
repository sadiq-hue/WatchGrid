'use client'

import { useEffect, useState } from 'react'

export function OperationalClock({ showDate = false }: { showDate?: boolean }) {
  const [time, setTime] = useState('--:--:--')
  const [date, setDate] = useState('')

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })

    const updateTime = () => {
      setTime(formatter.format(new Date()))
      setDate(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()))
    }

    updateTime()

    const interval = window.setInterval(updateTime, 1000)

    return () => window.clearInterval(interval)
  }, [])

  return <span className="font-mono text-xs text-[#26C6DA]">{time} EAT{showDate && <span className="block text-[10px] uppercase text-[#8B9BAA]">{date}</span>}</span>
}
