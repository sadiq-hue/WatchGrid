'use client'

import { useMemo, useState, useEffect } from 'react'
import type { LucideIcon } from 'lucide-react'

const iconCache = new Map<string, LucideIcon>()

function isLucideIcon(value: unknown): value is LucideIcon {
  return typeof value === 'object' && value !== null && '$$typeof' in value
}

export function getIcon(name: string): LucideIcon | null {
  if (iconCache.has(name)) {
    return iconCache.get(name)!
  }
  return null
}

export function Icon({ name, size = 16, ...props }: { name: string; size?: number; className?: string }) {
  const [Icon, setIcon] = useState<LucideIcon | null>(null)
  
  useEffect(() => {
    if (iconCache.has(name)) {
      setIcon(iconCache.get(name)!)
      return
    }
    
    import('lucide-react').then(icons => {
      const loadedIcon: unknown = icons[name as keyof typeof icons]
      if (isLucideIcon(loadedIcon)) {
        iconCache.set(name, loadedIcon)
        setIcon(() => loadedIcon)
      }
    }).catch(() => {})
  }, [name])
  
  if (!Icon) {
    return <span className="inline-block w-4 h-4" aria-hidden="true" />
  }
  
  return <Icon size={size} {...props} aria-hidden="true" />
}

// Pre-load common icons for synchronous rendering
export function preloadIcons(names: string[]) {
  names.forEach(name => {
    if (!iconCache.has(name)) {
      import('lucide-react').then(icons => {
        const loadedIcon: unknown = icons[name as keyof typeof icons]
        if (isLucideIcon(loadedIcon)) iconCache.set(name, loadedIcon)
      }).catch(() => {})
    }
  })
}
