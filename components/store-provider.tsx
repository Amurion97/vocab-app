"use client"

import { useEffect, useState } from "react"
import { Provider } from "react-redux"

import {
  syncCheckersPersistence,
  syncReviewDirectionPersistence,
} from "@/lib/store/preferences-slice"
import { syncSessionPersistence } from "@/lib/store/review-session-slice"
import { makeStore } from "@/lib/store/store"

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore)

  useEffect(() => {
    const unsubscribeCheckers = syncCheckersPersistence(store)
    const unsubscribeDirection = syncReviewDirectionPersistence(store)
    const unsubscribeSession = syncSessionPersistence(store)
    return () => {
      unsubscribeCheckers?.()
      unsubscribeDirection?.()
      unsubscribeSession?.()
    }
  }, [store])

  return <Provider store={store}>{children}</Provider>
}
