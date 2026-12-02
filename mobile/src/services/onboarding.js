import AsyncStorage from '@react-native-async-storage/async-storage';

export const onboardingStorageKey = 'rideshare-onboarding-complete';

export async function hasCompletedOnboarding(storage = AsyncStorage) {
  return (await storage.getItem(onboardingStorageKey)) === '1';
}

export async function completeOnboarding(storage = AsyncStorage) {
  await storage.setItem(onboardingStorageKey, '1');
}
