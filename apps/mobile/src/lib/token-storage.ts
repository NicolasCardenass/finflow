import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "finflow.refreshToken";

/**
 * Only the refresh token is persisted, in the device keychain/keystore.
 * The short-lived access token lives in memory. On web (used for previews)
 * there is no secure store, so the session lasts until the tab is closed.
 */
let webToken: string | null = null;

export const tokenStorage = {
  async get(): Promise<string | null> {
    if (Platform.OS === "web") return webToken;
    return SecureStore.getItemAsync(KEY);
  },
  async set(token: string): Promise<void> {
    if (Platform.OS === "web") webToken = token;
    else await SecureStore.setItemAsync(KEY, token);
  },
  async clear(): Promise<void> {
    if (Platform.OS === "web") webToken = null;
    else await SecureStore.deleteItemAsync(KEY);
  },
};
