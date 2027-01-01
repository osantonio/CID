import { useState } from "react";
import { signOut, type SignOutScope } from "./session-api.ts";

export function useSignOut(onSignedOut: () => Promise<void>) {
  const [signingOutScope, setSigningOutScope] = useState<SignOutScope | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  async function runSignOut(scope: SignOutScope): Promise<boolean> {
    if (signingOutScope !== null) return false;
    setError(null);
    setSigningOutScope(scope);
    try {
      const result = await signOut(scope);
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      await onSignedOut();
      return true;
    } finally {
      setSigningOutScope(null);
    }
  }

  function clearError() {
    setError(null);
  }

  return {
    signingOutScope,
    isSigningOut: signingOutScope !== null,
    error,
    clearError,
    runSignOut,
  };
}
