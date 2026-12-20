import { configureStore } from "@reduxjs/toolkit"

import { preferencesReducer } from "@/lib/store/preferences-slice"

export function makeStore() {
  return configureStore({
    reducer: {
      preferences: preferencesReducer,
    },
  })
}

export type AppStore = ReturnType<typeof makeStore>
export type RootState = ReturnType<AppStore["getState"]>
export type AppDispatch = AppStore["dispatch"]
