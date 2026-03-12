/**
 * Game Storage Adapter - IndexedDB based storage for Zustand persist
 * Uses idb-keyval for async IndexedDB operations
 * @module core/storage
 */
import { get, set, del, keys, clear } from 'idb-keyval';

/**
 * Zustand storage adapter interface
 * Provides sync getItem/setItem for Zustand persist middleware
 * Note: Zustand expects sync methods, but we wrap async in Promise for compatibility
 */
export const GameStorageAdapter = {
  /**
   * Get item from IndexedDB
   * @param key - Storage key
   * @returns JSON string value or null
   */
  getItem: async (key: string): Promise<string | null> => {
    const value = await get(key);
    return value ? JSON.stringify(value) : null;
  },

  /**
   * Set item to IndexedDB
   * @param key - Storage key
   * @param value - JSON string value
   */
  setItem: async (key: string, value: string): Promise<void> => {
    const parsed = JSON.parse(value);
    await set(key, parsed);
  },

  /**
   * Remove item from IndexedDB
   * @param key - Storage key
   */
  removeItem: async (key: string): Promise<void> => {
    await del(key);
  },
};

/**
 * Direct access to IndexedDB for advanced operations
 */
export const GameDB = {
  /**
   * Get a value by key
   */
  get: async <T>(key: string): Promise<T | null> => {
    const value = await get(key);
    return value as T | null;
  },

  /**
   * Set a value by key
   */
  set: async <T>(key: string, value: T): Promise<void> => {
    await set(key, value);
  },

  /**
   * Delete a key
   */
  delete: async (key: string): Promise<void> => {
    await del(key);
  },

  /**
   * Get all keys
   */
  getAllKeys: async (): Promise<string[]> => {
    return await keys();
  },

  /**
   * Clear all data
   */
  clear: async (): Promise<void> => {
    await clear();
  },
};
