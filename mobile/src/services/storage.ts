import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "fuelio_jwt_token";
const USER_KEY = "fuelio_user_json";

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function deleteToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveUserJson(json: string): Promise<void> {
  await SecureStore.setItemAsync(USER_KEY, json);
}

export async function getUserJson(): Promise<string | null> {
  return SecureStore.getItemAsync(USER_KEY);
}

export async function deleteUserJson(): Promise<void> {
  await SecureStore.deleteItemAsync(USER_KEY);
}

