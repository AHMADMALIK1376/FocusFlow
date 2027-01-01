import { isKeyLink } from '@/lib/lms';

// Links that open the app. All go to the page they name, except one holding an LMS key: the app catches its own inside the sign-in page,
// so one from outside was not asked for, and must not connect a stranger's LMS to this account.
export async function redirectSystemPath({ path }) {
  return isKeyLink(path) ? '/' : path;
}
