import { fireEvent, render, screen } from '@testing-library/react-native';
import CustomerHomeScreen from './CustomerHomeScreen';
import { createRideService } from '../../services/rideService';
jest.mock('expo-constants', () => ({ expoConfig: { extra: { googleMapsAndroidConfigured: true } } }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ session: { user: { id: 'customer' } } }) }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: callback => require('react').useEffect(callback, [callback]) }));
jest.mock('../../services/bidService', () => ({ subscribeBids: () => () => {} }));
jest.mock('../../services/rideService', () => ({ ...jest.requireActual('../../services/rideService'), createRideService: jest.fn() }));

test('active ride replaces unavailable booking inputs with a direct ride action', async () => {
  const ride = { id: 'ride', status: 'open', pickup_label: 'Gate', destination_label: 'Library', expected_fare: 100 };
  createRideService.mockReturnValue({ reconcile: async () => null, list: async (_uid, history) => history ? [] : [ride] });
  const navigate = jest.fn();
  await render(<CustomerHomeScreen navigation={{ navigate }} />);
  await screen.findByText(/You already have an active ride/);
  expect(screen.queryByLabelText('Pickup')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'View bids' }));
  expect(navigate).toHaveBeenCalledWith('CustomerBids', { rideId: 'ride' });
  await fireEvent.press(screen.getByRole('button', { name: 'See all' }));
  expect(navigate).toHaveBeenCalledWith('History');
});
