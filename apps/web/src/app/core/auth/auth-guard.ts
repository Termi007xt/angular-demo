import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth-store';

/**
 * ============================================================================
 * A functional route guard
 * ============================================================================
 *
 * WHAT THIS REPLACES IN REACT
 *
 *   function RequireAuth({ children }) {
 *     const { user } = useAuth();
 *     const location = useLocation();
 *     if (!user) return <Navigate to="/sign-in" state={{ from: location }} replace />;
 *     return children;
 *   }
 *
 *   <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
 *
 * DIFFERENCES THAT ACTUALLY MATTER
 *
 *   1. The React version runs during RENDER. The protected component is
 *      mounted, its module is downloaded, and its effects may fire before the
 *      redirect happens. The guard version runs during NAVIGATION — before the
 *      lazy chunk is even fetched. For a protected admin bundle, that is the
 *      difference between shipping the code to unauthenticated users and not.
 *
 *   2. It is a plain function, so it composes: an array of guards on a route,
 *      each testable by calling it.
 *
 * NOTE: `CanActivateFn`, not a class implementing `CanActivate`. Class-based
 * guards are deprecated. If an agent or a tutorial gives you
 * `@Injectable() export class AuthGuard implements CanActivate`, it is writing
 * pre-v15 Angular — reject it.
 *
 * SECURITY REALITY CHECK: a guard is UX, never protection. It stops a
 * confusing screen, not an attacker — anyone can edit the JS. The server is
 * the only place authorisation is real, which is why /api/me returns 401 on
 * its own rather than trusting this.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  if (auth.isSignedIn()) {
    return true;
  }

  // Returning a UrlTree redirects. Returning `false` just cancels the
  // navigation and leaves the user staring at the page they were already on,
  // which is almost never what you want.
  return router.createUrlTree(['/sign-in'], {
    queryParams: { returnTo: state.url },
  });
};
