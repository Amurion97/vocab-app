"use client"

import { useEffect, useState } from "react"
import { Provider } from "react-redux"

import { syncCheckersPersistence } from "@/lib/store/preferences-slice"
import { makeStore } from "@/lib/store/store"

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore)

  useEffect(() => syncCheckersPersistence(store), [store])

  return <Provider store={store}>{children}</Provider>
}
