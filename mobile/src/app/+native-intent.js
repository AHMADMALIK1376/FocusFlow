import { catchLink, isLmsLink } from '@/lib/lms';

// Links that open the app. All go to the page they name, except the one that ends an LMS sign-in: it holds a key, not a page.
export async function redirectSystemPath({ path }) {
  try { return isLmsLink(path) ? await catchLink(path) : path; } catch { return '/'; }
}
