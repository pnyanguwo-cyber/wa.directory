'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import BusinessCard from '@/components/business-card'
import ItemCard from '@/components/item-card'
import type { Business, BusinessItem } from '@/types'

interface LiveResults {
  q: string
  businesses: Business[]
  items: BusinessItem[]
}

export default function SearchBar({ large = false, live = false }: { large?: boolean; live?: boolean }) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<{ type: 'product' | 'business'; label: string; slug?: string }[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState<number>(-1)
  const [liveResults, setLiveResults] = useState<LiveResults | null>(null)
  const [liveLoading, setLiveLoading] = useState(false)
  const router = useRouter()
  const timerRef = useRef<NodeJS.Timeout>()
  const wrapperRef = useRef<HTMLDivElement>(null)

  const trimmedQuery = query.trim()
  const liveActive = live && trimmedQuery.length >= 2
  const busy = loading || (live && liveLoading)

  // Autocomplete suggestions are only used outside live mode; on the home page
  // the inline live results panel replaces the dropdown.
  useEffect(() => {
    clearTimeout(timerRef.current)
    if (live) {
      setSuggestions([])
      setShowDropdown(false)
      setLoading(false)
      setSelectedIndex(-1)
      return
    }
    if (!query.trim()) {
      setSuggestions([])
      setShowDropdown(false)
      setLoading(false)
      setSelectedIndex(-1)
      return
    }
    setLoading(true)
    timerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`)
        const data = await res.json()
        const items = data.suggestions || []
        setSuggestions(items)
        setShowDropdown(items.length > 0)
        setSelectedIndex(-1)
      } catch {
        setSuggestions([])
        setSelectedIndex(-1)
      } finally {
        setLoading(false)
      }
    }, 300)
    return () => clearTimeout(timerRef.current)
  }, [query, live])

  // Live search: fetch matching companies/products while the visitor types.
  useEffect(() => {
    if (!live) return
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setLiveResults(null)
      setLiveLoading(false)
      return
    }

    setLiveLoading(true)
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/live?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (!res.ok) throw new Error('Live search failed')
        const data = await res.json()
        if (controller.signal.aborted) return
        setLiveResults({
          q: trimmed,
          businesses: Array.isArray(data.businesses) ? data.businesses : [],
          items: Array.isArray(data.items) ? data.items : [],
        })
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setLiveResults({ q: trimmed, businesses: [], items: [] })
      } finally {
        if (!controller.signal.aborted) setLiveLoading(false)
      }
    }, 200)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, live])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function openFullSearch() {
    if (!query.trim()) return
    setShowDropdown(false)
    router.push(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  function suggestionHref(suggestion: { type: 'product' | 'business'; label: string; slug?: string }) {
    if (suggestion.type === 'business' && suggestion.slug) {
      return `/business/${suggestion.slug}`
    }
    return suggestion.type === 'product'
      ? `/search?q=${encodeURIComponent(suggestion.label)}&mode=products`
      : `/search?q=${encodeURIComponent(suggestion.label)}`
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (live) {
      if (e.key === 'Escape') {
        setQuery('')
        setLiveResults(null)
      }
      // Enter keeps the visitor on the home page: results already update live.
      if (e.key === 'Enter') e.preventDefault()
      return
    }

    if (!showDropdown || suggestions.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1))
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault()
      const chosen = suggestions[selectedIndex]
      if (chosen) {
        setQuery(chosen.label)
        setShowDropdown(false)
        router.push(suggestionHref(chosen))
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    // In live mode the results are already shown on this page; pressing Enter
    // must not navigate away.
    if (live) {
      setShowDropdown(false)
      return
    }
    setShowDropdown(false)
    router.push(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  function clearSearch() {
    setQuery('')
    setSuggestions([])
    setShowDropdown(false)
    setLiveResults(null)
    setLiveLoading(false)
  }

  return (
    <div ref={wrapperRef} className="relative w-full">
      <form onSubmit={handleSubmit} className={live ? 'mx-auto max-w-2xl' : undefined}>
        <div className="relative flex items-center">
          {/* Search Glass & AI Spark Icon */}
          <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none text-whatsapp-600">
            <svg
              className="w-5 h-5 sm:w-6 sm:h-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>

          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => !live && suggestions.length > 0 && setShowDropdown(true)}
            placeholder="Search shops, services, prices e.g. solar installer, plumber..."
            aria-label="Search for businesses, services, or locations"
            aria-autocomplete="list"
            aria-controls="search-suggestions"
            aria-expanded={!live && showDropdown}
            className={`w-full pl-11 sm:pl-[52px] ${large ? 'pr-24 sm:pr-32 h-14 sm:h-16 text-base sm:text-lg' : 'pr-20 h-12 text-sm sm:text-base'} rounded-2xl border border-gray-200/90 bg-white/95 text-text-primary placeholder:text-text-secondary/70 backdrop-blur-md focus:border-whatsapp-500 focus:ring-4 focus:ring-whatsapp-500/15 outline-none transition-all duration-200 shadow-[0_4px_24px_rgba(0,0,0,0.06),inset_0_1px_2px_rgba(0,0,0,0.02)]`}
          />

          {/* Action / Clear / Spinner inside search bar */}
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 sm:gap-2">
            {query.trim() && !busy && (
              <button
                type="button"
                onClick={clearSearch}
                className="w-7 h-7 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                title="Clear search"
                aria-label="Clear search"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}

            {busy ? (
              <div className="w-5 h-5 mr-3 border-2 border-whatsapp-500 border-t-transparent rounded-full animate-spin" role="status" aria-label="Searching" />
            ) : large ? (
              <button
                type={live ? 'button' : 'submit'}
                onClick={live ? openFullSearch : undefined}
                className="btn-primary h-10 sm:h-12 px-3.5 sm:px-5 text-sm sm:text-base font-semibold flex items-center gap-1.5 rounded-xl shadow-md active:scale-95"
              >
                <span className="hidden sm:inline">{live ? 'All results' : 'Search'}</span>
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                </svg>
              </button>
            ) : (
              <button
                type={live ? 'button' : 'submit'}
                onClick={live ? openFullSearch : undefined}
                className="btn-primary h-9 px-3 text-xs font-semibold flex items-center gap-1 rounded-xl shadow-sm"
              >
                <span>{live ? 'All' : 'Find'}</span>
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Live company results shown on the home page while typing */}
      {live && liveActive && (liveLoading || liveResults) && (
        <div className="mt-4 rounded-3xl border border-gray-200/80 bg-white/95 backdrop-blur-xl shadow-soft-lift p-4 sm:p-6 text-left animate-slide-up">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <p className="text-sm sm:text-base font-bold text-text-primary flex items-center gap-2 min-w-0">
              {liveLoading && (
                <span className="inline-block w-4 h-4 border-2 border-whatsapp-500 border-t-transparent rounded-full animate-spin shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {liveResults && !liveLoading
                  ? `${liveResults.businesses.length} ${liveResults.businesses.length === 1 ? 'company' : 'companies'} found for “${liveResults.q}”`
                  : `Searching companies for “${liveResults?.q || trimmedQuery}”...`}
              </span>
            </p>
            {trimmedQuery && (
              <button
                type="button"
                onClick={openFullSearch}
                className="text-xs sm:text-sm font-bold text-whatsapp-700 hover:text-whatsapp-800 flex items-center gap-1 shrink-0"
              >
                <span>View all results</span>
                <span aria-hidden="true">&rarr;</span>
              </button>
            )}
          </div>

          {liveLoading && !liveResults && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-36 skeleton rounded-2xl" />
              ))}
            </div>
          )}

          {liveResults && (
            <div className={liveLoading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {liveResults.businesses.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {liveResults.businesses.map(b => (
                    <BusinessCard key={b.id} business={b} />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-surface/60 px-4 py-6 text-center">
                  <p className="text-sm font-semibold text-text-primary">
                    No companies match “{liveResults.q}” yet.
                  </p>
                  <p className="text-xs sm:text-sm text-text-secondary mt-1">
                    Try a different word, or view all results.
                  </p>
                </div>
              )}

              {liveResults.items.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-base font-bold text-text-primary mb-3">Products &amp; services</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                    {liveResults.items.map(item => (
                      <ItemCard key={item.id} item={item} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Autocomplete Suggestions Glass Dropdown */}
      {!live && showDropdown && suggestions.length > 0 && (
        <ul
          id="search-suggestions"
          role="listbox"
          className="absolute top-full mt-2 left-0 right-0 bg-white/95 backdrop-blur-xl border border-gray-200/90 rounded-2xl shadow-dropdown z-50 overflow-hidden m-0 p-1.5 list-none animate-slide-up"
        >
          {suggestions.map((suggestion, i) => (
            <li
              key={i}
              role="option"
              aria-selected={i === selectedIndex}
              aria-label={`${suggestion.type === 'product' ? 'Product' : 'Shop'}: ${suggestion.label}`}
              onClick={() => {
                setShowDropdown(false)
                router.push(suggestionHref(suggestion))
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 cursor-pointer flex items-center justify-between ${
                i === selectedIndex
                  ? 'bg-whatsapp-50 text-whatsapp-800 font-semibold shadow-sm'
                  : 'text-text-primary hover:bg-surface'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {suggestion.type === 'product' ? (
                  <svg className="w-4 h-4 text-whatsapp-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 7 12 3 4 7m16 0-8 4-8-4m16 0v10l-8 4-8-4V7" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-whatsapp-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="11" cy="11" r="8" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.3-4.3" />
                  </svg>
                )}
                <span className="truncate">{suggestion.label}</span>
              </span>
              <span
                className={`text-[10px] uppercase tracking-wide font-semibold rounded-full px-2 py-0.5 shrink-0 ml-2 ${
                  suggestion.type === 'product'
                    ? 'bg-whatsapp-100 text-whatsapp-800'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {suggestion.type === 'product' ? 'Product' : 'Shop'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
