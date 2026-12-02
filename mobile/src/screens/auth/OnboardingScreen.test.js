import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import OnboardingScreen from './OnboardingScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () => ({ setItem: jest.fn(async () => undefined) }));

test('onboarding explains the existing ride flow and returns to login from either action', async () => {
  const replace = jest.fn();
  const view = await render(<OnboardingScreen navigation={{ replace }} />);
  expect(screen.getByText('Set your route')).toBeVisible();
  expect(screen.getByText('Compare offers')).toBeVisible();
  expect(screen.getByText('Choose your ride')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith('Login'));
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('rideshare-onboarding-complete', '1');
  await view.unmount();
  const getStarted = jest.fn();
  await render(<OnboardingScreen navigation={{ replace: getStarted }} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Get Started' }));
  await waitFor(() => expect(getStarted).toHaveBeenCalledWith('Login'));
});
