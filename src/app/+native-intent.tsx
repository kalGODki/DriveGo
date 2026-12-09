type NativeIntentParams = {
  path: string;
  initial: boolean;
};

export function redirectSystemPath({
  path,
}: NativeIntentParams): string {
  try {
    const normalizedPath = path.toLowerCase();

    const isAuthCallback =
      (
        normalizedPath.startsWith('drivego:') ||
        normalizedPath.startsWith('/auth/callback')
      ) &&
      normalizedPath.includes('auth/callback');

    if (isAuthCallback) {
      return '/';
    }

    return path;
  } catch {
    return '/';
  }
}