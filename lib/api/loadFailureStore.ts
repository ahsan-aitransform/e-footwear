// The loads that failed because the server could not be reached or broke, so that "Try again" on the error toast asks for all of them.
const failedLoads = new Set<() => void>();

// Answers the function that takes the load off the list again (it succeeded, or its screen closed).
export function rememberFailedLoad(retry: () => void): () => void {
  failedLoads.add(retry);
  return () => failedLoads.delete(retry);
}

export function retryFailedLoads(): void {
  [...failedLoads].forEach((retry) => retry());
}
