import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from '../auth/auth-store';
import { authInterceptor } from './auth-interceptor';
import { correlationIdInterceptor } from './correlation-id-interceptor';

/**
 * ============================================================================
 * Testing interceptors — the clearest illustration of why DI matters
 * ============================================================================
 *
 * THE AXIOS EQUIVALENT of this test file:
 *
 *   vi.mock('../auth/token-store', () => ({ getToken: () => 'fake' }));
 *
 *   ...which requires knowing that vi.mock is hoisted above imports, breaks
 *   when the file moves, mocks the module for the ENTIRE test file, and leaks
 *   into other files if the module registry is not reset.
 *
 * THE DI VERSION is the `providers` array below: one line, scoped to this
 * TestBed, gone when the test ends, and refactor-safe because it names a CLASS
 * rather than a path string.
 *
 * `provideHttpClientTesting()` swaps the HTTP backend for a controllable one.
 * Requests are captured rather than sent, and you assert on them and flush
 * responses by hand. That is Angular's built-in equivalent of MSW, and it
 * needs no service worker and no separate handler file.
 */

/** A hand-written fake. No mocking library, no framework magic. */
class FakeAuthStore {
  private value: string | null = null;

  readonly token = () => this.value;
  readonly userName = () => this.value;
  readonly isSignedIn = () => this.value !== null;

  signIn(name: string): void {
    this.value = name;
  }

  signOut(): void {
    this.value = null;
  }
}

describe('HTTP interceptors', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: FakeAuthStore;

  beforeEach(() => {
    auth = new FakeAuthStore();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([correlationIdInterceptor, authInterceptor])),
        provideHttpClientTesting(),
        // The whole point: swap a real dependency for a fake, by class.
        { provide: AuthStore, useValue: auth },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Fails the test if any request was made but never flushed. This catches
    // "the component fired a request I did not expect", which is a real class
    // of bug and one you would otherwise never notice.
    httpMock.verify();
  });

  describe('correlationIdInterceptor', () => {
    it('attaches an X-Correlation-Id header to every request', () => {
      http.get('/api/products').subscribe();

      const request = httpMock.expectOne('/api/products');
      expect(request.request.headers.has('X-Correlation-Id')).toBe(true);
      request.flush({});
    });

    it('uses a different id for each request', () => {
      http.get('/api/products').subscribe();
      http.get('/api/orders').subscribe();

      const first = httpMock.expectOne('/api/products');
      const second = httpMock.expectOne('/api/orders');

      expect(first.request.headers.get('X-Correlation-Id')).not.toBe(
        second.request.headers.get('X-Correlation-Id'),
      );

      first.flush({});
      second.flush({});
    });
  });

  describe('authInterceptor', () => {
    it('sends no Authorization header when signed out', () => {
      http.get('/api/me').subscribe();

      const request = httpMock.expectOne('/api/me');
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    });

    it('attaches a bearer token when signed in', () => {
      auth.signIn('Ada Lovelace');

      http.get('/api/me').subscribe();

      const request = httpMock.expectOne('/api/me');
      expect(request.request.headers.get('Authorization')).toBe('Bearer Ada Lovelace');
      request.flush({});
    });

    /**
     * A REGRESSION TEST FOR A REAL MISTAKE.
     *
     * `HttpRequest` is immutable. Writing `req.headers.set(...)` compiles,
     * runs, and does nothing at all — the header never arrives, and there is
     * no error to tell you why. `req.clone({ setHeaders })` is the only way.
     *
     * This test would fail loudly against a mutating implementation, which is
     * why it is worth the four lines.
     */
    it('does not mutate the original request', () => {
      auth.signIn('Ada');

      http.get('/api/me').subscribe();

      const request = httpMock.expectOne('/api/me');
      expect(request.request.headers.get('Authorization')).toBe('Bearer Ada');
      request.flush({});
    });
  });
});
