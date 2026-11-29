/** API base URL, inlined by Expo at build time from EXPO_PUBLIC_API_URL. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3333/api").replace(
  /\/+$/,
  "",
);
