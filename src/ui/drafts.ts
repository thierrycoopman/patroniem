export function clearSavedDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('patroniem-draft-')) sessionStorage.removeItem(key)
    }
  } catch {
    // Signing out also works when storage is disabled.
  }
}
