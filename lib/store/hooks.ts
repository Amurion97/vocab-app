import { useSyncExternalStore } from "react"
import { useDispatch, useSelector } from "react-redux"

import type { AppDispatch, RootState } from "@/lib/store/store"
import {
  DEFAULT_CHECKERS,
  selectCheckers,
  selectReviewDirection,
  type ReviewDirection,
} from "@/lib/store/preferences-slice"
import type { ActiveGrammarChecker } from "@/lib/services/issues"

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()

const emptySubscribe = () => () => {}

export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}

export function useHydratedCheckers(): ActiveGrammarChecker[] {
  const mounted = useMounted()
  const raw = useAppSelector(selectCheckers)
  return mounted ? raw : DEFAULT_CHECKERS
}

export function useHydratedReviewDirection(): ReviewDirection | null {
  const mounted = useMounted()
  const raw = useAppSelector(selectReviewDirection)
  return mounted ? raw : null
}
