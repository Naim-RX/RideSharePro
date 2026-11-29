import {fireEvent,render,screen} from '@testing-library/react-native';
import RideHistoryScreen from './RideHistoryScreen';
import {createHistoryService} from '../../services/historyService';
jest.mock('@react-navigation/native',()=>({useFocusEffect:fn=>require('react').useEffect(fn,[fn])}));
jest.mock('../../services/historyService',()=>({...jest.requireActual('../../services/historyService'),createHistoryService:jest.fn()}));
test('history paginates with the last cursor, displays agreed fare/rating and opens details',async()=>{
  const rows=Array.from({length:20},(_,id)=>({id:String(id),created_at:'2026-11-29T00:00:00Z',status:'completed',pickup_label:`Pickup ${id}`,destination_label:'Library',expected_fare:180,agreed_fare:150,rating_score:4}));
  const list=jest.fn().mockResolvedValueOnce(rows).mockResolvedValueOnce([{...rows[0],id:'next',pickup_label:'Next pickup'}]);createHistoryService.mockReturnValue({list});const navigate=jest.fn();
  await render(<RideHistoryScreen navigation={{navigate}} />);await screen.findByText('Pickup 0');expect(screen.getAllByText('BDT 150.00')).toHaveLength(20);expect(screen.getAllByText('Rated 4/5')).toHaveLength(20);
  await fireEvent.press(screen.getAllByRole('button',{name:'View Details'})[0]);expect(navigate).toHaveBeenCalledWith('Assignment',{rideId:'0'});
  await fireEvent.press(screen.getByRole('button',{name:'Load more'}));expect(await screen.findByText('Next pickup')).toBeVisible();expect(list).toHaveBeenLastCalledWith(rows[19]);expect(screen.queryByRole('button',{name:'Load more'})).toBeNull();
});
test('history shows an error, permits refresh and then shows empty state',async()=>{
  const list=jest.fn().mockRejectedValueOnce(new Error('History unavailable')).mockResolvedValue([]);createHistoryService.mockReturnValue({list});await render(<RideHistoryScreen navigation={{navigate:jest.fn()}} />);expect(await screen.findByText('History unavailable')).toBeVisible();expect(screen.queryByText('No ride history')).toBeNull();await fireEvent.press(screen.getByRole('button',{name:'Refresh history'}));expect(await screen.findByText('No ride history')).toBeVisible();
});
