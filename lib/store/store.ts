import { configureStore } from "@reduxjs/toolkit"

import { preferencesReducer } from "@/lib/store/preferences-slice"
import { reviewSessionReducer } from "@/lib/store/review-session-slice"

export function makeStore() {
  return configureStore({
    reducer: {
      preferences: preferencesReducer,
      reviewSession: reviewSessionReducer,
    },
  })
}

export type AppStore = ReturnType<typeof makeStore>
export type RootState = ReturnType<AppStore["getState"]>
export type AppDispatch = AppStore["dispatch"]
